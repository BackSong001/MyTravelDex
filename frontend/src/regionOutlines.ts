import {gunzipSync,strFromU8} from 'fflate';
import type {Region} from './regions';
import {decodeMapBase64,packedBounds} from './packedMapData';

export function outlines(source:{properties:Region['properties'];outline:string;point?:number[];bbox?:number[]}[]){
 return source.map(({outline,bbox,...feature})=>{
  let geometry:Region['geometry']|undefined;
  const result={...feature,type:'Feature' as const,get geometry(){return geometry??=JSON.parse(strFromU8(gunzipSync(decodeMapBase64(outline))));}};
  if(bbox)packedBounds.set(result,bbox);
  return result;
 });
}
export const regions=outlines(require('./data/maps/light/provinces.json')) as Region[];
export const districts=outlines(require('./data/maps/light/districts.json')) as Region[];
export const displayCities=outlines(require('./data/maps/light/cities.json')) as (Region & {properties:Region['properties'] & {members:string[]}})[];
