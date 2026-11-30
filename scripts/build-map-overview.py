"""번들 원자료로 전국 표시용 육지·내륙 경계와 무손실 탭 판정 자료를 재생성한다."""
import base64
import gzip
import hashlib
import json
import sys
from collections import defaultdict
from itertools import combinations
from pathlib import Path

from shapely import line_merge, make_valid, set_precision, union_all
from shapely.geometry import LineString, MultiPolygon, Polygon, box, mapping, shape

maps = Path(__file__).resolve().parents[1] / 'frontend/src/data/maps'


def encode(data):
    return json.dumps(data, ensure_ascii=False, separators=(',', ':')).encode()


def polygons(geometry):
    if geometry.geom_type == 'Polygon':
        yield geometry
    else:
        for part in getattr(geometry, 'geoms', ()):
            yield from polygons(part)


def land(geometry, tolerance):
    parts = []
    for poly in polygons(geometry):
        if poly.area >= tolerance ** 2:
            reduced = set_precision(poly.simplify(tolerance), .001)
            parts.extend(p for p in polygons(reduced) if not p.is_empty)
    result = MultiPolygon(parts)
    if not result.is_valid:
        result = MultiPolygon(polygons(union_all(parts, grid_size=.001)))
    assert result.is_valid
    return result


def feature(geometry, properties):
    return dict(type='Feature', properties=properties, bbox=geometry.bounds, geometry=mapping(geometry))


def border_arcs(rings, anchors):
    arcs = defaultdict(list)
    for ring in rings:
        indices = [i for i, xy in enumerate(ring) if xy in anchors]
        if len(indices) < 2:
            continue
        for start, end in zip(indices, indices[1:] + indices[:1]):
            points = ring[start:end+1] if start < end else ring[start:] + ring[:end+1]
            key = tuple(sorted((points[0], points[-1])))
            arcs[key].append(LineString(points))
    return arcs


provinces = json.loads((maps/'osm-provinces.json').read_bytes())
display, hits, rings_by_code, vertices = [], [], {}, {}
for f in provinces:
    code = f['properties']['code']
    geom = shape(f['geometry'])
    display.append(feature(land(geom, .004), f['properties']))
    hits.append(dict(properties=f['properties'], bbox=geom.bounds,
                     outline=base64.b64encode(gzip.compress(encode(f['geometry']), mtime=0)).decode()))
    rings = [list(r.coords)[:-1] for p in polygons(geom) for r in [p.exterior, *p.interiors]]
    rings_by_code[code] = rings
    vertices[code] = {xy for ring in rings for xy in ring}

# 행정면이 각자 단순화되어 공유선의 중간 꼭짓점이 다를 수 있다.
# 양쪽 원본에 같은 두 끝점과 같은 경로가 있는 구간만 그린다.
lines, neighbours = [], set()
for a, b in combinations(vertices, 2):
    shared = vertices[a] & vertices[b]
    if len(shared) < 2:
        continue
    left, right = (border_arcs(rings_by_code[c], shared) for c in (a, b))
    for key in left.keys() & right.keys():
        for arc in left[key]:
            if any(arc.hausdorff_distance(other) <= .003 for other in right[key]):
                lines.append(arc)
                neighbours.update((a, b))
mesh = set_precision(line_merge(union_all(lines)).simplify(.002), .001)
assert mesh.geom_type == 'MultiLineString' and mesh.is_valid and neighbours == vertices.keys() - {'50'}

raw = Path(sys.argv[1]).read_bytes()
if hashlib.sha256(raw).hexdigest() != '239eec57ac17f100a11e2536cffc56752c318b50ae765b0918ff7aab4ce8f255':
    raise ValueError('Expected Natural Earth v5.1.2 ne_10m_admin_0_countries.geojson')
koreas = {f['properties']['ADM0_A3']: shape(f['geometry']) for f in json.loads(raw)['features']
          if f['properties']['ADM0_A3'] in ('KOR', 'PRK')}
border = set_precision(line_merge(koreas['KOR'].boundary.intersection(koreas['PRK'].boundary)).simplify(.002), .001)
assert border.geom_type == 'LineString' and border.bounds[0] < 126.7 and border.bounds[2] > 128.3

near = box(118, 29, 146, 45)


def coastline(poly):
    if not poly.intersects(near):
        return land(poly, .18)
    if near.covers(poly):
        return land(poly, .005)
    # 해안이 아시아 범위를 드나드는 실제 꼭짓점에서만 단순화 정밀도를 바꾼다.
    # 면 자체를 직사각형으로 자르면 대륙 한가운데에 가짜 직선이 생긴다.
    points = list(poly.exterior.coords)[:-1]
    inside = [118 <= x <= 146 and 29 <= y <= 45 for x, y in points]
    cuts = [i for i, flag in enumerate(inside) if flag != inside[i-1]]
    if not cuts:
        return land(poly, .005 if inside[0] else .18)
    outline = []
    for i, j in zip(cuts, cuts[1:] + cuts[:1]):
        run = points[i:j+1] if i < j else points[i:] + points[:j+1]
        outline.extend(list(LineString(run).simplify(.005 if inside[i] else .18).coords)[:-1])
    return land(make_valid(Polygon(outline, poly.interiors)), .001)


foreign = json.loads((maps/'outline-world.json').read_bytes())['features']
# 국내 시도 사이의 원자료 단순화 틈은 대한민국 내부에서만 채운다.
globe = union_all([shape(f['geometry']) for f in foreign + provinces] + [koreas['KOR'].buffer(-.015)], grid_size=.0001)
groups = defaultdict(list)
for poly in polygons(globe):
    for part in polygons(coastline(poly)):
        if part.is_empty:
            continue
        west, south, _, _ = part.bounds
        groups[int(west // 10), int(south // 10)].append(part)
world = [feature(union_all(parts, grid_size=.001), {}) for parts in groups.values()]

out = maps/'light'
(out/'osm-overview.json').write_bytes(encode(dict(world=world, provinces=display, borders=feature(mesh, {'level':'province-boundary'}),
                                                  division=feature(border, {'level':'korean-border'}))))
(out/'osm-hit.json').write_bytes(encode(hits))
