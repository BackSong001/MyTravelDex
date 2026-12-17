"""Run with python3 site/generate.py after editing public content."""
from pathlib import Path
import json
import re
from html import escape

root = Path(__file__).parent
origin = 'https://travelmybag.com'
app = 'https://app.travelmybag.com/'
random_app = 'https://app.travelmybag.com/explore/random'
lastmod = '2026-12-17'

home_title = '여행가봥 — 국내 여행지 랜덤 추첨 · 나만의 여행도감 · 사진 여행 지도'
home_desc = (
    '여행가봥(MyTravelDex)에서 로그인 없이 국내 여행지 랜덤 추첨(어디로 가봥)을 체험하고, '
    '내 여행 사진의 GPS 위치와 날짜로 나만의 여행도감·전국 여행 지도·지역 스탬프를 무료로 만들어 보세요.'
)
home_keywords = (
    '여행가봥, 여행지 추첨, 국내 여행지 랜덤 뽑기, 어디로 갈지 추천, 나만의 여행도감, '
    '여행 지도 만들기, 사진 위치 지도, 국내 여행 스탬프, 여행 기록 앱, 여행일기, MyTravelDex'
)

# slug -> (label, seo_title, description, keywords, sections, cta_href, cta_label)
pages = {
    'random': (
        '여행지 랜덤 추첨',
        '국내 여행지 랜덤 추첨 · 어디로 가봥? · 여행가봥',
        '이번 주말 어디로 갈지 고민될 때, 여행가봥에서 로그인 없이 전국·권역별 국내 여행지 랜덤 추첨과 추천 명소 3곳을 지도에서 바로 확인해 보세요.',
        '국내 여행지 랜덤 추첨, 여행지 뽑기, 어디로 갈지 추천, 주말 여행지 추천, 당일치기 여행지, 여행가봥, 어디로 가봥',
        [
            ('로그인 없이 바로 뽑는 전국·권역별 여행지', '수도권, 강원권, 충청권, 경상권, 전라권, 제주권 중 원하는 권역을 고르거나 전국 랜덤으로 다음 여행지를 추첨해 보세요. 회원가입이나 결제 없이 바로 체험할 수 있습니다.'),
            ('당첨 지역 지도와 추천 명소 3곳 확인', '추첨이 끝나면 해당 시·군·구 위치가 지도 위에 표시되고, 함께 가볼 만한 국내 추천 명소 3곳을 바로 확인할 수 있어요. 마음에 드는 곳이 나올 때까지 다시 뽑기도 가능합니다.'),
            ('다녀온 뒤에는 나만의 여행도감으로 이어가요', '뽑은 여행지에 실제로 다녀왔다면 사진 한 장으로 여행 기록을 남겨 보세요. 사진의 촬영 위치와 날짜를 바탕으로 내 여행 지도와 전국 지역 스탬프가 채워집니다.'),
        ],
        random_app,
        '로그인 없이 여행지 뽑기',
    ),
    'stamp': (
        '나만의 여행도감 · 스탬프',
        '나만의 여행도감 · 전국 지역 스탬프 모으기 · 여행가봥',
        '다녀온 국내 여행지를 지도와 사진첩, 전국 시·도 스탬프로 모아 보세요. 여행가봥은 내 여행 사진으로 나만의 여행도감을 자동으로 정리해 줍니다.',
        '나만의 여행도감, 국내 여행 지도 색칠, 전국 여행 스탬프, 여행 도감 앱, 여행 사진 정리, 방문 지역 지도, 여행가봥',
        [
            ('사진 한 장으로 채우는 나만의 여행도감', '여행 사진을 올리면 촬영 위치(GPS)와 날짜를 자동으로 읽어 연월별·지역별 여행도감에 정리해 드립니다. 내 도감에서 키워드·지역·날짜로 지난 여행을 바로 찾을 수 있어요.'),
            ('전국 방문 지역 스탬프와 사진첩', '완료한 내 여행 기록을 기준으로 전국 시·도 방문 스탬프를 모을 수 있습니다. 모은 스탬프와 여행 사진을 한데 묶은 사진첩으로 그동안의 여정을 한눈에 돌아보세요.'),
            ('국내 여행 지도에서 사진 핀으로 다시 보기', '전국 지도에서 시·도를 누르면 시·군·구 경계와 내 여행 사진 핀이 펼쳐집니다. 방문한 지역이 하나씩 채워지는 즐거움을 경험해 보세요.'),
        ],
        app,
        '내 여행도감 시작하기',
    ),
    'features': (
        '기능 소개',
        '기능 소개 · 사진 여행 지도·여행지 추첨·여행도감 · 여행가봥',
        '사진 위치 자동 추출 여행 지도, 국내 여행지 랜덤 추첨(어디로 가봥), 나만의 여행도감, 지역 스탬프, 공개 여행 피드까지 여행가봥의 핵심 기능을 살펴보세요.',
        '여행가봥 기능, 사진 여행 지도, EXIF GPS 여행 기록, 여행지 랜덤 추첨, 나만의 여행도감, 여행 스탬프, 여행 피드',
        [
            ('사진으로 쓰는 자동 여행일기와 지도', '사진을 최대 다섯 장 골라 여행 이름과 한줄평을 남기세요. 사진의 촬영 날짜와 GPS 위치 정보를 자동으로 읽어 여행 기간과 장소를 제안하며, 위치가 없는 사진은 장소 검색으로 손쉽게 지정할 수 있습니다.'),
            ('국내 여행지 랜덤 추첨 · 어디로 가봥?', '다음 여행지가 고민될 때 전국 또는 권역별 랜덤 추첨으로 여행지와 추천 명소 3곳을 지도 위에서 바로 확인할 수 있어요. 로그인 없이 누구나 체험 가능합니다.'),
            ('나만의 여행도감과 전국 지역 스탬프', '저장한 여행은 연월별·지역별 여행도감에 차곡차곡 쌓이고, 다녀온 지역 스탬프를 모을 수 있습니다. 공개로 설정한 기록은 여행 피드에서 다른 여행자들과 나눌 수 있어요.'),
        ],
        app,
        '여행가봥 웹앱 열기',
    ),
    'guide': (
        '사용 가이드',
        '사용 가이드 · 여행 사진 지도·여행도감 만드는 법 · 여행가봥',
        '여행가봥에서 여행지 랜덤 추첨 체험부터 사진 선택, GPS 위치 자동 입력, 나만의 여행도감 저장까지 단계별로 안내합니다.',
        '여행가봥 사용법, 여행 지도 만들기, 사진 위치 자동 입력, 여행도감 정리, 여행 기록 앱 가이드',
        [
            ('1. 사진 선택 및 날짜·위치 자동 인식', '로그인 후 새 여행 기록을 열고 갤러리·구글포토·파일에서 사진을 최대 5장까지 고르세요. 사진에 담긴 촬영 날짜와 GPS 위치를 자동으로 읽어 여행 기간과 장소를 채워 드립니다.'),
            ('2. 장소 보완 및 상세 주소 입력', '사진에 위치 정보가 없다면 장소 검색으로 원하는 위치를 선택할 수 있습니다. 필요하면 상세 주소(예: 경복궁, 광화문)를 덧붙여 더 정확하게 남길 수 있어요.'),
            ('3. 공개 범위 선택과 여행도감·지도 확인', '나만 간직할 기록은 비공개, 함께 나누고 싶은 여행은 공개로 저장하세요. 완료된 기록은 내 여행 지도, 나만의 여행도감, 지역 스탬프에 즉시 반영됩니다.'),
        ],
        app,
        '지금 첫 기록 남기기',
    ),
    'faq': (
        '자주 묻는 질문',
        '자주 묻는 질문 · 여행가봥(MyTravelDex) 안내',
        '여행가봥 뜻, 무료 이용, 로그인 없는 여행지 랜덤 추첨, 사진 위치 정보, 공개 범위와 공유 방법에 대한 자주 묻는 질문과 답변입니다.',
        '여행가봥 FAQ, 여행가봥 뜻, 여행가방 앱, 여행지 추첨 무료, 여행 지도 공개 범위, 여행 기록 공유',
        [
            ('여행가봥은 어떤 서비스인가요? (여행가방과 다른가요?)', '여행가봥(MyTravelDex)은 여행 가방(캐리어) 쇼핑몰이 아니라, 내 여행 사진으로 나만의 여행 지도와 여행도감을 만들고 국내 여행지 랜덤 추첨·지역 스탬프를 즐기는 무료 여행 기록 서비스입니다. "여행 가 봐!"와 "여행 가방"의 느낌을 함께 담은 공식 서비스 이름입니다.'),
            ('로그인 없이 무엇을 할 수 있나요?', '<a href="https://app.travelmybag.com/explore/random">권역별 여행지를 뽑고</a> 지도에서 위치를 확인하세요. 공개 여행 사진과 여행 날짜, 제주를 비롯한 지역 스탬프의 모양도 볼 수 있어요.'),
            ('체험에 결제가 필요한가요?', '여행지를 뽑거나 공개 기록과 스탬프를 둘러보는 데 결제나 회원가입은 필요하지 않아요. 내 사진을 저장하고 방문 스탬프를 모으려면 로그인하세요.'),
            ('사진에 위치 정보가 없어도 되나요?', '네. 여행 기록을 작성할 때 장소를 검색하고 지도에서 위치를 확인할 수 있습니다. 원한다면 상세 위치나 주소도 선택 사항으로 덧붙일 수 있어요.'),
            ('여행 일자와 피드 작성일은 같은가요?', '여행 일자는 실제 다녀온 기간입니다. 피드의 작성 시각은 기록을 등록한 시점입니다.'),
            ('가족이나 친구에게 여행 기록을 어떻게 보내나요?', '공개로 저장한 여행의 상세 화면에서 ‘공개 기록 공유’를 눌러 링크를 보내세요. 받는 사람은 로그인 없이 사진과 여행 날짜를 볼 수 있어요. 공개 기록은 링크를 받지 않은 사람도 발견 피드에서 볼 수 있습니다. 비공개 기록은 본인만 볼 수 있어요.'),
        ],
        app,
        '웹앱 열기',
    ),
    'about': (
        '여행가봥 소개',
        '여행가봥(MyTravelDex) 소개 · 사진 여행 지도와 나만의 여행도감',
        '여행가봥(MyTravelDex)은 여행 사진 속 장소와 날짜를 지도와 나만의 여행도감, 전국 지역 스탬프로 정리하고 국내 여행지 랜덤 추첨까지 제공하는 여행 기록 서비스입니다.',
        '여행가봥 소개, MyTravelDex, 여행 기록 서비스, 국내 여행 지도 앱, 여행도감',
        [
            ('사진에서 시작하는 나만의 여행 지도와 도감', '휴대폰 사진첩에 흩어져 있는 여행 사진을 장소와 날짜별로 묶으면 지도 위에서 다녀온 곳을 한눈에 다시 찾을 수 있어요. 여행가봥은 기록, 나만의 여행도감, 전국 지역 스탬프 수집, 공개 피드 공유를 한곳에 담습니다.'),
            ('어디로 갈지 고민될 때부터 다녀온 기록까지', '여행 전에는 ‘어디로 가봥?’ 국내 여행지 랜덤 추첨으로 새로운 목적지를 발견하고, 다녀온 뒤에는 사진 한 장으로 지도와 스탬프를 채우는 여행 루프를 만듭니다.'),
        ],
        app,
        '여행가봥 웹앱 열기',
    ),
    'download': (
        '여행가봥 시작하기',
        '여행가봥 시작하기 · 무료 여행 지도·여행지 추첨 웹앱',
        '별도 설치 없이 휴대폰이나 컴퓨터 브라우저에서 여행가봥 공식 웹앱을 바로 열어 여행지 랜덤 추첨과 나만의 여행도감을 시작해 보세요.',
        '여행가봥 시작하기, 여행가봥 웹앱, 여행 지도 앱, 무료 여행 기록 앱, 여행지 추첨 사이트',
        [
            ('지금 바로 브라우저에서 무료로 이용하세요', '아래 버튼을 누르면 여행가봥 공식 웹앱(app.travelmybag.com)이 열립니다. 로그인 없이 국내 여행지 랜덤 추첨과 공개 여행 피드를 둘러보거나, Google 계정으로 로그인해 내 여행 사진과 스탬프를 기록할 수 있습니다.'),
            ('모바일·데스크톱 모두 지원합니다', '모바일 브라우저와 PC 웹 어디서나 같은 계정으로 내 여행 지도, 여행도감, 지역 스탬프를 이어서 관리할 수 있습니다.'),
        ],
        app,
        '공식 웹앱 열기',
    ),
    'blog': (
        '여행가봥 블로그',
        '여행가봥 블로그 · 국내 여행지 추천·사진 여행 지도 활용 가이드',
        '국내 여행지 랜덤 추첨 활용법, 사진 GPS로 나만의 여행 지도와 여행도감 만드는 법 등 여행가봥의 실전 활용 가이드를 소개합니다.',
        '여행가봥 블로그, 국내 여행지 추천, 여행 지도 만들기, 여행도감 정리 팁, 여행 사진 정리법',
        [
            ('국내 여행지 랜덤 추첨 활용법', '<a href="/blog/random-trip/">국내 여행지 어디로 갈지 모를 때: 권역별 랜덤 추첨 활용법</a> — 주말·당일치기 여행지를 고민 없이 고르고 추천 명소까지 확인하는 방법입니다.'),
            ('사진 GPS로 나만의 여행 지도 만들기', '<a href="/blog/photo-map/">사진 GPS 위치로 나만의 국내 여행 지도와 여행도감 만드는 법</a> — 갤러리 속 여행 사진을 지도 핀과 지역 스탬프로 자동 정리하는 팁을 소개합니다.'),
            ('첫 여행 기록 남기기', '<a href="/blog/first-trip/">사진으로 첫 여행 기록 남기기</a> — 전주 한옥마을 예시 화면으로 사진 선택부터 기록 확인까지 따라가 보세요.'),
        ],
        app,
        '웹앱 열기',
    ),
    'blog/first-trip': (
        '사진으로 첫 여행 기록 남기기',
        '사진으로 첫 여행 기록 남기기 · 여행가봥 블로그',
        '전주 한옥마을 예시 화면으로 사진 선택부터 촬영 위치 확인, 나만의 여행 지도와 여행도감에 남기는 과정까지 따라가 보세요.',
        '첫 여행 기록, 여행일기 작성법, 전주 한옥마을 여행 기록, 여행 지도 만들기, 여행가봥',
        [
            ('사진을 고르는 순간', '여행을 가장 잘 떠올리게 하는 사진 한 장부터 골라 보세요. 같은 여행의 다른 사진도 최대 5장까지 추가할 수 있습니다.'),
            ('장소를 확인하고 한 줄 남기기', '예시 사진의 여행지는 전주 한옥마을입니다. 사진의 촬영 위치와 날짜가 제안되면 실제 다녀온 곳과 맞는지 확인하고, 기억하고 싶은 장면을 한줄평에 적어 보세요.'),
            ('지도와 도감으로 돌아보기', '저장한 뒤 지도에서 해당 지역의 사진 핀을 누르면 여행 기록을 다시 찾을 수 있고, 내 여행도감과 지역 스탬프에도 자동으로 모입니다.'),
        ],
        app,
        '첫 여행 기록 남기기',
    ),
    'blog/random-trip': (
        '국내 여행지 어디로 갈지 모를 때: 권역별 랜덤 추첨 활용법',
        '국내 여행지 어디로 갈지 모를 때: 권역별 랜덤 추첨 활용법 · 여행가봥 블로그',
        '주말이나 연휴에 국내 여행지를 정하기 어려울 때 여행가봥의 로그인 없는 랜덤 여행지 추첨(어디로 가봥)으로 목적지와 명소 3곳을 찾는 방법을 소개합니다.',
        '국내 여행지 추천, 어디로 갈지 모를 때, 여행지 랜덤 뽑기, 주말 여행지 추첨, 어디로 가봥, 여행가봥',
        [
            ('이동 거리에 맞춰 권역부터 고르기', '당일치기나 1박 2일 일정이라면 수도권·강원권·충청권처럼 이동 가능한 권역을 선택하고, 완전히 새로운 곳을 찾고 싶다면 전국 랜덤을 선택해 보세요.'),
            ('지도 위 당첨 지역과 추천 명소 3곳 확인하기', '추첨 결과 화면에서 당첨된 시·군·구의 지리적 위치와 추천 관광명소 3곳을 바로 확인할 수 있습니다. 아직 방문 스탬프가 없는 미방문 지역이라면 첫 여행으로 떠나기 좋습니다.'),
            ('다녀온 뒤 사진으로 스탬프 채우기', '여행에서 찍은 사진을 여행가봥에 올리면 랜덤으로 뽑았던 지역이 내 여행 지도와 나만의 여행도감 스탬프로 영원히 남습니다.'),
        ],
        random_app,
        '로그인 없이 여행지 뽑아보기',
    ),
    'blog/photo-map': (
        '사진 GPS 위치로 나만의 국내 여행 지도와 여행도감 만드는 법',
        '사진 GPS 위치로 나만의 국내 여행 지도와 여행도감 만드는 법 · 여행가봥 블로그',
        '휴대폰에 쌓여 있는 여행 사진의 EXIF GPS 위치와 촬영 날짜를 자동으로 읽어 나만의 국내 여행 지도와 전국 지역 스탬프 도감을 만드는 방법을 알아보세요.',
        '사진 위치 지도, EXIF GPS 여행 지도, 나만의 여행도감 만들기, 여행 사진 정리 앱, 국내 여행 지도 색칠, 여행가봥',
        [
            ('사진첩에 잠든 여행 사진 꺼내기', '스마트폰으로 촬영한 사진에는 대부분 촬영 날짜와 GPS 좌표(EXIF 메타데이터)가 담겨 있습니다. 여행가봥에서 사진을 선택하면 이 정보를 자동으로 읽어 여행 기간과 방문 지역을 제안합니다.'),
            ('위치 정보가 없는 사진도 검색으로 간편 보완', '메신저로 공유받아 위치 정보가 빠진 사진이라도 장소 검색으로 원하는 위치를 선택하고, 경복궁·광화문 같은 상세 주소를 선택 입력해 정확하게 기록할 수 있습니다.'),
            ('연월별 여행도감과 전국 스탬프로 한눈에 관리', '기록이 쌓일수록 전국 지도 위 사진 핀과 시·도별 방문 스탬프가 채워집니다. 도감 본문 검색창에서 지역명·날짜·제목·여행평을 입력하면 원하는 추억을 즉시 찾을 수 있습니다.'),
        ],
        app,
        '내 여행 지도 만들어보기',
    ),
}

