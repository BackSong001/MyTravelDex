import {mkdir,readFile,rename,writeFile} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

function candidate(row){
 const title=String(row.서비스명??''),target=String(row.지원대상??''),terms=String(row.지원내용??'');
 if(!/여행|숙박|관광|체험/.test(title)||!/할인|숙박비|체험비|여행비|여행경비|환급|반값|관광비/.test(title+' '+terms))return null;
 if(/수학여행|체험학습/.test(title))return null;
 if(/여행사|관광사업자|여행업체/.test(title+' '+target))return null;
 if(/거주|주소|주민|군민|시민|도민/.test(target)&&!/관외|외\s*거주|외\s*지역|타지역|타\s*시|방문객|관광객/.test(target))return null;
 return {id:row.서비스ID,title,issuer:row.소관기관명,target,conditions:terms,deadline:row.신청기한??'',url:row.상세조회URL??'',modified:row.수정일시};
}

export async function syncCandidates(previous,read,now=new Date(),perPage=500){
 if(previous&&(!/^\d{14}$/.test(previous.since)||!Array.isArray(previous.candidates)))throw Error('Invalid collection checkpoint');
 const candidates=new Map((previous?.candidates??[]).map(row=>[row.id,row]));
 const seen=new Map();
 let total;
 for(let n=1;total===undefined||(n-1)*perPage<total;n++){
  const url=new URL('https://api.odcloud.kr/api/gov24/v3/serviceList');
  url.search=new URLSearchParams({page:String(n),perPage:String(perPage),returnType:'JSON'});
  if(previous)url.searchParams.set('cond[수정일시::GTE]',previous.since);
  const batch=await read(url);
  const count=batch.matchCount;
  if(!Number.isSafeInteger(count)||count<0||(total!==undefined&&total!==count)||batch.page!==n||batch.perPage!==perPage||
   !Array.isArray(batch.data)||batch.currentCount!==batch.data.length||batch.currentCount!==Math.min(perPage,count-(n-1)*perPage))throw Error('Incomplete government response');
  total=count;
  for(const row of batch.data){
   if(typeof row.서비스ID!=='string'||!row.서비스ID||typeof row.서비스명!=='string')throw Error('Invalid service record');
   const modified=String(row.수정일시??'');
   if(seen.has(row.서비스ID)&&seen.get(row.서비스ID)>=modified)continue;
   seen.set(row.서비스ID,modified);
   if((candidates.get(row.서비스ID)?.modified??'')>modified)continue;
   const item=candidate(row);
   if(item)candidates.set(item.id,item);else candidates.delete(row.서비스ID);
  }
 }
 const day=new Date(now.getTime()+9*3600000).toISOString().slice(0,10).replaceAll('-','');
 return {since:day+'000000',readCount:total,candidates:[...candidates.values()].sort((a,b)=>a.id.localeCompare(b.id))};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  const key=process.env.KR_BOON_API_KEY?.trim();
  if(!key)throw Error('KR_BOON_API_KEY is required');
  const file=resolve(process.argv[2]??'artifacts/benefits/candidates.json');
  let previous=null;
  try{previous=JSON.parse(await readFile(file,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
  const next=await syncCandidates(previous,async url=>{
   const response=await fetch(url,{headers:{Authorization:'Infuser '+decodeURIComponent(key)},redirect:'error',signal:AbortSignal.timeout(30000)});
   if(!response.ok)throw Error('Government API HTTP '+response.status);
   return response.json();
  });
  await mkdir(dirname(file),{recursive:true});
  const temp=file+'.'+process.pid+'.tmp';
  await writeFile(temp,JSON.stringify(next,null,2)+'\n',{mode:0o600});
  await rename(temp,file);
  console.log((previous?'Incremental':'Full')+' collection: '+next.readCount+' services, '+next.candidates.length+' editorial candidates.');
 }catch(e){console.error(e.message);process.exitCode=1;}
}
