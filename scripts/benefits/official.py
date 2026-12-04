"""대한민국 구석구석의 모집 차수와 주관기관 공고를 읽는다."""
from dataclasses import dataclass
from datetime import date, timedelta
import json
from pathlib import Path
import re
from urllib.parse import urljoin, urlsplit, urlunsplit

from bs4 import BeautifulSoup

PORTAL = "https://korean.visitkorea.or.kr/dgtourcard/tour50.do"
OPERATORS = set(json.loads((Path(__file__).resolve().parents[2] / 'frontend/src/benefits/organizers.json').read_bytes()))
MD = r'(?:(20\d{2})\s*[.년/-]\s*)?(\d{1,2})\s*[.월/-]\s*(\d{1,2})(?!\d)\s*[.일]?'
DAY = re.compile(MD)
HOUR = re.compile(r'(\d{1,2})\s*(?:시(?:\s*(\d{1,2})\s*분)?|:(\d{2}))')
ROUND = re.compile(r'(?<!\d)(\d{1,3})\s*차(?!\d)')
CLOSED = '마감'
OPEN = '신청접수중'


def clean(text):
    return ' '.join(text.split())


def host(url):
    return (urlsplit(url).hostname or '').removeprefix('www.')


def official_url(url):
    u = urlsplit(url)
    h = host(url)
    if (u.scheme not in ('http','https') or u.username or u.password or u.port or
            not (h in OPERATORS or re.fullmatch(r'(?:[a-z0-9-]+\.)+go\.kr', h))):
        raise ValueError('등록되지 않은 주관기관 도메인')
    return urlunsplit(('https',u.netloc,u.path or '/',u.query,''))


def related_link(document, base, labels):
    for a in document.select('a[href]'):
        label = re.sub(r'\s+', '', a.get_text(strip=True))
        href = a['href'].strip()
        if label in labels and href and not href.startswith(('#','javascript:')):
            url = urljoin(base, href)
            if host(url) == host(base):
                return official_url(url)
    return None


@dataclass(frozen=True)
class Round:
    code: str
    town: str
    number: int
    start: str
    end: str
    application: str | None
    status: str
    url: str
    currency: str
    conditions: str

    @property
    def key(self):
        return (self.code, self.start[:4], self.number)


def moment(text, default_year, after=None):
    match = DAY.search(text)
    if not match:
        raise ValueError('공고 날짜 형식 미확인')
    year, month, day = match.groups()
    when = date(int(year or default_year), int(month), int(day))
    if after and when < after and not year and after.month == 12 and when.month <= 2:
        when = when.replace(year=when.year+1)
    if after and when < after:
        raise ValueError('공고 날짜 역전')
    rest = re.sub(r'\([월화수목금토일]\)', '', text[match.end():]).strip()
    clock = HOUR.search(rest)
    if not clock:
        return when.isoformat()
    hour = int(clock[1]); minute = int(clock[2] or clock[3] or 0)
    if '오후' in rest and hour < 12:
        hour += 12
    if '오전' in rest and hour == 12:
        hour = 0
    if hour > 23 or minute > 59:
        raise ValueError('공고 시각 형식 미확인')
    return f'{when.isoformat()}T{hour:02d}:{minute:02d}'


def span(text, year):
    halves = re.split(r'\s*[~∼～]\s*', text)
    if len(halves) != 2:
        raise ValueError('기간 시작/끝 미확인')
    first = moment(halves[0],year)
    last = moment(halves[1],first[:4],date.fromisoformat(first[:10]))
    return first, last