nav_slugs = ['random', 'stamp', 'features', 'guide', 'faq', 'about', 'download', 'blog']
nav = (
    '<nav aria-label="서비스 안내" class="wrap resources">'
    + ' '.join(f'<a href="/{p}/">{pages[p][0]}</a>' for p in nav_slugs)
    + '</nav>'
)
consent = '<button type="button" id="analytics-choice" hidden>방문 통계 설정</button><script defer src="/analytics.js"></script>'


def strip_html(text: str) -> str:
    return re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', '', text)).strip()


def decorate(html: str, path: str, title: str, desc: str, keywords: str, sections=None) -> str:
    html = re.sub(r'<!-- seo -->.*?<!-- /seo -->', '', html, flags=re.S)
    html = re.sub(r'<meta (?:property="og:[^"]+"|name="(?:description|keywords|robots|twitter:[^"]+)")[^>]*>', '', html)
    desc_esc = escape(desc, quote=True)
    title_esc = escape(title, quote=True)
    keywords_esc = escape(keywords, quote=True)
    url = origin + path
    is_blog_post = path.startswith('/blog/') and path != '/blog/'
    graph = [
        {
            '@type': 'WebPage',
            '@id': url,
            'url': url,
            'name': title,
            'description': desc,
            'inLanguage': 'ko-KR',
            'isPartOf': {'@id': origin + '/#website'},
        }
    ]
    if path == '/':
        graph += [
            {
                '@type': 'WebSite',
                '@id': origin + '/#website',
                'url': origin + '/',
                'name': '여행가봥',
                'alternateName': ['MyTravelDex', '여행가봥 여행도감', '어디로 가봥'],
                'description': desc,
                'inLanguage': 'ko-KR',
            },
            {
                '@type': 'Organization',
                '@id': origin + '/#organization',
                'name': '여행가봥',
                'alternateName': 'MyTravelDex',
                'url': origin + '/',
                'logo': origin + '/assets/icon.png',
            },
            {
                '@type': 'Brand',
                '@id': origin + '/#brand',
                'name': '여행가봥',
                'alternateName': ['MyTravelDex', '어디로 가봥'],
                'logo': origin + '/assets/icon.png',
            },
            {
                '@type': 'SoftwareApplication',
                '@id': origin + '/#app',
                'name': '여행가봥',
                'alternateName': 'MyTravelDex',
                'brand': {'@id': origin + '/#brand'},
                'publisher': {'@id': origin + '/#organization'},
                'url': app,
                'applicationCategory': 'TravelApplication',
                'operatingSystem': 'Web, Android',
                'inLanguage': 'ko-KR',
                'description': desc,
                'offers': {'@type': 'Offer', 'price': '0', 'priceCurrency': 'KRW'},
                'featureList': [
                    '로그인 없는 국내 여행지 랜덤 추첨 (어디로 가봥)',
                    '사진 EXIF GPS 위치·촬영일 자동 인식 여행 지도',
                    '나만의 여행도감 및 연월·지역별 검색',
                    '전국 시·도 방문 스탬프 및 사진첩',
                    '공개 여행 피드 공유 및 비공개 여행 기록 보관',
                ],
            },
        ]
    else:
        crumbs = [{'@type': 'ListItem', 'position': 1, 'name': '여행가봥 홈', 'item': origin + '/'}]
        if is_blog_post:
            crumbs.append({'@type': 'ListItem', 'position': 2, 'name': '여행가봥 블로그', 'item': origin + '/blog/'})
            crumbs.append({'@type': 'ListItem', 'position': 3, 'name': title.split(' ·')[0], 'item': url})
        else:
            crumbs.append({'@type': 'ListItem', 'position': 2, 'name': title.split(' ·')[0], 'item': url})
        graph.append({'@type': 'BreadcrumbList', 'itemListElement': crumbs})

    if path == '/faq/' and sections:
        graph.append({
            '@type': 'FAQPage',
            '@id': url + '#faq',
            'mainEntity': [
                {
                    '@type': 'Question',
                    'name': q,
                    'acceptedAnswer': {'@type': 'Answer', 'text': strip_html(a)},
                }
                for q, a in sections
            ],
        })

    if is_blog_post:
        graph.append({
            '@type': 'BlogPosting',
            'headline': title.split(' ·')[0],
            'description': desc,
            'keywords': keywords,
            'mainEntityOfPage': url,
            'image': origin + '/assets/map.webp',
            'datePublished': '2026-11-28' if path == '/blog/first-trip/' else lastmod,
            'dateModified': lastmod,
            'inLanguage': 'ko-KR',
            'author': {'@id': origin + '/#organization', '@type': 'Organization', 'name': '여행가봥'},
            'publisher': {'@id': origin + '/#organization', '@type': 'Organization', 'name': '여행가봥', 'logo': {'@type': 'ImageObject', 'url': origin + '/assets/icon.png'}},
        })

    tags = (
        f'<link rel="canonical" href="{url}">'
        f'<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1">'
        f'<meta name="description" content="{desc_esc}">'
        f'<meta name="keywords" content="{keywords_esc}">'
    )
    for k, v in {
        'title': title_esc,
        'description': desc_esc,
        'url': url,
        'type': 'article' if is_blog_post else 'website',
        'image': origin + '/assets/map.webp',
        'image:alt': '여행가봥 국내 여행 지도와 사진 핀, 여행도감 예시 화면',
        'locale': 'ko_KR',
        'site_name': '여행가봥',
    }.items():
        tags += f'<meta property="og:{k}" content="{v}">'
    tags += (
        '<meta name="twitter:card" content="summary_large_image">'
        f'<meta name="twitter:title" content="{title_esc}">'
        f'<meta name="twitter:description" content="{desc_esc}">'
        f'<meta name="twitter:image" content="{origin}/assets/map.webp">'
        '<script type="application/ld+json">'
        + json.dumps({'@context': 'https://schema.org', '@graph': graph}, ensure_ascii=False)
        + '</script>'
        '<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-6780853745471122" crossorigin="anonymous"></script>'
    )
    return re.sub(r'(?m)^[ \t]+$', '', html).replace('</head>', '<!-- seo -->' + tags + '<!-- /seo --></head>')


