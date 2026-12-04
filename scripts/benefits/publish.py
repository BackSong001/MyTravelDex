"""공식 회차를 공개 카탈로그로 동기화한다. 기본 실행은 검토용 결과만 만든다."""
import argparse
import base64
from copy import deepcopy
from datetime import date, datetime, timedelta, timezone
from functools import lru_cache
import gzip
import io
import json
import math
import os
from pathlib import Path
import re
import shutil
from tempfile import TemporaryDirectory
from urllib.error import HTTPError
from urllib.parse import unquote, urlencode, urljoin, urlsplit
from urllib.request import build_opener, HTTPRedirectHandler, Request
from urllib.robotparser import RobotFileParser

from bs4 import BeautifulSoup
from PIL import Image, ImageOps

from official import (OPEN, CLOSED, PORTAL, clean, host, related_link, official_url,
                      parse_portal, read_schedule, notices, DAY, moment)

ROOT=Path(__file__).resolve().parents[2]
PUBLIC=ROOT/'frontend/public'
KST=timezone(timedelta(hours=9))
AGENT='MyTravelDex/1.0 (+https://travelmybag.com/)'
TOUR='https://apis.data.go.kr/B551011/KorService2/'
IMAGE_URL=re.compile(r'https?://tong\.visitkorea\.or\.kr/cms/resource/[\w./-]+', re.ASCII|re.I)


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self,*args):
        return None


def fetch(url,limit,redirect=False):
    client=build_opener(NoRedirect())
    for _ in range(4):
        try:
            with client.open(Request(url, headers={'User-Agent':AGENT}), timeout=15) as r:
                data=r.read(limit+1)
                if len(data)>limit:raise ValueError('공식 자료 크기 초과')
                return data
        except HTTPError as exc:
            target=urljoin(url,exc.headers.get('Location',''))
            if redirect and exc.code in (301,302,303,307,308) and host(target)==host(url):
                url=official_url(target);continue
            raise OSError('공식 서버 HTTP '+str(exc.code)) from None
    raise OSError('공식 서버 리디렉션 확인 필요')


@lru_cache(maxsize=1)
def districts():
    with (ROOT/'frontend/src/data/maps/light/districts.json').open() as f:
        return {d['properties']['code']:d for d in json.load(f)}


@lru_cache(maxsize=32)
def polygons(code):
    shape=json.loads(gzip.decompress(base64.b64decode(districts()[code]['outline'])))
    return [shape['coordinates']] if shape['type']=='Polygon' else shape['coordinates']


def inside(lng,lat,ring):
    hit=False
    for a,b in zip(ring,ring[1:]):
        if (a[1]>lat)!=(b[1]>lat) and lng < (b[0]-a[0])*(lat-a[1])/(b[1]-a[1])+a[0]:
            hit=not hit
    return hit


def tour_venue(name,code,previous,query,read_photo,photos):
    def norm(s):return re.sub(r'\s+','',s)
    district=districts()[code]['properties']['name']
    matches={}
    for row in query('searchKeyword2',{'keyword':name,'contentTypeId':'12'}):
        if row.get('contenttypeid')!='12' or norm(row.get('title','')) not in (norm(name),norm(district[:-1]+name)):
            continue
        addr=clean(row.get('addr1','')+' '+row.get('addr2',''))
        if district not in addr.split():continue
        x,y=float(row['mapx']),float(row['mapy'])
        if not (math.isfinite(x) and math.isfinite(y)):continue
        if any(inside(x,y,p[0]) and not any(inside(x,y,r) for r in p[1:]) for p in polygons(code)):
            matches[row['contentid']]=(row['title'],addr,x,y)
    if len(matches)!=1:raise ValueError('TourAPI 명소 이름·주소·시군구 경계 일치 여부 확인 필요')
    cid,(title,address,lng,lat)=matches.popitem()
    if not re.fullmatch(r'\d{1,12}',cid):raise ValueError('TourAPI 식별자 오류')
    images=[]
    for im in query('detailImage2',{'contentId':cid,'imageYN':'Y'}):
        src=im.get('originimgurl','')
        if (im.get('contentid')==cid and im.get('cpyrhtDivCd') in ('Type1','Type3') and
                IMAGE_URL.fullmatch(src) and '..' not in src):
            images.append((src.replace('http:','https:',1),im['cpyrhtDivCd']))
    old=previous.get(cid)
    if old:
        file=PUBLIC/old['photo'].lstrip('/')
        if (old['source'],old['license']) not in images or not file.is_file():
            raise ValueError('기존 명소의 사진 원본 또는 이용 조건 변경')
        return {**old,'name':title,'address':address,'longitude':lng,'latitude':lat}
    if not images:raise ValueError('허용된 TourAPI 사진 없음')
    src,license=images[0]
    data=read_photo(src)
    with Image.open(io.BytesIO(data)) as im:
        if im.width*im.height>20_000_000 or im.format!='JPEG':
            raise ValueError('지원하지 않는 원본 이미지')
        im.load()
        if license=='Type1':
            image=ImageOps.exif_transpose(im).convert('RGB');image.thumbnail((1080,1080))
            buf=io.BytesIO();image.save(buf,'WEBP',quality=83);data=buf.getvalue()
    filename=cid+('.webp' if license=='Type1' else '.jpg')
    for path in (photos/filename,PUBLIC/'benefit-photos'/filename):
        if path.exists() and path.read_bytes()!=data:raise ValueError('기존 관광지 사진의 바이트 충돌')
    (photos/filename).write_bytes(data)
    return dict(id=cid,name=title,address=address,longitude=lng,latitude=lat,
                photo='/benefit-photos/'+filename,source=src,license=license)


