#!/usr/bin/env python3
"""
Shrunk — Nationwide Kroger Price Scraper (Wide Coverage Edition)
=================================================================
Hits 200+ zip codes across every Kroger market — big cities, mid-size cities,
college towns, suburbs. Grabs 2-3 stores per zip and moves on fast.

Kroger banners: Kroger, Mariano's, Ralphs, Fred Meyer, King Soopers,
Harris Teeter, Fry's, Smith's, QFC, Pick 'n Save, Baker's, City Market

Usage:
    python nationwide_scrape.py                       # Full nationwide run
    python nationwide_scrape.py --region south        # Just one region group
    python nationwide_scrape.py --limit 5             # Fewer products per term
    python nationwide_scrape.py --dry-run             # Preview mode
    python nationwide_scrape.py --resume              # Resume from last zip
    python nationwide_scrape.py --quick               # Fast mode: 5 categories
    python nationwide_scrape.py --blitz               # Blitz mode: 3 categories, 3 products, 2 stores
"""

import os
import sys
import json
import time
import argparse
from datetime import datetime

# Fix Windows UTF-8 console
if sys.platform == "win32":
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stderr.reconfigure(encoding="utf-8")

# Import the core scraper
from kroger_scraper import run_scraper, CATEGORIES

# ---------------------------------------------------------------------------
# Nationwide zip code coverage — 200+ zips, wide spread
# Strategy: 1-2 zips per city, hit everything, move fast
# ---------------------------------------------------------------------------
REGIONS = {
    # ===== MIDWEST =====
    "chicago": {
        "label": "Chicago Metro (Mariano's)",
        "zips": ["60614", "60611", "60647", "60540", "60062", "60201"],
    },
    "ohio_major": {
        "label": "Ohio — Columbus, Cleveland, Cincinnati (Kroger)",
        "zips": ["43215", "44113", "45202"],
    },
    "ohio_mid": {
        "label": "Ohio — Dayton, Toledo, Akron, Youngstown (Kroger)",
        "zips": ["45402", "43604", "44308", "44503"],
    },
    "michigan": {
        "label": "Michigan — Detroit, Grand Rapids, Ann Arbor, Lansing (Kroger)",
        "zips": ["48226", "49503", "48104", "48933"],
    },
    "indiana": {
        "label": "Indiana — Indianapolis, Fort Wayne, Bloomington, South Bend (Kroger)",
        "zips": ["46204", "46802", "47401", "46601"],
    },
    "wisconsin": {
        "label": "Wisconsin — Milwaukee, Madison, Green Bay (Pick 'n Save)",
        "zips": ["53202", "53711", "54301"],
    },
    "illinois_downstate": {
        "label": "Illinois — Springfield, Peoria, Champaign, Rockford",
        "zips": ["62701", "61602", "61820", "61101"],
    },
    "missouri_kansas": {
        "label": "Missouri/Kansas — St. Louis, KC, Wichita, Springfield MO",
        "zips": ["63101", "64106", "67202", "65806"],
    },
    "iowa_nebraska": {
        "label": "Iowa/Nebraska — Des Moines, Omaha, Cedar Rapids",
        "zips": ["50309", "68102", "52401"],
    },
    "minnesota": {
        "label": "Minnesota — Minneapolis, St. Paul, Rochester",
        "zips": ["55401", "55101", "55901"],
    },

    # ===== SOUTH — TEXAS =====
    "texas_major": {
        "label": "Texas — Houston, Dallas, San Antonio, Austin (Kroger)",
        "zips": ["77002", "75201", "78205", "78701"],
    },
    "texas_mid": {
        "label": "Texas — Fort Worth, El Paso, Lubbock, Corpus Christi, Beaumont",
        "zips": ["76102", "79901", "79401", "78401", "77701"],
    },
    "texas_suburbs": {
        "label": "Texas — Katy, Plano, Sugar Land, Frisco",
        "zips": ["77494", "75024", "77478", "75034"],
    },

    # ===== SOUTH — SOUTHEAST =====
    "georgia": {
        "label": "Georgia — Atlanta, Savannah, Augusta, Athens, Macon (Kroger)",
        "zips": ["30308", "31401", "30901", "30601", "31201"],
    },
    "tennessee": {
        "label": "Tennessee — Nashville, Memphis, Knoxville, Chattanooga (Kroger)",
        "zips": ["37203", "38103", "37919", "37421"],
    },
    "carolina_major": {
        "label": "Carolinas — Charlotte, Raleigh, Charleston (Harris Teeter)",
        "zips": ["28202", "27601", "29401"],
    },
    "carolina_mid": {
        "label": "Carolinas — Durham, Greenville SC, Asheville, Wilmington, Columbia",
        "zips": ["27701", "29607", "28801", "28401", "29201"],
    },
    "virginia_major": {
        "label": "Virginia — Richmond, Norfolk, Arlington (Kroger, Harris Teeter)",
        "zips": ["23219", "23510", "22201"],
    },
    "virginia_mid": {
        "label": "Virginia — Charlottesville, Roanoke, Virginia Beach, Fredericksburg",
        "zips": ["22902", "24011", "23452", "22401"],
    },
    "kentucky": {
        "label": "Kentucky — Louisville, Lexington, Bowling Green, Covington (Kroger HQ state)",
        "zips": ["40202", "40503", "42101", "41011"],
    },
    "alabama": {
        "label": "Alabama — Birmingham, Huntsville, Montgomery, Mobile (Kroger)",
        "zips": ["35203", "35801", "36104", "36602"],
    },
    "mississippi": {
        "label": "Mississippi — Jackson, Gulfport, Hattiesburg",
        "zips": ["39201", "39501", "39401"],
    },
    "louisiana": {
        "label": "Louisiana — New Orleans, Baton Rouge, Shreveport",
        "zips": ["70112", "70801", "71101"],
    },
    "arkansas": {
        "label": "Arkansas — Little Rock, Fayetteville, Fort Smith",
        "zips": ["72201", "72701", "72901"],
    },
    "florida_north": {
        "label": "Florida — Jacksonville, Tallahassee, Gainesville",
        "zips": ["32202", "32301", "32601"],
    },
    "west_virginia": {
        "label": "West Virginia — Charleston, Morgantown, Huntington (Kroger)",
        "zips": ["25301", "26505", "25701"],
    },

    # ===== WEST — CALIFORNIA =====
    "la_metro": {
        "label": "Los Angeles Metro (Ralphs, Food 4 Less)",
        "zips": ["90001", "90024", "90802", "91101", "91302"],
    },
    "california_north": {
        "label": "NorCal — San Francisco, Sacramento, San Jose, Oakland",
        "zips": ["94102", "95814", "95112", "94612"],
    },
    "california_mid": {
        "label": "Central Cal — Fresno, Bakersfield, Santa Barbara, San Luis Obispo",
        "zips": ["93720", "93301", "93101", "93401"],
    },
    "san_diego": {
        "label": "San Diego (Ralphs)",
        "zips": ["92101", "92612"],
    },
    "california_inland": {
        "label": "Inland Empire — Riverside, San Bernardino, Palm Springs",
        "zips": ["92501", "92401", "92262"],
    },

    # ===== WEST — PACIFIC NW =====
    "oregon": {
        "label": "Oregon — Portland, Eugene, Salem, Bend, Medford (Fred Meyer)",
        "zips": ["97201", "97401", "97301", "97702", "97501"],
    },
    "washington_major": {
        "label": "Washington — Seattle, Tacoma, Bellevue (Fred Meyer, QFC)",
        "zips": ["98101", "98402", "98004"],
    },
    "washington_mid": {
        "label": "Washington — Spokane, Olympia, Bellingham, Yakima, Tri-Cities",
        "zips": ["99201", "98501", "98225", "98901", "99301"],
    },

    # ===== WEST — MOUNTAIN =====
    "colorado_major": {
        "label": "Colorado — Denver, Colorado Springs, Boulder (King Soopers)",
        "zips": ["80202", "80903", "80304"],
    },
    "colorado_mid": {
        "label": "Colorado — Fort Collins, Durango, Grand Junction, Pueblo, Aspen",
        "zips": ["80524", "81301", "81501", "81003", "81611"],
    },
    "arizona": {
        "label": "Arizona — Phoenix, Scottsdale, Tucson, Mesa, Flagstaff (Fry's)",
        "zips": ["85004", "85251", "85701", "85201", "86001"],
    },
    "nevada": {
        "label": "Nevada — Las Vegas, Reno, Henderson (Smith's)",
        "zips": ["89101", "89501", "89052"],
    },
    "utah": {
        "label": "Utah — Salt Lake City, Provo, Ogden, Park City (Smith's)",
        "zips": ["84101", "84604", "84401", "84060"],
    },
    "new_mexico": {
        "label": "New Mexico — Albuquerque, Santa Fe, Las Cruces (Smith's)",
        "zips": ["87101", "87505", "88001"],
    },
    "idaho": {
        "label": "Idaho — Boise, Idaho Falls, Coeur d'Alene (Fred Meyer)",
        "zips": ["83702", "83401", "83814"],
    },
    "montana": {
        "label": "Montana — Billings, Missoula, Great Falls",
        "zips": ["59101", "59801", "59401"],
    },
    "wyoming": {
        "label": "Wyoming — Cheyenne, Casper, Jackson (Smith's)",
        "zips": ["82001", "82601", "83001"],
    },
    "alaska": {
        "label": "Alaska — Anchorage, Fairbanks (Fred Meyer)",
        "zips": ["99501", "99701"],
    },

    # ===== EAST — DC/MID-ATLANTIC =====
    "dc_maryland": {
        "label": "DC/Maryland — Washington, Baltimore, Bethesda, Annapolis (Harris Teeter)",
        "zips": ["20001", "21201", "20815", "21401"],
    },
    "delaware": {
        "label": "Delaware — Wilmington, Dover",
        "zips": ["19801", "19901"],
    },

    # ===== COLLEGE TOWNS (strong grocery traffic) =====
    "college_towns": {
        "label": "College Towns — Ann Arbor, Athens GA, Blacksburg, Chapel Hill, etc.",
        "zips": [
            "48104",  # Ann Arbor MI
            "30601",  # Athens GA
            "24060",  # Blacksburg VA (Virginia Tech)
            "27514",  # Chapel Hill NC
            "40506",  # Lexington KY (UK)
            "47906",  # West Lafayette IN (Purdue)
            "16801",  # State College PA (Penn State)
            "22903",  # Charlottesville VA (UVA)
            "37996",  # Knoxville TN (UT)
            "29631",  # Clemson SC
            "74074",  # Stillwater OK (Oklahoma State)
            "66045",  # Lawrence KS (KU)
            "26506",  # Morgantown WV (WVU)
            "30332",  # Atlanta GA (Georgia Tech)
            "43210",  # Columbus OH (OSU)
        ],
    },

    # ===== SMALL-MID CITIES (mix it up) =====
    "hidden_gems": {
        "label": "Smaller cities — Bozeman, Bend, Savannah, Asheville, etc.",
        "zips": [
            "59715",  # Bozeman MT
            "37604",  # Johnson City TN
            "28803",  # South Asheville NC
            "40361",  # Paris KY (horse country)
            "80501",  # Longmont CO
            "97330",  # Corvallis OR
            "83706",  # South Boise ID
            "89503",  # NW Reno NV
            "84602",  # Provo UT (BYU area)
            "85281",  # Tempe AZ (ASU)
            "92373",  # Redlands CA
            "30080",  # Smyrna GA
            "37064",  # Franklin TN
            "44256",  # Medina OH
            "48167",  # Northville MI
        ],
    },
}

