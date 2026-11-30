"""배포된 국내 OSM 줌 10 타일에서 도 전체 맞춤에 쓰는 작은 XYZ를 만든다."""
from collections import defaultdict
from functools import partial
import hashlib
import json
import math
from pathlib import Path

import mapbox_vector_tile as mvt
from shapely import STRtree, line_merge, make_valid, union_all
from shapely.affinity import translate
from shapely.geometry import MultiLineString, box, shape

frontend = Path(__file__).resolve().parents[1] / 'frontend'
maps = frontend / 'src/data/maps'
tiles = frontend / 'public/boundary-tiles'
source = tiles / json.loads((maps / 'osm-version.json').read_text()) / '10'
extent = 4096
core = box(0, 0, extent, extent)
rivers = {'한강', '북한강', '남한강', '낙동강', '금강', '영산강', '섬진강', '남강'}
groups = defaultdict(list)
labels = {}


def parts(geometry, wanted):
    if geometry.is_empty:
        return
    if geometry.geom_type == wanted:
        yield geometry
    elif hasattr(geometry, 'geoms'):
        for part in geometry.geoms:
            yield from parts(part, wanted)


for file in sorted(source.glob('*/*.pbf')):
    data = mvt.decode(file.read_bytes(), default_options={'y_coord_down': True})
    move = partial(translate, xoff=int(file.parent.name)*extent, yoff=int(file.stem)*extent)
    land = {f['properties']['code']: make_valid(shape(f['geometry'])).buffer(-12)
            for f in data['province']['features']}
    drawn = {}
    for f in sorted(data['district-line']['features'], key=lambda f:f['properties']['code']):
        parent = f['properties']['parentCode']
        if parent in land:
            # 광역도의 해안과 시도선은 기존 지도가 그린다. 여기에는 내부 선만 남긴다.
            inner = shape(f['geometry']).intersection(land[parent]).intersection(core)
            # 맞닿은 두 시군구가 공유하는 선을 한 번만 그린다.
            if parent in drawn:
                inner = inner.difference(drawn[parent])
            if inner.is_empty:
                continue
            drawn[parent] = union_all([drawn.get(parent), inner.buffer(8)])
            groups['district', parent].extend(move(g) for g in parts(inner, 'LineString'))
    for f in data['district-labels']['features']:
        p, point = f['properties'], shape(f['geometry'])
        if core.covers(point):
            labels[p['code']] = {'geometry': move(point), 'properties': {'kind':'name', 'name':p['name']}}
    for f in data['detail']['features']:
        p = f['properties']
        kind, name = p['kind'], p['name']
        if not name or not (kind == 'river' and name in rivers or kind == 'park' or
                            kind == 'water' and name.endswith(('호', '호수', '저수지'))):
            continue
        geom = make_valid(shape(f['geometry'])).intersection(core)
        groups[kind, name].extend(move(g) for g in parts(geom, 'LineString' if kind == 'river' else 'Polygon'))

features = list(labels.values())
for (kind, name), pieces in sorted(groups.items()):
    merged = union_all(pieces, grid_size=2)
    props = {'kind':kind, 'parentCode':name} if kind == 'district' else {'kind':kind}
    if kind in ('district', 'river'):
        geoms = parts(line_merge(merged), 'LineString')
    else:
        # 줌 6에서 화면 한 픽셀 면적에 못 미치는 공원과 수면은 동네 지도에서 보여준다.
        geoms = (g for g in parts(merged, 'Polygon') if g.area >= 128**2)
    features.extend({'geometry':g, 'properties':props} for g in geoms)
if not all(any(f['properties']['kind'] == k for f in features) for k in ('district','river','park','water','name')):
    raise ValueError('Incomplete OSM regional overview')


def tile_x(lng, n):
    return int((lng+180)/360*n)


def tile_y(lat, n):
    return int((1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n)


output = {}
for z in range(5, 9):
    n, span = 2**z, extent * 2**(10-z)
    geoms = [f['geometry'].simplify(span/512*.35) for f in features]
    tree = STRtree(geoms)
    for x in range(tile_x(124,n), tile_x(132,n)+1):
        for y in range(tile_y(39,n), tile_y(33,n)+1):
            bounds = (x*span, y*span, (x+1)*span, (y+1)*span)
            clip = box(*bounds).buffer(span/128, join_style='mitre')
            items = []
            lines = defaultdict(list)
            for i in sorted(tree.query(clip)):
                for g in parts(geoms[i].intersection(clip), geoms[i].geom_type):
                    props = features[i]['properties']
                    if g.geom_type == 'LineString':
                        lines[tuple(props.items())].append(g)
                    else:
                        items.append({'geometry':g, 'properties':props})
            items.extend({'geometry':MultiLineString(pieces), 'properties':dict(props)}
                         for props, pieces in lines.items())
            output[f'{z}/{x}/{y}.pbf'] = mvt.encode({'name':'regional', 'features':items},
                default_options={'quantize_bounds':bounds, 'extents':extent, 'y_coord_down':True})

hashsum = hashlib.sha256()
for key, value in output.items():
    hashsum.update(key.encode())
    hashsum.update(value)
version = 'regional-' + hashsum.hexdigest()[:12]
for key, value in output.items():
    target = tiles / version / key
    target.parent.mkdir(exist_ok=True, parents=True)
    target.write_bytes(value)
(maps / 'osm-regional-version.json').write_text(json.dumps(version)+'\n')
print(version, len(output), 'tiles,', sum(map(len, output.values())), 'bytes')
