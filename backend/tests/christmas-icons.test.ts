import {describe,expect,it} from 'vitest';
import {christmasSeason,selectIconTheme,readIconSelection} from '../../frontend/src/iconThemes';

const before=Date.parse('2026-11-30T23:59:00+09:00');
const start=Date.parse('2026-12-01T00:00:00+09:00');
const last=Date.parse('2026-12-31T23:59:00+09:00');
const end=Date.parse('2027-01-01T00:00:00+09:00');
describe('TC-ICON-THEME-002',()=>{
 it('기기의 시간대와 무관하게 한국 12월에만 선택할 수 있다',()=>{
  expect([before,start,last,end].map(christmasSeason)).toEqual([null,2026,2026,null]);
  for(const now of [before,start,last,end]){
   expect(readIconSelection('ocean',now).theme).toBe('ocean');
   expect(selectIconTheme('ocean','christmas',now).theme).toBe(christmasSeason(now)?'christmas':'ocean');
  }
 });
 it('중복 선택과 재실행 후에도 원래 테마를 기억하고 다음 시즌으로 이월하지 않는다',()=>{
  const picked=selectIconTheme('ocean','christmas',start);
  expect(selectIconTheme(picked.stored,'christmas',last)).toEqual(picked);
  expect(readIconSelection(picked.stored,last)).toEqual(picked);
  for(const now of [end,Date.parse('2027-12-06T00:00:00+09:00')]){
   expect(readIconSelection(picked.stored,now)).toEqual({theme:'ocean',stored:'ocean'});
  }
  expect(readIconSelection(selectIconTheme(picked.stored,'picnic',last).stored,end).theme).toBe('picnic');
  const nextDecember=Date.parse('2027-12-01T00:00:00+09:00');
  const nextPick=selectIconTheme(picked.stored,'christmas',nextDecember);
  expect(JSON.parse(nextPick.stored)).toEqual({theme:'christmas',year:2027,previous:'ocean'});
 });
 it('복원값이 누락되거나 유효하지 않으면 봄날 산책으로 돌아간다',()=>{
  for(const previous of [undefined,'christmas','unknown']){
   expect(readIconSelection(JSON.stringify({theme:'christmas',year:2026,previous}),end).theme).toBe('spring');
  }
 });
});
