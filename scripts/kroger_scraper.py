#!/usr/bin/env python3
"""
Kroger Price Scraper for Shrunk
================================
Pulls product prices from Kroger-family stores and inserts them into Supabase.

Covers: Kroger, Mariano's, Ralphs, Fred Meyer, King Soopers, Harris Teeter,
        Pick 'n Save, QFC, Baker's, City Market, Smith's, Fry's

Usage:
    python kroger_scraper.py                    # Scrape all default categories
    python kroger_scraper.py --zip 60614        # Scrape stores near a zip code
    python kroger_scraper.py --limit 5          # Limit products per category
    python kroger_scraper.py --dry-run          # Preview without writing to DB
"""

import os
import sys
import json
import time
import argparse
import base64
from datetime import datetime

import requests

# ---------------------------------------------------------------------------
# Configuration — edit these or set as environment variables
# ---------------------------------------------------------------------------
KROGER_CLIENT_ID = os.getenv("KROGER_CLIENT_ID", "shrunk-bbccb4tr")
KROGER_CLIENT_SECRET = os.getenv("KROGER_CLIENT_SECRET", "vdNToPd2UYGH6Lz7WSLJ-OluJNHPmy1T6rtLVlZI")

SUPABASE_URL = os.getenv("SUPABASE_URL", "https://ddlwolshfvjmcvvddpjn.supabase.co")
SUPABASE_SERVICE_KEY = os.getenv("SUPABASE_SERVICE_KEY",
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRkbHdvbHNoZnZqbWN2dmRkcGpuIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3MzYzMDkzNSwiZXhwIjoyMDg5MjA2OTM1fQ.RD1Jvto9L1VPANDta8xd6ChNIFKH26U7cNAK25_JAlU"
)

KROGER_API_BASE = "https://api.kroger.com/v1"
KROGER_AUTH_URL = "https://api.kroger.com/v1/connect/oauth2/token"

# Categories to scrape — maps our Shrunk category to Kroger search terms
CATEGORIES = {
    "Snacks": ["chips", "crackers", "cookies", "granola bars", "pretzels"],
    "Beverages": ["soda", "juice", "sports drinks", "water", "energy drinks"],
    "Cereal": ["cereal", "oatmeal", "granola"],
    "Dairy": ["milk", "yogurt", "cheese", "butter", "cream"],
    "Frozen": ["ice cream", "frozen pizza", "frozen vegetables", "frozen meals"],
    "Pantry": ["peanut butter", "pasta", "rice", "soup", "canned beans"],
    "Condiments": ["ketchup", "mustard", "mayonnaise", "salad dressing", "hot sauce"],
    "Candy": ["chocolate", "candy bars", "gummy candy"],
    "Household": ["paper towels", "toilet paper", "dish soap", "laundry detergent"],
    "Personal Care": ["toothpaste", "shampoo", "body wash", "deodorant"],
    "Bread": ["bread", "bagels", "tortillas", "english muffins"],
    "Canned Goods": ["canned soup", "canned vegetables", "canned fruit", "canned tuna"],
    "Produce": ["apples", "bananas", "oranges", "strawberries", "lettuce"],
    "Meat": ["ground beef", "chicken breast", "pork chops", "bacon", "sausage"],
}