# Group regions for CLI convenience
REGION_GROUPS = {
    "midwest": ["chicago", "ohio_major", "ohio_mid", "michigan", "indiana",
                 "wisconsin", "illinois_downstate", "missouri_kansas",
                 "iowa_nebraska", "minnesota"],
    "south": ["texas_major", "texas_mid", "texas_suburbs", "georgia",
              "tennessee", "carolina_major", "carolina_mid", "virginia_major",
              "virginia_mid", "kentucky", "alabama", "mississippi",
              "louisiana", "arkansas", "florida_north", "west_virginia"],
    "west": ["la_metro", "california_north", "california_mid", "san_diego",
             "california_inland", "oregon", "washington_major", "washington_mid",
             "colorado_major", "colorado_mid", "arizona", "nevada", "utah",
             "new_mexico", "idaho", "montana", "wyoming", "alaska"],
    "east": ["dc_maryland", "delaware"],
    "california": ["la_metro", "california_north", "california_mid",
                    "san_diego", "california_inland"],
    "texas": ["texas_major", "texas_mid", "texas_suburbs"],
    "diverse": ["college_towns", "hidden_gems"],
}

# Progress tracking file
PROGRESS_FILE = os.path.join(os.path.dirname(__file__), ".scrape_progress.json")

# Quick mode: top 5 shrinkflation categories
QUICK_CATEGORIES = dict(list(CATEGORIES.items())[:5])
# Blitz mode: top 3 only — fastest possible coverage
BLITZ_CATEGORIES = dict(list(CATEGORIES.items())[:3])


