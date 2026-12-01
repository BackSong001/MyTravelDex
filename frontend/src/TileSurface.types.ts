import type {StyleSpecification,FilterSpecification} from 'maplibre-gl';
export type TileCamera={center:[number,number];zoom:number};
export type CameraPaint=(camera:TileCamera,paint:()=>void)=>void;
export type TileSurfaceProps={primary?:boolean;style:StyleSpecification;labelsVisible?:boolean;filters?:Record<string,FilterSpecification>;camera:TileCamera;motionCamera?:{current:CameraPaint|null};onFailure:()=>void;onReady?:()=>void;onWorldCoverage?:(covered:boolean)=>void};
