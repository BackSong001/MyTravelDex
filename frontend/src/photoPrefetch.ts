import {Image,Platform} from 'react-native';
import type {TravelApi} from './api';
import {cachePhotoFromUrl,peekCachedPhoto} from './photoDiskCache';

const LOADED_LIMIT=500;
const loadedUrls=new Set<string>();
const inflightPrefetch=new Map<string,Promise<void>>();

export function markPhotoLoaded(url?:string|null){
  if(!url)return;
  loadedUrls.delete(url);
  loadedUrls.add(url);
  while(loadedUrls.size>LOADED_LIMIT){
    const oldest=loadedUrls.values().next().value;
    if(oldest!==undefined)loadedUrls.delete(oldest);
    else break;
  }
}

export function isPhotoLoaded(url?:string|null):boolean{
  return !!url&&loadedUrls.has(url);
}

function decodeImage(url:string):Promise<void>{
  if(loadedUrls.has(url))return Promise.resolve();
  const existing=inflightPrefetch.get(url);
  if(existing)return existing;
  const work=(Platform.OS==='web'
    ? new Promise<void>(resolve=>{
        if(typeof window==='undefined'||typeof window.Image==='undefined'){resolve();return;}
        const img=new window.Image();
        img.decoding='async';
        img.onload=()=>{
          const finish=()=>{markPhotoLoaded(url);resolve();};
          if(typeof img.decode==='function')img.decode().then(finish,finish);
          else finish();
        };
        img.onerror=()=>resolve();
        img.src=url;
      })
    : Image.prefetch(url).then(ok=>{if(ok)markPhotoLoaded(url);},()=>{})
  ).finally(()=>{
    if(inflightPrefetch.get(url)===work)inflightPrefetch.delete(url);
  });
  inflightPrefetch.set(url,work);
  return work;
}

export async function prefetchPhoto(api:TravelApi,id:string,variant:'thumbnail'|'original'='thumbnail'):Promise<void>{
  if(!id)return;
  try{
    if(Platform.OS!=='web'){
      const cached=peekCachedPhoto(api.viewerId,id,variant);
      if(cached){markPhotoLoaded(cached);return;}
      const url=await api.photoUrl(id,variant);
      const saved=await cachePhotoFromUrl(api.viewerId,id,variant,url);
      if(saved){markPhotoLoaded(saved);return;}
      await decodeImage(url);
      return;
    }
    const url=await api.photoUrl(id,variant);
    await decodeImage(url);
  }catch{
    // 백그라운드 프리로드 실패는 조용히 무시하고 실제 표시 시점에 재시도한다.
  }
}

export function prefetchRecordPhotos(
  api:TravelApi,
  photos:readonly {id:string}[],
  currentIndex:number,
  variant:'thumbnail'|'original'='thumbnail',
){
  if(photos.length<=1)return;
  const order:string[]=[];
  const add=(i:number)=>{
    if(i>=0&&i<photos.length&&i!==currentIndex){
      const id=photos[i].id;
      if(id&&!order.includes(id))order.push(id);
    }
  };
  // 다음 장 → 이전 장 → 다다음 장 → 나머지 순으로 최대 8장까지 미리 불러온다.
  add(currentIndex+1);
  add(currentIndex-1);
  add(currentIndex+2);
  add(currentIndex-2);
  for(let i=0;i<photos.length&&order.length<8;i++)add(i);
  for(const id of order)void prefetchPhoto(api,id,variant);
}
