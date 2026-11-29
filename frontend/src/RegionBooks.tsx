import React,{useEffect,useMemo,useRef,useState} from 'react';
import {View,useWindowDimensions} from 'react-native';
import Text from './FontText';
import Pressable from './Feedback';
import {Action,IconAction,Notice} from './SocialUI';
import {PaperSkeleton} from './AlbumPage';
import type {TravelApi} from './api';
import {PrintReader,PrintRow,usePrintLayout,usePrints,type PrintSource,type PrintPosition} from './PhotoWall';
import {EncyclopediaCover} from './EncyclopediaCover';
import {useThemeColors} from './ThemeContext';
import {msg,t} from './translate';
import {journalRegion} from './journalRecords';
import {provinceLabels} from './provinces';
import type {JournalOperation} from './bulkJournal';

export type BookPosition={region:string;print?:PrintPosition|null};
type Props={
 api:TravelApi;
 records:any[];covers:Record<string,string>;owner?:string;loading:boolean;restricted:boolean;
 position:BookPosition|null;onPosition:(next:BookPosition|null)=>void;onOpen:(record:any)=>void;
 onBulk:(ids:string[],op:JournalOperation)=>Promise<{done:string[];failed:string[]}>;
};

export default function RegionBooks({api,records,covers,owner,loading,restricted,position,onPosition,onOpen,onBulk}:Props){
 const c=useThemeColors(),{width,fontScale}=useWindowDimensions();
 const [all,showAll]=useState(false),[manage,setManage]=useState(false);
 const groups=useMemo(()=>{
  const map=new Map<string,any[]>();
  for(const r of records){const name=journalRegion(r);if(!map.has(name))map.set(name,[]);map.get(name)!.push(r);}
  return map;
 },[records]);
 const region=position?.region,items=region?groups.get(region)??[]:[];
 const allRegions=Array.from(new Set([...groups.keys(),...Object.values(provinceLabels).map(p=>p.name)]));
 const names=!restricted&&(all||!groups.size)?allRegions:Array.from(groups.keys());
 const cols=width<=340||fontScale>=1.5?1:width>=900?4:width>=600?3:2;
 const heading={fontSize:24,lineHeight:32,fontWeight:'700' as const,color:c.ink};
 if(!region)return <View style={{gap:12,paddingVertical:14}}>
  <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8,flexWrap:'wrap'}}>
   <Text accessibilityRole="header" style={heading}>{t('지역 책장')}</Text>
   {!restricted&&groups.size>0&&groups.size<allRegions.length&&<Action label={all?t('기록 있는 지역만 보기'):t('모든 지역 보기')} onPress={()=>showAll(!all)}/>}
  </View>
  {loading&&!records.length?<PaperSkeleton label={t('여행 기록 불러오는 중')} photo/>:Array.from({length:Math.ceil(names.length/cols)},(_,row)=><View key={row} style={{flexDirection:'row',alignItems:'flex-end',gap:20,paddingHorizontal:4,paddingVertical:8}}>
   {names.slice(row*cols,row*cols+cols).map(name=>{
    const entries=groups.get(name)??[];
    return <Pressable key={name} accessibilityRole="button" accessibilityLabel={msg`${name} 사진첩 열기`} onPress={()=>{setManage(false);onPosition({region:name});}}
     style={{flex:1,maxWidth:`${100/cols}%`,justifyContent:'flex-end'}}>
     <EncyclopediaCover empty={!entries.length} title={name} caption={msg`여행 ${entries.length}개`} photo={covers[entries[0]?.id]}/>
    </Pressable>;
   })}
  </View>)}
 </View>;
 return <View style={{gap:12,paddingTop:12}}>
  <View style={{flexDirection:'row',flexWrap:'wrap',alignItems:'center',justifyContent:'space-between',gap:6}}>
   <IconAction icon="back" label={t('책장으로')} onPress={()=>{setManage(false);onPosition(null);}}/>
   <Text accessibilityRole="header" accessibilityLabel={msg`${region} 사진첩`} style={[heading,{flex:1}]}>{region}</Text>
   {owner&&(manage||items.some(r=>r.owner_id===owner&&r.status==='complete'))&&<Action label={manage?t('관리 닫기'):t('사진첩 관리')} selected={manage} onPress={()=>setManage(!manage)}/>}
  </View>

  {manage?<BookManagement key={region} items={items.filter(r=>r.owner_id===owner&&r.status==='complete')} onBulk={onBulk}/>:
   items.length?<RegionalPrints key={region} api={api} owner={owner} records={items} position={position?.print??null} onChange={print=>onPosition({region,print})} onOpen={onOpen}/>:
   loading?<PaperSkeleton label={t('여행 기록 불러오는 중')}/>:<Text style={{color:c.muted,paddingVertical:24}}>{t('이 지역에는 아직 여행 기록이 없어요.')}</Text>}
 </View>;
}