# ---------------------------------------------------------------------------
# Kroger API client
# ---------------------------------------------------------------------------
class KrogerClient:
    def __init__(self, client_id: str, client_secret: str):
        self.client_id = client_id
        self.client_secret = client_secret
        self.access_token = None
        self.token_expires = 0

    def _get_token(self):
        """Get OAuth2 client credentials token."""
        if self.access_token and time.time() < self.token_expires - 60:
            return self.access_token

        credentials = base64.b64encode(
            f"{self.client_id}:{self.client_secret}".encode()
        ).decode()

        resp = requests.post(
            KROGER_AUTH_URL,
            headers={
                "Content-Type": "application/x-www-form-urlencoded",
                "Authorization": f"Basic {credentials}",
            },
            data={
                "grant_type": "client_credentials",
                "scope": "product.compact",
            },
        )

        if resp.status_code != 200:
            print(f"[ERROR] Auth failed: {resp.status_code} — {resp.text}")
            sys.exit(1)

        data = resp.json()
        self.access_token = data["access_token"]
        self.token_expires = time.time() + data.get("expires_in", 1800)
        print(f"[AUTH] Got access token (expires in {data.get('expires_in', '?')}s)")
        return self.access_token

    def _headers(self):
        return {
            "Authorization": f"Bearer {self._get_token()}",
            "Accept": "application/json",
        }

    def search_locations(self, zip_code: str, radius: int = 25, limit: int = 5):
        """Find Kroger-family stores near a zip code."""
        resp = requests.get(
            f"{KROGER_API_BASE}/locations",
            headers=self._headers(),
            params={
                "filter.zipCode.near": zip_code,
                "filter.radiusInMiles": radius,
                "filter.limit": limit,
            },
        )

        if resp.status_code != 200:
            print(f"[ERROR] Location search failed: {resp.status_code} — {resp.text}")
            return []

        locations = resp.json().get("data", [])
        print(f"[LOCATIONS] Found {len(locations)} stores near {zip_code}")
        for loc in locations:
            chain = loc.get("chain", "Kroger")
            name = loc.get("name", "Unknown")
            loc_id = loc.get("locationId", "?")
            addr = loc.get("address", {})
            city = addr.get("city", "")
            state = addr.get("state", "")
            print(f"  → {chain} — {name} ({city}, {state}) [ID: {loc_id}]")
        return locations

    def search_products(self, term: str, location_id: str, limit: int = 10):
        """Search products at a specific store location. Returns price data."""
        resp = requests.get(
            f"{KROGER_API_BASE}/products",
            headers=self._headers(),
            params={
                "filter.term": term,
                "filter.locationId": location_id,
                "filter.limit": limit,
            },
        )

        if resp.status_code == 429:
            print(f"  [RATE LIMIT] Waiting 2 seconds...")
            time.sleep(2)
            return self.search_products(term, location_id, limit)

        if resp.status_code != 200:
            print(f"  [ERROR] Product search failed for '{term}': {resp.status_code}")
            return []

        return resp.json().get("data", [])


# ---------------------------------------------------------------------------
# Supabase client (direct REST API — no SDK dependency issues)
# ---------------------------------------------------------------------------
class SupabaseClient:
    def __init__(self, url: str, service_key: str):
        self.url = url.rstrip("/")
        self.headers = {
            "apikey": service_key,
            "Authorization": f"Bearer {service_key}",
            "Content-Type": "application/json",
            "Prefer": "return=representation",
        }

    def get_store_by_name(self, name: str):
        """Find a store by name."""
        resp = requests.get(
            f"{self.url}/rest/v1/stores",
            headers=self.headers,
            params={"name": f"eq.{name}", "limit": "1"},
        )
        data = resp.json()
        return data[0] if data else None

    def upsert_store(self, store_data: dict):
        """Insert or find a store."""
        existing = self.get_store_by_name(store_data["name"])
        if existing:
            return existing

        resp = requests.post(
            f"{self.url}/rest/v1/stores",
            headers=self.headers,
            json=store_data,
        )
        if resp.status_code in (200, 201):
            data = resp.json()
            return data[0] if isinstance(data, list) else data
        else:
            print(f"  [DB ERROR] Store insert: {resp.status_code} — {resp.text}")
            return None

    def find_product_by_barcode(self, barcode: str):
        """Find a product by barcode/UPC."""
        resp = requests.get(
            f"{self.url}/rest/v1/products",
            headers=self.headers,
            params={"barcode": f"eq.{barcode}", "limit": "1"},
        )
        data = resp.json()
        return data[0] if data else None

    def upsert_product(self, product_data: dict):
        """Insert or update a product."""
        if product_data.get("barcode"):
            existing = self.find_product_by_barcode(product_data["barcode"])
            if existing:
                # Update price/size if changed
                updates = {}
                if product_data.get("current_price") and product_data["current_price"] != existing.get("current_price"):
                    updates["current_price"] = product_data["current_price"]
                if product_data.get("current_size") and product_data["current_size"] != existing.get("current_size"):
                    updates["current_size"] = product_data["current_size"]
                    # Calculate shrinkflation if size decreased
                    old_size = existing.get("current_size")
                    new_size = product_data["current_size"]
                    if old_size and new_size and new_size < old_size:
                        score = ((old_size - new_size) / old_size) * 100
                        updates["shrinkflation_score"] = round(score, 2)

                if updates:
                    requests.patch(
                        f"{self.url}/rest/v1/products?id=eq.{existing['id']}",
                        headers=self.headers,
                        json=updates,
                    )
                return existing

        resp = requests.post(
            f"{self.url}/rest/v1/products",
            headers=self.headers,
            json=product_data,
        )
        if resp.status_code in (200, 201):
            data = resp.json()
            return data[0] if isinstance(data, list) else data
        else:
            print(f"  [DB ERROR] Product insert: {resp.status_code} — {resp.text}")
            return None

    def insert_report(self, report_data: dict):
        """Insert a shrinkflation report."""
        resp = requests.post(
            f"{self.url}/rest/v1/shrinkflation_reports",
            headers=self.headers,
            json=report_data,
        )
        if resp.status_code in (200, 201):
            return True
        else:
            print(f"  [DB ERROR] Report insert: {resp.status_code} — {resp.text}")
            return False

    def insert_product_history(self, history_data: dict):
        """Insert a product history entry."""
        resp = requests.post(
            f"{self.url}/rest/v1/product_history",
            headers=self.headers,
            json=history_data,
        )
        return resp.status_code in (200, 201)


