-- =============================================================================
-- Migration 003: Create stores table
-- =============================================================================
-- Run this in the Supabase SQL Editor (https://supabase.com/dashboard → SQL Editor)
--
-- Creates a formal stores table so stores are first-class entities.
-- Preloaded stores have added_by = NULL. User-added stores have added_by = auth.uid().
-- Reports now reference store_id (optional FK) in addition to store_name.
-- =============================================================================

-- 1. Create the stores table
CREATE TABLE IF NOT EXISTS stores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  chain TEXT,                       -- Parent chain name (e.g. "Kroger" for Mariano's)
  city TEXT,
  state TEXT,
  address TEXT,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  logo_url TEXT,
  is_preloaded BOOLEAN NOT NULL DEFAULT false,
  added_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Create indexes for fast lookups
CREATE INDEX IF NOT EXISTS idx_stores_name ON stores USING gin (name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_stores_chain ON stores (chain);
CREATE INDEX IF NOT EXISTS idx_stores_preloaded ON stores (is_preloaded);

-- If pg_trgm isn't enabled, create a simpler index instead
-- (The gin_trgm_ops index above requires the pg_trgm extension)
-- Supabase has pg_trgm enabled by default, but just in case:
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- 3. Add store_id column to shrinkflation_reports (optional FK, backwards compatible)
ALTER TABLE shrinkflation_reports
  ADD COLUMN IF NOT EXISTS store_id UUID REFERENCES stores(id);

CREATE INDEX IF NOT EXISTS idx_reports_store_id ON shrinkflation_reports (store_id);

-- 4. Enable RLS
ALTER TABLE stores ENABLE ROW LEVEL SECURITY;

-- Everyone can read stores
CREATE POLICY "stores_select_all" ON stores
  FOR SELECT USING (true);

-- Authenticated users can insert new stores
CREATE POLICY "stores_insert_auth" ON stores
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

-- Only the user who added a store can update it (preloaded stores are admin-only)
CREATE POLICY "stores_update_own" ON stores
  FOR UPDATE USING (added_by = auth.uid());

-- 5. Updated_at trigger
CREATE OR REPLACE FUNCTION update_stores_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER stores_updated_at
  BEFORE UPDATE ON stores
  FOR EACH ROW EXECUTE FUNCTION update_stores_updated_at();
