export function latestRecords<T extends {id:string;created_at?:string}>(records:T[]):T[]{
 return [...records].sort((a,b)=>(b.created_at??'').localeCompare(a.created_at??'')||a.id.localeCompare(b.id));
}
export const photoClusterDistance=64;

export function clusterPhotos<T extends {id:string;created_at?:string;x:number;y:number}>(records:T[],distance=photoClusterDistance,partition?:(record:T)=>string){
 const groups:{x:number;y:number;records:T[]}[]=[];
 for(const record of latestRecords(records)){
  const group=groups.find(g=>(!partition||partition(g.records[0])===partition(record))&&Math.hypot(g.x-record.x,g.y-record.y)<distance);
  if(group)group.records.push(record);else groups.push({x:record.x,y:record.y,records:[record]});
 }
 return groups;
}

// 같은 위치의 서로 다른 여행자도 직접 누를 수 있도록 실제 지점 주위에 마커를 펼친다.
export function separateOwnerPins<T extends {x:number;y:number;records:{owner_id:string}[]}>(groups:T[],width:number,height:number){
 const placed:{x:number;y:number;owner:string}[]=[];
 return groups.flatMap(group=>{
  const owners=new Map<string,T['records']>();
  for(const record of group.records){
   const items=owners.get(record.owner_id);
   if(items)items.push(record);else owners.set(record.owner_id,[record]);
  }
  return [...owners].map(([owner,records])=>{
   const {x,y}=group;
   let px=x,py=y;
   const collides=()=>placed.some(p=>p.owner!==owner&&Math.abs(p.x-px)<55&&Math.abs(p.y-py)<55);
   if(collides()){
    search:for(let ring=1;ring<=3;ring++)for(let row=-ring;row<=ring;row++)for(let col=-ring;col<=ring;col++){
     if(Math.max(Math.abs(row),Math.abs(col))!==ring)continue;
     px=Math.max(27,Math.min(width-27,x+col*58));py=Math.max(27,Math.min(height-27,y+row*58));
     if(!collides())break search;
    }
   }
   placed.push({x:px,y:py,owner});
   return {...group,records,x:px,y:py,anchorX:x,anchorY:y};
  });
 });
}