home = root / 'index.html'
s = home.read_text()
s = re.sub(r'<title>.*?</title>', f'<title>{escape(home_title)}</title>', s, count=1, flags=re.S)
if 'aria-label="서비스 안내"' in s:
    s = re.sub(r'<nav aria-label="서비스 안내".*?</nav>', nav, s, count=1, flags=re.S)
else:
    s = s.replace('<footer', nav + '\n<footer', 1).replace('</footer>', consent + '</footer>', 1)
home.write_text(decorate(s, '/', home_title, home_desc, home_keywords))

sitemap_entries = [('/', '1.0', 'weekly')]
for slug, (name, seo_title, desc, keywords, sections, cta_href, cta_label) in pages.items():
    path = '/' + slug + '/'
    priority = '0.9' if slug in ('random', 'stamp', 'features') else '0.8'
    sitemap_entries.append((path, priority, 'weekly' if priority == '0.9' else 'monthly'))
    body = ''.join(f'<section><h2>{h}</h2><p>{p}</p></section>' for h, p in sections)
    if slug == 'blog/first-trip':
        body += '<figure><img width="390" height="740" loading="lazy" src="/assets/compose.webp" alt="전주 여행 사진을 선택한 여행가봥 작성 화면"><figcaption>예시 화면 · 사진 출처는 <a href="/#features">홈페이지 하단</a>에서 확인할 수 있습니다.</figcaption></figure>'
    elif slug in ('random', 'stamp'):
        body += '<figure><img width="390" height="740" loading="lazy" src="/assets/map.webp" alt="국내 여행 사진 핀이 표시된 여행가봥 지도 예시"><figcaption>여행가봥 지도 예시 화면 · 사진 출처는 <a href="/#features">홈페이지 하단</a>에서 확인할 수 있습니다.</figcaption></figure>'
    html = (
        f'<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
        f'<title>{escape(seo_title)}</title><link rel="stylesheet" href="/styles.css"><link rel="icon" href="/assets/icon.png"></head>'
        f'<body><a class="skip" href="#main">본문으로 건너뛰기</a>'
        f'<header class="wrap resources"><a class="brand" href="/"><img src="/assets/icon.png" width="42" height="42" alt="여행가봥 로고">여행가봥</a></header>'
        f'<main class="reading" id="main"><h1>{escape(name)}</h1><p>{escape(desc)}</p>{body}'
        f'<a class="button" href="{cta_href}">{escape(cta_label)}</a></main>'
        f'{nav}<footer class="wrap resources"><a href="/legal/">약관정보</a>{consent}</footer></body></html>'
    )
    file = root / slug / 'index.html'
    file.parent.mkdir(parents=True, exist_ok=True)
    file.write_text(decorate(html, path, seo_title, desc, keywords, sections))

