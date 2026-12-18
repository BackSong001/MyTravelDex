export const friendPalette=[
 ['#B54747','산호색'],['#3068AE','파란색'],['#26816D','청록색'],
 ['#8055A0','보라색'],['#A56815','황토색'],['#B4427C','자주색'],
] as const;
export type FriendColors=Record<string,string>;
export const friendLimit=5;
export function toggleMapFriend(colors:FriendColors,id:string,preferred?:string):FriendColors{
 const next={...colors};
 if(next[id]){delete next[id];return next;}
 if(Object.keys(next).length>=friendLimit)return colors;
 const available=friendPalette.filter(([color])=>!Object.values(next).includes(color));
 next[id]=available.find(([color])=>color===preferred)?.[0]??available[0][0];
 return next;
}
export function recolorFriend(colors:FriendColors,id:string,color:string):FriendColors{
 if(!colors[id]||Object.values(colors).includes(color)||!friendPalette.some(([value])=>value===color))return colors;
 return {...colors,[id]:color};
}
export function filterMapRecords<T extends {status?:string;owner_id?:string;visibility?:string}>(
 rows:readonly T[],
 ownerId:string|undefined,
 showMine:boolean,
 mapFriends:FriendColors,
):T[]{
 return rows.filter(r=>r.status==='complete'&&((showMine&&!!ownerId&&r.owner_id===ownerId)||(!!r.owner_id&&!!mapFriends[r.owner_id]&&r.visibility==='public')));
}
