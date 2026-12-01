import {validStampSort,type StampSort} from './stampZones';
import {useEffect,useSyncExternalStore} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

import {isIconTheme,type IconTheme} from './iconThemes';

type Preferences={stampView:'stamps'|'map';language:'ko'|'en';theme:'light'|'dark';stampSort:StampSort;earnedStampSort:StampSort;iconTheme:IconTheme;albumLayout:'album'|'tiles';mapEvents:'on'|'off'};
let current:Preferences={stampView:'stamps',language:'ko',theme:'light',iconTheme:'spring',stampSort:'zone',earnedStampSort:'zone',albumLayout:'album',mapEvents:'on'};
const edited=new Set<keyof Preferences>();
const listeners=new Set<()=>void>();
const subscribe=(listener:()=>void)=>{listeners.add(listener);return()=>{listeners.delete(listener);};};
let loaded:Promise<void>|undefined;
function publish(next:Preferences){current=next;listeners.forEach(fn=>fn());}
export function setPreference<K extends keyof Preferences>(key:K,value:Preferences[K]){
 edited.add(key);
 publish({...current,[key]:value});
 void AsyncStorage.setItem('journal.'+key,value).catch(()=>{});
}
export function usePreferences(){
 const values=useSyncExternalStore(subscribe,()=>current,()=>current);
 useEffect(()=>{if(!loaded){
 loaded=AsyncStorage.multiGet(['journal.stampView','journal.language','journal.theme','journal.iconTheme','journal.stampSort','journal.earnedStampSort','journal.albumLayout','journal.mapEvents']).then(entries=>{
 const stored=Object.fromEntries(entries);
 publish({mapEvents:edited.has('mapEvents')?current.mapEvents:stored['journal.mapEvents']==='off'?'off':'on',
 stampView:edited.has('stampView')?current.stampView:stored['journal.stampView']==='map'?'map':'stamps',
 language:edited.has('language')?current.language:stored['journal.language']==='en'?'en':'ko',
 stampSort:edited.has('stampSort')?current.stampSort:validStampSort(stored['journal.stampSort'],false),
 earnedStampSort:edited.has('earnedStampSort')?current.earnedStampSort:validStampSort(stored['journal.earnedStampSort'],true),
 theme:edited.has('theme')?current.theme:stored['journal.theme']==='dark'?'dark':'light',
 iconTheme:edited.has('iconTheme')?current.iconTheme:isIconTheme(stored['journal.iconTheme'])?stored['journal.iconTheme']:'spring',
 albumLayout:edited.has('albumLayout')?current.albumLayout:stored['journal.albumLayout']==='tiles'?'tiles':'album'});
 }).catch(()=>{});}},[]);
 return values;
}
export const preferences=()=>current;
