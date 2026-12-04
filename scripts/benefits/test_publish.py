import io
import json
import unittest
from datetime import datetime
from pathlib import Path
from tempfile import TemporaryDirectory

from bs4 import BeautifulSoup
from PIL import Image

from official import parse_portal, read_schedule, notice_status
import publish
from publish import synchronize, tour_venue

NOW = datetime.fromisoformat("2026-12-02T18:00:00+09:00")
ROOT = Path(__file__).resolve().parents[2]
REAL = json.loads((ROOT / "frontend/public/benefits.json").read_text())
HY = next(b for b in REAL if b["district"] == "함양군")
PLACE = HY["venues"][0]
BASE = "https://hytour.kr/"
def page(state="신청접수중", round_no=4, start="12.01", end="12.10", year=2026):
    active = 'class="on"' if state == '신청접수중' else ''
    return f'''<a data-town="함양" data-signgucd="48870" data-trvid="37"><dl><dt>함양</dt><dd><ol>
      <li {active}><span>{round_no}차</span><p>여행기간 : {start}~{end}<br>신청접수 : 11.30 10시~</p></li>
      </ol><span>{state}</span></dd></dl></a>
      <aside class="step-37"><div class="d1"><h2><em>함양</em><span>{state}</span></h2></div>
      <div class="d2"><dl><dt>사업기간 :</dt><dd>{year}.09.01-{year+1}.01.03</dd></dl>
      <dl><dt>지역화폐 :</dt><dd>모바일 함양사랑상품권</dd></dl>
      <dl><dt>특이사항 :</dt><dd>지정관광지 두 곳 방문 인증</dd></dl></div>
      <button data-town="함양" data-signgucd="48870" data-href="{BASE}">홈페이지 바로가기</button></aside>'''

def schedule(last="12. 7.", rnd=4, travel="12. 10."):
    return f'''<table><tr><th>차수</th><th>사전신청기간</th><th>여행기간</th></tr>
      <tr><th>{rnd}차</th><td>2026. 11. 30. ~ {last}</td><td>2026. 12. 1. ~ {travel}</td></tr></table>'''

def soup(text):
    return BeautifulSoup(text, 'html.parser')

class OfficialCases(unittest.TestCase):
    def test_round_status_dates_and_conflicting_copies(self):
        r = parse_portal(page())[0]
        self.assertEqual((r.code, r.number, r.start, r.end, r.status), ('48870',4,'2026-12-01','2026-12-10','신청접수중'))
        self.assertEqual(len(parse_portal(page()+page())), 1)
        self.assertEqual(parse_portal(page(end='01.03'))[0].end,'2027-01-03')
        with self.assertRaises(ValueError): parse_portal('<html>maintenance</html>')
        with self.assertRaises(ValueError): parse_portal(page()+page(state='마감'))
        with self.assertRaises(ValueError): parse_portal(page().replace('12.10','12.42'))

    def test_agency_dates_and_round_specific_notice(self):
        r=parse_portal(page())[0]
        self.assertEqual(read_schedule(soup(schedule('12. 8. 18시')), r), ('2026-11-30','2026-12-08T18:00'))
        self.assertIsNone(read_schedule(soup(schedule(rnd=3)),r))
        self.assertIsNone(read_schedule(soup(schedule(travel='12. 22.')),r))
        self.assertEqual(notice_status('2026년 4차 사전신청 조기 마감 안내',r), 'closed')
        self.assertIsNone(notice_status('2026년 4차 정산신청 마감 안내',r))
        self.assertIsNone(notice_status('2026년 3차 사전신청 마감 안내',r))
        self.assertIsNone(notice_status('2026년 4차 예산 소진 시 조기 마감될 수 있습니다',r))

class FakeSources:
    def __init__(self):
        self.docs={BASE: '<a href="/apply/1">사전신청 안내</a><a href="/about/1">사업소개</a><a href="/spot">지정관광지</a>',
            BASE+'apply/1':schedule(),
            BASE+'about/1':'<li><div class="item_head"><h3>참여대상</h3></div><div class="body">사전 승인을 받은 관외 거주자</div></li><p>인정 여행경비의 50% 환급</p>',
            BASE+'spot':'<title>지정관광지 | 함양 반값여행</title><div class="spot_list"><div class="item"><p class="tit"><span class="no">1</span>남계서원</p><p class="addr">경상남도 함양군 수동면</p></div></div>'}
    def html(self,url):
        if url not in self.docs:raise OSError('source unavailable')
        return soup(self.docs[url])
    def venue(self,name,district,prior):
        if name!='남계서원':raise ValueError('No unique TourAPI attraction')
        return PLACE