class Sources:
    def __init__(self,photos):
        self.photos=photos
        self.documents={}

    @lru_cache(maxsize=64)
    def robots(self,origin):
        try:body=fetch(origin+'/robots.txt',256_000,True)
        except OSError as exc:
            if str(exc)=='공식 서버 HTTP 404':return None
            raise
        rules=RobotFileParser();rules.parse(body.decode('utf8','replace').splitlines())
        return rules

    def html(self,url):
        url=official_url(url)
        if url not in self.documents:
            u=urlsplit(url);rules=self.robots('https://'+u.netloc)
            if rules and not rules.can_fetch('MyTravelDex',url):raise ValueError('주관기관 자동 조회 제한')
            self.documents[url]=BeautifulSoup(fetch(url,3_000_000,True),'html.parser',from_encoding='utf-8')
        return self.documents[url]

    def query(self,operation,params):
        key=os.environ.get('KR_TourAPI_KEY','').strip()
        if not key:raise ValueError('TourAPI 키 설정 필요')
        args={'MobileApp':'MyTravelDex','MobileOS':'ETC','_type':'json','numOfRows':100,'pageNo':1,**params}
        data=json.loads(fetch(TOUR+operation+'?'+urlencode({**args,'serviceKey':unquote(key)}),2_000_000))['response']
        if data.get('header',{}).get('resultCode')!='0000':raise ValueError('TourAPI 조회 실패')
        body=data['body'];rows=(body.get('items') or {}).get('item',[])
        if not isinstance(rows,list) or int(body['totalCount'])!=len(rows):raise ValueError('TourAPI 결과 불완전')
        return rows

    def venue(self,name,code,previous):
        return tour_venue(name,code,previous,self.query,lambda url:fetch(url,6_000_000),self.photos)


def web_facts(home, base, item, read, previous):
    agency=related_link(home,base,{'사전신청안내','신청안내','사전신청'})
    # 현재 편집 공고가 신청표와 별도이면 같은 회차의 공고 본문도 확인한다.
    pages=list(dict.fromkeys(u for u in [agency,previous and previous['url'],base] if u))
    for url in pages:
        doc=home if url==base else read(url)
        schedule=read_schedule(doc,item)
        if schedule:return schedule,url
    return None,agency or base


def eligibility(rules):
    result=[]
    for head in rules.select('.item_head'):
        title=clean(head.get_text(' ',strip=True))
        if not re.search(r'(참여대상|지원대상|지원제외)$',title.replace(' ','')):continue
        body=head.find_next_sibling(class_='body')
        if body:
            for line in body.stripped_strings:
                if re.search(r'거주|군민|시민|주소',line):
                    text=clean(line)
                    if text not in result:result.append(text)
    return ' · '.join(result)


