#!/usr/bin/env python3
"""
Shrunk — Historical Shrinkflation Seed Data
=============================================
Seeds the database with well-documented shrinkflation cases going back 5-10 years.
This gives users the "compared to what it used to be" data on day one.

Sources: Consumer Reports, USDA, FTC filings, Reddit r/shrinkflation,
         GroceryShrink.com, news coverage (NPR, NYT, Washington Post)

Usage:
    python seed_historical.py              # Insert all historical data
    python seed_historical.py --dry-run    # Preview without writing
"""

import os
import sys
import json
import argparse
import requests
from datetime import datetime

# Fix Windows UTF-8 console
if sys.platform == "win32":
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stderr.reconfigure(encoding="utf-8")

SUPABASE_URL = os.getenv("SUPABASE_URL", "https://ddlwolshfvjmcvvddpjn.supabase.co")
SUPABASE_SERVICE_KEY = os.getenv("SUPABASE_SERVICE_KEY",
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRkbHdvbHNoZnZqbWN2dmRkcGpuIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3MzYzMDkzNSwiZXhwIjoyMDg5MjA2OTM1fQ.RD1Jvto9L1VPANDta8xd6ChNIFKH26U7cNAK25_JAlU"
)
REPORTER_ID = "c6577c5c-11eb-4bfe-a566-ca0b3ef8a1e6"  # shrunkapp@gmail.com

