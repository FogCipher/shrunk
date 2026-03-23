/**
 * Shrunk — Seed realistic prices and shrinkflation history for top products
 *
 * Usage: node scripts/seed-top-products.js
 *
 * Finds recognizable products already in the DB by brand/name match,
 * sets current_price, shrinkflation_score, and inserts product_history entries.
 */

const fs = require('fs');
const path = require('path');

// ── Load .env ───────────────────────────────────────────────────────────────

const envPath = path.resolve(__dirname, '..', '.env');
const envText = fs.readFileSync(envPath, 'utf-8');
const env = {};
for (const line of envText.split('\n')) {
  const m = line.match(/^\s*([\w]+)\s*=\s*(.+?)\s*$/);
  if (m) env[m[1]] = m[2];
}

const SUPABASE_URL = env.EXPO_PUBLIC_SUPABASE_URL;
const SUPABASE_KEY = env.SUPABASE_SERVICE_ROLE_KEY;
if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error('Missing EXPO_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env');
  process.exit(1);
}

// ── REST helpers ────────────────────────────────────────────────────────────

const headers = {
  'Content-Type': 'application/json',
  apikey: SUPABASE_KEY,
  Authorization: `Bearer ${SUPABASE_KEY}`,
};

async function query(table, params) {
  const qs = new URLSearchParams(params).toString();
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?${qs}`, { headers });
  if (!res.ok) throw new Error(`SELECT ${table} failed: ${res.status} ${await res.text()}`);
  return res.json();
}

async function update(table, matchParams, body) {
  const qs = new URLSearchParams(matchParams).toString();
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?${qs}`, {
    method: 'PATCH',
    headers: { ...headers, Prefer: 'return=minimal' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`UPDATE ${table} failed: ${res.status} ${await res.text()}`);
}

async function insert(table, rows) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}`, {
    method: 'POST',
    headers: { ...headers, Prefer: 'resolution=ignore-duplicates,return=minimal' },
    body: JSON.stringify(rows),
  });
  if (!res.ok) throw new Error(`INSERT ${table} failed: ${res.status} ${await res.text()}`);
}

// ── Top products with known shrinkflation data ──────────────────────────────
// Each entry: search term, current_price, history: [{size, price, date}]
// History is oldest first. The LAST entry = current size (should match DB).

const TOP_PRODUCTS = [
  // SNACKS
  { search: 'Doritos Nacho Cheese', brand: 'Doritos', price: 5.99, history: [
    { size: 11, price: 3.99, date: '2019-01-15' }, { size: 9.75, price: 4.99, date: '2021-06-01' }, { size: 9.25, price: 5.99, date: '2023-03-01' }
  ]},
  { search: 'Lay\'s Classic', brand: 'Lay\'s', price: 5.49, history: [
    { size: 10, price: 4.29, date: '2020-01-01' }, { size: 9.5, price: 4.99, date: '2022-06-01' }, { size: 9.5, price: 5.49, date: '2024-01-01' }
  ]},
  { search: 'Pringles Original', brand: 'Pringles', price: 2.19, history: [
    { size: 5.68, price: 1.69, date: '2019-01-01' }, { size: 5.5, price: 1.89, date: '2021-03-01' }, { size: 5.2, price: 2.19, date: '2023-01-15' }
  ]},
  { search: 'Tostitos Scoops', brand: 'Tostitos', price: 5.49, history: [
    { size: 10, price: 3.99, date: '2018-06-01' }, { size: 9.5, price: 4.49, date: '2021-01-01' }, { size: 8.5, price: 5.49, date: '2023-08-01' }
  ]},
  { search: 'Wheat Thins', brand: 'Wheat Thins', price: 4.49, history: [
    { size: 16, price: 3.29, date: '2017-06-01' }, { size: 14, price: 3.99, date: '2020-02-01' }, { size: 12.5, price: 4.49, date: '2023-01-01' }
  ]},
  { search: 'Oreo', brand: 'Oreo', price: 5.99, history: [
    { size: 19.1, price: 4.49, date: '2020-01-01' }, { size: 18.12, price: 5.29, date: '2022-09-01' }, { size: 18.12, price: 5.99, date: '2024-01-01' }
  ]},
  { search: 'Cheez-It', brand: 'Cheez-It', price: 4.99, history: [
    { size: 13.7, price: 3.49, date: '2019-01-01' }, { size: 12.4, price: 4.29, date: '2021-06-01' }, { size: 12.4, price: 4.99, date: '2023-06-01' }
  ]},
  { search: 'Goldfish', brand: 'Goldfish', price: 3.49, history: [
    { size: 6.6, price: 2.49, date: '2019-01-01' }, { size: 6.6, price: 2.99, date: '2021-01-01' }, { size: 6.6, price: 3.49, date: '2023-06-01' }
  ]},
  { search: 'Ritz Crackers', brand: 'Ritz', price: 4.79, history: [
    { size: 16, price: 3.29, date: '2018-01-01' }, { size: 13.7, price: 3.99, date: '2021-01-01' }, { size: 13.7, price: 4.79, date: '2023-06-01' }
  ]},
  { search: 'Nature Valley', brand: 'Nature Valley', price: 4.19, history: [
    { size: 10.72, price: 3.49, date: '2019-01-01' }, { size: 8.94, price: 3.79, date: '2022-06-01' }, { size: 8.94, price: 4.19, date: '2024-01-01' }
  ]},
  { search: 'Chips Ahoy', brand: 'Chips Ahoy', price: 4.99, history: [
    { size: 15.25, price: 3.49, date: '2018-06-01' }, { size: 13, price: 4.29, date: '2021-06-01' }, { size: 13, price: 4.99, date: '2023-09-01' }
  ]},
  { search: 'Triscuit', brand: 'Triscuit', price: 4.49, history: [
    { size: 9.5, price: 3.29, date: '2019-01-01' }, { size: 8.5, price: 3.99, date: '2022-01-01' }, { size: 8.5, price: 4.49, date: '2024-01-01' }
  ]},

  // BEVERAGES
  { search: 'Gatorade', brand: 'Gatorade', price: 2.29, history: [
    { size: 32, price: 1.69, date: '2019-03-01' }, { size: 28, price: 1.99, date: '2022-01-15' }, { size: 28, price: 2.29, date: '2024-01-01' }
  ]},
  { search: 'Powerade', brand: 'Powerade', price: 1.99, history: [
    { size: 32, price: 1.29, date: '2019-01-01' }, { size: 28, price: 1.49, date: '2022-01-01' }, { size: 28, price: 1.99, date: '2024-01-01' }
  ]},
  { search: 'Tropicana', brand: 'Tropicana', price: 4.99, history: [
    { size: 64, price: 3.49, date: '2018-01-01' }, { size: 59, price: 3.99, date: '2020-04-01' }, { size: 52, price: 4.99, date: '2022-08-01' }
  ]},
  { search: 'Coca-Cola', brand: 'Coca-Cola', price: 2.49, history: [
    { size: 20, price: 1.79, date: '2019-01-01' }, { size: 20, price: 1.99, date: '2021-01-01' }, { size: 20, price: 2.49, date: '2023-06-01' }
  ]},
  { search: 'Pepsi', brand: 'Pepsi', price: 2.49, history: [
    { size: 20, price: 1.79, date: '2019-01-01' }, { size: 20, price: 2.09, date: '2021-06-01' }, { size: 20, price: 2.49, date: '2023-06-01' }
  ]},
  { search: 'Minute Maid', brand: 'Minute Maid', price: 3.99, history: [
    { size: 59, price: 2.99, date: '2019-06-01' }, { size: 52, price: 3.49, date: '2022-01-01' }, { size: 52, price: 3.99, date: '2024-01-01' }
  ]},

  // DAIRY
  { search: 'Chobani', brand: 'Chobani', price: 1.79, history: [
    { size: 6, price: 1.29, date: '2019-01-01' }, { size: 5.3, price: 1.49, date: '2021-09-01' }, { size: 5.3, price: 1.79, date: '2023-06-01' }
  ]},
  { search: 'Yoplait', brand: 'Yoplait', price: 0.89, history: [
    { size: 6, price: 0.59, date: '2018-01-01' }, { size: 5.3, price: 0.69, date: '2021-01-01' }, { size: 5.3, price: 0.89, date: '2023-06-01' }
  ]},
  { search: 'Philadelphia Cream Cheese', brand: 'Philadelphia', price: 4.49, history: [
    { size: 8, price: 2.99, date: '2019-01-01' }, { size: 8, price: 3.49, date: '2021-06-01' }, { size: 8, price: 4.49, date: '2023-06-01' }
  ]},
  { search: 'Kraft Singles', brand: 'Kraft', price: 4.99, history: [
    { size: 16, price: 3.49, date: '2019-01-01' }, { size: 16, price: 3.99, date: '2021-06-01' }, { size: 16, price: 4.99, date: '2023-06-01' }
  ]},

  // CEREAL
  { search: 'Cheerios', brand: 'Cheerios', price: 6.29, history: [
    { size: 21, price: 4.99, date: '2019-01-01' }, { size: 18, price: 5.49, date: '2022-01-01' }, { size: 18, price: 6.29, date: '2024-01-01' }
  ]},
  { search: 'Frosted Flakes', brand: 'Frosted Flakes', price: 5.99, history: [
    { size: 19.2, price: 4.29, date: '2019-01-01' }, { size: 17.3, price: 4.99, date: '2022-01-01' }, { size: 17.3, price: 5.99, date: '2024-01-01' }
  ]},
  { search: 'Honey Nut Cheerios', brand: 'Cheerios', price: 6.29, history: [
    { size: 19.5, price: 4.49, date: '2019-01-01' }, { size: 18.8, price: 5.49, date: '2022-01-01' }, { size: 18.8, price: 6.29, date: '2024-01-01' }
  ]},
  { search: 'Lucky Charms', brand: 'Lucky Charms', price: 5.99, history: [
    { size: 16, price: 3.99, date: '2019-01-01' }, { size: 14.9, price: 4.99, date: '2022-01-01' }, { size: 14.9, price: 5.99, date: '2024-01-01' }
  ]},
  { search: 'Cinnamon Toast Crunch', brand: 'Cinnamon Toast Crunch', price: 5.99, history: [
    { size: 19.3, price: 4.29, date: '2019-06-01' }, { size: 18.1, price: 4.99, date: '2022-01-01' }, { size: 18.1, price: 5.99, date: '2024-01-01' }
  ]},
  { search: 'Froot Loops', brand: 'Froot Loops', price: 5.49, history: [
    { size: 15, price: 3.99, date: '2019-01-01' }, { size: 13.2, price: 4.49, date: '2022-01-01' }, { size: 13.2, price: 5.49, date: '2024-01-01' }
  ]},
  { search: 'Raisin Bran', brand: 'Raisin Bran', price: 5.49, history: [
    { size: 25.5, price: 4.29, date: '2019-01-01' }, { size: 22, price: 4.79, date: '2022-01-01' }, { size: 22, price: 5.49, date: '2024-01-01' }
  ]},

  // FROZEN
  { search: 'Tillamook Ice Cream', brand: 'Tillamook', price: 6.49, history: [
    { size: 56, price: 5.49, date: '2019-06-01' }, { size: 48, price: 5.99, date: '2021-11-01' }, { size: 48, price: 6.49, date: '2023-07-01' }
  ]},
  { search: 'Häagen-Dazs', brand: 'Häagen-Dazs', price: 5.99, history: [
    { size: 16, price: 4.99, date: '2019-01-01' }, { size: 14, price: 5.49, date: '2021-06-01' }, { size: 14, price: 5.99, date: '2023-06-01' }
  ]},
  { search: 'Ben & Jerry', brand: 'Ben & Jerry', price: 6.49, history: [
    { size: 16, price: 4.99, date: '2019-01-01' }, { size: 16, price: 5.49, date: '2021-06-01' }, { size: 16, price: 6.49, date: '2023-06-01' }
  ]},
  { search: 'DiGiorno', brand: 'DiGiorno', price: 7.99, history: [
    { size: 30.3, price: 5.99, date: '2019-01-01' }, { size: 27.5, price: 6.99, date: '2022-01-01' }, { size: 27.5, price: 7.99, date: '2024-01-01' }
  ]},
  { search: 'Hot Pockets', brand: 'Hot Pockets', price: 3.29, history: [
    { size: 9, price: 2.29, date: '2019-01-01' }, { size: 8.5, price: 2.79, date: '2022-01-01' }, { size: 8.5, price: 3.29, date: '2024-01-01' }
  ]},

  // CANDY
  { search: 'Reese\'s', brand: 'Reese\'s', price: 2.29, history: [
    { size: 2.8, price: 1.49, date: '2018-01-01' }, { size: 2.6, price: 1.79, date: '2021-01-01' }, { size: 2.4, price: 2.29, date: '2023-06-01' }
  ]},
  { search: 'M&M\'s', brand: 'M&M\'s', price: 5.49, history: [
    { size: 12.6, price: 3.99, date: '2019-01-01' }, { size: 11.4, price: 4.49, date: '2022-01-01' }, { size: 10.7, price: 5.49, date: '2024-01-01' }
  ]},
  { search: 'Snickers', brand: 'Snickers', price: 2.29, history: [
    { size: 3.7, price: 1.49, date: '2018-01-01' }, { size: 3.29, price: 1.79, date: '2021-06-01' }, { size: 3.29, price: 2.29, date: '2023-06-01' }
  ]},
  { search: 'Kit Kat', brand: 'Kit Kat', price: 1.99, history: [
    { size: 1.5, price: 1.09, date: '2018-01-01' }, { size: 1.5, price: 1.49, date: '2021-06-01' }, { size: 1.5, price: 1.99, date: '2023-06-01' }
  ]},
  { search: 'Skittles', brand: 'Skittles', price: 1.79, history: [
    { size: 2.17, price: 1.09, date: '2019-01-01' }, { size: 2.17, price: 1.39, date: '2021-06-01' }, { size: 2.17, price: 1.79, date: '2023-06-01' }
  ]},
  { search: 'Hershey', brand: 'Hershey', price: 2.09, history: [
    { size: 1.55, price: 1.09, date: '2018-01-01' }, { size: 1.55, price: 1.49, date: '2021-01-01' }, { size: 1.55, price: 2.09, date: '2023-06-01' }
  ]},

  // COFFEE
  { search: 'Folgers', brand: 'Folgers', price: 14.99, history: [
    { size: 51, price: 10.99, date: '2018-01-01' }, { size: 48, price: 12.49, date: '2020-10-01' }, { size: 43.5, price: 14.99, date: '2023-04-01' }
  ]},
  { search: 'Maxwell House', brand: 'Maxwell House', price: 12.99, history: [
    { size: 30.6, price: 8.99, date: '2019-01-01' }, { size: 28.5, price: 10.49, date: '2022-01-01' }, { size: 24.5, price: 12.99, date: '2024-01-01' }
  ]},
  { search: 'Starbucks', brand: 'Starbucks', price: 10.99, history: [
    { size: 12, price: 8.49, date: '2019-01-01' }, { size: 12, price: 9.49, date: '2022-01-01' }, { size: 12, price: 10.99, date: '2024-01-01' }
  ]},

  // CONDIMENTS
  { search: 'Hellmann\'s', brand: 'Hellmann\'s', price: 5.99, history: [
    { size: 30, price: 4.49, date: '2019-01-01' }, { size: 28, price: 5.29, date: '2022-03-01' }, { size: 28, price: 5.99, date: '2024-01-01' }
  ]},
  { search: 'Heinz Ketchup', brand: 'Heinz', price: 4.99, history: [
    { size: 38, price: 3.49, date: '2019-01-01' }, { size: 38, price: 3.99, date: '2021-06-01' }, { size: 38, price: 4.99, date: '2023-06-01' }
  ]},
  { search: 'French\'s Mustard', brand: 'French\'s', price: 3.49, history: [
    { size: 14, price: 2.49, date: '2019-01-01' }, { size: 12, price: 2.99, date: '2022-01-01' }, { size: 12, price: 3.49, date: '2024-01-01' }
  ]},
  { search: 'Skippy', brand: 'Skippy', price: 4.29, history: [
    { size: 18, price: 2.99, date: '2017-01-01' }, { size: 16.3, price: 3.49, date: '2020-06-01' }, { size: 15, price: 4.29, date: '2023-03-01' }
  ]},
  { search: 'Jif', brand: 'Jif', price: 4.49, history: [
    { size: 18, price: 2.99, date: '2018-01-01' }, { size: 16, price: 3.49, date: '2021-01-01' }, { size: 15.25, price: 4.49, date: '2023-06-01' }
  ]},

  // PANTRY
  { search: 'Campbell\'s', brand: 'Campbell\'s', price: 1.89, history: [
    { size: 10.75, price: 1.19, date: '2019-01-01' }, { size: 10.75, price: 1.49, date: '2021-06-01' }, { size: 10.75, price: 1.89, date: '2023-06-01' }
  ]},
  { search: 'Barilla', brand: 'Barilla', price: 2.29, history: [
    { size: 16, price: 1.49, date: '2019-01-01' }, { size: 16, price: 1.79, date: '2021-06-01' }, { size: 16, price: 2.29, date: '2023-06-01' }
  ]},
  { search: 'Nutella', brand: 'Nutella', price: 5.99, history: [
    { size: 13, price: 3.99, date: '2019-01-01' }, { size: 13, price: 4.99, date: '2022-01-01' }, { size: 13, price: 5.99, date: '2024-01-01' }
  ]},
  { search: 'Kraft Mac & Cheese', brand: 'Kraft', price: 1.69, history: [
    { size: 7.25, price: 0.99, date: '2018-01-01' }, { size: 7.25, price: 1.29, date: '2021-01-01' }, { size: 7.25, price: 1.69, date: '2023-06-01' }
  ]},
];

// ── Main ────────────────────────────────────────────────────────────────────

async function main() {
  console.log('=== Shrunk Top Products Seeder ===\n');

  let updated = 0;
  let historyInserted = 0;
  let notFound = 0;

  for (const entry of TOP_PRODUCTS) {
    // Find matching product in DB
    const results = await query('products', {
      select: 'id,name,brand,current_size,current_unit',
      'name': `ilike.*${entry.search.replace(/'/g, "''")}*`,
      limit: '5',
    });

    // Also try brand match
    let product = results[0];
    if (!product && entry.brand) {
      const byBrand = await query('products', {
        select: 'id,name,brand,current_size,current_unit',
        'brand': `ilike.*${entry.brand.replace(/'/g, "''")}*`,
        limit: '5',
      });
      product = byBrand[0];
    }

    if (!product) {
      console.log(`  SKIP: "${entry.search}" — not found in DB`);
      notFound++;
      continue;
    }

    // Calculate shrinkflation score from history
    const firstSize = entry.history[0].size;
    const lastSize = entry.history[entry.history.length - 1].size;
    const score = firstSize > lastSize
      ? Math.round(((firstSize - lastSize) / firstSize) * 10000) / 100
      : 0;

    // Update product with price and score
    await update('products', { id: `eq.${product.id}` }, {
      current_price: entry.price,
      shrinkflation_score: score,
    });

    // Delete existing history for this product (clean re-seed)
    await fetch(`${SUPABASE_URL}/rest/v1/product_history?product_id=eq.${product.id}`, {
      method: 'DELETE',
      headers: { ...headers, Prefer: 'return=minimal' },
    });

    // Insert history entries
    const historyRows = entry.history.map((h) => ({
      product_id: product.id,
      size: h.size,
      price: h.price,
      recorded_at: h.date,
    }));
    await insert('product_history', historyRows);
    historyInserted += historyRows.length;
    updated++;

    console.log(`  OK: "${product.name}" (${product.brand}) — $${entry.price}, score ${score}%, ${historyRows.length} history entries`);
  }

  console.log(`\n=== Done ===`);
  console.log(`Updated: ${updated} products`);
  console.log(`History: ${historyInserted} entries`);
  console.log(`Not found: ${notFound}`);
}

main().catch((err) => {
  console.error('Fatal:', err);
  process.exit(1);
});
