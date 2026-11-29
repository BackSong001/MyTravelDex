// 연결된 운영 프로젝트에서만 실행하는 멱등 설정. 토큰은 명령 인자나 로그에 남기지 않는다.
import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const project=readFileSync('backend/supabase/.temp/project-ref','utf8').trim();
if(!/^[a-z0-9]{20}$/.test(project)||process.argv[2]!==project)throw Error('Provide the linked project ref');
const temp=mkdtempSync(join(tmpdir(),'travel-r2-job-'));
function supabase(args){
 try{return execFileSync('node_modules/.bin/supabase',[...args,'--workdir','backend'],{encoding:'utf8',stdio:['ignore','pipe','pipe']});}
 catch{throw Error('R2 cleanup setup failed at '+args.slice(0,2).join(' '));}
}
function query(sql){
 const file=join(temp,'statement.sql');
 writeFileSync(file,sql,{mode:0o600});
 return supabase(['db','query','--linked','-o','json','-f',file]);
}
try{
 query(`create extension if not exists pg_cron;
 create extension if not exists pg_net;
 do $$ begin
   if not exists(select from vault.secrets where name='travel_r2_cleanup_token') then
     perform vault.create_secret(gen_random_uuid()::text || gen_random_uuid()::text,'travel_r2_cleanup_token');
   end if;
 end $$;`);
 const token=JSON.parse(query("select decrypted_secret from vault.decrypted_secrets where name='travel_r2_cleanup_token'")).rows[0].decrypted_secret;
 const envFile=join(temp,'job.env');
 writeFileSync(envFile,'R2_CLEANUP_TOKEN='+token+'\n',{mode:0o600});
 supabase(['secrets','set','--env-file',envFile]);
 query(`select cron.schedule('travel-r2-cleanup','17 * * * *',$job$
 select net.http_post(url:='https://${project}.supabase.co/functions/v1/cleanup-storage?scope=r2',
   headers:=jsonb_build_object('Authorization','Bearer '||(select decrypted_secret from vault.decrypted_secrets where name='travel_r2_cleanup_token'),'Content-Type','application/json'),
   body:='{}'::jsonb,timeout_milliseconds:=120000)
 $job$);`);
 console.log('Hourly R2 cleanup scheduled for the linked project.');
}finally{rmSync(temp,{recursive:true,force:true});}
