import type {StyleSpecification,FilterSpecification} from 'maplibre-gl';
export type TileCamera={center:[number,number];zoom:number};
export type TileSurfaceProps={primary?:boolean;style:StyleSpecification;labelsVisible?:boolean;filters?:Record<string,FilterSpecification>;camera:TileCamera;onFailure:()=>void;onReady?:()=>void};
