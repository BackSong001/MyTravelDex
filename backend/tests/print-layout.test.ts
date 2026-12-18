import {describe,expect,it} from 'vitest';
import {photoRows} from '../../frontend/src/printLayout';

describe('responsive album prints',()=>{
 it('keeps image order and natural proportions when the available width changes',()=>{
  const photos=[4/3,3/4,1,1.55,4/3,1.5,3/4];
  for(const width of [354,978]){
   const gap=width===354?12:22,frame=width===354?12:18,goal=width===354?146:190;
   const rows=photoRows(photos,r=>r,width,goal,gap,frame,false);
   expect(rows.flat().map(cell=>cell.photo)).toEqual(photos);
   for(const row of rows){
    const height=(row[0].width-frame)/row[0].ratio;
    row.forEach(cell=>expect((cell.width-frame)/cell.ratio).toBeCloseTo(height));
    expect(row.reduce((sum,p)=>sum+p.width,0)+(row.length-1)*gap).toBeLessThanOrEqual(width+.01);
   }
   const last=rows.at(-1)![0];
   expect((last.width-frame)/last.ratio).toBeLessThanOrEqual(goal+.01);
  }
 });
 it('shows a single readable column for large type without cropping or stretching short albums',()=>{
  const rows=photoRows([2,.6,1],r=>r,288,146,12,12,true);
  expect(rows.map(r=>r.length)).toEqual([1,1,1]);
  expect(rows[0][0].width).toBe(288);
  expect(photoRows([1],r=>r,978,190,22,18,false)[0][0].width).toBe(208);
 });
 it('keeps 2-column rows on 360dp mobile feed for default 1.0 and consecutive landscape ratios',()=>{
  const available=324,goal=Math.min(170,Math.round(available*0.42)),gap=12,frame=12;
  const defaultRows=photoRows([1,1,1,1],r=>r,available,goal,gap,frame,false);
  expect(defaultRows.map(r=>r.length)).toEqual([2,2]);
  const landscapeRows=photoRows([1.45,1.45,1.5,1.33],r=>r,available,goal,gap,frame,false);
  expect(landscapeRows.map(r=>r.length)).toEqual([2,2]);
 });
});
