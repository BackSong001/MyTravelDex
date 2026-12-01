import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {districts} from '../../frontend/src/regions';
import data from '../../frontend/public/benefits.json';
import {parseCatalog,statusOf,needsConfirmation,openVenues} from '../../frontend/src/benefits/catalog';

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
 it('publishes distinct verified attractions and keeps campaign analytics and expiry separate',()=>{
  const list=parseCatalog(data),now=Date.parse('2026-12-01T12:00:00+09:00');
  const venues=openVenues(list,now);
  expect(venues).toHaveLength(4);
  expect(new Set(venues.map(e=>e.venue.id)).size).toBe(4);
  expect(new Set(venues.map(e=>e.benefit.id)).size).toBe(2);
  for(const {venue,benefit} of venues){
   expect(districts.find(d=>d.properties.code===benefit.districtCode)?.properties.name).toBe(benefit.district);
   const bytes=readFileSync('frontend/public'+venue.photo);
   if(venue.license==='Type3')expect(bytes.subarray(0,3)).toEqual(Buffer.from([255,216,255]));
   else expect(bytes.subarray(8,12).toString()).toBe('WEBP');
  }
  expect(openVenues(list,Date.parse('2026-12-17T00:00:00+09:00'))).toEqual([]);
  const {venues:places,...legacy}=list[0];
  expect(openVenues(parseCatalog([legacy]),now)).toEqual([]);
  for(const invalid of [{longitude:0},{latitude:91},{photo:'https://other.test/x.png'},{source:'https://anything.test/a'},{license:'Type2'}])
   expect(()=>parseCatalog([{...legacy,venues:[{...places![0],...invalid}]}])).toThrow();
  expect(()=>parseCatalog([{...legacy,venues:[places![0],places![0]]}])).toThrow();
 });
});