def load_progress():
    """Load progress from previous run."""
    if os.path.exists(PROGRESS_FILE):
        with open(PROGRESS_FILE, "r") as f:
            return json.load(f)
    return {"completed_zips": [], "started_at": None}


def save_progress(progress):
    """Save progress for resume capability."""
    with open(PROGRESS_FILE, "w") as f:
        json.dump(progress, f, indent=2)


def get_all_zips(region_filter=None):
    """Get all zip codes, optionally filtered by region."""
    zips = []
    seen = set()

    if region_filter:
        if region_filter in REGION_GROUPS:
            region_keys = REGION_GROUPS[region_filter]
        else:
            region_keys = [region_filter]

        for key in region_keys:
            if key in REGIONS:
                for z in REGIONS[key]["zips"]:
                    if z not in seen:
                        zips.append((z, REGIONS[key]["label"]))
                        seen.add(z)
            else:
                print(f"[WARN] Unknown region: {key}")
    else:
        for key, region in REGIONS.items():
            for z in region["zips"]:
                if z not in seen:
                    zips.append((z, region["label"]))
                    seen.add(z)

    return zips


def run_nationwide(region_filter=None, limit=10, dry_run=False,
                   resume=False, quick=False, blitz=False,
                   stores_per_zip=3):
    """Run the scraper across all configured zip codes."""
    zips = get_all_zips(region_filter)
    total = len(zips)

    if blitz:
        cats = BLITZ_CATEGORIES
        mode_label = "blitz (3 categories)"
    elif quick:
        cats = QUICK_CATEGORIES
        mode_label = "quick (5 categories)"
    else:
        cats = CATEGORIES
        mode_label = f"full ({len(CATEGORIES)} categories)"

    print("=" * 70)
    print("  SHRUNK — Nationwide Kroger Price Scraper")
    print(f"  Total zip codes: {total}")
    print(f"  Mode: {mode_label}")
    print(f"  Products per term: {limit}")
    print(f"  Stores per zip: {stores_per_zip}")
    print(f"  Dry run: {dry_run}")
    if region_filter:
        print(f"  Region filter: {region_filter}")
    print("=" * 70)

    # Load progress for resume
    progress = load_progress() if resume else {
        "completed_zips": [],
        "started_at": datetime.utcnow().isoformat(),
    }

    completed = set(progress.get("completed_zips", []))
    remaining = [(z, label) for z, label in zips if z not in completed]

    if resume and completed:
        print(f"\n[RESUME] Skipping {len(completed)} already-completed zips")
        print(f"[RESUME] {len(remaining)} zips remaining\n")

    if not remaining:
        print("\n[DONE] All zip codes already scraped!")
        return

    for i, (zip_code, label) in enumerate(remaining, 1):
        print(f"\n{'#' * 70}")
        print(f"  ZIP {i}/{len(remaining)}: {zip_code} — {label}")
        print(f"  Overall: {len(completed) + i}/{total}")
        print(f"{'#' * 70}")

        try:
            run_scraper(
                zip_code=zip_code,
                limit_per_term=limit,
                dry_run=dry_run,
                categories=cats,
                store_limit=stores_per_zip,
            )

            progress["completed_zips"].append(zip_code)
            save_progress(progress)
            print(f"\n[SAVED] {len(progress['completed_zips'])}/{total} zips done")

        except KeyboardInterrupt:
            print(f"\n\n[INTERRUPTED] Progress saved. Run with --resume to continue.")
            save_progress(progress)
            sys.exit(0)

        except Exception as e:
            print(f"\n[ERROR] Failed on zip {zip_code}: {e}")
            print(f"  Skipping...")
            progress["completed_zips"].append(zip_code)
            save_progress(progress)

        # Rate limit — shorter for blitz mode
        if i < len(remaining):
            wait = 2 if blitz else 3 if quick else 5
            print(f"\n[WAIT] {wait}s before next zip...")
            time.sleep(wait)

    print(f"\n{'=' * 70}")
    print(f"  NATIONWIDE SCRAPE COMPLETE!")
    print(f"  Zip codes processed: {len(progress['completed_zips'])}")
    print(f"  Started: {progress.get('started_at', 'unknown')}")
    print(f"  Finished: {datetime.utcnow().isoformat()}")
    print(f"{'=' * 70}")

    if os.path.exists(PROGRESS_FILE):
        os.remove(PROGRESS_FILE)
        print("[CLEANUP] Progress file removed")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(
        description="Shrunk — Nationwide Kroger Price Scraper"
    )
    parser.add_argument(
        "--region", default=None,
        help=f"Region filter. Groups: {', '.join(REGION_GROUPS.keys())}. "
             f"Sub-regions: {', '.join(REGIONS.keys())}"
    )
    parser.add_argument(
        "--limit", type=int, default=10,
        help="Max products per search term (default: 10)"
    )
    parser.add_argument(
        "--dry-run", action="store_true",
        help="Preview only, don't write to database"
    )
    parser.add_argument(
        "--resume", action="store_true",
        help="Resume from last saved progress"
    )
    parser.add_argument(
        "--quick", action="store_true",
        help="Quick mode: top 5 categories"
    )
    parser.add_argument(
        "--blitz", action="store_true",
        help="Blitz mode: top 3 categories, fastest coverage"
    )
    parser.add_argument(
        "--stores", type=int, default=3,
        help="Max stores per zip code (default: 3)"
    )
    parser.add_argument(
        "--list-regions", action="store_true",
        help="Show all available regions and exit"
    )
    parser.add_argument(
        "--count", action="store_true",
        help="Just count zip codes and exit"
    )

    args = parser.parse_args()

    if args.list_regions:
        print("REGION GROUPS:")
        for group, subs in REGION_GROUPS.items():
            total_zips = sum(len(REGIONS[s]["zips"]) for s in subs if s in REGIONS)
            print(f"  {group:15s} — {total_zips:3d} zips")
        print("\nSUB-REGIONS:")
        for key, region in REGIONS.items():
            print(f"  {key:25s} — {region['label'][:50]:50s} ({len(region['zips'])} zips)")
        total = len(get_all_zips())
        print(f"\nTotal unique zip codes: {total}")
        sys.exit(0)

    if args.count:
        zips = get_all_zips(args.region)
        print(f"Zip codes: {len(zips)}")
        sys.exit(0)

    run_nationwide(
        region_filter=args.region,
        limit=args.limit,
        dry_run=args.dry_run,
        resume=args.resume,
        quick=args.quick,
        blitz=args.blitz,
        stores_per_zip=args.stores,
    )
