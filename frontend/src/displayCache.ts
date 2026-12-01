import metadata from './data/maps/display-metadata.json';
import paths from './data/maps/light/paths.json';
import {gunzipSync,strFromU8} from 'fflate';
import {decodeMapBase64,packedBounds} from './packedMapData';
type Display={bounds:number[][];anchor:{point:[number,number];area:number};geographicBounds?:number[]};
const data=metadata.features as unknown as Record<string,Display>;
const keys=new WeakMap<object,string>(),decoded=new Map<string,string>();
export function registerDisplay(feature:object,key:string){
 keys.set(feature,key);
 const bounds=data[key]?.geographicBounds;
 if(bounds){
  // 경량 윤곽은 build-light-maps.py에서 소수점 6자리로 반올림한다.
  const [west,south,east,north]=bounds;
  packedBounds.set(feature,[Math.floor(west*1e6)/1e6,Math.floor(south*1e6)/1e6,Math.ceil(east*1e6)/1e6,Math.ceil(north*1e6)/1e6]);
 }
}
export function cachedDisplay(feature:object){const key=keys.get(feature);return key?data[key]:undefined;}
export function cachedSvgPath(feature:object){
 const key=keys.get(feature);
 const encoded=key&&(paths as Record<string,string>)[key];
 if(!key||!encoded)return undefined;
 let path=decoded.get(key);
 if(path===undefined){path=strFromU8(gunzipSync(decodeMapBase64(encoded)));decoded.set(key,path);}
 return path;
}
