export type Benefit={
 id:string;provinceCode:string;districtCode:string;district:string;issuer:string;title:string;
 kind:'refund'|'discount';summary:string;conditions:string;eligibility:string;applyFrom:string;
 applyUntil:string|null;travelFrom:string;travelUntil:string;checkedAt:string;closedAt:string|null;
 sponsor:string|null;url:string;availability:'accepting'|'verify';
};
export type Placement='feed'|'map';

export function kstTime(value:string,end=false){
 const dayOnly=value.length===10;
 const time=dayOnly?'T00:00':value.slice(10);
 if(!/^\d{4}-\d{2}-\d{2}$/.test(value.slice(0,10))||!/^T(?:[01]\d|2[0-3]):[0-5]\d$/.test(time))return NaN;
 const utc=Date.parse(value.slice(0,10)+time+':00Z');
 if(!Number.isFinite(utc)||new Date(utc).toISOString().slice(0,16)!==value.slice(0,10)+time)return NaN;
 return utc-9*3600000+(end&&dayOnly?86400000:0);
}

const isoInstant=(value:unknown)=>typeof value==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:Z|[+-]\d\d:\d\d)$/.test(value)&&Number.isFinite(Date.parse(value));
export function parseCatalog(value:unknown):Benefit[]{
 if(!Array.isArray(value)||value.length>500)throw Error('Invalid benefit catalog');
 const ids=new Set<string>();
 for(const b of value){
  if(!b||!['id','district','issuer','title','summary','conditions','eligibility','url','applyFrom','travelFrom','travelUntil'].every(k=>typeof b[k]==='string'&&b[k].trim().length>0&&b[k].length<=512)||
    !/^[a-z0-9][a-z0-9-]{0,79}$/.test(b.id)||ids.has(b.id)||!/^\d{5}$/.test(b.districtCode)||b.districtCode.slice(0,2)!==b.provinceCode||
    !['discount','refund'].includes(b.kind)||!['accepting','verify'].includes(b.availability)||!(b.sponsor===null||(typeof b.sponsor==='string'&&b.sponsor.trim()&&b.sponsor.length<=80))||
    !isoInstant(b.checkedAt)||!(b.closedAt===null||isoInstant(b.closedAt)))throw Error('Invalid benefit');
  if(!Number.isFinite(kstTime(b.applyFrom))||!(b.applyUntil===null||(typeof b.applyUntil==='string'&&kstTime(b.applyUntil,true)>kstTime(b.applyFrom)))||
    b.travelFrom.length!==10||b.travelUntil.length!==10||!(kstTime(b.travelUntil,true)>kstTime(b.travelFrom)))throw Error('Invalid benefit dates');
  const url=new URL(b.url);
  if(url.protocol!=='https:'||url.username||url.password||url.port||!(/^([a-z0-9-]+\.)+go\.kr$/.test(url.hostname)||['geochangtour.kr','www.healinggoseong.kr','korean.visitkorea.or.kr','plus.gov.kr','www.gov.kr'].includes(url.hostname)))throw Error('Unapproved official website');
  ids.add(b.id);
 }
 return value;
}

export function statusOf(b:Benefit,now:number){
 if((b.closedAt!==null&&now>=Date.parse(b.closedAt))||(b.applyUntil!==null&&now>=kstTime(b.applyUntil,true))||now>=kstTime(b.travelUntil,true))return 'ended';
 return now<kstTime(b.applyFrom)?'upcoming':'open';
}

export function benefitRow(rows:ReadonlyArray<ReadonlyArray<unknown>>){
 let seen=0,index=-1;
 for(let i=0;i<rows.length;i++){
  seen+=rows[i].length;
  if(index<0&&seen>=6)index=i;
  if(seen>=7)return index;
 }
 return -1;
}

export function needsConfirmation(b:Benefit,now:number){
 return b.availability==='verify'||!b.applyUntil||now-Date.parse(b.checkedAt)>=86400000;
}