def _portal_round(anchor, modal):
    code, town = anchor['data-signgucd'], clean(anchor['data-town'])
    dd = anchor.select_one('dl > dd'); status = dd.select_one(':scope > span').get_text(strip=True)
    if not re.fullmatch(r'\d{5}',code) or status not in (OPEN,CLOSED,'준비중'):
        raise ValueError('지역 또는 접수 상태 미확인')
    if (not modal or not modal.select_one('.d1 h2 span') or
        modal.select_one('.d1 h2 span').get_text(strip=True)!=status or
        modal.select_one('.d1 h2 em').get_text(strip=True)!=town):
        raise ValueError('전국 지도와 지역 상세의 상태 불일치')
    active = dd.select('ol li.on')
    rows = dd.select('ol li')
    if len(active)>1 or not rows or (status==OPEN and not active):
        raise ValueError('현재 차수 미확인')
    row = active[0] if active else rows[-1]
    number = ROUND.fullmatch(row.span.get_text(strip=True))
    facts = {clean(dl.dt.get_text()).rstrip(': ').replace(' ',''):clean(dl.dd.get_text(' ',strip=True))
             for dl in modal.select('.d2 dl') if dl.dt and dl.dd}
    first_year = re.match(r'(20\d\d)[.년-]\s*(\d{1,2})', facts.get('사업기간',''))
    if not number or not first_year:
        raise ValueError('사업 연도/차수 미확인')
    lines = list(row.p.stripped_strings)
    travel = next((s for s in lines if re.match(r'여행\s*(기간|일정)\s*[:：]',s)), '')
    first = DAY.search(travel)
    if not first:
        raise ValueError('여행 일정 미확인')
    year = int(first_year[1]) + (int(first[2]) < int(first_year[2]))
    start,end = span(travel,year)
    apply_line=next((s for s in lines if re.match(r'(?:사전신청|신청접수|추가접수)\s*[:：]',s)), '')
    application=None
    if apply_line and (md:=DAY.search(apply_line)):
        app_year=year-(int(first[2])<=2 and int(md[2])>=11)
        application=moment(apply_line.split('~')[0],app_year)
    links={tag['data-href'] for tag in modal.select('[data-href][data-signgucd]') if tag['data-signgucd']==code and tag.get('data-town')==town}
    if len(links)!=1:
        raise ValueError('주관기관 홈페이지 미확인')
    return Round(code,town,int(number[1]),start[:10],end[:10],application,status,
                 links.pop(),facts.get('지역화폐',''),facts.get('특이사항',''))


def parse_portal(html, review=None):
    soup = BeautifulSoup(html, 'html.parser')
    entries,invalid={},set()
    for anchor in soup.select('a[data-signgucd][data-trvid][data-town]'):
        if not anchor.select_one('dd ol'):
            continue
        code = anchor['data-signgucd']
        if code in invalid:
            continue
        try:
            trv = anchor['data-trvid']
            if not trv.isdigit():
                raise ValueError('공고 식별자 미확인')
            item = _portal_round(anchor,soup.select_one('aside.step-'+trv))
            if code in entries and entries[code] != item:
                raise ValueError('전국 목록의 차수/상태 불일치')
            entries[code] = item
        except (ValueError,AttributeError,KeyError) as exc:
            if review is None:
                raise ValueError('전국 공고 형식 불일치') from exc
            entries.pop(code,None);invalid.add(code)
            review.append({'district':code,'town':clean(anchor['data-town']),'reason':'전국 회차/상태 확인 필요'})
    if not entries:
        raise ValueError('전국 공고를 읽지 못했습니다')
    return list(entries.values())