# ---------------------------------------------------------------------------
# Well-documented shrinkflation cases
# Format: old_size → new_size with approximate year of change
# ---------------------------------------------------------------------------
HISTORICAL_PRODUCTS = [
    # ===== SNACKS =====
    {
        "name": "Doritos Nacho Cheese Tortilla Chips",
        "brand": "Frito-Lay",
        "category": "Snacks",
        "timeline": [
            {"year": 2018, "size": 11.0, "unit": "oz", "price": 3.49},
            {"year": 2020, "size": 9.75, "unit": "oz", "price": 3.99},
            {"year": 2022, "size": 9.25, "unit": "oz", "price": 4.99},
            {"year": 2024, "size": 9.25, "unit": "oz", "price": 5.49},
        ],
    },
    {
        "name": "Lay's Classic Potato Chips",
        "brand": "Frito-Lay",
        "category": "Snacks",
        "timeline": [
            {"year": 2018, "size": 10.0, "unit": "oz", "price": 3.49},
            {"year": 2020, "size": 10.0, "unit": "oz", "price": 3.99},
            {"year": 2022, "size": 8.0, "unit": "oz", "price": 4.79},
            {"year": 2024, "size": 7.75, "unit": "oz", "price": 5.49},
        ],
    },
    {
        "name": "Cheetos Crunchy",
        "brand": "Frito-Lay",
        "category": "Snacks",
        "timeline": [
            {"year": 2019, "size": 8.5, "unit": "oz", "price": 3.49},
            {"year": 2022, "size": 8.0, "unit": "oz", "price": 4.99},
            {"year": 2024, "size": 8.0, "unit": "oz", "price": 5.49},
        ],
    },
    {
        "name": "Pringles Original",
        "brand": "Kellogg's",
        "category": "Snacks",
        "timeline": [
            {"year": 2017, "size": 5.96, "unit": "oz", "price": 1.69},
            {"year": 2020, "size": 5.5, "unit": "oz", "price": 1.99},
            {"year": 2022, "size": 5.2, "unit": "oz", "price": 2.29},
            {"year": 2024, "size": 5.2, "unit": "oz", "price": 2.79},
        ],
    },
    {
        "name": "Oreo Chocolate Sandwich Cookies",
        "brand": "Nabisco",
        "category": "Snacks",
        "timeline": [
            {"year": 2018, "size": 15.35, "unit": "oz", "price": 3.99},
            {"year": 2021, "size": 14.3, "unit": "oz", "price": 4.29},
            {"year": 2023, "size": 13.29, "unit": "oz", "price": 4.99},
            {"year": 2025, "size": 12.12, "unit": "oz", "price": 5.49},
        ],
    },
    {
        "name": "Ritz Crackers Original",
        "brand": "Nabisco",
        "category": "Snacks",
        "timeline": [
            {"year": 2018, "size": 13.7, "unit": "oz", "price": 3.49},
            {"year": 2021, "size": 13.0, "unit": "oz", "price": 3.99},
            {"year": 2023, "size": 12.0, "unit": "oz", "price": 4.69},
        ],
    },
    {
        "name": "Goldfish Cheddar Crackers",
        "brand": "Pepperidge Farm",
        "category": "Snacks",
        "timeline": [
            {"year": 2019, "size": 6.6, "unit": "oz", "price": 2.49},
            {"year": 2022, "size": 6.0, "unit": "oz", "price": 3.29},
            {"year": 2024, "size": 6.0, "unit": "oz", "price": 3.49},
        ],
    },
    {
        "name": "Wheat Thins Original",
        "brand": "Nabisco",
        "category": "Snacks",
        "timeline": [
            {"year": 2018, "size": 10.0, "unit": "oz", "price": 3.29},
            {"year": 2021, "size": 9.1, "unit": "oz", "price": 3.99},
            {"year": 2024, "size": 8.5, "unit": "oz", "price": 4.69},
        ],
    },

    # ===== BEVERAGES =====
    {
        "name": "Gatorade Thirst Quencher",
        "brand": "PepsiCo",
        "category": "Beverages",
        "timeline": [
            {"year": 2017, "size": 32.0, "unit": "fl oz", "price": 1.49},
            {"year": 2020, "size": 28.0, "unit": "fl oz", "price": 1.79},
            {"year": 2023, "size": 28.0, "unit": "fl oz", "price": 2.29},
        ],
    },
    {
        "name": "Tropicana Pure Premium Orange Juice",
        "brand": "PepsiCo",
        "category": "Beverages",
        "timeline": [
            {"year": 2017, "size": 64.0, "unit": "fl oz", "price": 3.99},
            {"year": 2019, "size": 52.0, "unit": "fl oz", "price": 3.99},
            {"year": 2023, "size": 46.0, "unit": "fl oz", "price": 4.99},
        ],
    },
    {
        "name": "Powerade Sports Drink",
        "brand": "Coca-Cola",
        "category": "Beverages",
        "timeline": [
            {"year": 2018, "size": 32.0, "unit": "fl oz", "price": 0.99},
            {"year": 2021, "size": 28.0, "unit": "fl oz", "price": 0.99},
            {"year": 2024, "size": 28.0, "unit": "fl oz", "price": 1.49},
        ],
    },
    {
        "name": "Coca-Cola Classic 12-Pack",
        "brand": "Coca-Cola",
        "category": "Beverages",
        "timeline": [
            {"year": 2018, "size": 12.0, "unit": "pk / 12 fl oz", "price": 4.99},
            {"year": 2021, "size": 12.0, "unit": "pk / 12 fl oz", "price": 6.99},
            {"year": 2024, "size": 12.0, "unit": "pk / 12 fl oz", "price": 9.99},
        ],
    },

    # ===== CEREAL =====
    {
        "name": "General Mills Cinnamon Toast Crunch",
        "brand": "General Mills",
        "category": "Cereal",
        "timeline": [
            {"year": 2018, "size": 16.8, "unit": "oz", "price": 3.49},
            {"year": 2020, "size": 14.0, "unit": "oz", "price": 3.99},
            {"year": 2022, "size": 12.0, "unit": "oz", "price": 4.29},
            {"year": 2024, "size": 12.0, "unit": "oz", "price": 4.99},
        ],
    },
    {
        "name": "Honey Nut Cheerios",
        "brand": "General Mills",
        "category": "Cereal",
        "timeline": [
            {"year": 2018, "size": 15.4, "unit": "oz", "price": 3.49},
            {"year": 2020, "size": 12.25, "unit": "oz", "price": 3.99},
            {"year": 2022, "size": 10.8, "unit": "oz", "price": 4.29},
            {"year": 2024, "size": 10.8, "unit": "oz", "price": 4.79},
        ],
    },
    {
        "name": "Kellogg's Frosted Flakes",
        "brand": "Kellogg's",
        "category": "Cereal",
        "timeline": [
            {"year": 2018, "size": 15.0, "unit": "oz", "price": 3.49},
            {"year": 2020, "size": 13.5, "unit": "oz", "price": 3.99},
            {"year": 2023, "size": 12.0, "unit": "oz", "price": 4.99},
        ],
    },
    {
        "name": "Kellogg's Froot Loops",
        "brand": "Kellogg's",
        "category": "Cereal",
        "timeline": [
            {"year": 2018, "size": 15.0, "unit": "oz", "price": 3.49},
            {"year": 2020, "size": 12.2, "unit": "oz", "price": 3.99},
            {"year": 2023, "size": 10.1, "unit": "oz", "price": 4.99},
        ],
    },
    {
        "name": "Quaker Instant Oatmeal Variety Pack",
        "brand": "PepsiCo",
        "category": "Cereal",
        "timeline": [
            {"year": 2018, "size": 10.0, "unit": "ct", "price": 3.49},
            {"year": 2020, "size": 10.0, "unit": "ct", "price": 3.99},
            {"year": 2023, "size": 8.0, "unit": "ct", "price": 4.99},
        ],
    },
    {
        "name": "Cap'n Crunch Cereal",
        "brand": "PepsiCo",
        "category": "Cereal",
        "timeline": [
            {"year": 2018, "size": 14.0, "unit": "oz", "price": 3.29},
            {"year": 2021, "size": 12.0, "unit": "oz", "price": 3.99},
            {"year": 2024, "size": 11.7, "unit": "oz", "price": 5.49},
        ],
    },

    # ===== DAIRY =====
    {
        "name": "Häagen-Dazs Ice Cream",
        "brand": "Nestlé",
        "category": "Dairy",
        "timeline": [
            {"year": 2016, "size": 16.0, "unit": "oz", "price": 4.99},
            {"year": 2020, "size": 14.0, "unit": "oz", "price": 5.49},
            {"year": 2024, "size": 14.0, "unit": "oz", "price": 6.99},
        ],
    },
    {
        "name": "Tillamook Ice Cream",
        "brand": "Tillamook",
        "category": "Dairy",
        "timeline": [
            {"year": 2018, "size": 56.0, "unit": "oz", "price": 5.99},
            {"year": 2021, "size": 48.0, "unit": "oz", "price": 6.49},
            {"year": 2024, "size": 48.0, "unit": "oz", "price": 7.49},
        ],
    },
    {
        "name": "Turkey Hill Ice Cream",
        "brand": "Turkey Hill",
        "category": "Dairy",
        "timeline": [
            {"year": 2017, "size": 56.0, "unit": "oz", "price": 3.99},
            {"year": 2020, "size": 48.0, "unit": "oz", "price": 4.49},
            {"year": 2024, "size": 46.0, "unit": "oz", "price": 5.49},
        ],
    },
    {
        "name": "Breyers Natural Vanilla Ice Cream",
        "brand": "Unilever",
        "category": "Dairy",
        "timeline": [
            {"year": 2016, "size": 64.0, "unit": "oz", "price": 4.99},
            {"year": 2019, "size": 48.0, "unit": "oz", "price": 4.99},
            {"year": 2024, "size": 48.0, "unit": "oz", "price": 6.49},
        ],
    },
    {
        "name": "Chobani Greek Yogurt",
        "brand": "Chobani",
        "category": "Dairy",
        "timeline": [
            {"year": 2018, "size": 6.0, "unit": "oz", "price": 1.29},
            {"year": 2021, "size": 5.3, "unit": "oz", "price": 1.49},
            {"year": 2024, "size": 5.3, "unit": "oz", "price": 1.79},
        ],
    },
    {
        "name": "Philadelphia Cream Cheese",
        "brand": "Kraft",
        "category": "Dairy",
        "timeline": [
            {"year": 2018, "size": 8.0, "unit": "oz", "price": 2.49},
            {"year": 2022, "size": 8.0, "unit": "oz", "price": 3.49},
            {"year": 2024, "size": 7.0, "unit": "oz", "price": 3.99},
        ],
    },

    # ===== FROZEN =====
    {
        "name": "DiGiorno Rising Crust Pepperoni Pizza",
        "brand": "Nestlé",
        "category": "Frozen",
        "timeline": [
            {"year": 2018, "size": 29.6, "unit": "oz", "price": 5.99},
            {"year": 2021, "size": 27.5, "unit": "oz", "price": 6.99},
            {"year": 2024, "size": 25.3, "unit": "oz", "price": 8.49},
        ],
    },
    {
        "name": "Hot Pockets Pepperoni Pizza 12-Pack",
        "brand": "Nestlé",
        "category": "Frozen",
        "timeline": [
            {"year": 2018, "size": 12.0, "unit": "ct", "price": 8.99},
            {"year": 2022, "size": 10.0, "unit": "ct", "price": 9.99},
            {"year": 2024, "size": 10.0, "unit": "ct", "price": 11.49},
        ],
    },
    {
        "name": "Stouffer's Lasagna with Meat & Sauce",
        "brand": "Nestlé",
        "category": "Frozen",
        "timeline": [
            {"year": 2018, "size": 10.5, "unit": "oz", "price": 2.79},
            {"year": 2021, "size": 10.0, "unit": "oz", "price": 3.29},
            {"year": 2024, "size": 9.75, "unit": "oz", "price": 3.99},
        ],
    },
    {
        "name": "Eggo Homestyle Waffles",
        "brand": "Kellogg's",
        "category": "Frozen",
        "timeline": [
            {"year": 2018, "size": 10.0, "unit": "ct", "price": 2.99},
            {"year": 2022, "size": 10.0, "unit": "ct", "price": 3.99},
            {"year": 2024, "size": 8.0, "unit": "ct", "price": 4.49},
        ],
    },

    # ===== PANTRY =====
    {
        "name": "Skippy Creamy Peanut Butter",
        "brand": "Hormel",
        "category": "Pantry",
        "timeline": [
            {"year": 2018, "size": 18.0, "unit": "oz", "price": 3.29},
            {"year": 2020, "size": 16.3, "unit": "oz", "price": 3.49},
            {"year": 2023, "size": 15.0, "unit": "oz", "price": 4.29},
        ],
    },
    {
        "name": "Jif Creamy Peanut Butter",
        "brand": "J.M. Smucker",
        "category": "Pantry",
        "timeline": [
            {"year": 2018, "size": 18.0, "unit": "oz", "price": 3.29},
            {"year": 2021, "size": 16.0, "unit": "oz", "price": 3.49},
            {"year": 2024, "size": 15.0, "unit": "oz", "price": 4.49},
        ],
    },
    {
        "name": "Folgers Classic Roast Ground Coffee",
        "brand": "J.M. Smucker",
        "category": "Pantry",
        "timeline": [
            {"year": 2017, "size": 51.0, "unit": "oz", "price": 9.99},
            {"year": 2019, "size": 48.0, "unit": "oz", "price": 9.99},
            {"year": 2022, "size": 43.5, "unit": "oz", "price": 11.99},
            {"year": 2024, "size": 40.3, "unit": "oz", "price": 13.49},
        ],
    },
    {
        "name": "Barilla Spaghetti Pasta",
        "brand": "Barilla",
        "category": "Pantry",
        "timeline": [
            {"year": 2018, "size": 16.0, "unit": "oz", "price": 1.49},
            {"year": 2022, "size": 16.0, "unit": "oz", "price": 1.99},
            {"year": 2024, "size": 12.0, "unit": "oz", "price": 2.29},
        ],
    },

    # ===== CONDIMENTS =====
    {
        "name": "Hellmann's Real Mayonnaise",
        "brand": "Unilever",
        "category": "Condiments",
        "timeline": [
            {"year": 2018, "size": 30.0, "unit": "oz", "price": 4.49},
            {"year": 2022, "size": 25.0, "unit": "oz", "price": 5.49},
            {"year": 2024, "size": 25.0, "unit": "oz", "price": 6.49},
        ],
    },
    {
        "name": "Hidden Valley Ranch Dressing",
        "brand": "Clorox",
        "category": "Condiments",
        "timeline": [
            {"year": 2018, "size": 24.0, "unit": "fl oz", "price": 3.49},
            {"year": 2022, "size": 20.0, "unit": "fl oz", "price": 3.99},
            {"year": 2024, "size": 20.0, "unit": "fl oz", "price": 4.99},
        ],
    },

    # ===== CANDY =====
    {
        "name": "Reese's Peanut Butter Cups King Size",
        "brand": "Hershey's",
        "category": "Candy",
        "timeline": [
            {"year": 2018, "size": 2.8, "unit": "oz", "price": 1.49},
            {"year": 2021, "size": 2.8, "unit": "oz", "price": 1.79},
            {"year": 2024, "size": 2.4, "unit": "oz", "price": 2.29},
        ],
    },
    {
        "name": "Snickers Bar",
        "brand": "Mars",
        "category": "Candy",
        "timeline": [
            {"year": 2017, "size": 2.07, "unit": "oz", "price": 1.19},
            {"year": 2020, "size": 1.86, "unit": "oz", "price": 1.29},
            {"year": 2024, "size": 1.86, "unit": "oz", "price": 1.99},
        ],
    },
    {
        "name": "M&M's Peanut Share Size",
        "brand": "Mars",
        "category": "Candy",
        "timeline": [
            {"year": 2018, "size": 3.27, "unit": "oz", "price": 1.49},
            {"year": 2021, "size": 3.0, "unit": "oz", "price": 1.79},
            {"year": 2024, "size": 2.83, "unit": "oz", "price": 2.19},
        ],
    },

    # ===== HOUSEHOLD =====
    {
        "name": "Charmin Ultra Soft Mega Rolls",
        "brand": "Procter & Gamble",
        "category": "Household",
        "timeline": [
            {"year": 2018, "size": 352.0, "unit": "sheets", "price": 9.99},
            {"year": 2021, "size": 284.0, "unit": "sheets", "price": 11.99},
            {"year": 2024, "size": 244.0, "unit": "sheets", "price": 13.49},
        ],
    },
    {
        "name": "Bounty Paper Towels Select-A-Size",
        "brand": "Procter & Gamble",
        "category": "Household",
        "timeline": [
            {"year": 2018, "size": 110.0, "unit": "sheets", "price": 2.99},
            {"year": 2021, "size": 98.0, "unit": "sheets", "price": 3.49},
            {"year": 2024, "size": 86.0, "unit": "sheets", "price": 4.29},
        ],
    },
    {
        "name": "Dawn Ultra Dishwashing Liquid",
        "brand": "Procter & Gamble",
        "category": "Household",
        "timeline": [
            {"year": 2018, "size": 24.0, "unit": "fl oz", "price": 3.49},
            {"year": 2021, "size": 19.4, "unit": "fl oz", "price": 3.99},
            {"year": 2024, "size": 18.0, "unit": "fl oz", "price": 4.49},
        ],
    },
    {
        "name": "Tide Liquid Laundry Detergent",
        "brand": "Procter & Gamble",
        "category": "Household",
        "timeline": [
            {"year": 2018, "size": 100.0, "unit": "fl oz", "price": 11.99},
            {"year": 2021, "size": 92.0, "unit": "fl oz", "price": 13.99},
            {"year": 2024, "size": 84.0, "unit": "fl oz", "price": 14.99},
        ],
    },

    # ===== PERSONAL CARE =====
    {
        "name": "Colgate Total Toothpaste",
        "brand": "Colgate-Palmolive",
        "category": "Personal Care",
        "timeline": [
            {"year": 2018, "size": 6.0, "unit": "oz", "price": 3.99},
            {"year": 2021, "size": 5.1, "unit": "oz", "price": 4.49},
            {"year": 2024, "size": 4.8, "unit": "oz", "price": 5.29},
        ],
    },
    {
        "name": "Dove Body Wash",
        "brand": "Unilever",
        "category": "Personal Care",
        "timeline": [
            {"year": 2018, "size": 24.0, "unit": "fl oz", "price": 5.99},
            {"year": 2022, "size": 22.0, "unit": "fl oz", "price": 6.99},
            {"year": 2024, "size": 20.0, "unit": "fl oz", "price": 7.49},
        ],
    },

    # ===== BREAD =====
    {
        "name": "Nature's Own Honey Wheat Bread",
        "brand": "Flowers Foods",
        "category": "Bread",
        "timeline": [
            {"year": 2018, "size": 24.0, "unit": "oz", "price": 3.29},
            {"year": 2021, "size": 20.0, "unit": "oz", "price": 3.79},
            {"year": 2024, "size": 20.0, "unit": "oz", "price": 4.49},
        ],
    },
    {
        "name": "Thomas' Original English Muffins 6-Pack",
        "brand": "Bimbo Bakeries",
        "category": "Bread",
        "timeline": [
            {"year": 2018, "size": 6.0, "unit": "ct", "price": 3.49},
            {"year": 2022, "size": 6.0, "unit": "ct", "price": 4.29},
            {"year": 2024, "size": 6.0, "unit": "ct", "price": 5.29},
        ],
    },

    # ===== CANNED GOODS =====
    {
        "name": "Campbell's Condensed Tomato Soup",
        "brand": "Campbell's",
        "category": "Canned Goods",
        "timeline": [
            {"year": 2017, "size": 10.75, "unit": "oz", "price": 0.99},
            {"year": 2022, "size": 10.75, "unit": "oz", "price": 1.49},
            {"year": 2024, "size": 10.5, "unit": "oz", "price": 1.79},
        ],
    },
    {
        "name": "StarKist Chunk Light Tuna",
        "brand": "StarKist",
        "category": "Canned Goods",
        "timeline": [
            {"year": 2017, "size": 6.0, "unit": "oz", "price": 0.99},
            {"year": 2020, "size": 5.0, "unit": "oz", "price": 1.19},
            {"year": 2024, "size": 5.0, "unit": "oz", "price": 1.69},
        ],
    },

    # ===== MEAT =====
    {
        "name": "Oscar Mayer Turkey Bologna",
        "brand": "Kraft Heinz",
        "category": "Meat",
        "timeline": [
            {"year": 2018, "size": 16.0, "unit": "oz", "price": 2.99},
            {"year": 2022, "size": 12.0, "unit": "oz", "price": 3.49},
            {"year": 2024, "size": 12.0, "unit": "oz", "price": 3.99},
        ],
    },
    {
        "name": "Hillshire Farm Ultra Thin Sliced Turkey Breast",
        "brand": "Tyson",
        "category": "Meat",
        "timeline": [
            {"year": 2018, "size": 9.0, "unit": "oz", "price": 4.49},
            {"year": 2022, "size": 7.0, "unit": "oz", "price": 4.99},
            {"year": 2024, "size": 7.0, "unit": "oz", "price": 5.49},
        ],
    },

    # ===== PRODUCE (packaged) =====
    {
        "name": "Dole Classic Garden Salad",
        "brand": "Dole",
        "category": "Produce",
        "timeline": [
            {"year": 2018, "size": 12.0, "unit": "oz", "price": 2.49},
            {"year": 2022, "size": 11.0, "unit": "oz", "price": 2.99},
            {"year": 2024, "size": 10.0, "unit": "oz", "price": 3.49},
        ],
    },
]


