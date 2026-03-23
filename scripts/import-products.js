/**
 * Shrunk — Import real products from Open Food Facts API
 *
 * Usage:  node scripts/import-products.js
 *
 * Reads .env for EXPO_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.
 * Fetches US products with package sizes across 10 categories, parses quantity,
 * and inserts into the Supabase products table. Skips duplicates by barcode.
 */

const fs = require('fs');
const path = require('path');

// ── Load .env ───────────────────────────────────────────────────────────────

const envPath = path.resolve(__dirname, '..', '.env');
const envText = fs.readFileSync(envPath, 'utf-8');
const env = {};
for (const line of envText.split('\n')) {
  const match = line.match(/^\s*([\w]+)\s*=\s*(.+?)\s*$/);
  if (match) env[match[1]] = match[2];
}

const SUPABASE_URL = env.EXPO_PUBLIC_SUPABASE_URL;
const SUPABASE_KEY = env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error('Missing EXPO_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env');
  process.exit(1);
}

// ── Supabase client (minimal REST wrapper — no dependency needed) ───────────

async function supabaseInsert(table, rows) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
      Prefer: 'resolution=ignore-duplicates,return=minimal',
    },
    body: JSON.stringify(rows),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Supabase insert ${table} failed (${res.status}): ${text}`);
  }
  return res;
}

async function supabaseSelect(table, query) {
  const params = new URLSearchParams(query);
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?${params}`, {
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
    },
  });
  if (!res.ok) throw new Error(`Supabase select failed: ${res.status}`);
  return res.json();
}

// ── Category mapping ────────────────────────────────────────────────────────

const CATEGORY_SEARCHES = [
  { query: 'chips', category: 'Snacks', tag: 'en:chips' },
  { query: 'crackers', category: 'Snacks', tag: 'en:crackers' },
  { query: 'cookies', category: 'Snacks', tag: 'en:cookies' },
  { query: 'granola bars', category: 'Snacks', tag: 'en:granola-bars' },
  { query: 'soda', category: 'Beverages', tag: 'en:sodas' },
  { query: 'juice', category: 'Beverages', tag: 'en:fruit-juices' },
  { query: 'sports drinks', category: 'Beverages', tag: 'en:sports-drinks' },
  { query: 'water', category: 'Beverages', tag: 'en:waters' },
  { query: 'yogurt', category: 'Dairy', tag: 'en:yogurts' },
  { query: 'cheese', category: 'Dairy', tag: 'en:cheeses' },
  { query: 'milk', category: 'Dairy', tag: 'en:milks' },
  { query: 'cereal', category: 'Cereal', tag: 'en:breakfast-cereals' },
  { query: 'ice cream', category: 'Frozen', tag: 'en:ice-creams' },
  { query: 'frozen pizza', category: 'Frozen', tag: 'en:frozen-pizzas' },
  { query: 'frozen meals', category: 'Frozen', tag: 'en:frozen-meals' },
  { query: 'chocolate', category: 'Candy', tag: 'en:chocolates' },
  { query: 'candy', category: 'Candy', tag: 'en:confectioneries' },
  { query: 'coffee', category: 'Coffee', tag: 'en:coffees' },
  { query: 'ketchup', category: 'Condiments', tag: 'en:ketchups' },
  { query: 'mayonnaise', category: 'Condiments', tag: 'en:mayonnaises' },
  { query: 'mustard', category: 'Condiments', tag: 'en:mustards' },
  { query: 'salsa', category: 'Condiments', tag: 'en:salsas' },
  { query: 'peanut butter', category: 'Pantry', tag: 'en:peanut-butters' },
  { query: 'pasta', category: 'Pantry', tag: 'en:pastas' },
  { query: 'soap', category: 'Personal Care', tag: 'en:soaps' },
  { query: 'toothpaste', category: 'Personal Care', tag: 'en:toothpastes' },
  { query: 'shampoo', category: 'Personal Care', tag: 'en:shampoos' },
  { query: 'detergent', category: 'Household', tag: 'en:dishwasher-detergents' },
];

// ── Quantity parser ─────────────────────────────────────────────────────────

const UNIT_MAP = {
  oz: 'oz', ounce: 'oz', ounces: 'oz',
  'fl oz': 'fl oz', 'fl. oz': 'fl oz', 'fluid ounce': 'fl oz', 'fluid ounces': 'fl oz',
  g: 'g', gram: 'g', grams: 'g', gr: 'g',
  kg: 'kg', kilogram: 'kg', kilograms: 'kg',
  ml: 'ml', milliliter: 'ml', milliliters: 'ml', millilitre: 'ml',
  l: 'l', liter: 'l', liters: 'l', litre: 'l', litres: 'l',
  lb: 'lb', lbs: 'lb', pound: 'lb', pounds: 'lb',
  ct: 'ct', count: 'ct', pcs: 'ct', pieces: 'ct', pack: 'ct',
  sheets: 'sheets', sheet: 'sheets',
  bars: 'bars', bar: 'bars',
};

