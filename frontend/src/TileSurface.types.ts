import type {StyleSpecification,FilterSpecification} from 'maplibre-gl';
export type TileCamera={center:[number,number];zoom:number};
export type CameraPaint=(camera:TileCamera,paint:()=>void)=>void;
export type CameraFly=(camera:TileCamera,duration:number)=>boolean;
export type NativeMapAnnotation=
 | {kind:'photo';id:string;lngLat:[number,number];uri?:string;color:string;thick:boolean;count:number;land:string;badgeBg:string;testID:string}
 | {kind:'event';id:string;lngLat:[number,number];uri?:string;count:number;testID:string}
 | {kind:'label';id:string;lngLat:[number,number];text:string;fontSize:number;lineHeight:number;testID:string}
 | {kind:'dest';id:string;lngLat:[number,number];label:string;color:string;ink:string;sheet:string;testID:string};
export type TileSurfaceProps={primary?:boolean;active?:boolean;style:StyleSpecification;labelsVisible?:boolean;filters?:Record<string,FilterSpecification>;camera:TileCamera;motionCamera?:{current:CameraPaint|null};cameraFly?:{current:CameraFly|null};annotations?:readonly NativeMapAnnotation[];revealSeq?:number;onFailure:()=>void;onReady?:()=>void;onWorldCoverage?:(covered:boolean)=>void};
