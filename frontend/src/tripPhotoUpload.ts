import {ApiError,type TravelApi} from './api';
import {compressPhoto,cacheDraftPhoto,cleanupPickedPhotos} from './photos';
import type {ImagePickerAsset} from 'expo-image-picker';

type Guard=<T>(stage:string,action:()=>Promise<T>)=>Promise<T>;

export async function readDraftPhoto(api:TravelApi,record:string,id:string){
 const data=await api.request('/functions/v1/photo-url','POST',{draft_id:record,photo_id:id,variant:'original'});
 return cacheDraftPhoto(new URL(data.signed_url,api.url).href);
}

export async function uploadTripPhoto(api:TravelApi,guard:Guard,owner:string,record:string,id:string,asset:ImagePickerAsset,storedOriginal=false){
 let objects:Record<string,number>={};
 let oldServer=false,provider:'supabase'|'r2'='supabase';
 let format:'webp'|'jpeg'|'legacy'='webp';
 try{
  const args={record_id:record,photo_id:id};
  try{
   const plan=await guard('photo.state',()=>api.rpc('travel_photo_upload_plan',args));
   if(!['supabase','r2'].includes(plan.provider)||!plan.files)throw new Error('Invalid upload plan');
   provider=plan.provider;objects=plan.files;
  }catch(error){
   if(!(error instanceof ApiError)||error.serverCode!=='PGRST202')throw error;
   objects=await guard('photo.state',()=>api.rpc('travel_photo_upload_state',args));
  }
  if(objects['original.jpg']||objects['thumbnail.jpg'])format=provider==='r2'?'jpeg':'legacy';
 }catch(error){
  if(!(error instanceof ApiError)||error.serverCode!=='PGRST202')throw error;
  oldServer=true;format='jpeg';
 }
 const existing=objects['original.jpg']||objects['original.webp'];
 let restored:ImagePickerAsset|undefined;
 try{
  if(existing&&!storedOriginal)await guard('photo.restore',async()=>{restored=await readDraftPhoto(api,record,id);});
  const source=restored??asset;
  async function encode(codec:typeof format){
   const main=existing?{width:source.width,height:source.height,bytes:new ArrayBuffer(0)}:
    await guard('compress.original',()=>compressPhoto(source,codec==='legacy'?2048:1080,5242880,codec));
   const thumb=objects['thumbnail.jpg']||objects['thumbnail.webp']?null:
    await guard('compress.thumbnail',()=>compressPhoto(source,512,524288,codec));
   return {main,thumb};
  }
  let pair;
  try{pair=await encode(format);}catch(error){
   if(format!=='webp'||(error as Error).message!=='WEBP_UNSUPPORTED'||Object.keys(objects).length)throw error;
   format='jpeg';pair=await encode(format);
  }
 const ext=format==='webp'?'webp':'jpg',mime=format==='webp'?'image/webp':'image/jpeg';
 const root=owner+'/'+record+'/'+id+'/';
 for(const [name,photo] of [['original',pair.main],['thumbnail',pair.thumb]] as const){
  const file=name+'.'+ext;
  if(objects[file]||!photo)continue;
  const path=provider==='r2'?'/functions/v1/photo-upload?'+new URLSearchParams({record,photo:id,file:name+'.r2.'+ext}):
   '/storage/v1/object/travel-photos/'+root+file;
  const write=(bytes:ArrayBuffer)=>guard('upload.'+name,()=>api.request(path,'POST',bytes,mime));
  try{await write(photo.bytes);}
  catch(error){
   // 구버전에서 예약만 마친 R2 경로는 최초 바이트의 해시로만 재개할 수 있다.
   if(provider==='r2'&&error instanceof ApiError&&error.status===409&&error.message==='Upload reservation failed'){
    const original=name==='original';
    const prior=await guard('compress.'+name,()=>compressPhoto(source,original?1080:512,original?5242880:524288,format,.75));
    await write(prior.bytes);
    if(original)pair.main=prior;
   }else if(!oldServer||!(error instanceof ApiError)||error.serverCode!=='KeyAlreadyExists')throw error;
  }
 }
 const suffix=(provider==='r2'?'.r2.':'.')+ext;
 return {original_path:root+'original'+suffix,thumbnail_path:root+'thumbnail'+suffix,mime_type:mime,
  width:pair.main.width,height:pair.main.height,file_size_bytes:objects['original.'+ext]??pair.main.bytes.byteLength};
 }finally{if(restored)cleanupPickedPhotos([restored]);}
}

export function matchingTripPhoto(photo:any,owner:string,record:string,id:string){
 const root=owner+'/'+record+'/'+id+'/';
 return photo?.id===id&&photo.owner_id===owner&&photo.travel_record_id===record&&(
   ['webp','r2.webp','r2.jpg'].some(ext=>photo.original_path===root+'original.'+ext&&photo.thumbnail_path===root+'thumbnail.'+ext)||
   ([root+'original.jpg',root+'original.png'].includes(photo.original_path)&&photo.thumbnail_path===root+'thumbnail.jpg'));
}

export async function registerTripPhoto(api:TravelApi,guard:Guard,owner:string,record:string,p:{id:string;asset:ImagePickerAsset;storedOriginal?:boolean;captured_date:string|null;captured_at:string|null;latitude:number|null;longitude:number|null},order:number){
 const encoded=await uploadTripPhoto(api,guard,owner,record,p.id,p.asset,p.storedOriginal);
 try{
   await guard('photo.register',()=>api.request('/rest/v1/photos','POST',{id:p.id,owner_id:owner,travel_record_id:record,...encoded,
     display_order:order,captured_date:p.captured_date,captured_at:p.captured_at,exif_latitude:p.latitude,exif_longitude:p.longitude}));
 }catch(e){
   if(!(e instanceof ApiError)||e.serverCode!=='23505')throw e;
   const rows=await guard('photo.verify',()=>api.request('/rest/v1/photos?id=eq.'+p.id+'&select=id,owner_id,travel_record_id,original_path,thumbnail_path'));
   if(!matchingTripPhoto(rows[0],owner,record,p.id))throw e;
 }
}
