import { useState, useEffect, useRef, useCallback } from 'react';
import { StyleSheet, Text, View, Pressable, ActivityIndicator, Platform, Alert, Vibration } from 'react-native';
import { CameraView, useCameraPermissions, BarcodeScanningResult } from 'expo-camera';
import { useRouter } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { usePremium } from '../../hooks/usePremium';
import { Colors } from '../../constants/Theme';
import type { Database } from '../../lib/database.types';

type Product = Database['public']['Tables']['products']['Row'];

// Fallback: look up barcode on Open Food Facts and auto-import to our DB
async function lookupOpenFoodFacts(barcode: string): Promise<Product | null> {
  try {
    const resp = await fetch(`https://world.openfoodfacts.org/api/v2/product/${barcode}.json?fields=product_name,brands,categories_tags_en,quantity,image_front_url`);
    if (!resp.ok) return null;
    const json = await resp.json();
    if (json.status !== 1 || !json.product?.product_name) return null;

    const p = json.product;
    const name = p.product_name || 'Unknown Product';
    const brand = p.brands || null;
    const category = pickCategory(p.categories_tags_en || []);
    const imageUrl = p.image_front_url || null;
    const { size, unit } = parseQuantity(p.quantity || '');

    // Insert into Supabase so future scans are instant
    const { data: inserted, error } = await supabase
      .from('products')
      .insert({
        name,
        brand,
        category,
        barcode,
        image_url: imageUrl,
        current_size: size,
        current_unit: unit,
        shrinkflation_score: 0,
      } as any)
      .select()
      .single();

    if (error) {
      console.warn('[OFF] Insert failed, returning temp product:', error.message);
      // Return a temporary product object even if insert fails
      return {
        id: 'off-temp-' + barcode,
        name,
        brand,
        category,
        barcode,
        image_url: imageUrl,
        current_size: size,
        current_unit: unit,
        current_price: null,
        shrinkflation_score: 0,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
    }

    return inserted;
  } catch (err) {
    console.error('[OFF] Lookup failed:', err);
    return null;
  }
}

function pickCategory(tags: string[]): string {
  const map: Record<string, string> = {
    'beverages': 'Beverages', 'drinks': 'Beverages', 'sodas': 'Beverages', 'juices': 'Beverages', 'waters': 'Beverages',
    'snacks': 'Snacks', 'chips': 'Snacks', 'crackers': 'Snacks', 'cookies': 'Snacks', 'biscuits': 'Snacks',
    'cereals': 'Cereals', 'breakfast': 'Cereals',
    'dairy': 'Dairy', 'milks': 'Dairy', 'cheeses': 'Dairy', 'yogurts': 'Dairy',
    'bread': 'Bread & Bakery', 'bakery': 'Bread & Bakery', 'breads': 'Bread & Bakery',
    'frozen': 'Frozen Foods', 'ice-cream': 'Frozen Foods',
    'candy': 'Candy & Sweets', 'chocolate': 'Candy & Sweets', 'sweets': 'Candy & Sweets', 'confectioneries': 'Candy & Sweets',
    'meat': 'Meat & Seafood', 'seafood': 'Meat & Seafood', 'fish': 'Meat & Seafood',
    'condiments': 'Condiments', 'sauces': 'Condiments', 'dressings': 'Condiments', 'ketchup': 'Condiments',
    'pasta': 'Pasta & Grains', 'rice': 'Pasta & Grains', 'grains': 'Pasta & Grains', 'noodles': 'Pasta & Grains',
    'canned': 'Canned Goods', 'soups': 'Canned Goods',
    'baby': 'Baby & Infant', 'infant': 'Baby & Infant',
    'pet': 'Pet Food', 'dog': 'Pet Food', 'cat': 'Pet Food',
    'cleaning': 'Household', 'detergent': 'Household', 'household': 'Household',
    'personal-care': 'Personal Care', 'hygiene': 'Personal Care', 'beauty': 'Personal Care',
    'produce': 'Produce', 'fruits': 'Produce', 'vegetables': 'Produce',
  };
  for (const tag of tags) {
    const lower = tag.toLowerCase().replace(/^en:/, '');
    for (const [keyword, cat] of Object.entries(map)) {
      if (lower.includes(keyword)) return cat;
    }
  }
  return 'Other';
}

function parseQuantity(q: string): { size: number | null; unit: string | null } {
  const match = q.match(/([\d.]+)\s*(oz|fl\s*oz|g|kg|ml|l|lb|lbs|ct|count|pk|pack)/i);
  if (!match) return { size: null, unit: null };
  return { size: parseFloat(match[1]), unit: match[2].toLowerCase().replace(/\s+/g, '') };
}

export default function ScanScreen() {
  const router = useRouter();
  const { isPremium, loading: premiumLoading } = usePremium();
  const [permission, requestPermission] = useCameraPermissions();

  const [scanned, setScanned] = useState(false);
  const [looking, setLooking] = useState(false);
  const [lastBarcode, setLastBarcode] = useState('');
  const [result, setResult] = useState<{ product: Product | null; barcode: string } | null>(null);
  const cooldownRef = useRef(false);

  // Reset result when user navigates back to scan tab
  const handleScanAgain = useCallback(() => {
    setScanned(false);
    setResult(null);
    setLastBarcode('');
    cooldownRef.current = false;
  }, []);

  const handleBarCodeScanned = useCallback(async ({ data, type }: BarcodeScanningResult) => {
    // Prevent duplicate scans
    if (cooldownRef.current || scanned) return;
    if (data === lastBarcode) return;

    cooldownRef.current = true;
    setScanned(true);
    setLooking(true);
    setLastBarcode(data);

    // Vibrate for feedback
    Vibration.vibrate(100);

    try {
      // ---- STEP 1: Match barcode in Supabase ----
      // Strip leading zeros to get core digits, then try every reasonable padded variant
      const core = data.replace(/^0+/, '') || data; // core digits without leading zeros
      // Generate all plausible formats: raw scan, stripped, 0-padded to 8/12/13/14 chars, plus 0-prefix
      const variants = [...new Set([
        data,                               // exactly as scanned
        core,                               // stripped of leading zeros
        core.padStart(8, '0'),              // EAN-8
        core.padStart(12, '0'),             // UPC-A (12 digits)
        core.padStart(13, '0'),             // EAN-13 (13 digits)
        core.padStart(14, '0'),             // GTIN-14
        '0' + data,                         // common DB format: extra leading zero
        '00' + data,                        // double-padded
      ])];

      let product: Product | null = null;

      // Try exact match on variants first
      const { data: exactMatch, error: exactErr } = await supabase
        .from('products')
        .select('*')
        .in('barcode', variants)
        .limit(1);

      if (!exactErr && exactMatch && exactMatch.length > 0) {
        product = exactMatch[0];
      }

      // If no exact match, try a LIKE search with the core digits (catches any leading-zero combo)
      if (!product && core.length >= 6) {
        const { data: likeMatch, error: likeErr } = await supabase
          .from('products')
          .select('*')
          .like('barcode', `%${core}`)
          .limit(1);

        if (!likeErr && likeMatch && likeMatch.length > 0) {
          product = likeMatch[0];
        }
      }

      if (product) {
        setResult({ product, barcode: data });
      } else {
        // ---- STEP 2: Fallback to Open Food Facts ----
        const offProduct = await lookupOpenFoodFacts(data);
        if (offProduct) {
          setResult({ product: offProduct, barcode: data });
        } else {
          // ---- STEP 3: Try OFF with different zero-padding ----
          const altBarcode = core.padStart(13, '0');
          if (altBarcode !== data) {
            const offAlt = await lookupOpenFoodFacts(altBarcode);
            if (offAlt) {
              setResult({ product: offAlt, barcode: data });
            } else {
              setResult({ product: null, barcode: data });
            }
          } else {
            setResult({ product: null, barcode: data });
          }
        }
      }
    } catch (err) {
      console.error('[Scan] Lookup failed:', err);
      setResult({ product: null, barcode: data });
    } finally {
      setLooking(false);
    }
  }, [scanned, lastBarcode]);

  // --- PAYWALL for non-premium users ---
  if (!premiumLoading && !isPremium) {
    return (
      <View style={styles.container}>
        <Text style={styles.lockIcon}>{'\u{1F512}'}</Text>
        <Text style={styles.title}>Barcode Scanner</Text>
        <Text style={styles.subtitle}>
          Instantly look up any product by scanning its barcode. See shrinkflation history, price changes, and community reports in seconds.
        </Text>
        <View style={styles.premiumBadge}>
          <Text style={styles.premiumBadgeText}>Premium Feature</Text>
        </View>
        <Pressable
          style={({ pressed }) => [styles.upgradeBtn, pressed && { opacity: 0.9 }]}
          onPress={() => router.push('/settings')}
        >
          <Text style={styles.upgradeBtnText}>Upgrade — $5/mo</Text>
        </Pressable>
        <Text style={styles.hint}>
          You can still search for products manually in the Search tab.
        </Text>
      </View>
    );
  }

  // --- PERMISSION HANDLING ---
  if (!permission) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color={Colors.accent} />
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={styles.container}>
        <Text style={styles.permIcon}>{'\u{1F4F7}'}</Text>
        <Text style={styles.title}>Camera Access Needed</Text>
        <Text style={styles.subtitle}>
          Shrunk needs access to your camera to scan product barcodes and look up shrinkflation data.
        </Text>
        <Pressable
          style={({ pressed }) => [styles.upgradeBtn, pressed && { opacity: 0.9 }]}
          onPress={requestPermission}
        >
          <Text style={styles.upgradeBtnText}>Allow Camera Access</Text>
        </Pressable>
      </View>
    );
  }

  // --- SCAN RESULT ---
  if (scanned && result) {
    const { product, barcode } = result;

    if (product) {
      // Found product
      const scoreColor = product.shrinkflation_score < 5
        ? '#66bb6a'
        : product.shrinkflation_score <= 15
          ? '#ffa726'
          : '#ef5350';

      return (
        <View style={styles.container}>
          <View style={styles.resultCard}>
            <Text style={styles.resultCheckmark}>{'\u{2705}'}</Text>
            <Text style={styles.resultName} numberOfLines={2}>{product.name}</Text>
            {product.brand && (
              <Text style={styles.resultBrand}>{product.brand}</Text>
            )}
            <View style={styles.resultMeta}>
              {product.current_size && product.current_unit && (
                <View style={styles.metaPill}>
                  <Text style={styles.metaPillText}>{product.current_size} {product.current_unit}</Text>
                </View>
              )}
              <View style={[styles.metaPill, { backgroundColor: `${scoreColor}22` }]}>
                <Text style={[styles.metaPillText, { color: scoreColor }]}>
                  Score: {product.shrinkflation_score}
                </Text>
              </View>
              {product.category && (
                <View style={styles.metaPill}>
                  <Text style={styles.metaPillText}>{product.category}</Text>
                </View>
              )}
            </View>
            <Text style={styles.barcodeLabel}>Barcode: {barcode}</Text>
          </View>

          <Pressable
            style={({ pressed }) => [styles.viewBtn, pressed && { opacity: 0.9 }]}
            onPress={() => router.push(`/product/${product.id}`)}
          >
            <Text style={styles.viewBtnText}>View Full Details</Text>
          </Pressable>

          <Pressable
            style={({ pressed }) => [styles.reportBtn, pressed && { opacity: 0.9 }]}
            onPress={() => router.push({ pathname: '/report/new', params: { productId: product.id, productName: product.name } })}
          >
            <Text style={styles.reportBtnText}>Report Shrinkflation</Text>
          </Pressable>

          <Pressable style={styles.scanAgainBtn} onPress={handleScanAgain}>
            <Text style={styles.scanAgainText}>Scan Another Product</Text>
          </Pressable>
        </View>
      );
    }

    // No product found
    return (
      <View style={styles.container}>
        <View style={styles.resultCard}>
          <Text style={styles.resultCheckmark}>{'\u{1F50D}'}</Text>
          <Text style={styles.resultName}>Product Not Found</Text>
          <Text style={styles.notFoundSub}>
            No product matches barcode {barcode} in our database yet.
          </Text>
        </View>

        <Pressable
          style={({ pressed }) => [styles.reportBtn, pressed && { opacity: 0.9 }]}
          onPress={() => router.push({ pathname: '/report/new', params: { barcode } })}
        >
          <Text style={styles.reportBtnText}>Submit a Report for This Barcode</Text>
        </Pressable>

        <Pressable style={styles.scanAgainBtn} onPress={handleScanAgain}>
          <Text style={styles.scanAgainText}>Scan Another Product</Text>
        </Pressable>
      </View>
    );
  }

  // --- LOOKING UP ---
  if (looking) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color={Colors.accent} />
        <Text style={[styles.subtitle, { marginTop: 16 }]}>Looking up product...</Text>
      </View>
    );
  }

  // --- ACTIVE SCANNER ---
  return (
    <View style={styles.scannerContainer}>
      <CameraView
        style={StyleSheet.absoluteFillObject}
        facing="back"
        barcodeScannerSettings={{
          barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e', 'code128', 'code39', 'qr'],
        }}
        onBarcodeScanned={scanned ? undefined : handleBarCodeScanned}
      />

      {/* Overlay with scan window */}
      <View style={styles.overlay}>
        {/* Top dark area */}
        <View style={styles.overlayTop}>
          <Text style={styles.scanInstructionText}>Point at a barcode</Text>
        </View>

        {/* Middle row: left dark | scan window | right dark */}
        <View style={styles.overlayMiddle}>
          <View style={styles.overlaySide} />
          <View style={styles.scanWindow}>
            {/* Corner brackets */}
            <View style={[styles.corner, styles.cornerTL]} />
            <View style={[styles.corner, styles.cornerTR]} />
            <View style={[styles.corner, styles.cornerBL]} />
            <View style={[styles.corner, styles.cornerBR]} />
            {/* Animated scan line */}
            <View style={styles.scanLine} />
          </View>
          <View style={styles.overlaySide} />
        </View>

        {/* Bottom dark area */}
        <View style={styles.overlayBottom}>
          <Text style={styles.scanHint}>UPC, EAN, QR codes supported</Text>
        </View>
      </View>
    </View>
  );
}

