import {expect,test} from 'vitest';
import {clusterPhotos,latestRecords} from '../../frontend/src/photoMap';
const row=(id:string,date:string,x:number,y:number)=>({id,created_at:date,x,y});
test('registration date selects cover independently of travel date with stable ties',()=>{
 const rows=[row('b','2026-01-02',0,0),row('a','2026-01-02',0,0),row('c','2026-01-01',0,0)];
 expect(latestRecords(rows).map(r=>r.id)).toEqual(['a','b','c']);expect(rows[0].id).toBe('b');
});
test('screen distance clusters all IDs including identical coordinates, then separates on zoom',()=>{
 const rows=[row('a','2026-01-01',10,10),row('b','2026-01-02',20,10),row('c','2026-01-03',200,200)];
 expect(clusterPhotos(rows).map(g=>g.records.map(r=>r.id))).toEqual([['c'],['b','a']]);
 expect(clusterPhotos(rows.map(r=>({...r,x:r.x*10,y:r.y*10})))).toHaveLength(3);
 expect(clusterPhotos([rows[0],{...rows[1],x:10,y:10}])[0].records).toHaveLength(2);
});

import {TravelApi} from '../../frontend/src/api';
test('selected owner is sent to the existing relation-filtered view',async()=>{
 const api=new TravelApi('http://unused','public');let requested='';
 api.listPages=async(path:string)=>{requested=path;return [];};
 await api.following(undefined,undefined,undefined,'friend-a');
 const url=new URL(requested,'http://unused');expect(url.pathname).toBe('/rest/v1/following_travel_records');expect(url.searchParams.get('owner_id')).toBe('eq.friend-a');
});

import {friendPalette,recolorFriend,toggleMapFriend,type FriendColors} from '../../frontend/src/mapFriends';
import {separateOwnerPins} from '../../frontend/src/photoMap';

test('five friends can pick unique colors, disable one and enable another',()=>{
 let colors:FriendColors={};
 for(let n=0;n<6;n++)colors=toggleMapFriend(colors,'user'+n);
 expect(Object.keys(colors)).toHaveLength(5);
 expect(new Set(Object.values(colors)).size).toBe(5);
 expect(recolorFriend(colors,'user0',colors.user1)).toBe(colors);
 colors=recolorFriend(colors,'user0',friendPalette[5][0]);
 expect(colors.user0).toBe(friendPalette[5][0]);
 colors=toggleMapFriend(toggleMapFriend(colors,'user1'),'user5');
 expect(colors.user1).toBeUndefined();expect(colors.user5).toBeTruthy();
});
test('a shared spot retains all six independently hittable owner markers and each true anchor',()=>{
 const records=Array.from({length:6},(_,i)=>({owner_id:String(i),id:String(i)}));
 const pins=separateOwnerPins([{x:110,y:100,records:[...records,records[1]]}],390,640);
 expect(pins).toHaveLength(6);expect(pins[1].records).toHaveLength(2);
 pins.forEach((pin,i)=>{expect([pin.anchorX,pin.anchorY]).toEqual([110,100]);
  expect(pins.slice(0,i).every(p=>Math.abs(pin.x-p.x)>=55||Math.abs(pin.y-p.y)>=55)).toBe(true);
 });
});
