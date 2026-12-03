import {validStampSort,type StampSort} from './stampZones';
import {useEffect,useSyncExternalStore} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {AppState} from 'react-native';
import {christmasSeason,nextSeasonBoundary,readIconSelection,selectIconTheme,type IconTheme} from './iconThemes';

type Preferences={stampView:'stamps'|'map';language:'ko'|'en';theme:'light'|'dark';stampSort:StampSort;earnedStampSort:StampSort;iconTheme:IconTheme;albumLayout:'album'|'tiles';mapEvents:'on'|'off'};
let current:Preferences & {season:number|null}={season:christmasSeason(Date.now()),stampView:'stamps',language:'ko',theme:'light',iconTheme:'spring',stampSort:'zone',earnedStampSort:'zone',albumLayout:'album',mapEvents:'on'};
const edited=new Set<keyof Preferences>();
const listeners=new Set<()=>void>();
let storedIcon='spring';
let write=Promise.resolve();
function saveIcon(value:string){
 storedIcon=value;
 write=write.then(()=>AsyncStorage.setItem('journal.iconTheme',value)).catch(()=>{});
}
function publish(next:typeof current){current=next;listeners.forEach(fn=>fn());}
function refreshSeason(){
 const now=Date.now(),season=christmasSeason(now);
 const choice=readIconSelection(storedIcon,now);
 if(choice.stored!==storedIcon)saveIcon(choice.stored);
 if(current.season!==season||current.iconTheme!==choice.theme)publish({...current,season,iconTheme:choice.theme});
}
let timer:ReturnType<typeof setTimeout>;
let appState:ReturnType<typeof AppState.addEventListener>;
function schedule(){
 clearTimeout(timer);
 refreshSeason();
 const now=Date.now();
 timer=setTimeout(schedule,Math.min(86400000,nextSeasonBoundary(now)-now));
}
const subscribe=(listener:()=>void)=>{
 listeners.add(listener);
 if(listeners.size===1){
  schedule();
  appState=AppState.addEventListener('change',state=>{if(state==='active')schedule();});
 }
 return ()=>{
  listeners.delete(listener);
  if(!listeners.size){clearTimeout(timer);appState.remove();}
 };
};
let loaded:Promise<void>|undefined;
export function setPreference<K extends Exclude<keyof Preferences,'iconTheme'>>(key:K,value:Preferences[K]){
 edited.add(key);
 publish({...current,[key]:value});
 void AsyncStorage.setItem('journal.'+key,value).catch(()=>{});
}
function load(){
 if(!loaded){
  loaded=AsyncStorage.multiGet(['journal.stampView','journal.language','journal.theme','journal.iconTheme','journal.stampSort','journal.earnedStampSort','journal.albumLayout','journal.mapEvents']).then(entries=>{
   const stored=Object.fromEntries(entries);
   const now=Date.now();
   const choice=readIconSelection(stored['journal.iconTheme'],now);
   storedIcon=choice.stored;
   if(stored['journal.iconTheme'] && stored['journal.iconTheme']!==storedIcon)saveIcon(storedIcon);
   publish({
    mapEvents:edited.has('mapEvents')?current.mapEvents:stored['journal.mapEvents']==='off'?'off':'on',
    stampView:edited.has('stampView')?current.stampView:stored['journal.stampView']==='map'?'map':'stamps',
    language:edited.has('language')?current.language:stored['journal.language']==='en'?'en':'ko',
    stampSort:edited.has('stampSort')?current.stampSort:validStampSort(stored['journal.stampSort'],false),
    earnedStampSort:edited.has('earnedStampSort')?current.earnedStampSort:validStampSort(stored['journal.earnedStampSort'],true),
    theme:edited.has('theme')?current.theme:stored['journal.theme']==='dark'?'dark':'light',
    iconTheme:choice.theme,season:christmasSeason(now),
    albumLayout:edited.has('albumLayout')?current.albumLayout:stored['journal.albumLayout']==='tiles'?'tiles':'album'});
  }).catch(()=>{});
 }
 return loaded;
}
export async function chooseIconTheme(theme:IconTheme){
 await load();
 const now=Date.now();
 const choice=selectIconTheme(storedIcon,theme,now);
 if(storedIcon!==choice.stored)saveIcon(choice.stored);
 publish({...current,iconTheme:choice.theme,season:christmasSeason(now)});
}
export function usePreferences(){
 const values=useSyncExternalStore(subscribe,()=>current,()=>current);
 useEffect(()=>{void load();},[]);
 return values;
}
export const preferences=()=>current;
