import {unpackFeature} from './packedMapData';
import type {Region} from './regions';
import world from './data/maps/packed/outline-world.json';
import provinces from './data/maps/packed/osm-provinces.json';

export const worldLand=world.features.map(unpackFeature) as unknown as (Region & {bbox:number[]})[];
export const osmProvinces=provinces.map(unpackFeature) as Region[];
