import os
import time
import json
import csv
import io
from datetime import date, timedelta
from pathlib import Path
import urllib.request
from dotenv import load_dotenv

load_dotenv()

MAP_KEY = os.getenv("FIRMS_MAP_KEY", "").strip()
# Kalimantan Barat bounding box: west,south,east,north
BBOX = "108.5,-3.2,114.3,2.2"
SOURCE = "VIIRS_SNPP_SP"  # Covers 2015–2025 consistently
OUT_DIR = Path("./data/hotspots")


def fetch_chunk(start_date: date, day_range: int) -> list[dict]:
    url = (
        f"https://firms.modaps.eosdis.nasa.gov/api/area/csv/"
        f"{MAP_KEY}/{SOURCE}/{BBOX}/{day_range}/{start_date.isoformat()}"
    )
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=30) as resp:
        text = resp.read().decode("utf-8").strip()

    if not text or text.startswith("Invalid"):
        raise RuntimeError(f"FIRMS API response for {start_date}: {text[:200]}")

    reader = csv.DictReader(io.StringIO(text))
    return list(reader)


def download_year(year: int) -> Path:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    out_file = OUT_DIR / f"hotspot_{year}.geojson"

    cur = date(year, 1, 1)
    end = min(date(year, 12, 31), date.today())
    features = []

    while cur <= end:
        days_left = (end - cur).days + 1
        step = min(5, days_left)
        rows = fetch_chunk(cur, step)

        for r in rows:
            try:
                lat = float(r["latitude"])
                lon = float(r["longitude"])
            except (KeyError, ValueError):
                continue

            features.append({
                "type": "Feature",
                "geometry": {"type": "Point", "coordinates": [lon, lat]},
                "properties": {
                    "acq_date": r.get("acq_date", ""),
                    "acq_time": r.get("acq_time", ""),
                    "satellite": r.get("satellite", ""),
                    "instrument": r.get("instrument", ""),
                    "confidence": r.get("confidence", ""),
                    "frp": r.get("frp", ""),
                },
            })

        cur += timedelta(days=step)
        time.sleep(0.4)  # Stay polite to NASA FIRMS rate limits

    geojson = {"type": "FeatureCollection", "features": features}
    out_file.write_text(json.dumps(geojson), encoding="utf-8")
    print(f"[{year}] Saved {len(features)} hotspots -> {out_file}")
    return out_file


if __name__ == "__main__":
    if not MAP_KEY:
        raise SystemExit("FIRMS_MAP_KEY is missing in .env")

    for yr in range(2019, 2026):
        download_year(yr)