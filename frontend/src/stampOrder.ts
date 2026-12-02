import {provinceLabels} from './provinces';
import {recordRegion,regions,legacyCodes,districts} from './regions';
import boundaryChanges from './data/maps/changes-20260401-20261109.json';
import {uiAssets} from './uiAssets';
import {stampZones,type StampSort} from './stampZones';

const cityIds = new Set(regions.filter(f=>f.properties.name.endsWith('시')).map(f=>legacyCodes[f.properties.code]));
const compare = new Intl.Collator('ko-KR').compare;
const byName = (a:{name:string}, b:{name:string}) => compare(a.name,b.name);
type Visit = {created_at?:string; locations?:unknown};
export type CatalogStamp = {id:string; name:string; searchName:string; source:number; preview:number; earned:boolean; first:number};
export type Province = {fullName:string; aliases:string[]; districts:string[]; id:string; name:string; stamps:CatalogStamp[]; earned:number; total:number};

// 통합 전후 경계 자료에서 이름이 유일하게 일치하는 시군구만 연결한다.
const historicalDistricts=new Map<string,string>();
for(const prior of boundaryChanges.removed.filter(d=>/^(29|46)/.test(d.code))){
 const matches=boundaryChanges.added.filter(d=>d.code.startsWith('12')&&d.name===prior.name);
 if(matches.length===1)historicalDistricts.set(prior.code,matches[0].code);
}
type HistoricalVisit=Visit & {status?:string;locations?:{district_code?:string;boundary_date?:string;latitude?:number;longitude?:number}};
export function catalogProvinces(groups:Record<string,Visit[]>, records:HistoricalVisit[]=[]): Province[] {
  const previews:Record<string,number> = uiAssets.stampPreviews;
  const arts:Record<string,number> = uiAssets.stamps;
  const districtVisits = new Map<string,Visit[]>();
  for (const visits of Object.values(groups)) {
    for (const visit of visits) {
      const code = recordRegion(visit.locations)?.properties.code;
      if (!code) continue;
      const matches = districtVisits.get(code);
      if (matches) matches.push(visit);
      else districtVisits.set(code,[visit]);
    }
  }
  for(const visit of records){
    const p=visit.locations;
    if(visit.status!=='complete'||p?.boundary_date!=='2026-04-01'||p.latitude==null||p.longitude==null)continue;
    const current=historicalDistricts.get(p.district_code??'');
    if(current)districtVisits.set(current,[...(districtVisits.get(current)??[]),visit]);
  }
  return regions.map(({properties}) => {
    const id=legacyCodes[properties.code];
    const name=provinceLabels[id].name;
    const visits = groups[id] ?? [];
    const stamps:CatalogStamp[] = [];
    function add(key:string,label:string,source:number,matches:Visit[],searchName=label) {
      const first = matches.reduce((earliest,visit) => {
        const time = Date.parse(visit.created_at ?? '');
        return Number.isFinite(time) ? Math.min(earliest,time) : earliest;
      }, Infinity);
      stamps.push({id:key,name:label,searchName,source,preview:previews[key],earned:matches.length>0,first:Number.isFinite(first)?first:-Infinity});
    }
    if (arts[id]) add(id,name,arts[id],visits);
    for (const [key,stamp] of Object.entries(uiAssets.districtStamps)) {
      if (stamp.province!==id) continue;
      const matches = stamp.districtCodes.flatMap(code => districtVisits.get(code) ?? []);
      add(key,stamp.name,stamp.source,matches,'searchName' in stamp?stamp.searchName:stamp.name);
    }
    const aliases=id==='KR-12'?['광주광역시','전라남도','전남','광주']:[];
    return {id,name,fullName:properties.name,aliases,districts:districts.filter(d=>d.properties.parentCode===properties.code).map(d=>d.properties.name),stamps:stamps.sort(byName),earned:stamps.filter(stamp=>stamp.earned).length,total:stamps.length};
  });
}

export function catalogSections(provinces:Province[], sort:StampSort, collected:boolean, view:'map'|'stamps'='stamps') {
  const visible = provinces.filter(p=>!collected || p.earned>0).map(p=>({...p,stamps:p.stamps.filter(s=>!collected || s.earned)}));
  function section(title:string,rows:Province[], members=rows) {
    return {title,rows,earned:rows.reduce((n,p)=>n+p.earned,0),total:members.reduce((n,p)=>n+p.total,0)};
  }
  visible.sort(byName);
  if (sort==='zone') return stampZones.map(zone=>section(zone.name,visible.filter(p=>zone.ids.includes(p.id)),provinces.filter(p=>zone.ids.includes(p.id)))).filter(s=>s.rows.length);
  if (sort==='admin') return [
    section('특별시·통합특별시·광역시·특별자치시',visible.filter(p=>cityIds.has(p.id)),provinces.filter(p=>cityIds.has(p.id))),
    section('도·특별자치도',visible.filter(p=>!cityIds.has(p.id)),provinces.filter(p=>!cityIds.has(p.id))),
  ].filter(s=>s.rows.length);
  if (sort==='recent' && view==='map') {
    const latest=(p:Province)=>Math.max(-Infinity,...p.stamps.map(s=>s.first));
    visible.sort((a,b)=>latest(b)-latest(a)||byName(a,b));
  }
  if (sort==='recent' && view==='stamps') {
    const rows = visible.flatMap(p=>p.stamps.map(stamp=>({...p,stamps:[stamp]})));
    rows.sort((a,b)=>b.stamps[0].first-a.stamps[0].first || byName(a.stamps[0],b.stamps[0]) || byName(a,b));
    return [section('',rows)];
  }
  if (sort==='rate') visible.sort((a,b)=>b.earned/(b.total||1)-a.earned/(a.total||1) || byName(a,b));
  return [section('',visible)];
}
