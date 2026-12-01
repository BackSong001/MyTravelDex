export const stampSortLabels = {
  zone: '권역별', name: '가나다순', admin: '행정구역별', rate: '수집률 높은 순', recent: '최근 획득순',
};
export type StampSort = keyof typeof stampSortLabels;
export function validStampSort(value: string | null, collected: boolean): StampSort {
  return value && Object.prototype.hasOwnProperty.call(stampSortLabels, value) && (collected || value !== 'recent')
    ? value as StampSort : 'zone';
}

export const stampZones = [
  {name:'수도권', ids:['KR-41','KR-11','KR-28']},
  {name:'강원권', ids:['KR-42']},
  {name:'충청권', ids:['KR-30','KR-50','KR-44','KR-43']},
  {name:'전라권', ids:['KR-29','KR-46','KR-45']},
  {name:'경상권', ids:['KR-48','KR-47','KR-27','KR-26','KR-31']},
  {name:'제주권', ids:['KR-49']},
];
