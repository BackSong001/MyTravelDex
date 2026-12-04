import organizers from './organizers.json' with {type:'json'};

export type BenefitVenue={
 id:string;name:string;address:string;latitude:number;longitude:number;photo:string;source:string;license:'Type1'|'Type3';
};
export type VenueEvent={id:string;benefit:Benefit;venue:BenefitVenue};
export type Benefit={
 id:string;provinceCode:string;districtCode:string;district:string;issuer:string;title:string;
 kind:'refund'|'discount';summary:string;conditions:string;eligibility:string;applyFrom:string;
 applyUntil:string|null;advanceDays?:number;travelFrom:string;travelUntil:string;checkedAt:string;closedAt:string|null;
 round?:number;sourceClosed?:true;venues?:BenefitVenue[];sponsor:string|null;url:string;availability:'accepting'|'verify';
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
 const rounds=new Set<string>();
 for(const b of value){
  if(!b||!['id','district','issuer','title','summary','conditions','eligibility','url','applyFrom','travelFrom','travelUntil'].every(k=>typeof b[k]==='string'&&b[k].trim().length>0&&b[k].length<=512)||
    !/^[a-z0-9][a-z0-9-]{0,79}$/.test(b.id)||ids.has(b.id)||!/^\d{5}$/.test(b.districtCode)||b.districtCode.slice(0,2)!==b.provinceCode||
    !['discount','refund'].includes(b.kind)||!['accepting','verify'].includes(b.availability)||!(b.sponsor===null||(typeof b.sponsor==='string'&&b.sponsor.trim()&&b.sponsor.length<=80))||
    !isoInstant(b.checkedAt)||!(b.closedAt===null||isoInstant(b.closedAt)))throw Error('Invalid benefit');
  if(!Number.isFinite(kstTime(b.applyFrom))||!(b.applyUntil===null||(typeof b.applyUntil==='string'&&kstTime(b.applyUntil,true)>kstTime(b.applyFrom)))||
    b.travelFrom.length!==10||b.travelUntil.length!==10||!(kstTime(b.travelUntil,true)>kstTime(b.travelFrom)))throw Error('Invalid benefit dates');
  if(b.advanceDays!==undefined&&(b.applyUntil!==null||!Number.isSafeInteger(b.advanceDays)||b.advanceDays<1||applicationEnd(b)<=kstTime(b.applyFrom)))throw Error('Invalid advance booking days');
  if(b.round!==undefined){
   const key=b.districtCode+'-'+b.travelFrom.slice(0,4)+'-'+b.round;
   if(!Number.isSafeInteger(b.round)||b.round<1||b.round>999||rounds.has(key))throw Error('Invalid campaign round');
   rounds.add(key);
  }
  if(b.sourceClosed!==undefined&&(b.sourceClosed!==true||!b.closedAt||!b.round))throw Error('Invalid official closure');
  const url=new URL(b.url);
  if(url.protocol!=='https:'||url.username||url.password||url.port||!(/^([a-z0-9-]+\.)+go\.kr$/.test(url.hostname)||organizers.includes(url.hostname.replace(/^www\./,''))||url.hostname==='korean.visitkorea.or.kr'))throw Error('Unapproved official website');
  const places=new Set<string>();
  if(b.venues!==undefined){
   if(!Array.isArray(b.venues)||b.venues.length>200)throw Error('Invalid benefit venues');
   for(const v of b.venues){
    if(!v||typeof v.id!=='string'||!/^\d{1,12}$/.test(v.id)||places.has(v.id)||
     ![v.name,v.address].every(s=>typeof s==='string'&&s.trim()&&s.length<=200)||
     !Number.isFinite(v.latitude)||v.latitude<33||v.latitude>39||!Number.isFinite(v.longitude)||v.longitude<124||v.longitude>132||
     !['Type1','Type3'].includes(v.license)||![`/benefit-photos/${v.id}.jpg`,`/benefit-photos/${v.id}.webp`].includes(v.photo)||
     typeof v.source!=='string'||!/^https:\/\/tong\.visitkorea\.or\.kr\/cms\/resource\/[a-z0-9_./-]+$/i.test(v.source)||v.source.includes('..'))throw Error('Invalid benefit venue');
    places.add(v.id);
   }
  }
  ids.add(b.id);
 }
 return value;
}

export function applicationEnd(b:Benefit){
 const last=kstTime(b.travelUntil,true)-(b.advanceDays??0)*86400000;
 return b.applyUntil===null?last:Math.min(last,kstTime(b.applyUntil,true));
}

export function statusOf(b:Benefit,now:number){
 if((b.closedAt!==null&&now>=Date.parse(b.closedAt))||now>=applicationEnd(b))return 'ended';
 return now<kstTime(b.applyFrom)?'upcoming':'open';
}

export function openVenues(catalog:readonly Benefit[],now:number):VenueEvent[]{
 const events:VenueEvent[]=[];
 const open=catalog.filter(b=>statusOf(b,now)==='open');
 // 인접한 카드에서 서로 다른 지역의 혜택을 둘러볼 수 있다.
 const rounds=Math.max(0,...open.map(b=>b.venues?.length??0));
 for(let i=0;i<rounds;i++)for(const benefit of open){
  const venue=benefit.venues?.[i];
  if(venue)events.push({id:benefit.id+'-'+venue.id,benefit,venue});
 }
 return events;
}

export function needsConfirmation(b:Benefit,now:number){
 return b.availability==='verify'||!b.applyUntil||now-Date.parse(b.checkedAt)>=86400000;
}
