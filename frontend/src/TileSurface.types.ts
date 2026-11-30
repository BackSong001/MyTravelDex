import type {StyleSpecification,FilterSpecification,LayerSpecification} from 'maplibre-gl';
export type TileCamera={center:[number,number];zoom:number};
export type TileSurfaceProps={primary?:boolean;style:StyleSpecification;labelsVisible?:boolean;regionalDetail?:boolean;filters?:Record<string,FilterSpecification>;camera:TileCamera;onFailure:()=>void;onReady?:()=>void};
type Display=Pick<TileSurfaceProps,'labelsVisible'|'regionalDetail'>;

export function layerVisibility(layer:LayerSpecification,display:Display){
 const regional='source' in layer&&layer.source==='regional';
 if(regional&&!display.regionalDetail)return 'none';
 if(layer.type==='symbol')return display.labelsVisible===false?'none':'visible';
 if(regional)return 'visible';
}

export function atlasStyle(style:StyleSpecification,display:Display):StyleSpecification{
 return {...style,layers:style.layers.map(layer=>{
  const visibility=layerVisibility(layer,display);
  return visibility?{...layer,layout:{...layer.layout,visibility}}:layer;
 })};
}