def new_campaign(item, home, base, url, dates, source, previous, now):
    district=districts()[item.code]['properties']['name']
    rules_url=related_link(home,base,{'사업안내','사업소개','반값여행소개','참여안내',
                                     item.town+'반값여행','웰·컴'+item.town+'반값여행안내'})
    spots_url=related_link(home,base,{'지정관광지','주요관광지'})
    if not rules_url or not spots_url:raise ValueError('공식 지원 대상·지정 명소 안내 확인 필요')
    rules=source.html(rules_url);spots=source.html(spots_url)
    eligible=eligibility(rules)
    if not eligible or len(eligible)>512 or not re.search('관외|타지역|외지|방문객',eligible):
        raise ValueError('방문객 지원 자격 확인 필요')
    rules_text=clean(rules.get_text(' ',strip=True))
    if not re.search(r'50\s*%\s*(?:를\s*)?(?:환급|지원)|반값.{0,40}환급',rules_text):
        raise ValueError('공식 환급 조건 확인 필요')
    if not item.currency or not item.conditions or len(item.conditions)>512 or len(item.currency)>140:
        raise ValueError('회차의 지역화폐·방문 조건 확인 필요')
    if not re.search(r'관광지|명소',item.conditions) or not re.search(r'방문|인증',item.conditions):
        raise ValueError('지정 관광지 인증 조건 확인 필요')
    if not spots.title or not re.search('지정관광지|주요관광지',re.sub(r'\s+','',spots.title.get_text())):
        raise ValueError('공식 지정 목록의 제목 확인 필요')
    candidates=[]
    for el in spots.select('.spot_list .item .tit'):
        name=clean(' '.join(str(n) for n in el.find_all(string=True) if not n.find_parent(class_='no')))
        if 1<len(name)<=60 and name not in candidates:candidates.append(name)
    for name in candidates[:5]:
        try:venue=source.venue(name,item.code,previous)
        except ValueError:continue
        break
    else:raise ValueError('공식 지정 목록에서 TourAPI 위치·사진 확인 필요')
    return dict(id=f'tour50-{item.code}-{item.start[:4]}-r{item.number}',round=item.number,
                provinceCode=item.code[:2],districtCode=item.code,district=district,issuer=district,
                title=f'{district} 반값여행 {item.number}차',kind='refund',
                summary='여행 뒤 인정 경비의 50% 환급 · '+item.currency,conditions=item.conditions,
                eligibility=eligible,applyFrom=item.application or dates[0],applyUntil=dates[1],
                travelFrom=item.start,travelUntil=item.end,checkedAt=now.isoformat(timespec='seconds'),
                closedAt=None,sponsor=None,url=url,availability='accepting',venues=[venue])


def synchronize(catalog, rounds, source, now):
    result=deepcopy(catalog); review=[]
    previous={v['id']:v for b in catalog for v in b.get('venues',[])}
    keyed={}
    for b in result:
        if 'round' not in b:continue
        key=(b['districtCode'],b['travelFrom'][:4],b['round'])
        if key in keyed:raise ValueError('공개 목록 회차 중복')
        keyed[key]=b
    for item in rounds:
        b=keyed.get(item.key)
        if b and (b.get('sponsor') or (b['closedAt'] and not b.get('sourceClosed'))):continue
        try:
            if item.code not in districts() or districts()[item.code]['properties']['name'] not in (item.town,item.town+'시',item.town+'군',item.town+'구'):
                raise ValueError('공식 시군구 코드·명칭 확인 필요')
            if item.status==CLOSED:
                if b and not b['closedAt']:
                    b.update(closedAt=now.isoformat(timespec='seconds'),sourceClosed=True)
                continue
            if item.status!=OPEN:continue
            base=official_url(item.url)
            if b and host(base)!=host(b['url']):raise ValueError('공고 주관기관 도메인 변경')
            home=source.html(base)
            signal=notices(home,base,item,source.html,now.date())
            if signal and signal[1]=='closed':
                if b and not b['closedAt']:b.update(closedAt=now.isoformat(timespec='seconds'),sourceClosed=True)
                continue
            if b and b['closedAt'] and not (signal and signal[1]=='reopened' and
                    signal[0]>=date.fromisoformat(b['closedAt'][:10])):
                continue
            dates,url=web_facts(home,base,item,source.html,b)
            if not dates:raise ValueError('동일 회차의 기관 신청·여행 기간 확인 필요')
            if b:
                deadline=dates[1]
                if b['applyUntil'] and 'T' in b['applyUntil'] and 'T' not in deadline:
                    if deadline!=b['applyUntil'][:10]:raise ValueError('변경된 마감 시각 확인 필요')
                    deadline=b['applyUntil']
                b.update(travelFrom=item.start,travelUntil=item.end,applyUntil=deadline)
                # 새 명시 기한과 기존 출발 전 사전신청 규칙을 함께 확인해야 한다.
                if b.get('advanceDays'):
                    if deadline[:10]>(date.fromisoformat(item.end)-timedelta(days=b['advanceDays'])).isoformat():
                        raise ValueError('사전신청 제한과 새 마감 상충')
                    b.pop('advanceDays')
                if b.get('sourceClosed'):
                    b.pop('sourceClosed');b['closedAt']=None
            else:
                if dates[1][:10]<now.date().isoformat():continue
                new=new_campaign(item,home,base,url,dates,source,previous,now)
                if any(old['id']==new['id'] for old in result):raise ValueError('신규 회차 ID 충돌')
                result.append(new);keyed[item.key]=new;previous.update({v['id']:v for v in new['venues']})
        except (ValueError,OSError,KeyError,TypeError,IndexError) as exc:
            if b:
                original=next(x for x in catalog if x['id']==b['id'])
                b.clear();b.update(deepcopy(original))
            review.append({'district':item.code,'town':item.town,'round':item.number,
                           'reason':str(exc) if type(exc) is ValueError or type(exc) is OSError else '공식 자료 형식 또는 연결 확인 필요'})
    return result,review


