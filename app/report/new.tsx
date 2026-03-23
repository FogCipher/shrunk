import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TextInput,
  Pressable,
  ActivityIndicator,
  Platform,
  KeyboardAvoidingView,
} from 'react-native';
import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'expo-router';
import * as Location from 'expo-location';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { supabase } from '../../lib/supabase';
import type { Database } from '../../lib/database.types';

type Product = Database['public']['Tables']['products']['Row'];
type Store = Database['public']['Tables']['stores']['Row'];

const UNITS = ['oz', 'g', 'ml', 'lb', 'kg', 'ct', 'sheets', 'bars', 'fl oz'];

function showAlert(title: string, msg: string) {
  if (Platform.OS === 'web') window.alert(`${title}\n${msg}`);
  else {
    const { Alert } = require('react-native');
    Alert.alert(title, msg);
  }
}

// ── Main ────────────────────────────────────────────────────────────────────

export default function NewReportScreen() {
  const router = useRouter();

  // Auth
  const [userId, setUserId] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  // Scanner
  const [showScanner, setShowScanner] = useState(false);
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const scanLockRef = useRef(false);

  // Product
  const [mode, setMode] = useState<'find' | 'new'>('find');
  const [productSearch, setProductSearch] = useState('');
  const [searchResults, setSearchResults] = useState<Product[]>([]);
  const [searching, setSearching] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  // New product fields
  const [newName, setNewName] = useState('');
  const [newBrand, setNewBrand] = useState('');
  const [newCategory, setNewCategory] = useState('');
  const [newBarcode, setNewBarcode] = useState('');

  // Store selection
  const [storeSearch, setStoreSearch] = useState('');
  const [storeResults, setStoreResults] = useState<Store[]>([]);
  const [searchingStores, setSearchingStores] = useState(false);
  const [selectedStore, setSelectedStore] = useState<Store | null>(null);
  const [addingNewStore, setAddingNewStore] = useState(false);
  const [newStoreName, setNewStoreName] = useState('');

  // Report fields — the 3 required fields
  const [storeName, setStoreName] = useState('');
  const [pricePaid, setPricePaid] = useState('');
  const [sizeOnShelf, setSizeOnShelf] = useState('');
  const [sizeUnit, setSizeUnit] = useState('oz');

  // Location (optional, auto-requested)
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [storeAddress, setStoreAddress] = useState('');
  const [locationDone, setLocationDone] = useState(false);

  // State
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // ── Auth check ──────────────────────────────────────────────────────────
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setUserId(data.session?.user?.id ?? null);
      setAuthLoading(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_ev, session) => {
      setUserId(session?.user?.id ?? null);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  // ── Auto-request GPS on mount (non-blocking) ───────────────────────────
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (cancelled || status !== 'granted') { setLocationDone(true); return; }

        const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        if (cancelled) return;
        setLatitude(loc.coords.latitude);
        setLongitude(loc.coords.longitude);

        try {
          const [geo] = await Location.reverseGeocodeAsync({
            latitude: loc.coords.latitude,
            longitude: loc.coords.longitude,
          });
          if (!cancelled && geo) {
            const parts = [geo.streetNumber, geo.street, geo.city, geo.region, geo.postalCode].filter(Boolean);
            if (parts.length) setStoreAddress(parts.join(', '));
          }
        } catch { /* best effort */ }
      } catch { /* denied or failed — fine */ }
      if (!cancelled) setLocationDone(true);
    })();
    return () => { cancelled = true; };
  }, []);

  // ── Product search ──────────────────────────────────────────────────────
  const searchProducts = useCallback(async (q: string) => {
    if (!q.trim()) { setSearchResults([]); return; }
    setSearching(true);
    const { data } = await supabase
      .from('products')
      .select('*')
      .or(`name.ilike.%${q.trim()}%,brand.ilike.%${q.trim()}%`)
      .order('name')
      .limit(8);
    setSearchResults(data ?? []);
    setSearching(false);
  }, []);

  useEffect(() => {
    const t = setTimeout(() => searchProducts(productSearch), 250);
    return () => clearTimeout(t);
  }, [productSearch, searchProducts]);

  // ── Barcode lookup ──────────────────────────────────────────────────────
  async function lookupBarcode(code: string) {
    const { data } = await supabase
      .from('products')
      .select('*')
      .eq('barcode', code)
      .limit(1)
      .maybeSingle();

    if (data) {
      selectProduct(data);
    } else {
      // Not found → new product mode with barcode pre-filled
      setMode('new');
      setNewBarcode(code);
      setSelectedProduct(null);
    }
    setShowScanner(false);
  }

  function handleBarcodeScanned(result: { data: string }) {
    if (scanLockRef.current) return;
    scanLockRef.current = true;
    lookupBarcode(result.data);
    // Reset lock after a delay so re-opening scanner works
    setTimeout(() => { scanLockRef.current = false; }, 2000);
  }

  // ── Store search ────────────────────────────────────────────────────
  const searchStores = useCallback(async (q: string) => {
    if (!q.trim()) { setStoreResults([]); return; }
    setSearchingStores(true);
    const { data } = await supabase
      .from('stores')
      .select('*')
      .ilike('name', `%${q.trim()}%`)
      .order('is_preloaded', { ascending: false })
      .order('name')
      .limit(8);
    setStoreResults(data ?? []);
    setSearchingStores(false);
  }, []);

  useEffect(() => {
    const t = setTimeout(() => searchStores(storeSearch), 250);
    return () => clearTimeout(t);
  }, [storeSearch, searchStores]);

  function selectStore(s: Store) {
    setSelectedStore(s);
    setStoreName(s.name);
    setStoreSearch('');
    setStoreResults([]);
    setAddingNewStore(false);
  }

  function clearStore() {
    setSelectedStore(null);
    setStoreName('');
    setStoreSearch('');
    setStoreResults([]);
    setAddingNewStore(false);
    setNewStoreName('');
  }

  // ── Select product helper ─────────────────────────────────────────────
  function selectProduct(p: Product) {
    setSelectedProduct(p);
    setMode('find');
    setProductSearch('');
    setSearchResults([]);
    if (p.current_size != null) setSizeOnShelf(String(p.current_size));
    if (p.current_unit) setSizeUnit(p.current_unit);
  }

  function clearProduct() {
    setSelectedProduct(null);
    setProductSearch('');
    setSearchResults([]);
    setSizeOnShelf('');
    setSizeUnit('oz');
  }

  // ── Validation ────────────────────────────────────────────────────────
  function validate(): boolean {
    const e: Record<string, string> = {};

    if (!selectedProduct && mode === 'find') e.product = 'Select a product';
    if (mode === 'new') {
      if (!newName.trim()) e.newName = 'Required';
      if (!newBrand.trim()) e.newBrand = 'Required';
    }
    if (!selectedStore && !addingNewStore) e.storeName = 'Select a store';
    if (addingNewStore && !newStoreName.trim()) e.storeName = 'Enter store name';
    if (!pricePaid.trim() || isNaN(Number(pricePaid)) || Number(pricePaid) <= 0) e.pricePaid = 'Enter a valid price';
    if (!sizeOnShelf.trim() || isNaN(Number(sizeOnShelf)) || Number(sizeOnShelf) <= 0) e.sizeOnShelf = 'Enter a valid size';

    setErrors(e);
    return Object.keys(e).length === 0;
  }

  // ── Submit ────────────────────────────────────────────────────────────
  async function handleSubmit() {
    if (!validate() || !userId) return;
    setSubmitting(true);

    try {
      let productId = selectedProduct?.id;
      const currentSize = Number(sizeOnShelf);
      const currentPrice = Number(pricePaid);

      // Create new product if needed
      if (mode === 'new') {
        const { data: newProd, error: prodErr } = await supabase
          .from('products')
          .insert({
            name: newName.trim(),
            brand: newBrand.trim(),
            category: newCategory.trim() || null,
            barcode: newBarcode.trim() || null,
            current_size: currentSize,
            current_unit: sizeUnit,
            current_price: currentPrice,
            shrinkflation_score: 0,
          })
          .select('id')
          .single();

        if (prodErr) {
          console.error('[Report] product insert error:', prodErr);
          showAlert('Error', prodErr.message);
          setSubmitting(false);
          return;
        }
        productId = newProd.id;

        // Seed initial history
        await supabase.from('product_history').insert({
          product_id: productId,
          size: currentSize,
          price: currentPrice,
          recorded_at: new Date().toISOString(),
        });
      }

      // Create new store if user typed one in
      let storeId = selectedStore?.id ?? null;
      let finalStoreName = selectedStore?.name ?? '';

      if (addingNewStore && newStoreName.trim()) {
        const { data: newStore, error: storeErr } = await supabase
          .from('stores')
          .insert({
            name: newStoreName.trim(),
            added_by: userId,
            is_preloaded: false,
          })
          .select('id, name')
          .single();

        if (storeErr) {
          console.error('[Report] store insert error:', storeErr);
          showAlert('Error', storeErr.message);
          setSubmitting(false);
          return;
        }
        storeId = newStore.id;
        finalStoreName = newStore.name;
      }

      // Build old_size from product's known data (or same as new if new product)
      const oldSize = selectedProduct?.current_size != null
        ? `${selectedProduct.current_size} ${selectedProduct.current_unit ?? sizeUnit}`
        : `${currentSize} ${sizeUnit}`;

      const { error: reportErr } = await supabase.from('shrinkflation_reports').insert({
        product_id: productId!,
        reporter_id: userId,
        old_size: oldSize,
        new_size: `${currentSize} ${sizeUnit}`,
        new_price: currentPrice,
        old_price: selectedProduct?.current_price ?? null,
        store_name: finalStoreName,
        store_id: storeId,
        store_address: storeAddress.trim() || null,
        latitude,
        longitude,
        reported_price: currentPrice,
      });

      if (reportErr) {
        console.error('[Report] report insert error:', reportErr);
        showAlert('Error', reportErr.message);
        setSubmitting(false);
        return;
      }

      setSubmitted(true);
    } catch (e: any) {
      console.error('[Report] exception:', e);
      showAlert('Error', e.message);
    } finally {
      setSubmitting(false);
    }
  }

  // ── Reset form ────────────────────────────────────────────────────────
  function resetForm() {
    setSubmitted(false);
    clearProduct();
    clearStore();
    setMode('find');
    setStoreName(''); setPricePaid('');
    setSizeOnShelf(''); setSizeUnit('oz');
    setNewName(''); setNewBrand('');
    setNewCategory(''); setNewBarcode('');
    setErrors({});
  }

  // ── Auth gate ─────────────────────────────────────────────────────────
  if (authLoading) {
    return <View style={styles.centered}><ActivityIndicator size="large" color="#e53935" /></View>;
  }

  if (!userId) {
    return (
      <View style={styles.centered}>
        <Text style={styles.lockIcon}>&#128274;</Text>
        <Text style={styles.gateTitle}>Sign in required</Text>
        <Text style={styles.gateSub}>
          Sign in or create an account to report shrinkflation.
        </Text>
        <Pressable style={styles.primaryBtn} onPress={() => router.navigate('/(tabs)/profile')}>
          <Text style={styles.primaryBtnText}>Sign In</Text>
        </Pressable>
        <Pressable style={{ paddingVertical: 12 }} onPress={() => router.back()}>
          <Text style={{ color: '#636366', fontSize: 14, fontWeight: '600' }}>Go Back</Text>
        </Pressable>
      </View>
    );
  }

  // ── Scanner overlay ───────────────────────────────────────────────────
  if (showScanner) {
    if (!cameraPermission?.granted) {
      return (
        <View style={styles.centered}>
          <Text style={styles.scanPromptIcon}>&#128247;</Text>
          <Text style={styles.gateTitle}>Camera Access</Text>
          <Text style={styles.gateSub}>We need your camera to scan barcodes.</Text>
          <Pressable style={styles.primaryBtn} onPress={async () => {
            const result = await requestCameraPermission();
            if (!result.granted) setShowScanner(false);
          }}>
            <Text style={styles.primaryBtnText}>Allow Camera</Text>
          </Pressable>
          <Pressable style={styles.secondaryBtn} onPress={() => setShowScanner(false)}>
            <Text style={styles.secondaryBtnText}>Cancel</Text>
          </Pressable>
        </View>
      );
    }

    return (
      <View style={styles.scannerWrap}>
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e', 'code128', 'code39'] }}
          onBarcodeScanned={handleBarcodeScanned}
        />
        <View style={styles.scannerOverlay}>
          <View style={styles.scannerCrosshair} />
          <Text style={styles.scannerText}>Point at a barcode</Text>
        </View>
        <Pressable style={styles.scannerClose} onPress={() => setShowScanner(false)}>
          <Text style={styles.scannerCloseText}>&#10005; Close</Text>
        </Pressable>
      </View>
    );
  }

  // ── Success ───────────────────────────────────────────────────────────
  if (submitted) {
    return (
      <View style={styles.centered}>
        <Text style={styles.successIcon}>&#9989;</Text>
        <Text style={styles.successTitle}>Report Submitted!</Text>
        <Text style={styles.successSub}>Thanks for exposing shrinkflation.</Text>
        <Pressable style={styles.primaryBtn} onPress={() => {
          if (selectedProduct) router.replace(`/product/${selectedProduct.id}`);
          else router.replace('/(tabs)/search');
        }}>
          <Text style={styles.primaryBtnText}>View Products</Text>
        </Pressable>
        <Pressable style={styles.secondaryBtn} onPress={resetForm}>
          <Text style={styles.secondaryBtnText}>Submit Another</Text>
        </Pressable>
      </View>
    );
  }

  // ── Form ──────────────────────────────────────────────────────────────
  const hasProduct = !!selectedProduct;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={styles.container} contentContainerStyle={styles.formContent} keyboardShouldPersistTaps="handled">

        {/* Two entry paths */}
        <View style={styles.entryRow}>
          <Pressable
            style={({ pressed }) => [styles.entryBtn, styles.entryBtnDark, pressed && { opacity: 0.9, transform: [{ scale: 0.98 }] }]}
            onPress={() => setShowScanner(true)}
          >
            <Text style={styles.entryBtnIconLarge}>&#128247;</Text>
            <Text style={styles.entryBtnTextWhite}>Scan Barcode</Text>
            <Text style={styles.entryBtnSubWhite}>Has a UPC? Scan it.</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [styles.entryBtn, styles.entryBtnLight, pressed && { opacity: 0.9, transform: [{ scale: 0.98 }] }]}
            onPress={() => { clearProduct(); setMode('new'); }}
          >
            <Text style={styles.entryBtnIconLarge}>&#128221;</Text>
            <Text style={styles.entryBtnTextDark}>Add Manually</Text>
            <Text style={styles.entryBtnSubDark}>Deli, bakery, bulk, etc.</Text>
          </Pressable>
        </View>

        {/* Product selection */}
        <View style={styles.card}>
          {hasProduct ? (
            <View style={styles.selectedProduct}>
              <View style={{ flex: 1 }}>
                <Text style={styles.selectedName}>{selectedProduct!.name}</Text>
                <Text style={styles.selectedBrand}>
                  {selectedProduct!.brand} · {selectedProduct!.current_size} {selectedProduct!.current_unit}
                  {selectedProduct!.shrinkflation_score > 0 ? ` · ${selectedProduct!.shrinkflation_score.toFixed(1)}% shrunk` : ''}
                </Text>
              </View>
              <Pressable onPress={clearProduct} style={styles.changeBtn}>
                <Text style={styles.changeBtnText}>Change</Text>
              </Pressable>
            </View>
          ) : mode === 'find' ? (
            <>
              <Text style={styles.cardTitle}>Find a Product</Text>
              <Text style={styles.cardSub}>Search our database or add something new</Text>
              <TextInput
                style={[styles.input, errors.product && styles.inputError]}
                placeholder="Search by product name or brand..."
                placeholderTextColor="#999"
                value={productSearch}
                onChangeText={setProductSearch}
                autoCapitalize="none"
              />
              {errors.product && <Text style={styles.errorText}>{errors.product}</Text>}
              {searching && <ActivityIndicator size="small" color="#e53935" style={{ marginTop: 8 }} />}
              {searchResults.length > 0 && (
                <View style={styles.dropdown}>
                  {searchResults.map((p) => (
                    <Pressable key={p.id} style={styles.dropdownItem} onPress={() => selectProduct(p)}>
                      <Text style={styles.dropdownName}>{p.name}</Text>
                      <Text style={styles.dropdownBrand}>{p.brand} · {p.current_size} {p.current_unit}</Text>
                    </Pressable>
                  ))}
                </View>
              )}
              {productSearch.trim().length > 1 && !searching && searchResults.length === 0 && (
                <Pressable style={styles.noResultsBtn} onPress={() => { setMode('new'); setNewName(productSearch); }}>
                  <Text style={styles.noResultsText}>Not found — tap to add "{productSearch}"</Text>
                </Pressable>
              )}
              <Pressable style={styles.addNewLink} onPress={() => setMode('new')}>
                <Text style={styles.addNewLinkText}>+ Add a product not in our database</Text>
              </Pressable>
            </>
          ) : (
            <>
              <View style={styles.newProductHeader}>
                <Text style={styles.newProductTitle}>New Product</Text>
                <Pressable onPress={() => { setMode('find'); setNewName(''); setNewBrand(''); setNewBarcode(''); }}>
                  <Text style={styles.backToSearch}>&#8592; Back to search</Text>
                </Pressable>
              </View>
              {newBarcode !== '' && (
                <View style={styles.barcodeTag}>
                  <Text style={styles.barcodeTagText}>Barcode: {newBarcode}</Text>
                </View>
              )}
              <TextInput style={[styles.input, errors.newName && styles.inputError]} placeholder="Product name *" placeholderTextColor="#999" value={newName} onChangeText={setNewName} />
              {errors.newName && <Text style={styles.errorText}>{errors.newName}</Text>}
              <TextInput style={[styles.input, errors.newBrand && styles.inputError]} placeholder="Brand *" placeholderTextColor="#999" value={newBrand} onChangeText={setNewBrand} />
              {errors.newBrand && <Text style={styles.errorText}>{errors.newBrand}</Text>}
              <TextInput style={styles.input} placeholder="Category (optional)" placeholderTextColor="#999" value={newCategory} onChangeText={setNewCategory} />
            </>
          )}
        </View>

        {/* The 3 required fields — only show once product is chosen (or new product mode) */}
        {(hasProduct || mode === 'new') && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Quick Report</Text>
            <Text style={styles.cardSub}>Just 3 things and you're done</Text>

            {/* 1. Store */}
            <Text style={styles.fieldLabel}>Store *</Text>
            {selectedStore ? (
              <View style={styles.selectedStore}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.selectedStoreName}>{selectedStore.name}</Text>
                  {selectedStore.chain && selectedStore.chain !== selectedStore.name && (
                    <Text style={styles.selectedStoreChain}>{selectedStore.chain} family</Text>
                  )}
                </View>
                <Pressable onPress={clearStore} style={styles.changeBtn}>
                  <Text style={styles.changeBtnText}>Change</Text>
                </Pressable>
              </View>
            ) : addingNewStore ? (
              <View>
                <View style={styles.newStoreHeader}>
                  <Text style={styles.newStoreTitle}>Add New Store</Text>
                  <Pressable onPress={() => { setAddingNewStore(false); setNewStoreName(''); }}>
                    <Text style={styles.backToSearch}>&#8592; Back to search</Text>
                  </Pressable>
                </View>
                <TextInput
                  style={[styles.input, errors.storeName && styles.inputError]}
                  placeholder="Store name"
                  placeholderTextColor="#999"
                  value={newStoreName}
                  onChangeText={setNewStoreName}
                  autoFocus
                />
              </View>
            ) : (
              <View>
                <TextInput
                  style={[styles.input, errors.storeName && styles.inputError]}
                  placeholder="Search stores (Walmart, Aldi, Jewel...)"
                  placeholderTextColor="#999"
                  value={storeSearch}
                  onChangeText={setStoreSearch}
                />
                {searchingStores && <ActivityIndicator size="small" color="#e53935" style={{ marginTop: 8 }} />}
                {storeResults.length > 0 && (
                  <View style={styles.dropdown}>
                    {storeResults.map((s) => (
                      <Pressable key={s.id} style={styles.dropdownItem} onPress={() => selectStore(s)}>
                        <Text style={styles.dropdownName}>{s.name}</Text>
                        {s.chain && s.chain !== s.name && (
                          <Text style={styles.dropdownBrand}>{s.chain}</Text>
                        )}
                      </Pressable>
                    ))}
                  </View>
                )}
                {storeSearch.trim().length > 1 && !searchingStores && storeResults.length === 0 && (
                  <Pressable style={styles.noResultsBtn} onPress={() => { setAddingNewStore(true); setNewStoreName(storeSearch); }}>
                    <Text style={styles.noResultsText}>Store not found — tap to add "{storeSearch}"</Text>
                  </Pressable>
                )}
                <Pressable style={styles.addNewLink} onPress={() => setAddingNewStore(true)}>
                  <Text style={styles.addNewLinkText}>+ Add a store not in our list</Text>
                </Pressable>
              </View>
            )}
            {errors.storeName && <Text style={styles.errorText}>{errors.storeName}</Text>}

            {/* Address (auto-filled from GPS) */}
            {storeAddress !== '' && (
              <View style={styles.autoFilled}>
                <Text style={styles.autoFilledIcon}>&#128205;</Text>
                <Text style={styles.autoFilledText} numberOfLines={1}>{storeAddress}</Text>
              </View>
            )}

            {/* 2. Price paid */}
            <Text style={styles.fieldLabel}>Price you paid *</Text>
            <View style={styles.priceInput}>
              <Text style={styles.dollarSign}>$</Text>
              <TextInput
                style={[styles.input, { flex: 1, marginBottom: 0 }, errors.pricePaid && styles.inputError]}
                placeholder="0.00"
                placeholderTextColor="#999"
                value={pricePaid}
                onChangeText={setPricePaid}
                keyboardType="decimal-pad"
              />
            </View>
            {errors.pricePaid && <Text style={styles.errorText}>{errors.pricePaid}</Text>}

            {/* 3. Size on shelf */}
            <Text style={styles.fieldLabel}>Size on shelf *</Text>
            <View style={styles.sizeRow}>
              <TextInput
                style={[styles.input, { flex: 1, marginBottom: 0, marginRight: 8 }, errors.sizeOnShelf && styles.inputError]}
                placeholder="e.g. 9.25"
                placeholderTextColor="#999"
                value={sizeOnShelf}
                onChangeText={setSizeOnShelf}
                keyboardType="decimal-pad"
              />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.unitChips}>
                {UNITS.map((u) => (
                  <Pressable key={u} style={[styles.unitChip, sizeUnit === u && styles.unitChipActive]} onPress={() => setSizeUnit(u)}>
                    <Text style={[styles.unitChipText, sizeUnit === u && styles.unitChipTextActive]}>{u}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
            {errors.sizeOnShelf && <Text style={styles.errorText}>{errors.sizeOnShelf}</Text>}

            {/* Shrinkflation callout if known product shrank */}
            {hasProduct && selectedProduct!.current_size != null && sizeOnShelf && Number(sizeOnShelf) > 0 && Number(sizeOnShelf) < selectedProduct!.current_size && (
              <View style={styles.shrankCallout}>
                <Text style={styles.shrankCalloutIcon}>&#128680;</Text>
                <Text style={styles.shrankCalloutText}>
                  It shrank again! Was {selectedProduct!.current_size} {selectedProduct!.current_unit}, now {sizeOnShelf} {sizeUnit}
                </Text>
              </View>
            )}
          </View>
        )}

        {/* GPS status (subtle) */}
        {!locationDone && (
          <View style={styles.gpsBar}>
            <ActivityIndicator size="small" color="#999" style={{ marginRight: 8 }} />
            <Text style={styles.gpsBarText}>Getting your location...</Text>
          </View>
        )}
        {locationDone && latitude != null && (
          <View style={styles.gpsBar}>
            <Text style={styles.gpsBarIcon}>&#128205;</Text>
            <Text style={styles.gpsBarText}>Location captured</Text>
          </View>
        )}

        {/* Submit */}
        {(hasProduct || mode === 'new') && (
          <Pressable
            style={({ pressed }) => [styles.submitBtn, pressed && styles.submitBtnPressed, submitting && { opacity: 0.6 }]}
            onPress={submitting ? undefined : handleSubmit}
          >
            {submitting ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <Text style={styles.submitBtnIcon}>&#128227;</Text>
                <Text style={styles.submitBtnText}>Submit Report</Text>
              </>
            )}
          </Pressable>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// ── Styles ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#1c1c1e' },
  formContent: { padding: 16, paddingBottom: 40 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32, backgroundColor: '#1c1c1e' },

  // Auth / gates
  lockIcon: { fontSize: 56, marginBottom: 16 },
  scanPromptIcon: { fontSize: 56, marginBottom: 16 },
  gateTitle: { fontSize: 22, fontWeight: '800', fontFamily: 'Inter_800ExtraBold', color: '#f2f2f7', marginBottom: 8 },
  gateSub: { fontSize: 15, color: '#a1a1a6', textAlign: 'center', lineHeight: 22, marginBottom: 24, maxWidth: 300 },
  primaryBtn: { backgroundColor: '#e53935', paddingHorizontal: 32, paddingVertical: 14, borderRadius: 12, marginBottom: 12, width: 260, alignItems: 'center' },
  primaryBtnText: { color: '#fff', fontWeight: '700', fontFamily: 'Inter_700Bold', fontSize: 16 },
  secondaryBtn: { paddingHorizontal: 32, paddingVertical: 14, borderRadius: 12, borderWidth: 1.5, borderColor: '#e53935', width: 260, alignItems: 'center' },
  secondaryBtnText: { color: '#e53935', fontWeight: '700', fontFamily: 'Inter_700Bold', fontSize: 16 },

  // Success
  successIcon: { fontSize: 64, marginBottom: 16 },
  successTitle: { fontSize: 24, fontWeight: '800', fontFamily: 'Inter_800ExtraBold', color: '#f2f2f7', marginBottom: 8 },
  successSub: { fontSize: 15, color: '#a1a1a6', textAlign: 'center', marginBottom: 28 },

  // Two entry paths
  entryRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
  },
  entryBtn: {
    flex: 1,
    alignItems: 'center',
    padding: 18,
    borderRadius: 14,
    ...Platform.select({
      web: { boxShadow: '0 2px 10px rgba(0,0,0,0.08)' },
      default: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 10, elevation: 3 },
    }),
  },
  entryBtnDark: { backgroundColor: '#1a1a1a' },
  entryBtnLight: { backgroundColor: '#2c2c2e', borderWidth: 1.5, borderColor: '#38383a' },
  entryBtnIconLarge: { fontSize: 32, marginBottom: 8 },
  entryBtnTextWhite: { fontSize: 15, fontWeight: '700', fontFamily: 'Inter_700Bold', color: '#fff' },
  entryBtnSubWhite: { fontSize: 11, color: 'rgba(255,255,255,0.6)', marginTop: 3, textAlign: 'center' },
  entryBtnTextDark: { fontSize: 15, fontWeight: '700', fontFamily: 'Inter_700Bold', color: '#f2f2f7' },
  entryBtnSubDark: { fontSize: 11, color: '#636366', marginTop: 3, textAlign: 'center' },

  // Card
  card: {
    backgroundColor: '#2c2c2e',
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    ...Platform.select({
      web: { boxShadow: '0 2px 8px rgba(0,0,0,0.06)' },
      default: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 8, elevation: 2 },
    }),
  },
  cardTitle: { fontSize: 18, fontWeight: '700', fontFamily: 'Inter_700Bold', color: '#f2f2f7', marginBottom: 2 },
  cardSub: { fontSize: 13, color: '#636366', marginBottom: 16 },

  // Selected product
  selectedProduct: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(76,175,80,0.1)', padding: 14, borderRadius: 12, borderWidth: 1.5, borderColor: '#4caf50' },
  selectedName: { fontSize: 15, fontWeight: '700', fontFamily: 'Inter_700Bold', color: '#f2f2f7' },
  selectedBrand: { fontSize: 12, color: '#a1a1a6', marginTop: 2 },
  changeBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8, backgroundColor: '#3a3a3c', borderWidth: 1, borderColor: '#48484a' },
  changeBtnText: { fontSize: 13, fontWeight: '600', fontFamily: 'Inter_600SemiBold', color: '#a1a1a6' },

  // New product
  newProductHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  newProductTitle: { fontSize: 16, fontWeight: '700', fontFamily: 'Inter_700Bold', color: '#f2f2f7' },
  backToSearch: { fontSize: 13, color: '#e53935', fontWeight: '600', fontFamily: 'Inter_600SemiBold' },
  barcodeTag: { backgroundColor: '#3a3a3c', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, marginBottom: 12, alignSelf: 'flex-start' },
  barcodeTagText: { fontSize: 12, color: '#a1a1a6', fontFamily: Platform.OS === 'web' ? 'monospace' : undefined },

  // Dropdown
  dropdown: { backgroundColor: '#2c2c2e', borderRadius: 12, borderWidth: 1, borderColor: '#38383a', marginTop: 6, overflow: 'hidden' },
  dropdownItem: { padding: 14, borderBottomWidth: 1, borderBottomColor: '#38383a' },
  dropdownName: { fontSize: 15, fontWeight: '600', fontFamily: 'Inter_600SemiBold', color: '#f2f2f7' },
  dropdownBrand: { fontSize: 12, color: '#a1a1a6', marginTop: 2 },
  noResultsBtn: { padding: 14, backgroundColor: 'rgba(230,81,0,0.15)', borderRadius: 10, marginTop: 8 },
  noResultsText: { fontSize: 13, color: '#ffb74d', fontWeight: '600', fontFamily: 'Inter_600SemiBold' },
  addNewLink: { paddingVertical: 12, marginTop: 8, alignItems: 'center' },
  addNewLinkText: { fontSize: 14, color: '#e53935', fontWeight: '600', fontFamily: 'Inter_600SemiBold' },

  // Fields
  fieldLabel: { fontSize: 13, fontWeight: '600', fontFamily: 'Inter_600SemiBold', color: '#a1a1a6', marginBottom: 6, marginTop: 14 },
  input: { backgroundColor: '#3a3a3c', padding: 14, borderRadius: 10, fontSize: 15, color: '#f2f2f7', marginBottom: 4, borderWidth: 1.5, borderColor: 'transparent' },
  inputError: { borderColor: '#e53935', backgroundColor: 'rgba(229,57,53,0.08)' },
  errorText: { color: '#e53935', fontSize: 12, fontWeight: '600', fontFamily: 'Inter_600SemiBold', marginTop: 2, marginBottom: 2 },

  // Price
  priceInput: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  dollarSign: { fontSize: 18, fontWeight: '700', fontFamily: 'Inter_700Bold', color: '#a1a1a6', marginRight: 8 },

  // Size row
  sizeRow: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  unitChips: { gap: 4, paddingRight: 8 },
  unitChip: { paddingHorizontal: 10, paddingVertical: 8, borderRadius: 8, backgroundColor: '#3a3a3c' },
  unitChipActive: { backgroundColor: '#e53935' },
  unitChipText: { fontSize: 12, fontWeight: '600', fontFamily: 'Inter_600SemiBold', color: '#a1a1a6' },
  unitChipTextActive: { color: '#fff' },

  // Auto-filled address
  autoFilled: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(33,150,243,0.1)', padding: 10, borderRadius: 8, marginTop: 8 },
  autoFilledIcon: { fontSize: 14, marginRight: 6 },
  autoFilledText: { fontSize: 13, color: '#a1a1a6', flex: 1 },

  // Shrank callout
  shrankCallout: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(229,57,53,0.12)', padding: 12, borderRadius: 10, marginTop: 14 },
  shrankCalloutIcon: { fontSize: 18, marginRight: 8 },
  shrankCalloutText: { fontSize: 13, fontWeight: '600', fontFamily: 'Inter_600SemiBold', color: '#ef5350', flex: 1 },

  // GPS bar
  gpsBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 8 },
  gpsBarIcon: { fontSize: 14, marginRight: 6 },
  gpsBarText: { fontSize: 12, color: '#999' },

  // Scanner
  scannerWrap: { flex: 1, backgroundColor: '#000' },
  scannerOverlay: { ...StyleSheet.absoluteFillObject, justifyContent: 'center', alignItems: 'center' },
  scannerCrosshair: { width: 220, height: 220, borderWidth: 2, borderColor: 'rgba(255,255,255,0.6)', borderRadius: 16 },
  scannerText: { color: '#fff', fontSize: 16, fontWeight: '600', fontFamily: 'Inter_600SemiBold', marginTop: 16 },
  scannerClose: { position: 'absolute', top: 60, right: 20, backgroundColor: 'rgba(0,0,0,0.6)', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 20 },
  scannerCloseText: { color: '#fff', fontSize: 14, fontWeight: '600', fontFamily: 'Inter_600SemiBold' },

  // Submit
  submitBtn: {
    flexDirection: 'row',
    backgroundColor: '#e53935',
    padding: 18,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      web: { boxShadow: '0 4px 12px rgba(229,57,53,0.3)' },
      default: { shadowColor: '#e53935', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 12, elevation: 6 },
    }),
  },
  submitBtnPressed: { opacity: 0.9, transform: [{ scale: 0.98 }] },
  submitBtnIcon: { fontSize: 22, marginRight: 10 },
  submitBtnText: { fontSize: 17, fontWeight: '700', fontFamily: 'Inter_700Bold', color: '#fff' },

  // Store selection
  selectedStore: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(76,175,80,0.1)', padding: 14, borderRadius: 12, borderWidth: 1.5, borderColor: '#4caf50', marginBottom: 4 },
  selectedStoreName: { fontSize: 15, fontWeight: '700', fontFamily: 'Inter_700Bold', color: '#f2f2f7' },
  selectedStoreChain: { fontSize: 12, color: '#a1a1a6', marginTop: 2 },
  newStoreHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  newStoreTitle: { fontSize: 14, fontWeight: '700', fontFamily: 'Inter_700Bold', color: '#f2f2f7' },
});
