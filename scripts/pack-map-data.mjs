// 공식 원본은 보존하고 배포용 좌표만 무손실 압축한다.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
const root=new URL('../frontend/src/data/maps/',import.meta.url);
const coordinateScales={'outline-world':10_000,'osm-provinces':100_000};
const names=['korea-sido','korea-sigungu','gyeonggi-cities','korea-exterior','label-land','legacy-stamp-sido-20260401',...Object.keys(coordinateScales)];
const report={};
mkdirSync(new URL('packed/',root),{recursive:true});
function packGeometry(g,scale){
 const polys=g.type==='Polygon'?[g.coordinates]:g.coordinates;
 const layout=polys.map(p=>p.map(r=>r.length));
 const values=polys.flat(2).flat();
 if(values.length!==layout.flat().reduce((s,n)=>s+n,0)*2)throw Error('Only 2D polygons are supported');
 const bytes=scale?4:8;
 const binary=Buffer.alloc(values.length*bytes);
 if(scale){
  // 원본 소수 좌표를 정확히 복원할 수 있을 때만 같은 링의 정수 차이를 사용한다.
  let offset=0;
  for(const poly of polys)for(const ring of poly){
   const previous=[0,0];
   for(const point of ring)for(let axis=0;axis<2;axis++){
    const integer=Math.round(point[axis]*scale),delta=integer-previous[axis];
    if(integer/scale!==point[axis]||Math.abs(delta)>0x7fffffff)throw Error('Coordinate cannot be packed losslessly');
    binary.writeUInt32LE(((delta<<1)^(delta>>31))>>>0,offset);
    offset+=bytes;
    previous[axis]=integer;
   }
  }
 }else values.forEach((v,i)=>binary.writeDoubleLE(v,i*bytes));
 const shuffled=Buffer.alloc(binary.length);
 for(let b=0;b<bytes;b++)for(let i=0;i<values.length;i++)shuffled[b*values.length+i]=binary[i*bytes+b];
 const bounds=[Infinity,Infinity,-Infinity,-Infinity];
 for(let i=0;i<values.length;i+=2){bounds[0]=Math.min(bounds[0],values[i]);bounds[1]=Math.min(bounds[1],values[i+1]);bounds[2]=Math.max(bounds[2],values[i]);bounds[3]=Math.max(bounds[3],values[i+1]);}
 const compressed=gzipSync(shuffled,{level:9,memLevel:scale?4:8});
 // 운영체제에 따라 달라지는 gzip 헤더를 고정해 기존 자산도 같은 바이트로 재생성한다.
 compressed[9]=scale?255:10;
 return {type:g.type,layout,bounds,...(scale&&{scale}),data:compressed.toString('base64')};
}
for(const name of names){
 const source=readFileSync(new URL(name+'.json',root)),value=JSON.parse(source);
 const pack=f=>({...f,geometry:packGeometry(f.geometry,coordinateScales[name])});
 const packed=Array.isArray(value)?value.map(pack):value.type==='FeatureCollection'?{...value,features:value.features.map(pack)}:pack(value);
 const output=JSON.stringify(packed)+'\n',target=new URL('packed/'+name+'.json',root);
 if(process.argv.includes('--check')){if(readFileSync(target,'utf8')!==output)throw Error('Stale packed data: '+name);}
 else writeFileSync(target,output);
 report[name]={sourceBytes:source.length,packedBytes:Buffer.byteLength(output),sourceSha256:createHash('sha256').update(source).digest('hex')};
}
const output=JSON.stringify(report,null,2)+'\n',target=new URL('packed/manifest.json',root);
if(process.argv.includes('--check')){if(readFileSync(target,'utf8')!==output)throw Error('Stale packed manifest');}else writeFileSync(target,output);
console.log(output);
