import {temporaryReadFailure,type TravelApi} from './api';
import {cachePhotoFromUrl,peekCachedPhoto} from './photoDiskCache';

const isNative=typeof navigator!=='undefined'&&navigator.product==='ReactNative';
const COVER_SNAPSHOT_PREFIX='mtd:cover-ids:v1:';
const COVER_SNAPSHOT_LIMIT=200;
const coverIdMemory=new Map<string,Record<string,string>>();
let storageMod:{getItem:(k:string)=>Promise<string|null>;setItem:(k:string,v:string)=>Promise<void>}|null|undefined;
function getStorage(){
 if(!isNative)return null;
 if(storageMod!==undefined)return storageMod;
 try{storageMod=require('@react-native-async-storage/async-storage').default;}catch{storageMod=null;}
 return storageMod??null;
}

function coverSnapshotKey(viewerId?:string|null){
 return `${COVER_SNAPSHOT_PREFIX}${viewerId??'guest'}`;
}

export async function hydrateCoverSnapshot(viewerId?:string|null):Promise<Record<string,string>>{
 const key=coverSnapshotKey(viewerId);
 const existing=coverIdMemory.get(key);
 if(existing)return existing;
 if(!isNative)return {};
 const storage=getStorage();
 if(!storage)return {};
 try{
  const raw=await storage.getItem(key);
  if(raw){
   const parsed=JSON.parse(raw);
   if(parsed&&typeof parsed==='object'){
    coverIdMemory.set(key,parsed);
    return parsed;
   }
  }
 }catch{}
 return {};
}

function saveCoverSnapshot(viewerId:string|undefined|null,pairs:[string,string][]){
 if(!isNative||!pairs.length)return;
 const storage=getStorage();
 const key=coverSnapshotKey(viewerId);
 const merged:Record<string,string>={...(coverIdMemory.get(key)??{})};
 for(const [recordId,photoId] of pairs)merged[recordId]=photoId;
 const keys=Object.keys(merged);
 if(keys.length>COVER_SNAPSHOT_LIMIT){
  for(const old of keys.slice(0,keys.length-COVER_SNAPSHOT_LIMIT))delete merged[old];
 }
 coverIdMemory.set(key,merged);
 if(storage)void storage.setItem(key,JSON.stringify(merged)).catch(()=>{});
}

/**
 * 디스크 캐시와 저장된 커버 사진 ID 스냅샷을 조합해 네트워크 없이 즉시 표시 가능한 file:// 커버 맵을 반환한다.
 */
export function peekCachedRecordCovers(viewerId:string|undefined|null,records:readonly {id:string;cover_photo_id?:string}[]):Record<string,string>{
 if(!isNative||!records.length)return {};
 const snap=coverIdMemory.get(coverSnapshotKey(viewerId))??{};
 const out:Record<string,string>={};
 for(const r of records){
  const photoId=r.cover_photo_id??snap[r.id];
  if(!photoId)continue;
  const uri=peekCachedPhoto(viewerId,photoId,'thumbnail');
  if(uri)out[r.id]=uri;
 }
 return out;
}

export async function recordCovers(api:TravelApi,records:any[],owner:string|undefined,isCurrent:()=>boolean,previous?:Map<string,string>){
 const token=api.token,viewer=owner??api.viewerId,current=()=>isCurrent()&&api.token===token,next:Record<string,string>={};
 const verified=new Map<string,string>();
 const coverPairs:[string,string][]=[];
 const own=records.filter(record=>record.owner_id===owner).map(record=>record.id),others=records.filter(record=>record.owner_id!==owner).map(record=>record.id);
 for(const [table,ids] of [['photos',own],['public_photos',others]] as const)for(let index=0;index<ids.length;index+=40){
  if(!current())return;
  const photos=await api.listPages(`/rest/v1/${table}?select=id,travel_record_id&is_cover=eq.true&travel_record_id=in.(${ids.slice(index,index+40).join(',')})&order=id.asc`);
  for(const photo of photos)if(photo?.travel_record_id&&photo?.id)coverPairs.push([photo.travel_record_id,photo.id]);
  for(let index=0;index<photos.length;index+=4){
   if(!current())return;
   await Promise.all(photos.slice(index,index+4).map(async(photo:any)=>{
    let url:string|undefined=peekCachedPhoto(viewer,photo.id,'thumbnail');
    if(!url){
     try{
      url=await api.photoUrl(photo.id);
      if(url)void cachePhotoFromUrl(viewer,photo.id,'thumbnail',url);
     }catch(error){if(temporaryReadFailure(error))url=previous?.get(photo.id);}
    }
    if(url&&current()){next[photo.travel_record_id]=url;verified.set(photo.id,url);}
   }));
  }
 }
 if(!current())return;
 saveCoverSnapshot(viewer,coverPairs);
 if(previous){previous.clear();for(const [id,url] of verified)previous.set(id,url);}
 return next;
}
