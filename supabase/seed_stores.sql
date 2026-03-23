-- =============================================================================
-- Shrunk – Seed Data: Preloaded Grocery Stores (Major US Chains)
-- =============================================================================
-- Run this in the Supabase SQL Editor AFTER running migration 003.
-- These are the big national and regional chains. Users can add local stores.
-- =============================================================================

-- Clear previous seed (safe to re-run)
DELETE FROM stores WHERE is_preloaded = true;

INSERT INTO stores (name, chain, is_preloaded) VALUES
-- === National Chains ===
('Walmart', 'Walmart', true),
('Walmart Neighborhood Market', 'Walmart', true),
('Sam''s Club', 'Walmart', true),
('Target', 'Target', true),
('Costco', 'Costco', true),
('Kroger', 'Kroger', true),
('Aldi', 'Aldi', true),
('Lidl', 'Lidl', true),
('Trader Joe''s', 'Trader Joe''s', true),
('Whole Foods Market', 'Amazon', true),
('Amazon Fresh', 'Amazon', true),
('Dollar General', 'Dollar General', true),
('Dollar Tree', 'Dollar Tree', true),
('Family Dollar', 'Dollar Tree', true),
('Walgreens', 'Walgreens', true),
('CVS Pharmacy', 'CVS', true),
('Rite Aid', 'Rite Aid', true),
('7-Eleven', '7-Eleven', true),

-- === Kroger Family ===
('Mariano''s', 'Kroger', true),
('Ralphs', 'Kroger', true),
('Fred Meyer', 'Kroger', true),
('King Soopers', 'Kroger', true),
('Fry''s Food Stores', 'Kroger', true),
('Smith''s Food & Drug', 'Kroger', true),
('QFC', 'Kroger', true),
('Harris Teeter', 'Kroger', true),
('Pick ''n Save', 'Kroger', true),
('Baker''s', 'Kroger', true),
('City Market', 'Kroger', true),

-- === Albertsons / Safeway Family ===
('Albertsons', 'Albertsons', true),
('Safeway', 'Albertsons', true),
('Vons', 'Albertsons', true),
('Jewel-Osco', 'Albertsons', true),
('ACME Markets', 'Albertsons', true),
('Shaw''s', 'Albertsons', true),
('Star Market', 'Albertsons', true),
('Tom Thumb', 'Albertsons', true),
('Randalls', 'Albertsons', true),

-- === Ahold Delhaize Family ===
('Stop & Shop', 'Ahold Delhaize', true),
('Giant Food', 'Ahold Delhaize', true),
('Giant Eagle', 'Giant Eagle', true),
('Food Lion', 'Ahold Delhaize', true),
('Hannaford', 'Ahold Delhaize', true),

-- === Southeast / South ===
('Publix', 'Publix', true),
('Winn-Dixie', 'Southeastern Grocers', true),
('Piggly Wiggly', 'Piggly Wiggly', true),
('H-E-B', 'H-E-B', true),
('Central Market', 'H-E-B', true),
('Brookshire''s', 'Brookshire Grocery', true),

-- === Midwest ===
('Meijer', 'Meijer', true),
('Hy-Vee', 'Hy-Vee', true),
('Schnucks', 'Schnucks', true),
('Woodman''s', 'Woodman''s', true),
('Festival Foods', 'Festival Foods', true),
('Pete''s Fresh Market', 'Pete''s Fresh Market', true),
('Tony''s Fresh Market', 'Tony''s Fresh Market', true),
('Caputo''s Fresh Markets', 'Caputo''s', true),
('Cermak Fresh Market', 'Cermak', true),
('Butera Market', 'Butera', true),
('County Market', 'County Market', true),

-- === Northeast ===
('Wegmans', 'Wegmans', true),
('Market Basket', 'Market Basket', true),
('ShopRite', 'Wakefern', true),
('Price Chopper', 'Price Chopper', true),
('Stew Leonard''s', 'Stew Leonard''s', true),
('Key Food', 'Key Food', true),
('Associated Supermarkets', 'Associated', true),
('C-Town', 'C-Town', true),
('Fairway Market', 'Fairway', true),

-- === West Coast ===
('WinCo Foods', 'WinCo', true),
('Grocery Outlet', 'Grocery Outlet', true),
('Sprouts Farmers Market', 'Sprouts', true),
('Smart & Final', 'Smart & Final', true),
('Stater Bros', 'Stater Bros', true),
('Raley''s', 'Raley''s', true),
('Cardenas Markets', 'Cardenas', true),
('99 Ranch Market', '99 Ranch', true),
('H Mart', 'H Mart', true),

-- === Warehouse / Club ===
('BJ''s Wholesale Club', 'BJ''s', true),

-- === Natural / Specialty ===
('Sprouts', 'Sprouts', true),
('Natural Grocers', 'Natural Grocers', true),
('Earth Fare', 'Earth Fare', true),
('Fresh Thyme', 'Fresh Thyme', true),
('The Fresh Market', 'The Fresh Market', true),

-- === Regional Texas / Southwest ===
('Fiesta Mart', 'Fiesta', true),
('El Super', 'El Super', true),
('WinCo Foods', 'WinCo', true),

-- === Military / Commissary ===
('Commissary (Military)', 'DeCA', true);

-- Verify count
-- SELECT COUNT(*) AS total_stores FROM stores WHERE is_preloaded = true;