def write_output(catalog, photos, output):
    """Write a complete deployable snapshot without pruning unreferenced originals."""
    output.mkdir(parents=True,exist_ok=True)
    folder=output/'benefit-photos';folder.mkdir(exist_ok=True)
    needed={v['photo'].split('/')[-1] for b in catalog for v in b.get('venues',[])}
    for name in needed:
        staged=photos/name
        source=staged if staged.is_file() else PUBLIC/'benefit-photos'/name
        if not source.is_file():raise ValueError('공개 목록의 관광지 사진 파일 누락')
        target=folder/name
        if target.exists() and target.read_bytes()!=source.read_bytes():
            raise ValueError('공개 사진 충돌')
        if not target.exists():shutil.copyfile(source,target)
    out=output/'benefits.json'
    staging=out.with_suffix('.tmp')
    staging.write_text(json.dumps(catalog,ensure_ascii=False,indent=2)+'\n')
    staging.replace(out)


def install_output(output):
    """Install verified assets first and publish the catalog last."""
    catalog_path=output/'benefits.json'
    catalog=json.loads(catalog_path.read_bytes())
    folder=PUBLIC/'benefit-photos';folder.mkdir(exist_ok=True)
    for name in {v['photo'].split('/')[-1] for b in catalog for v in b.get('venues',[])}:
        source=output/'benefit-photos'/name
        if not source.is_file():raise ValueError('배포 전 관광지 사진 누락')
        target=folder/name
        if target.exists() and target.read_bytes()!=source.read_bytes():
            raise ValueError('기존 공개 사진 바이트 충돌')
        if not target.exists():shutil.copyfile(source,target)
    staging=PUBLIC/'benefits.tmp'
    shutil.copyfile(catalog_path,staging)
    staging.replace(PUBLIC/'benefits.json')


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output',type=Path,default=Path('artifacts/benefits/public'))
    parser.add_argument('--review',type=Path,default=Path('artifacts/benefits/review.json'))
    parser.add_argument('--candidates',type=Path,default=Path('artifacts/benefits/candidates.json'))
    parser.add_argument('--install',action='store_true',help='검증 후 frontend/public에 설치한다')
    args=parser.parse_args()
    catalog=json.loads((PUBLIC/'benefits.json').read_bytes())
    now=datetime.now(KST).replace(microsecond=0)
    review=[]
    with TemporaryDirectory() as tmp:
        tmp=Path(tmp);source=Sources(tmp)
        rounds=parse_portal(fetch(PORTAL,3_000_000).decode('utf8'),review)
        result,exceptions=synchronize(catalog,rounds,source,now)
        review+=exceptions
        if args.candidates.is_file():
            for c in json.loads(args.candidates.read_bytes())['candidates']:
                review.append({'serviceId':c['id'],'title':c['title'],'issuer':c['issuer'],'reason':'정부24 후보 · 회차와 참여 명소 근거 확인'})
        args.review.parent.mkdir(parents=True,exist_ok=True)
        args.review.write_text(json.dumps(review,ensure_ascii=False,indent=2)+'\n')
        write_output(result,tmp,args.output)
        if args.install:install_output(args.output)
        print(f'공식 지역 {len(rounds)}곳, 모집 중 {sum(r.status==OPEN for r in rounds)}곳, 공개 회차 {len(result)}건, 검토 {len(review)}건, 공개 변경 {catalog!=result}.')


if __name__=='__main__':
    try:main()
    except (OSError,ValueError,KeyError,TypeError) as exc:
        raise SystemExit('수집 중단. 이전 공개 목록을 유지합니다 ('+type(exc).__name__+').') from None
