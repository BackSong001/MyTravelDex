import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {GeoJSONVT} from '@maplibre/geojson-vt';
import {fromGeojsonVt} from '@maplibre/vt-pbf';
const frontend=fileURLToPath(new URL('../',import.meta.url));
const bytes=fs.readFileSync(process.argv[2]);
const peaks=fs.readFileSync(path.join(path.dirname(process.argv[2]),'peaks.geojson'));
const labels=fs.readFileSync(path.join(path.dirname(process.argv[2]),'district-labels.geojson'));
const detail=fs.readFileSync(path.join(path.dirname(process.argv[2]),'detail.geojson'));
const options={maxZoom:11,extent:4096,tolerance:1,buffer:64};
const extent=options.extent;
const surface={features:[{type:3,geometry:[[[0,0],[extent,0],[extent,extent],[0,extent],[0,0]]]}]};
const features=JSON.parse(bytes).features;
const indexes={detail:new GeoJSONVT(JSON.parse(detail),options),'district-labels':new GeoJSONVT(JSON.parse(labels),options),peaks:new GeoJSONVT(JSON.parse(peaks),options)};
for(const level of ['province','district']){
 const polygons=features.filter(f=>f.properties.level===level);
 indexes[level]=new GeoJSONVT({type:'FeatureCollection',features:polygons},options);
 if(level==='district'){
  const lines=polygons.map(f=>({...f,geometry:{type:'MultiLineString',coordinates:f.geometry.type==='Polygon'?f.geometry.coordinates:f.geometry.coordinates.flat()}}));
  indexes['district-line']=new GeoJSONVT({type:'FeatureCollection',features:lines},options);
 }
}
const x=(lng,n)=>Math.floor((lng+180)*n/360),y=(lat,n)=>Math.floor((1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)*n/2);
const tiles=new Map();
const hash=createHash('sha256');
for(let z=8;z<=11;z++){
 const n=2**z;
 for(let col=x(124,n);col<=x(132,n);col++){
  for(let row=y(39,n);row<=y(33,n);row++){
   const layers={};
   for(const [name,index] of Object.entries(indexes)){
    if(z>=10||name.startsWith('province'))layers[name]=index.getTile(z,col,row)??{features:[]};
   }
   const filename=`${z}/${col}/${row}.pbf`;
   const data=fromGeojsonVt({...layers,surface},{version:2,extent});
   hash.update(filename).update(data);
   tiles.set(filename,data);
  }
 }
}
const version='osm-'+hash.digest('hex').slice(0,12);
for(const [filename,data] of tiles){
 const target=path.join(frontend,'public/boundary-tiles',version,filename);
 fs.mkdirSync(path.dirname(target),{recursive:true});
 fs.writeFileSync(target,data);
}
fs.writeFileSync(path.join(frontend,'src/data/maps/osm-version.json'),JSON.stringify(version)+'\n');