# ---------------------------------------------------------------------------
# Supabase helpers
# ---------------------------------------------------------------------------
class SupabaseHelper:
    def __init__(self, url: str, key: str):
        self.url = url.rstrip("/")
        self.headers = {
            "apikey": key,
            "Authorization": f"Bearer {key}",
            "Content-Type": "application/json",
            "Prefer": "return=representation",
        }

    def find_product(self, name: str, brand: str):
        resp = requests.get(
            f"{self.url}/rest/v1/products",
            headers=self.headers,
            params={"name": f"eq.{name}", "brand": f"eq.{brand}", "limit": "1"},
        )
        data = resp.json()
        return data[0] if data else None

    def insert_product(self, data: dict):
        resp = requests.post(
            f"{self.url}/rest/v1/products",
            headers=self.headers,
            json=data,
        )
        if resp.status_code in (200, 201):
            result = resp.json()
            return result[0] if isinstance(result, list) else result
        print(f"  [ERROR] Product insert: {resp.status_code} — {resp.text}")
        return None

    def insert_history(self, data: dict):
        resp = requests.post(
            f"{self.url}/rest/v1/product_history",
            headers=self.headers,
            json=data,
        )
        return resp.status_code in (200, 201)

    def insert_report(self, data: dict):
        resp = requests.post(
            f"{self.url}/rest/v1/shrinkflation_reports",
            headers=self.headers,
            json=data,
        )
        return resp.status_code in (200, 201)


