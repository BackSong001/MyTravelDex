import {describe,it,expect} from 'vitest';
import data from '../../frontend/public/benefits.json';
import {parseCatalog,statusOf,needsConfirmation,benefitRow} from '../../frontend/src/benefits/catalog';

describe('regional travel campaigns',()=>{
 const geochang=data.find(b=>b.id==='geochang-2026-winter')!;
 const goseong=data.find(b=>b.id==='goseong-gn-2026-winter')!;
 it('validates approved fields, identities, destinations and jurisdictions',()=>{
  expect(parseCatalog(data)).toEqual(expect.arrayContaining([geochang,goseong]));
  for(const bad of [{url:'javascript:alert(1)'},{url:'https://geochangtour.kr@evil.example/'},{districtCode:'51820'},{sponsor:''},{applyUntil:'2026-02-30'},{travelUntil:'2026-01-01'}]){
   expect(()=>parseCatalog([{...geochang,...bad}])).toThrow();
  }
  expect(()=>parseCatalog([geochang,geochang])).toThrow();
 });
 it('separates KST application and travel ends, early closure and unconfirmed deadlines',()=>{
  const [a,b]=parseCatalog([geochang,goseong]);
  expect(statusOf(a,Date.parse('2026-12-16T23:59:59+09:00'))).toBe('open');
  expect(statusOf(a,Date.parse('2026-12-17T00:00:00+09:00'))).toBe('ended');
  expect(statusOf(b,Date.parse('2026-12-13T18:00:00+09:00'))).toBe('ended');
  expect(statusOf({...a,closedAt:'2026-12-02T08:00:00+09:00'},Date.parse('2026-12-02T08:01:00+09:00'))).toBe('ended');
  expect(statusOf({...a,applyUntil:null},Date.parse('2026-12-01T15:00:00+09:00'))).toBe('open');
  expect(statusOf(a,Date.parse('2026-11-27T09:59:59+09:00'))).toBe('upcoming');
  const checked=Date.parse(a.checkedAt);
  expect(needsConfirmation(a,checked+86400000-1)).toBe(false);
  expect(needsConfirmation(a,checked+86400000)).toBe(true);
  expect(needsConfirmation({...a,availability:'verify'},checked)).toBe(true);
  expect(needsConfirmation({...a,applyUntil:null},checked)).toBe(true);
 });
 it('inserts only after the complete row containing record six, with seven actual records',()=>{
  expect(benefitRow([[1,2],[3,4],[5,6]])).toBe(-1);
  expect(benefitRow([[1,2],[3,4],[5,6],[7]])).toBe(2);
  expect(benefitRow([[1,2,3,4],[5,6,7,8]])).toBe(1);
 });
});
