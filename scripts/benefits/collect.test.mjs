import {test} from 'node:test';
import assert from 'node:assert/strict';
import {syncCandidates} from './collect.mjs';

const service=(id,title,target='관외 관광객',updated='20261201120000')=>({서비스ID:id,서비스명:title,지원대상:target,지원내용:'여행경비 지원',소관기관명:'경상남도 하동군',수정일시:updated});
const page=(rows,n,total,perPage)=>({page:n,perPage,currentCount:rows.length,matchCount:total,totalCount:10894,data:rows});
test('전량 수집, ID별 변경·제외 및 실패 시 이전본 유지',async()=>{
 const requests=[];
 const rows=[service('544000000142','하동 반값여행'),service('328000000123','관광객 유치 여행사 인센티브','여행사'),service('541000000253','청년층 숙박비','창녕군에 주소를 둔 청년'),service('x','보일러 교체','주민')];
 const read=async url=>{requests.push(url);const n=Number(url.searchParams.get('page'));return page(rows.slice((n-1)*2,n*2),n,rows.length,2);};
 const prior=await syncCandidates(null,read,new Date('2026-12-01T15:10:00Z'),2);
 assert.equal(requests.length,2);assert.deepEqual(prior.candidates.map(c=>c.id),['544000000142']);
 assert.equal(prior.since,'20261202000000');
 const changed=service('544000000142','여행사 인센티브','등록 여행사','20261202110000');
 const next=await syncCandidates(prior,async url=>{assert.equal(url.searchParams.get('cond[수정일시::GTE]'),prior.since);return page([changed,changed],1,2,2);},new Date('2026-12-03T06:00Z'),2);
 assert.deepEqual(next.candidates,[]);
 await assert.rejects(syncCandidates(prior,async()=>page([],1,12,2),new Date(),2));
 assert.equal(prior.candidates.length,1);
});