function RegionalPrints({api,owner,records,position,onChange,onOpen}:{api:TravelApi;owner?:string;records:any[];position:PrintPosition|null;onChange:(p:PrintPosition|null)=>void;onOpen:(r:any)=>void}){
 const source=useRef<PrintSource|undefined>(undefined);
 const {prints,error,retry,loading}=usePrints(api,records,owner),{rows,cols}=usePrintLayout(prints);
 return <View>
  {loading&&<PaperSkeleton label={t('사진 불러오는 중')} photo/>}
  {error&&<Notice message={error} retry={retry}/>}
  {rows.map(items=><PrintRow key={items[0].id} items={items} api={api} cols={cols} onOpen={(pos,image)=>{source.current=image;onChange(pos);}}/>)}
  {position&&<PrintReader source={source.current} api={api} prints={prints} position={position} onChange={onChange} onDetail={onOpen}/>}
 </View>;
}

function BookManagement({items,onBulk}:{items:any[];onBulk:Props['onBulk']}){
 const c=useThemeColors(),live=useRef(true),locked=useRef(false);
 const [selected,select]=useState<string[]>([]),[pending,confirm]=useState<JournalOperation|null>(null),[working,work]=useState(false),[message,report]=useState('');
 useEffect(()=>{live.current=true;return()=>{live.current=false;};},[]);
 const targets=items.filter(r=>selected.includes(r.id));
 async function run(){
  if(!pending||locked.current||!targets.length)return;
  locked.current=true;work(true);
  try{
   const {done,failed}=await onBulk(targets.map(r=>r.id),pending);
   if(!live.current)return;
   select(failed);confirm(null);report(failed.length?msg`${done.length}개 완료 · ${failed.length}개를 다시 시도해 주세요.`:msg`${done.length}개 완료`);
  }catch{if(live.current)report(t('처리 결과를 확인하지 못했어요. 다시 시도해 주세요.'));}
  finally{locked.current=false;if(live.current)work(false);}
 }
 return <View style={{gap:8,padding:12,borderWidth:1,borderColor:c.line,borderRadius:8}}>
  {items.map(r=><Pressable disabled={!!pending||working} key={r.id} accessibilityRole="checkbox" aria-checked={selected.includes(r.id)} accessibilityState={{checked:selected.includes(r.id)}} accessibilityLabel={r.title||t('제목 없는 여행')}
   onPress={()=>{select(ids=>ids.includes(r.id)?ids.filter(id=>id!==r.id):[...ids,r.id]);report('');}}
   style={{flexDirection:'row',alignItems:'center',gap:12,borderBottomWidth:1,borderColor:c.line}}>
   <Text style={{fontSize:20,color:c.ink}}>{selected.includes(r.id)?'☑':'□'}</Text><Text style={{flex:1,color:c.ink}}>{r.title||t('제목 없는 여행')}</Text>
  </Pressable>)}
  {pending?<><Text accessibilityRole="header" style={{fontSize:17,fontWeight:'700',color:c.ink}}>{pending==='delete'?msg`선택한 여행 ${targets.length}개를 삭제할까요?`:msg`선택한 여행 ${targets.length}개를 비공개로 바꿀까요?`}</Text>
   <Text style={{color:c.muted}}>{targets.map(r=>r.title||t('제목 없는 여행')).join(' · ')}</Text>
   {pending==='delete'&&<Text style={{color:c.error}}>{t('삭제한 여행과 사진은 복구할 수 없어요.')}</Text>}
   <Action label={pending==='delete'?t('삭제 확인'):t('비공개 확인')} primary disabled={working||!targets.length} onPress={()=>void run()}/><Action label={t('취소')} disabled={working} onPress={()=>confirm(null)}/>
   </>:<View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}><Action label={t('선택 비공개')} disabled={!targets.length} onPress={()=>confirm('private')}/><Action label={t('선택 삭제')} disabled={!targets.length} onPress={()=>confirm('delete')}/></View>}
  {!!message&&<Text accessibilityLiveRegion="polite" style={{color:c.ink}}>{message}</Text>}
 </View>;
}
