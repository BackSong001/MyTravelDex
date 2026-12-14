import {recordRegion,legacyCodes} from './regions';
import {provinceLabels} from './provinces';
import {matchesTravelQuery} from './travelSearch';

export const journalOrders = [
  ['start_desc','시작일 내림차순'],['start_asc','시작일 오름차순'],
  ['region_asc','지역 오름차순'],['region_desc','지역 내림차순'],
] as const;
export type JournalOrder = typeof journalOrders[number][0];
type Record = {id:string;start_date:string;end_date?:string|null;title?:string|null;content?:string|null;
 locations?:{latitude?:number;longitude?:number;country_code?:string|null;country_name?:string|null;region_name?:string|null;city_name?:string|null;place_name?:string|null;address?:string|null}|null};
export function journalRegion(record:Record){
 const place=record.locations,parent=recordRegion(place)?.properties.parentCode,province=parent&&legacyCodes[parent];
 return (province?provinceLabels[province].name:place?.region_name?.trim()||'기타').normalize('NFC');
}
export function journalRecords<T extends Record>(records:T[],order:JournalOrder='region_asc',query=''):T[]{
 return records.map(record=>({record,region:journalRegion(record)}))
  .filter(({record})=>matchesTravelQuery(record,query))
  .sort((a,b)=>{
   if(order.startsWith('region')){
    const region=a.region.localeCompare(b.region,'ko');
    if(region)return order==='region_desc'?-region:region;
    return b.record.start_date.localeCompare(a.record.start_date)||a.record.id.localeCompare(b.record.id);
   }
   const date=a.record.start_date.localeCompare(b.record.start_date);
   return (order==='start_desc'?-date:date)||a.record.id.localeCompare(b.record.id);
  }).map(({record})=>record);
}
