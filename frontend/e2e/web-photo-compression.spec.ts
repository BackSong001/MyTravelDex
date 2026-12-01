import {expect,test} from '@playwright/test';
import {compressWebPhoto,photoQuality} from '../src/compressWebPhoto';

for (const type of ['image/jpeg','image/png']) {
  test(`save a 3000×4000 ${type} after its preview URL is released`, async ({page}) => {
    const compress = await page.evaluateHandle(`(${compressWebPhoto.toString()})`);
    const result = await page.evaluate(async (encode) => {
      const source = document.createElement('canvas');
      source.width = 3000;
      source.height = 4000;
      source.getContext('2d')!.fillRect(0,0,3000,4000);
      const blob = await new Promise<Blob | null>(resolve => source.toBlob(resolve,encode.type));
      const file = new File([blob!],'fixture',{type:encode.type});
      source.width = source.height = 0;
      const uri = URL.createObjectURL(file);
      URL.revokeObjectURL(uri);
      const asset = {uri,file,width:3000,height:4000};
      const results = [];
      for (const [edge,limit] of [[1080,5242880],[512,524288]]) {
        const image = await (encode.compress as typeof compressWebPhoto)(asset,edge,limit,'webp',encode.quality);
        results.push([image.width,image.height,image.bytes.byteLength <= limit,
          new TextDecoder().decode(image.bytes.slice(8,12))]);
      }
      return results;
    }, {compress,type,quality:photoQuality});
    expect(result).toEqual([[1080,1440,true,'WEBP'],[384,512,true,'WEBP']]);
  });
}

test('a real travel photo retains more detail than the former encoding while shrinking the input',async({page})=>{
  const {readFileSync}=await import('node:fs');
  const jpeg=readFileSync('frontend/e2e/fixtures/jeonju.jpg');
  const compress=await page.evaluateHandle(`(${compressWebPhoto.toString()})`);
  const metrics=await page.evaluate(async({compress,uri,quality})=>{
    const file=new File([await (await fetch(uri)).blob()],'travel.jpg',{type:'image/jpeg'});
    const bitmap=await createImageBitmap(file);
    const canvas=document.createElement('canvas');
    canvas.width=1080;canvas.height=Math.round(bitmap.height*1080/bitmap.width);
    const ctx=canvas.getContext('2d',{willReadFrequently:true})!;
    ctx.imageSmoothingQuality='high';ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
    const reference=ctx.getImageData(0,0,canvas.width,canvas.height).data;
    bitmap.close();
    const measurements=[];
    for(const q of [.75,quality]){
      const photo=await (compress as typeof compressWebPhoto)({file,uri,width:1280,height:853},1080,5242880,'webp',q);
      const decoded=await createImageBitmap(new Blob([photo.bytes],{type:'image/webp'}));
      ctx.drawImage(decoded,0,0);decoded.close();
      const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;
      let sum=0;
      for(let i=0;i<pixels.length;i++)if(i%4!==3)sum+=(pixels[i]-reference[i])**2;
      measurements.push({bytes:photo.bytes.byteLength,mse:sum/(canvas.width*canvas.height*3)});
    }
    return measurements;
  },{compress,uri:'data:image/jpeg;base64,'+jpeg.toString('base64'),quality:photoQuality});
  console.log('Travel JPEG bytes',jpeg.length,'former and updated WebP',metrics);
  expect(metrics[1].bytes).toBeLessThan(jpeg.length);
  expect(metrics[1].mse).toBeLessThan(metrics[0].mse);
});