const SCAN_WINDOW_SIZE = 260;
const CORNER_SIZE = 24;
const CORNER_THICKNESS = 3;

const styles = StyleSheet.create({
  // Paywall & permission screens
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
    backgroundColor: Colors.bg,
  },
  lockIcon: { fontSize: 56, marginBottom: 16 },
  permIcon: { fontSize: 56, marginBottom: 16 },
  title: { fontSize: 22, fontWeight: '700', fontFamily: 'Inter_700Bold', color: Colors.text, marginBottom: 8 },
  subtitle: { fontSize: 15, color: Colors.textSecondary, textAlign: 'center', lineHeight: 22, marginBottom: 20 },
  premiumBadge: {
    backgroundColor: 'rgba(229, 57, 53, 0.15)',
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 12,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: 'rgba(229, 57, 53, 0.3)',
  },
  premiumBadgeText: { fontSize: 13, fontWeight: '700', fontFamily: 'Inter_700Bold', color: '#e53935' },
  upgradeBtn: {
    backgroundColor: '#e53935',
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: 12,
    marginBottom: 16,
  },
  upgradeBtnText: { color: '#fff', fontWeight: '700', fontFamily: 'Inter_700Bold', fontSize: 16 },
  hint: { fontSize: 13, color: '#636366', textAlign: 'center', fontStyle: 'italic' },

  // Scanner
  scannerContainer: {
    flex: 1,
    backgroundColor: '#000',
  },

  // Overlay
  overlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
  },
  overlayTop: {
    flex: 1,
    width: '100%',
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingBottom: 24,
  },
  overlayBottom: {
    flex: 1,
    width: '100%',
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-start',
    alignItems: 'center',
    paddingTop: 24,
  },
  overlayMiddle: {
    flexDirection: 'row',
    height: SCAN_WINDOW_SIZE,
  },
  overlaySide: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  scanWindow: {
    width: SCAN_WINDOW_SIZE,
    height: SCAN_WINDOW_SIZE,
    position: 'relative',
  },
  scanInstructionText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '700',
    fontFamily: 'Inter_700Bold',
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  scanHint: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 13,
  },

  // Corner brackets
  corner: {
    position: 'absolute',
    width: CORNER_SIZE,
    height: CORNER_SIZE,
  },
  cornerTL: {
    top: 0,
    left: 0,
    borderTopWidth: CORNER_THICKNESS,
    borderLeftWidth: CORNER_THICKNESS,
    borderColor: '#e53935',
    borderTopLeftRadius: 4,
  },
  cornerTR: {
    top: 0,
    right: 0,
    borderTopWidth: CORNER_THICKNESS,
    borderRightWidth: CORNER_THICKNESS,
    borderColor: '#e53935',
    borderTopRightRadius: 4,
  },
  cornerBL: {
    bottom: 0,
    left: 0,
    borderBottomWidth: CORNER_THICKNESS,
    borderLeftWidth: CORNER_THICKNESS,
    borderColor: '#e53935',
    borderBottomLeftRadius: 4,
  },
  cornerBR: {
    bottom: 0,
    right: 0,
    borderBottomWidth: CORNER_THICKNESS,
    borderRightWidth: CORNER_THICKNESS,
    borderColor: '#e53935',
    borderBottomRightRadius: 4,
  },

  // Scan line
  scanLine: {
    position: 'absolute',
    top: '50%',
    left: 8,
    right: 8,
    height: 2,
    backgroundColor: '#e53935',
    opacity: 0.7,
    borderRadius: 1,
  },

  // Result card
  resultCard: {
    backgroundColor: '#2c2c2e',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    width: '100%',
    marginBottom: 20,
  },
  resultCheckmark: { fontSize: 40, marginBottom: 12 },
  resultName: { fontSize: 20, fontWeight: '700', fontFamily: 'Inter_700Bold', color: '#f2f2f7', textAlign: 'center', marginBottom: 4 },
  resultBrand: { fontSize: 14, color: '#a1a1a6', marginBottom: 12 },
  resultMeta: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginBottom: 12 },
  metaPill: {
    backgroundColor: '#3a3a3c',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 10,
  },
  metaPillText: { fontSize: 13, fontWeight: '600', fontFamily: 'Inter_600SemiBold', color: '#a1a1a6' },
  barcodeLabel: { fontSize: 12, color: '#636366', fontFamily: 'monospace' },

  notFoundSub: { fontSize: 14, color: '#a1a1a6', textAlign: 'center', marginTop: 8, lineHeight: 20 },

  // Buttons
  viewBtn: {
    backgroundColor: '#e53935',
    paddingVertical: 14,
    paddingHorizontal: 32,
    borderRadius: 12,
    width: '100%',
    alignItems: 'center',
    marginBottom: 12,
  },
  viewBtnText: { color: '#fff', fontWeight: '700', fontFamily: 'Inter_700Bold', fontSize: 16 },
  reportBtn: {
    backgroundColor: '#2c2c2e',
    paddingVertical: 14,
    paddingHorizontal: 32,
    borderRadius: 12,
    width: '100%',
    alignItems: 'center',
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#38383a',
  },
  reportBtnText: { color: '#f2f2f7', fontWeight: '600', fontFamily: 'Inter_600SemiBold', fontSize: 15 },
  scanAgainBtn: {
    paddingVertical: 12,
  },
  scanAgainText: { color: '#e53935', fontWeight: '600', fontFamily: 'Inter_600SemiBold', fontSize: 15 },
});