# ---------------------------------------------------------------------------
# Parse Kroger product data into our format
# ---------------------------------------------------------------------------
def parse_kroger_product(raw: dict, category: str):
    """Extract useful fields from a Kroger API product response."""
    product_id = raw.get("productId", "")
    upc = raw.get("upc", "")
    brand = raw.get("brand", "")
    description = raw.get("description", "")

    # Items array has size/price info
    items = raw.get("items", [])
    if not items:
        return None

    item = items[0]
    price_data = item.get("price", {})
    size_data = item.get("size", "")

    regular_price = price_data.get("regular")
    promo_price = price_data.get("promo")
    price = promo_price if promo_price and promo_price > 0 else regular_price

    if not price or price <= 0:
        return None

    # Parse size string like "9.25 oz" or "12 ct"
    size_num = None
    size_unit = None
    if size_data:
        parts = size_data.strip().split()
        if len(parts) >= 2:
            try:
                size_num = float(parts[0])
                size_unit = " ".join(parts[1:]).lower()
                # Normalize units
                unit_map = {
                    "fl oz": "fl oz", "fluid ounce": "fl oz", "fluid ounces": "fl oz",
                    "oz": "oz", "ounce": "oz", "ounces": "oz",
                    "lb": "lb", "lbs": "lb", "pound": "lb", "pounds": "lb",
                    "g": "g", "gram": "g", "grams": "g",
                    "kg": "kg", "kilogram": "kg",
                    "ml": "ml", "milliliter": "ml",
                    "ct": "ct", "count": "ct",
                    "each": "ct", "ea": "ct",
                    "sheets": "sheets", "sheet": "sheets",
                }
                size_unit = unit_map.get(size_unit, size_unit)
            except ValueError:
                pass

    return {
        "name": description,
        "brand": brand,
        "barcode": upc if upc else None,
        "category": category,
        "current_price": round(price, 2),
        "current_size": size_num,
        "current_unit": size_unit,
        "kroger_product_id": product_id,
    }