def read_schedule(document, item):
    """동일 차수와 여행기간이 한 표 행/안내 블록에 함께 있는 경우만 채택한다."""
    periods = []
    year = int(item.start[:4])
    for table in document.select('table'):
        rows=table.find_all('tr')
        if not rows:continue
        heads=[re.sub(r'\s+','',c.get_text(strip=True)) for c in rows[0].find_all(['th','td'],recursive=False)]
        number=next((i for i,h in enumerate(heads) if h in ('차수','회차')),None)
        application=next((i for i,h in enumerate(heads) if h in ('사전신청','사전신청기간','신청기간','접수기간')),None)
        travel=next((i for i,h in enumerate(heads) if h in ('여행기간','여행일정')),None)
        if None in (number,application,travel):continue
        for row in rows[1:]:
            cells=[clean(c.get_text(' ',strip=True)) for c in row.find_all(['th','td'],recursive=False)]
            if len(cells)>max(number,application,travel) and re.fullmatch(fr'{item.number}\s*차',cells[number]):
                periods.append((cells[application],cells[travel]))
    for block in document.select('.apply_guide_notice'):
        h=block.select_one('strong')
        if h and re.match(fr'^{item.number}\s*차\s*사전\s*신청기간',h.get_text(strip=True)):
            travel=next((x for x in block.stripped_strings if x.startswith('여행 기간') or x.startswith('여행기간')),None)
            if travel:periods.append((h.get_text(' ',strip=True),travel))
    matches=set()
    for application,travel in periods:
        if not re.search(r'20\d{2}',travel+' '+application):
            continue
        t=span(travel,year)
        if (t[0][:10],t[1][:10])!=(item.start,item.end):continue
        app=span(application,int((item.application or item.start)[:4]))
        if item.application and app[0][:10]!=item.application[:10]:
            continue
        if app[1][:10]>item.end:
            raise ValueError('접수 기간과 여행 기간 재확인')
        matches.add(app)
    if len(matches)>1:
        raise ValueError('주관기관 신청 일정 불일치')
    return next(iter(matches),None)


def notice_status(title,item):
    if set(re.findall(r'20\d{2}',title))!={item.start[:4]} or set(ROUND.findall(title))!={str(item.number)}:
        return None
    if re.search(r'정산|경비신청|예산\s*소진\s*시|예정|될\s*수|가능성',title):
        return None
    if re.search(r'(사전\s*신청|사전\s*접수|신청\s*접수).{0,10}(재개|재오픈)',title):
        return 'reopened'
    if re.search(r'(사전\s*신청|사전\s*접수|신청\s*접수).{0,10}(조기\s*마감|접수\s*종료|마감\s*완료)',title):
        return 'closed'
    return None


def notices(document, base, item, read, today):
    link=related_link(document,base,{'공지사항','공고사항'})
    if not link:return None
    board=read(link);signals=set()
    for a in board.select('a[href]'):
        title=clean(a.get_text(' ',strip=True))
        if not title or not ROUND.search(title) or not re.search(r'마감|종료|재개|재오픈',title):continue
        url=urljoin(link,a['href'])
        if host(url)!=host(base) or not re.search(r'/notice/\d+|bo_table=notice|notice[^?#]*[?].*(?:idx|no|id)=\d+',url,re.I):continue
        post=read(official_url(url))
        body=post.select_one('#bo_v_con, .board-view-content, .story-view, article .view-content')
        if not body:continue
        dates=post.select_one('#bo_v_info, article time, .view-date')
        stamp=re.search(r'(?<!\d)(20\d\d|\d\d)[.-](\d\d)[.-](\d\d)(?!\d)',dates.get_text(' ',strip=True) if dates else '')
        if not stamp:continue
        issued=date(2000+int(stamp[1])%100,int(stamp[2]),int(stamp[3]))
        first=date.fromisoformat((item.application or item.start)[:10])
        if not first-timedelta(days=1)<=issued<=today:continue
        year_title=title if re.search(r'20\d{2}',title) else str(issued.year)+' '+title
        status=notice_status(year_title,item)
        content=clean(body.get_text(' ',strip=True))
        if status=='closed' and re.search(r'(?:사전\s*신청|접수)[이가은는를]?\s*(?:조기\s*)?(?:마감|종료)(?:되었|됐|되었습|하였|했습)',content):
            signals.add((issued,status))
        if status=='reopened' and re.search(r'(?:사전\s*신청|접수)[이가은는를]?\s*(?:재개|재오픈)(?:되었|됐|하였|했습|합니다)',content):
            signals.add((issued,status))
    if not signals:return None
    latest=max(d for d,_ in signals);states={s for d,s in signals if d==latest}
    if len(states)!=1:raise ValueError('같은 날 상충하는 재개·마감 공지')
    return latest,states.pop()