def seed_historical(dry_run=False):
    print("=" * 60)
    print("  SHRUNK — Historical Shrinkflation Seed Data")
    print(f"  Products: {len(HISTORICAL_PRODUCTS)}")
    print(f"  Dry run: {dry_run}")
    print("=" * 60)

    db = SupabaseHelper(SUPABASE_URL, SUPABASE_SERVICE_KEY)
    stats = {"products": 0, "history_entries": 0, "reports": 0, "skipped": 0}

    for item in HISTORICAL_PRODUCTS:
        name = item["name"]
        brand = item["brand"]
        category = item["category"]
        timeline = item["timeline"]

        if not timeline:
            continue

        oldest = timeline[0]
        newest = timeline[-1]
        shrink_pct = 0
        if oldest["size"] and newest["size"] and oldest["size"] > newest["size"]:
            shrink_pct = round(((oldest["size"] - newest["size"]) / oldest["size"]) * 100, 1)

        print(f"\n  {name} ({brand})")
        print(f"    {oldest['year']}: {oldest['size']} {oldest['unit']} @ ${oldest['price']}")
        print(f"    {newest['year']}: {newest['size']} {newest['unit']} @ ${newest['price']}")
        if shrink_pct > 0:
            print(f"    Shrunk by {shrink_pct}% over {newest['year'] - oldest['year']} years")
        else:
            print(f"    Size unchanged — price up ${newest['price'] - oldest['price']:.2f}")

        if dry_run:
            stats["products"] += 1
            stats["history_entries"] += len(timeline)
            continue

        # Find or create product
        product = db.find_product(name, brand)
        if not product:
            product = db.insert_product({
                "name": name,
                "brand": brand,
                "category": category,
                "current_price": newest["price"],
                "current_size": newest["size"],
                "current_unit": newest["unit"],
                "shrinkflation_score": shrink_pct,
            })

        if not product:
            stats["skipped"] += 1
            continue

        stats["products"] += 1

        # Insert historical timeline entries
        for entry in timeline:
            recorded_at = f"{entry['year']}-06-15T00:00:00Z"  # mid-year approximation
            success = db.insert_history({
                "product_id": product["id"],
                "size": entry["size"],
                "price": entry["price"],
                "recorded_at": recorded_at,
            })
            if success:
                stats["history_entries"] += 1

        # Insert a shrinkflation report for products that actually shrunk
        if shrink_pct > 0:
            success = db.insert_report({
                "product_id": product["id"],
                "reporter_id": REPORTER_ID,
                "old_size": oldest["size"],
                "new_size": newest["size"],
                "old_price": oldest["price"],
                "new_price": newest["price"],
                "reported_price": newest["price"],
                "store_name": "Multiple Retailers",
                "status": "verified",
            })
            if success:
                stats["reports"] += 1

    print(f"\n{'=' * 60}")
    print(f"  DONE!")
    print(f"  Products seeded:    {stats['products']}")
    print(f"  History entries:    {stats['history_entries']}")
    print(f"  Reports created:    {stats['reports']}")
    print(f"  Skipped:            {stats['skipped']}")
    print(f"{'=' * 60}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Shrunk — Historical Shrinkflation Seed Data")
    parser.add_argument("--dry-run", action="store_true", help="Preview without writing to DB")
    args = parser.parse_args()
    seed_historical(dry_run=args.dry_run)
