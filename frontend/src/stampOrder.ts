import {provinceLabels} from './provinces';
import {recordRegion} from './regions';
import {uiAssets} from './uiAssets';
import {stampZones,type StampSort} from './stampZones';

const cityIds = new Set(['KR-11','KR-26','KR-27','KR-28','KR-29','KR-30','KR-31','KR-50']);
const compare = new Intl.Collator('ko-KR').compare;
const byName = (a:{name:string}, b:{name:string}) => compare(a.name,b.name);
type Visit = {created_at?:string; locations?:unknown};
export type CatalogStamp = {id:string; name:string; source:number; preview:number; earned:boolean; first:number};
type Province = {id:string; name:string; stamps:CatalogStamp[]; earned:number; total:number};

export function catalogProvinces(groups:Record<string,Visit[]>): Province[] {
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
  return stampZones.flatMap(zone => zone.ids.map(id => {
    const name = provinceLabels[id]?.name ?? (id==='KR-29'?'광주':'전남');
    const visits = groups[id] ?? [];
    const stamps:CatalogStamp[] = [];
    function add(key:string,label:string,source:number,matches:Visit[]) {
      const first = matches.reduce((earliest,visit) => {
        const time = Date.parse(visit.created_at ?? '');
        return Number.isFinite(time) ? Math.min(earliest,time) : earliest;
      }, Infinity);
      stamps.push({id:key,name:label,source,preview:previews[key],earned:matches.length>0,first:Number.isFinite(first)?first:-Infinity});
    }
    if (arts[id]) add(id,name,arts[id],visits);
    for (const [key,stamp] of Object.entries(uiAssets.districtStamps)) {
      if (stamp.province!==id) continue;
      const matches = stamp.districtCodes.flatMap(code => districtVisits.get(code) ?? []);
      add(key,stamp.name,stamp.source,matches);
    }
    return {id,name,stamps:stamps.sort(byName),earned:stamps.filter(stamp=>stamp.earned).length,total:stamps.length};
  }));
}

export function catalogSections(provinces:Province[], sort:StampSort, collected:boolean) {
  const visible = provinces.filter(p=>!collected || p.earned>0).map(p=>({...p,stamps:p.stamps.filter(s=>!collected || s.earned)}));
  function section(title:string,rows:Province[], members=rows) {
    return {title,rows,earned:rows.reduce((n,p)=>n+p.earned,0),total:members.reduce((n,p)=>n+p.total,0)};
  }
  visible.sort(byName);
  if (sort==='zone') return stampZones.map(zone=>section(zone.name,visible.filter(p=>zone.ids.includes(p.id)),provinces.filter(p=>zone.ids.includes(p.id)))).filter(s=>s.rows.length);
  if (sort==='admin') return [
    section('특별시·광역시·특별자치시',visible.filter(p=>cityIds.has(p.id)),provinces.filter(p=>cityIds.has(p.id))),
    section('도·특별자치도',visible.filter(p=>!cityIds.has(p.id)),provinces.filter(p=>!cityIds.has(p.id))),
  ].filter(s=>s.rows.length);
  if (sort==='recent') {
    const rows = visible.flatMap(p=>p.stamps.map(stamp=>({...p,stamps:[stamp]})));
    rows.sort((a,b)=>b.stamps[0].first-a.stamps[0].first || byName(a.stamps[0],b.stamps[0]) || byName(a,b));
    return [section('',rows)];
  }
  if (sort==='rate') visible.sort((a,b)=>b.earned/(b.total||1)-a.earned/(a.total||1) || byName(a,b));
  return [section('',visible)];
}