# ---------------------------------------------------------------------------
# Main scraper logic
# ---------------------------------------------------------------------------
def run_scraper(zip_code: str, limit_per_term: int, dry_run: bool, categories: dict, **kwargs):
    print("=" * 60)
    print("  SHRUNK — Kroger Price Scraper")
    print(f"  Zip: {zip_code} | Limit: {limit_per_term}/term | Dry run: {dry_run}")
    print("=" * 60)
    print()

    kroger = KrogerClient(KROGER_CLIENT_ID, KROGER_CLIENT_SECRET)
    db = SupabaseClient(SUPABASE_URL, SUPABASE_SERVICE_KEY)

    # Step 1: Find nearby stores
    # Fetch more than we need so chain dedup can find different banners
    locations = kroger.search_locations(zip_code, radius=25, limit=10)
    if not locations:
        print("[DONE] No stores found. Try a different zip code.")
        return

    stats = {"stores": 0, "products": 0, "reports": 0, "skipped": 0}
    seen_chains = set()  # Track chains we've already scraped in this zip

    for loc in locations:
        location_id = loc.get("locationId", "")
        chain = loc.get("chain", "Kroger")
        store_name_raw = loc.get("name", chain)
        addr = loc.get("address", {})
        city = addr.get("city", "")
        state = addr.get("state", "")
        address_line = addr.get("addressLine1", "")
        zip_val = addr.get("zipCode", "")
        lat = loc.get("geolocation", {}).get("latitude")
        lon = loc.get("geolocation", {}).get("longitude")

        # Build a clean store name
        # Kroger API returns names like "MARIANO'S" or "KROGER"
        store_name = store_name_raw.title()  # "MARIANO'S" -> "Mariano'S"
        # Fix apostrophe casing
        store_name = store_name.replace("'S", "'s").replace("'S", "'s")

        # Deduplicate: only 1 store per chain per zip area
        chain_key = chain.upper().strip()
        if chain_key in seen_chains:
            print(f"\n  [SKIP] Already have a {chain.title()} — skipping {store_name} ({city}, {state})")
            continue
        seen_chains.add(chain_key)

        print(f"\n{'─' * 50}")
        print(f"Store: {store_name} ({city}, {state})")
        print(f"  Location ID: {location_id}")
        print(f"  Address: {address_line}, {city}, {state} {zip_val}")
        print(f"{'─' * 50}")

        # Upsert store in DB
        if not dry_run:
            store_record = db.upsert_store({
                "name": store_name,
                "chain": chain.title(),
                "city": city,
                "state": state,
                "address": f"{address_line}, {city}, {state} {zip_val}".strip(", "),
                "latitude": lat,
                "longitude": lon,
                "is_preloaded": True,
            })
            store_id = store_record["id"] if store_record else None
        else:
            store_id = None

        stats["stores"] += 1

        # Step 2: Search each category
        for category, search_terms in categories.items():
            print(f"\n  [{category}]")

            for term in search_terms:
                products = kroger.search_products(term, location_id, limit=limit_per_term)
                print(f"    '{term}' → {len(products)} results")

                for raw in products:
                    parsed = parse_kroger_product(raw, category)
                    if not parsed:
                        stats["skipped"] += 1
                        continue

                    name = parsed["name"]
                    price = parsed["current_price"]
                    size = parsed["current_size"]
                    unit = parsed["current_unit"]

                    size_str = f"{size} {unit}" if size and unit else "?"
                    print(f"      {name[:50]:50s} ${price:>6.2f}  {size_str}")

                    if dry_run:
                        stats["products"] += 1
                        continue

                    # Insert/update product
                    product_record = db.upsert_product({
                        "name": parsed["name"],
                        "brand": parsed["brand"],
                        "barcode": parsed["barcode"],
                        "category": category,
                        "current_price": price,
                        "current_size": size,
                        "current_unit": unit,
                        "shrinkflation_score": 0,
                    })

                    if not product_record:
                        stats["skipped"] += 1
                        continue

                    stats["products"] += 1

                    # Insert price report
                    numeric_size = size if size else 0
                    success = db.insert_report({
                        "product_id": product_record["id"],
                        "reporter_id": "c6577c5c-11eb-4bfe-a566-ca0b3ef8a1e6",  # shrunkapp@gmail.com system reporter
                        "old_size": numeric_size,
                        "new_size": numeric_size,
                        "new_price": price,
                        "old_price": price,
                        "store_name": store_name,
                        "store_id": store_id,
                        "store_address": f"{address_line}, {city}, {state} {zip_val}",
                        "latitude": lat,
                        "longitude": lon,
                        "reported_price": price,
                        "status": "verified",
                    })

                    if success:
                        stats["reports"] += 1

                    # Insert product history
                    if size and price:
                        db.insert_product_history({
                            "product_id": product_record["id"],
                            "size": size,
                            "price": price,
                            "recorded_at": datetime.utcnow().isoformat(),
                        })

                # Be nice to the API
                time.sleep(0.5)

    print(f"\n{'=' * 60}")
    print(f"  DONE!")
    print(f"  Stores scraped:  {stats['stores']}")
    print(f"  Products found:  {stats['products']}")
    print(f"  Reports created: {stats['reports']}")
    print(f"  Skipped:         {stats['skipped']}")
    print(f"{'=' * 60}")


# ---------------------------------------------------------------------------
# CLI
# ---------------------------------------------------------------------------
if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Shrunk — Kroger Price Scraper")
    parser.add_argument("--zip", default="60614", help="Zip code to search near (default: 60614 — Chicago)")
    parser.add_argument("--limit", type=int, default=10, help="Max products per search term (default: 10)")
    parser.add_argument("--dry-run", action="store_true", help="Preview only, don't write to database")
    parser.add_argument("--category", help="Scrape only this category (e.g. 'Snacks')")
    args = parser.parse_args()

    cats = CATEGORIES
    if args.category:
        if args.category in CATEGORIES:
            cats = {args.category: CATEGORIES[args.category]}
        else:
            print(f"Unknown category: {args.category}")
            print(f"Available: {', '.join(CATEGORIES.keys())}")
            sys.exit(1)

    run_scraper(
        zip_code=args.zip,
        limit_per_term=args.limit,
        dry_run=args.dry_run,
        categories=cats,
    )
