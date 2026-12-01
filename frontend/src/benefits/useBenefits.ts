import {useEffect,useMemo,useState,useSyncExternalStore} from 'react';
import {AppState,NativeModules,Platform} from 'react-native';
import {parseCatalog,kstTime,type Benefit,type Placement} from './catalog';

export function benefitUrl(path:string){
 if(Platform.OS==='web')return path;
 if(process.env.EXPO_PUBLIC_APP_ENV==='production')return 'https://mytraveldex-app.pages.dev'+path;
 const source=NativeModules.SourceCode;
 const bundle=source?.getConstants?.().scriptURL??source?.scriptURL;
 if(typeof bundle!=='string'||!/^https?:\/\//i.test(bundle))throw Error('Local benefits server unavailable');
 return new URL(path,bundle).href;
}
type CatalogState={items:Benefit[]|null;failed:boolean;loading:boolean};
let state:CatalogState={items:null,failed:false,loading:false};
let lastAttempt=0;
const listeners=new Set<()=>void>();
function publish(next:CatalogState){state=next;for(const notify of listeners)notify();}
function subscribe(fn:()=>void){listeners.add(fn);return()=>{listeners.delete(fn);};}
const snapshot=()=>state;

async function load(force=false){
 if(state.loading||(!force&&Date.now()-lastAttempt<60000))return;
 lastAttempt=Date.now();
 publish({...state,loading:true});
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);
 try{
  const response=await fetch(benefitUrl('/benefits.json'),{credentials:'omit',signal:controller.signal});
  if(!response.ok)throw Error('Catalog unavailable');
  const next=parseCatalog(await response.json());
  publish({items:JSON.stringify(next)===JSON.stringify(state.items)?state.items:next,failed:false,loading:false});
 }catch{publish({...state,failed:true,loading:false});}
 finally{clearTimeout(timer);}
}
const retry=()=>void load(true);
export function useBenefits(enabled:boolean){
 const catalog=useSyncExternalStore(subscribe,snapshot,snapshot);
 const [now,setNow]=useState(Date.now);
 useEffect(()=>{
  if(!enabled)return;
  let timer:ReturnType<typeof setTimeout>;
  function update(){
   clearTimeout(timer);
   if(AppState.currentState==='background'||(Platform.OS==='web'&&document.hidden))return;
   const time=Date.now();setNow(time);void load();
   let next=time+60000;
   for(const b of state.items??[]){
    const edges=[kstTime(b.applyFrom),kstTime(b.travelUntil,true),Date.parse(b.checkedAt)+86400000];
    if(b.applyUntil)edges.push(kstTime(b.applyUntil,true));
    if(b.closedAt)edges.push(Date.parse(b.closedAt));
    for(const edge of edges)if(edge>time)next=Math.min(next,edge);
   }
   timer=setTimeout(update,next-time);
  }
  update();
  const sub=AppState.addEventListener('change',update);
  if(Platform.OS==='web')document.addEventListener('visibilitychange',update);
  return()=>{sub.remove();if(Platform.OS==='web')document.removeEventListener('visibilitychange',update);clearTimeout(timer);};
 },[enabled,catalog.items]);
 return useMemo(()=>({...catalog,now,retry}),[catalog,now]);
}
export async function recordBenefit(id:string,placement:Placement,kind:'click'|'impression'){
 try{
  await fetch(benefitUrl('/api/benefit-events'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,placement,kind}),credentials:'omit',...(Platform.OS==='web'?{keepalive:true,referrerPolicy:'no-referrer' as const}:{})});
 }catch{/* 집계 오류가 공고 열람을 막지 않는다. */}
}