class PublishingCases(unittest.TestCase):
    def test_release_snapshot_contains_referenced_existing_and_new_photos(self):
        with TemporaryDirectory() as temp:
            root=Path(temp);public=root/'public';output=root/'artifact';staged=root/'staged'
            (public/'benefit-photos').mkdir(parents=True)
            (public/'benefit-photos'/Path(PLACE['photo']).name).write_bytes(b'existing-photo')
            extra={**PLACE,'id':'129701','photo':'/benefit-photos/129701.jpg'}
            (staged/'129701.jpg').parent.mkdir(parents=True)
            (staged/'129701.jpg').write_bytes(b'new-photo')
            catalog=[{**HY,'venues':[PLACE,extra]}]
            original=publish.PUBLIC
            try:
                publish.PUBLIC=public
                publish.write_output(catalog,staged,output)
                publish.install_output(output)
            finally:
                publish.PUBLIC=original
            self.assertEqual((output/'benefits.json').is_file(),True)
            self.assertEqual((output/'benefit-photos'/Path(PLACE['photo']).name).read_bytes(),b'existing-photo')
            self.assertEqual((output/'benefit-photos'/'129701.jpg').read_bytes(),b'new-photo')
            self.assertEqual(json.loads((public/'benefits.json').read_text()),catalog)
            self.assertEqual((public/'benefit-photos'/'129701.jpg').read_bytes(),b'new-photo')

    def test_discovery_new_round_extension_and_idempotence(self):
        source=FakeSources()
        r=parse_portal(page())
        catalog,review=synchronize([],r,source,NOW)
        self.assertEqual(review,[]);self.assertEqual(len(catalog),1)
        b=catalog[0];self.assertEqual(b['venues'],[PLACE]);self.assertIsNone(b['sponsor'])
        self.assertEqual(b['applyUntil'],'2026-12-07')
        self.assertEqual(synchronize(catalog,r,source,NOW)[0],catalog)
        source.docs[BASE+'apply/1']=schedule('12. 8. 18시')
        changed,_=synchronize(catalog,r,source,NOW)
        self.assertEqual((changed[0]['id'],changed[0]['applyUntil']),(b['id'],'2026-12-08T18:00'))
        source.docs[BASE+'apply/1']=schedule(rnd=5)
        following,_=synchronize(changed,parse_portal(page(round_no=5)),source,NOW)
        self.assertEqual(len({b['id'] for b in following}),2)
        self.assertEqual(following[0],changed[0])

    def test_absence_failure_private_overrides_and_matching_close(self):
        source=FakeSources(); r=parse_portal(page()); b={**HY,'round':4}
        missing,_=synchronize([b],[],source,NOW);self.assertEqual(missing,[b])
        source.docs.clear()
        failed,review=synchronize([b],r,source,NOW);self.assertEqual(failed,[b]);self.assertTrue(review)
        closed,_=synchronize([b],parse_portal(page('마감')),source,NOW);self.assertTrue(closed[0]['sourceClosed']);self.assertEqual(closed[0]['id'],b['id'])
        self.assertEqual(synchronize(closed,parse_portal(page('마감')),source,NOW)[0],closed)
        self.assertEqual(synchronize(closed,r,FakeSources(),NOW)[0],closed)
        for locked in [{**b,'closedAt':NOW.isoformat()},{**b,'sponsor':'지역 관광재단'}]:
            self.assertEqual(synchronize([locked],r,source,NOW)[0],[locked])
        self.assertEqual(synchronize([b],parse_portal(page('마감',round_no=3)),source,NOW)[0],[b])

    def test_no_new_pin_without_confirmed_place_terms_and_license(self):
        for key in ('spot','about/1','apply/1'):
            source=FakeSources();source.docs[BASE+key]='<main>준비 중입니다</main>'
            catalog,review=synchronize([],parse_portal(page()),source,NOW)
            self.assertEqual(catalog,[]);self.assertTrue(review)

    def test_real_district_photo_and_immutable_source(self):
        row={'contentid':'129700','contenttypeid':'12','title':'남계서원','addr1':PLACE['address'],'mapx':str(PLACE['longitude']),'mapy':str(PLACE['latitude'])}
        image={'contentid':'129700','cpyrhtDivCd':'Type3','originimgurl':'https://tong.visitkorea.or.kr/cms/resource/12/345_image2_1.jpg'}
        data=io.BytesIO();Image.new('RGB',(12,10)).save(data,format='JPEG')
        with TemporaryDirectory() as temp:
            path=Path(temp)
            def query(op,params):return [row] if op=='searchKeyword2' else [image]
            def read(url):return data.getvalue()
            b=tour_venue('남계서원','48870',{},query,read,path);self.assertEqual((path/'129700.jpg').read_bytes(),data.getvalue());self.assertEqual(b['license'],'Type3')
            for change in [{'mapx':'127','mapy':'37.5'},{'title':'다른 서원'}]:
                with self.assertRaises(ValueError):tour_venue('남계서원','48870',{},lambda op,p:[{**row,**change}] if op=='searchKeyword2' else [image],read,path)
            with self.assertRaises(ValueError):tour_venue('남계서원','48870',{},lambda op,p:[row] if op=='searchKeyword2' else [{**image,'cpyrhtDivCd':'Type2'}],read,path)
