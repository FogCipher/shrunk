-- =============================================================================
-- Migration 002: Add location and price-paid fields to shrinkflation_reports
-- =============================================================================
-- Run this in the Supabase SQL Editor (Dashboard → SQL Editor → New query)
-- =============================================================================

ALTER TABLE shrinkflation_reports
  ADD COLUMN IF NOT EXISTS store_name    TEXT,
  ADD COLUMN IF NOT EXISTS store_address TEXT,
  ADD COLUMN IF NOT EXISTS latitude      NUMERIC,
  ADD COLUMN IF NOT EXISTS longitude     NUMERIC,
  ADD COLUMN IF NOT EXISTS reported_price NUMERIC;

COMMENT ON COLUMN shrinkflation_reports.store_name     IS 'Name of the store where shrinkflation was observed';
COMMENT ON COLUMN shrinkflation_reports.store_address   IS 'Street address of the store';
COMMENT ON COLUMN shrinkflation_reports.latitude        IS 'GPS latitude of the store';
COMMENT ON COLUMN shrinkflation_reports.longitude       IS 'GPS longitude of the store';
COMMENT ON COLUMN shrinkflation_reports.reported_price  IS 'Actual price paid at this store (may differ from MSRP)';