for file in sorted((root / 'legal').glob('*.html')):
    path = '/legal/' + ('' if file.stem == 'index' else file.stem)
    s = file.read_text()
    title = re.search('<title>(.*?)</title>', s)[1]
    if file.stem == 'privacy' and '선택 방문 통계' not in s:
        s = s.replace('</main>', '<h2>홍보 사이트의 선택 방문 통계</h2><p>방문 통계를 사용하도록 설정한 경우에만, 동의 후 Google Analytics로 홍보 페이지 조회와 웹앱 열기·스토어 이동을 측정합니다. 동의는 사이트 하단 방문 통계 설정에서 철회할 수 있습니다. 여행 기록, 사진, 계정 식별자는 이벤트에 포함하지 않습니다.</p></main>')
    sitemap_entries.append((path, '0.3', 'yearly'))
    file.write_text(decorate(s, path, title, '여행가봥 ' + title.split(' ·')[0] + ' 공식 안내입니다.', '여행가봥, ' + title.split(' ·')[0]))

(root / 'sitemap.xml').write_text(
    '<?xml version="1.0" encoding="UTF-8"?>\n'
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
    + ''.join(
        f'  <url><loc>{origin + p}</loc><lastmod>{lastmod}</lastmod><changefreq>{freq}</changefreq><priority>{prio}</priority></url>\n'
        for p, prio, freq in sitemap_entries
    )
    + '</urlset>\n'
)
