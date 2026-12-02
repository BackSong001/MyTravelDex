import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {DatabaseSync} from 'node:sqlite';
import worker from '../../frontend/public/_worker.js';
const catalog=await readFile(new URL('../../frontend/public/benefits.json',import.meta.url),'utf8');
const schema=await readFile(new URL('./metrics.sql',import.meta.url),'utf8');

test('public metrics keep daily counters and reject additional data',async()=>{
 const db=new DatabaseSync(':memory:');db.exec(schema);
 const env={ASSETS:{fetch:async()=>Response.json(JSON.parse(catalog))},BENEFIT_METRICS:{prepare:(sql)=>({bind:(...args)=>({run:()=>db.prepare(sql).run(...args)})})}};
 const id=JSON.parse(catalog)[0].id;
 const post=(data,origin='https://app.example')=>worker.fetch(new Request('https://app.example/api/benefit-events',{method:'POST',headers:{'Content-Type':'application/json',Origin:origin},body:JSON.stringify(data)}),env);
 const data={id,placement:'map',kind:'impression'};
 assert.deepEqual(await Promise.all([post(data),post(data),post({...data,kind:'click'})]).then(res=>res.map(r=>r.status)),[204,204,204]);
 assert.equal((await post({...data,account:'visitor'})).status,400);assert.equal((await post({...data,placement:'any'})).status,400);
 assert.equal((await post({...data,id:'unknown'})).status,404);assert.equal((await post(data,'https://other.example')).status,403);
 const row=db.prepare('SELECT * FROM benefit_daily').get();
 assert.deepEqual({...row},{day:new Date(Date.now()+9*3600000).toISOString().slice(0,10),campaign:id,placement:'map',impressions:2,clicks:1});
 db.close();
});

test('28-day report includes zero placements, excludes day 29 and weights raw counts',async()=>{
 const {reportSql}=await import('./report.mjs');
 const rows=JSON.parse(catalog),db=new DatabaseSync(':memory:');db.exec(schema);
 const add=db.prepare('INSERT INTO benefit_daily VALUES(?,?,?,?,?)');
 for(const [day,n,clicks] of [['2026-12-01',2,1],['2026-12-28',8,1],['2026-12-29',100,100]])add.run(day,rows[0].id,'feed',n,clicks);
 const result=db.prepare(reportSql('2026-12-01',rows)).all();
 assert.equal(result.length,rows.length*2);const feed=result.find(r=>r.campaign===rows[0].id&&r.placement==='feed');assert.equal(feed.ctr_percent,20);assert.equal(feed.impressions,10);
 assert.equal(result.find(r=>r.placement==='map').ctr_percent,null);
 const early={...rows[0],id:'early-closure',closedAt:'2026-12-01T15:30:00Z'};
 assert.equal(db.prepare(reportSql('2026-12-02',[early])).all().filter(r=>r.campaign===early.id).length,2);
 assert.equal(db.prepare(reportSql('2026-12-03',[early])).all().filter(r=>r.campaign===early.id).length,0);
 const advance={...rows[0],applyUntil:null,advanceDays:1};
 assert.equal(db.prepare(reportSql(advance.travelUntil,[advance])).all().some(r=>r.campaign===advance.id&&r.placement==='map'),false);
 assert.throws(()=>reportSql('2026-02-30',rows));db.close();
});
