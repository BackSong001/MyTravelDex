"""Natural Earth v5.1.2 일본 47개 도도부현을 9개 여행 대권역 GeoJSON으로 병합·경량화한다."""
import json
from pathlib import Path
import sys
from shapely import make_valid, set_precision, union_all
from shapely.geometry import MultiPolygon, Polygon, box, mapping, shape

MAPS = Path(__file__).resolve().parents[1] / "frontend/src/data/maps"

# 일본 9개 대권역 (47개 도도부현 전체 1:1 매핑, 대표 도시명 중심)
REGION_SPECS = [
    ("JP-HOKKAIDO", "삿포로", "홋카이도", [142.35, 43.45], ["JP-01"]),
    ("JP-TOHOKU", "센다이", "도호쿠", [140.65, 38.85], ["JP-02", "JP-03", "JP-04", "JP-05", "JP-06", "JP-07"]),
    ("JP-KANTO", "도쿄", "간토", [139.85, 36.15], ["JP-08", "JP-09", "JP-10", "JP-11", "JP-12", "JP-13", "JP-14"]),
    (
        "JP-CHUBU",
        "나고야",
        "주부",
        [137.45, 36.05],
        ["JP-15", "JP-16", "JP-17", "JP-18", "JP-19", "JP-20", "JP-21", "JP-22", "JP-23"],
    ),
    ("JP-KANSAI", "오사카", "간사이", [135.55, 34.75], ["JP-24", "JP-25", "JP-26", "JP-27", "JP-28", "JP-29", "JP-30"]),
    ("JP-CHUGOKU", "히로시마", "주고쿠", [132.85, 34.95], ["JP-31", "JP-32", "JP-33", "JP-34", "JP-35"]),
    ("JP-SHIKOKU", "시코쿠", "시코쿠", [133.55, 33.75], ["JP-36", "JP-37", "JP-38", "JP-39"]),
    ("JP-KYUSHU", "후쿠오카", "규슈", [130.90, 32.85], ["JP-40", "JP-41", "JP-42", "JP-43", "JP-44", "JP-45", "JP-46"]),
    ("JP-OKINAWA", "오키나와", "오키나와", [127.85, 26.45], ["JP-47"]),
]

# 본토·규슈·홋카이도·오키나와·쓰시마 포함, 극원거리 무인암초(미나미토리시마 등) 제외
JAPAN_CLIP = box(122.5, 23.8, 146.2, 45.8)


def extract_polygons(geom):
    if geom.is_empty:
        return []
    if isinstance(geom, Polygon):
        return [geom]
    if isinstance(geom, MultiPolygon):
        return list(geom.geoms)
    out = []
    for g in getattr(geom, "geoms", []):
        out.extend(extract_polygons(g))
    return out


def round_coords(obj, digits=3):
    if isinstance(obj, (list, tuple)):
        if obj and isinstance(obj[0], (int, float)):
            return [round(float(v), digits) for v in obj]
        return [round_coords(v, digits) for v in obj]
    return obj


def main():
    if len(sys.argv) < 2:
        print("Usage: build-japan-regions.py <ne_10m_admin_1_states_provinces.geojson>", file=sys.stderr)
        sys.exit(1)

    raw = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
    by_iso = {}
    for feat in raw["features"]:
        props = feat.get("properties") or {}
        if props.get("adm0_a3") != "JPN":
            continue
        iso = props.get("iso_3166_2")
        if iso:
            by_iso[iso] = make_valid(shape(feat["geometry"]))

    expected_isos = {iso for *_, isos in REGION_SPECS for iso in isos}
    missing = expected_isos - set(by_iso.keys())
    if missing:
        raise ValueError(f"Missing Japan prefectures: {sorted(missing)}")

    features = []
    for code, name, region_name, label_point, isos in REGION_SPECS:
        # 미세한 틈을 없애기 위해 작은 버퍼 결합 후 복원
        merged = union_all([by_iso[iso].buffer(0.002) for iso in isos]).buffer(-0.002)
        merged = make_valid(merged).intersection(JAPAN_CLIP)
        merged = merged.simplify(0.006, preserve_topology=True)
        merged = set_precision(make_valid(merged), 0.001)
        polys = [p for p in extract_polygons(merged) if p.area >= 0.002]
        geom = polys[0] if len(polys) == 1 else MultiPolygon(polys)
        minx, miny, maxx, maxy = geom.bounds
        geom_dict = mapping(geom)
        geom_dict["coordinates"] = round_coords(geom_dict["coordinates"], 3)
        features.append(
            {
                "type": "Feature",
                "properties": {
                    "code": code,
                    "name": name,
                    "regionName": region_name,
                    "level": "japan-region",
                    "point": label_point,
                    "bbox": [round(minx, 3), round(miny, 3), round(maxx, 3), round(maxy, 3)],
                },
                "geometry": geom_dict,
            }
        )

    out_path = MAPS / "japan-regions.json"
    payload = json.dumps({"type": "FeatureCollection", "features": features}, ensure_ascii=False, separators=(",", ":"))
    out_path.write_text(payload + "\n", encoding="utf-8")
    print(f"Wrote {out_path} ({len(features)} regions, {len(payload.encode('utf-8')):,} bytes)")


if __name__ == "__main__":
    main()
