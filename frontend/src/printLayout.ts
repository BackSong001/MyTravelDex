// 같은 높이에서 원본 비율로 나란히 놓고, 다음 사진이 목표 높이에 더 가까워질 때만 행에 담는다.
export function photoRows<T>(photos:readonly T[],ratioOf:(photo:T)=>number,width:number,goal:number,gap:number,frame:number,single:boolean){
 const rows:{photo:T;width:number;ratio:number}[][]=[];
 for(let i=0;i<photos.length;){
  const ratios=[ratioOf(photos[i])];
  let sum=ratios[0],height=(width-frame)/sum;
  while(!single&&height>goal&&i+ratios.length<photos.length){
   const next=ratioOf(photos[i+ratios.length]);
   const count=ratios.length+1;
   const h=(width-count*frame-(count-1)*gap)/(sum+next);
   if(h<=0||Math.abs(h-goal)>Math.abs(height-goal))break;
   ratios.push(next);sum+=next;height=h;
  }
  if(single)height=Math.min(height,width*1.6);
  else if(i+ratios.length===photos.length||ratios.length===1)height=Math.min(height,goal);
  rows.push(ratios.map((ratio,j)=>({photo:photos[i+j],width:ratio*height+frame,ratio})));
  i+=ratios.length;
 }
 return rows;
}