function parseQuantity(raw) {
  if (!raw) return null;
  const str = raw.toString().toLowerCase().trim();

  // "10.5 oz", "200 g", "1.5 l", "12 fl oz"
  const match = str.match(/^([\d]+\.?\d*)\s*(fl\.?\s*oz|[a-z]+\.?)$/);
  if (match) {
    const size = parseFloat(match[1]);
    const unitRaw = match[2].replace(/\./g, '').trim();
    const unit = UNIT_MAP[unitRaw];
    if (unit && size > 0 && size < 100000) return { size, unit };
  }

  // "200g" (no space)
  const match2 = str.match(/^([\d]+\.?\d*)(fl\.?\s*oz|[a-z]+)$/);
  if (match2) {
    const size = parseFloat(match2[1]);
    const unitRaw = match2[2].replace(/\./g, '').trim();
    const unit = UNIT_MAP[unitRaw];
    if (unit && size > 0 && size < 100000) return { size, unit };
  }

  return null;
}

// ── Fetch from Open Food Facts ──────────────────────────────────────────────

async function fetchPage(searchConfig, page) {
  const url = new URL('https://world.openfoodfacts.org/api/v2/search');
  url.searchParams.set('categories_tags_en', searchConfig.tag);
  url.searchParams.set('countries_tags_en', 'united-states');
  url.searchParams.set('fields', 'code,product_name,brands,quantity,image_url,categories_tags_en');
  url.searchParams.set('page_size', '100');
  url.searchParams.set('page', String(page));
  url.searchParams.set('sort_by', 'popularity_key');

  const res = await fetch(url.toString(), {
    headers: { 'User-Agent': 'ShrunkApp/1.0 (shrunkapp@gmail.com)' },
  });

  if (!res.ok) {
    console.warn(`  OFF API error ${res.status} for ${searchConfig.query} page ${page}`);
    return [];
  }

  const data = await res.json();
  return data.products || [];
}

// ── Main ────────────────────────────────────────────────────────────────────

async function main() {
  console.log('=== Shrunk Product Importer ===\n');

  // Get existing barcodes to avoid duplicates
  console.log('Fetching existing barcodes from Supabase...');
  const existing = await supabaseSelect('products', {
    select: 'barcode',
    'barcode': 'not.is.null',
  });
  const existingBarcodes = new Set(existing.map((r) => r.barcode));
  console.log(`Found ${existingBarcodes.size} existing products\n`);

  let totalImported = 0;
  let totalSkipped = 0;
  let totalErrors = 0;
  const seenBarcodes = new Set(existingBarcodes);

  for (const searchConfig of CATEGORY_SEARCHES) {
    console.log(`\n── ${searchConfig.category}: "${searchConfig.query}" ──`);

    let categoryImported = 0;
    const maxPages = 5; // Up to 500 products per search term

    for (let page = 1; page <= maxPages; page++) {
      let products;
      try {
        products = await fetchPage(searchConfig, page);
      } catch (err) {
        console.warn(`  Fetch error page ${page}: ${err.message}`);
        break;
      }

      if (!products.length) {
        console.log(`  Page ${page}: no more results`);
        break;
      }

      const batch = [];

      for (const p of products) {
        const barcode = p.code?.toString().trim();
        const name = p.product_name?.trim();
        const brand = p.brands?.split(',')[0]?.trim();

        if (!name || !brand || !barcode) {
          totalSkipped++;
          continue;
        }

        if (seenBarcodes.has(barcode)) {
          totalSkipped++;
          continue;
        }

        // Parse quantity
        const parsed = parseQuantity(p.quantity);
        if (!parsed) {
          totalSkipped++;
          continue;
        }

        seenBarcodes.add(barcode);

        batch.push({
          name: name.substring(0, 200),
          brand: brand.substring(0, 100),
          category: searchConfig.category,
          barcode,
          image_url: p.image_url || null,
          current_size: parsed.size,
          current_unit: parsed.unit,
          shrinkflation_score: 0,
        });
      }

      if (batch.length > 0) {
        try {
          await supabaseInsert('products', batch);
          categoryImported += batch.length;
          totalImported += batch.length;
          console.log(`  Page ${page}: +${batch.length} products (${products.length} fetched, ${products.length - batch.length} skipped)`);
        } catch (err) {
          console.error(`  Insert error page ${page}: ${err.message}`);
          totalErrors += batch.length;
        }
      } else {
        console.log(`  Page ${page}: 0 valid products from ${products.length} fetched`);
      }

      // Rate limit: be nice to Open Food Facts
      await sleep(500);
    }

    console.log(`  Category total: ${categoryImported} imported`);
  }

  console.log('\n=== Import Complete ===');
  console.log(`Imported: ${totalImported}`);
  console.log(`Skipped:  ${totalSkipped}`);
  console.log(`Errors:   ${totalErrors}`);
  console.log(`Total in DB: ~${seenBarcodes.size}`);
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
