import { useEffect, useState, useCallback } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Pressable,
  ActivityIndicator,
  RefreshControl,
  Platform,
  TextInput,
} from 'react-native';
import { useRouter } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { Colors, cardShadow } from '../../constants/Theme';
import { FadeInView, StaggerItem, ScalePressable } from '../../components/Animated';

interface StoreInfo {
  name: string;
  reportCount: number;
  productCount: number;
  categoryCount: number;
  avgPrice: number | null;
  latestReport: string;
}

export default function StoresScreen() {
  const router = useRouter();
  const [stores, setStores] = useState<StoreInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');

  const fetchStores = useCallback(async () => {
    // Fetch stores from the stores table AND reports data in parallel
    const [storesRes, reportsRes] = await Promise.all([
      supabase.from('stores').select('id, name, chain').order('name'),
      supabase
        .from('shrinkflation_reports')
        .select('store_name, store_id, new_price, reported_price, created_at, product_id, products(category)')
        .not('store_name', 'is', null)
        .order('created_at', { ascending: false }),
    ]);

    if (storesRes.error) console.error('[Stores] stores fetch error:', storesRes.error);
    if (reportsRes.error) console.error('[Stores] reports fetch error:', reportsRes.error);

    const allStores = storesRes.data ?? [];
    const allReports = reportsRes.data ?? [];

    // Build report data grouped by store name
    const reportMap = new Map<string, {
      reportCount: number;
      products: Set<string>;
      categories: Set<string>;
      prices: number[];
      latestReport: string;
    }>();

    for (const row of allReports) {
      const name = (row.store_name ?? '').trim();
      if (!name) continue;

      const normalizedName = name
        .toLowerCase()
        .replace(/\b\w/g, (c) => c.toUpperCase());

      const existing = reportMap.get(normalizedName) ?? {
        reportCount: 0,
        products: new Set<string>(),
        categories: new Set<string>(),
        prices: [],
        latestReport: row.created_at,
      };

      existing.reportCount++;
      existing.products.add(row.product_id);

      const product = row.products as any;
      if (product?.category) {
        existing.categories.add(product.category);
      }

      const price = row.new_price ?? row.reported_price;
      if (price != null && price > 0) {
        existing.prices.push(price);
      }

      if (row.created_at > existing.latestReport) {
        existing.latestReport = row.created_at;
      }

      reportMap.set(normalizedName, existing);
    }

    // Merge: all stores from the stores table + any report-only stores
    const mergedMap = new Map<string, StoreInfo>();

    // Start with preloaded stores
    for (const s of allStores) {
      const normalizedName = s.name.trim()
        .toLowerCase()
        .replace(/\b\w/g, (c: string) => c.toUpperCase());

      const reports = reportMap.get(normalizedName);
      mergedMap.set(normalizedName, {
        name: normalizedName,
        reportCount: reports?.reportCount ?? 0,
        productCount: reports?.products.size ?? 0,
        categoryCount: reports?.categories.size ?? 0,
        avgPrice: reports && reports.prices.length > 0
          ? reports.prices.reduce((a, b) => a + b, 0) / reports.prices.length
          : null,
        latestReport: reports?.latestReport ?? '',
      });
    }

    // Add any stores from reports not in the stores table
    for (const [name, info] of reportMap.entries()) {
      if (!mergedMap.has(name)) {
        mergedMap.set(name, {
          name,
          reportCount: info.reportCount,
          productCount: info.products.size,
          categoryCount: info.categories.size,
          avgPrice: info.prices.length > 0
            ? info.prices.reduce((a, b) => a + b, 0) / info.prices.length
            : null,
          latestReport: info.latestReport,
        });
      }
    }

    // Sort: stores with reports first (by count desc), then alphabetical
    const storeList = Array.from(mergedMap.values()).sort((a, b) => {
      if (a.reportCount > 0 && b.reportCount === 0) return -1;
      if (a.reportCount === 0 && b.reportCount > 0) return 1;
      if (a.reportCount !== b.reportCount) return b.reportCount - a.reportCount;
      return a.name.localeCompare(b.name);
    });

    setStores(storeList);
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    fetchStores();
  }, [fetchStores]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchStores();
  }, [fetchStores]);

  const filteredStores = search.trim()
    ? stores.filter((s) => s.name.toLowerCase().includes(search.toLowerCase()))
    : stores;

  // Color palette for store icons
  const storeColors = [
    '#e53935', '#43a047', '#1e88e5', '#fb8c00',
    '#8e24aa', '#00acc1', '#d81b60', '#6d4c41',
    '#546e7a', '#7cb342',
  ];

  function getStoreColor(index: number) {
    return storeColors[index % storeColors.length];
  }

  function getTimeAgo(dateStr: string) {
    const diff = Date.now() - new Date(dateStr).getTime();
    const days = Math.floor(diff / 86400000);
    if (days === 0) return 'Today';
    if (days === 1) return 'Yesterday';
    if (days < 7) return `${days}d ago`;
    if (days < 30) return `${Math.floor(days / 7)}w ago`;
    return `${Math.floor(days / 30)}mo ago`;
  }

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={Colors.accent} />
        <Text style={styles.loadingText}>Loading stores...</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.accent} />}
    >
      {/* Header */}
      <FadeInView direction="down" duration={400}>
        <Text style={styles.heroTitle}>Store Comparison</Text>
        <Text style={styles.heroSub}>
          See which stores are charging more — broken down by category. Free for everyone.
        </Text>
      </FadeInView>

      {/* Search */}
      <FadeInView direction="up" delay={100} duration={400}>
        <View style={styles.searchWrap}>
          <Text style={styles.searchIcon}>{'\u{1F50D}'}</Text>
          <TextInput
            style={styles.searchInput}
            placeholder="Search stores..."
            placeholderTextColor={Colors.textTertiary}
            value={search}
            onChangeText={setSearch}
          />
        </View>
      </FadeInView>

      {/* Stats bar */}
      {stores.length > 0 && (
        <FadeInView direction="up" delay={150} duration={400}>
          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>{stores.length}</Text>
              <Text style={styles.statLabel}>Stores</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>
                {stores.reduce((sum, s) => sum + s.reportCount, 0)}
              </Text>
              <Text style={styles.statLabel}>Reports</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>
                {stores.reduce((sum, s) => sum + s.productCount, 0)}
              </Text>
              <Text style={styles.statLabel}>Products</Text>
            </View>
          </View>
        </FadeInView>
      )}

      {/* Store cards */}
      {filteredStores.length === 0 ? (
        <FadeInView direction="up" delay={200}>
          <View style={styles.emptyState}>
            <Text style={styles.emptyIcon}>{'\u{1F3EA}'}</Text>
            <Text style={styles.emptyTitle}>
              {search.trim() ? 'No stores match your search' : 'No stores yet'}
            </Text>
            <Text style={styles.emptySub}>
              {search.trim()
                ? 'Try a different name'
                : 'Submit a shrinkflation report to add the first store!'}
            </Text>
            {!search.trim() && (
              <Pressable
                style={styles.emptyBtn}
                onPress={() => router.push('/report/new')}
              >
                <Text style={styles.emptyBtnText}>Submit a Report</Text>
              </Pressable>
            )}
          </View>
        </FadeInView>
      ) : (
        <View style={styles.storeGrid}>
          {filteredStores.map((store, index) => (
            <StaggerItem key={store.name} index={index}>
              <ScalePressable
                onPress={() =>
                  router.push(`/store/${encodeURIComponent(store.name)}` as any)
                }
              >
                <View style={[styles.storeCard, cardShadow(1)]}>
                  {/* Store icon */}
                  <View style={[styles.storeIcon, { backgroundColor: getStoreColor(index) }]}>
                    <Text style={styles.storeIconText}>
                      {store.name.charAt(0).toUpperCase()}
                    </Text>
                  </View>

                  {/* Store info */}
                  <Text style={styles.storeName} numberOfLines={1}>{store.name}</Text>

                  <View style={styles.storeStats}>
                    <View style={styles.storeStat}>
                      <Text style={styles.storeStatNum}>{store.reportCount}</Text>
                      <Text style={styles.storeStatLabel}>reports</Text>
                    </View>
                    <View style={styles.storeStat}>
                      <Text style={styles.storeStatNum}>{store.productCount}</Text>
                      <Text style={styles.storeStatLabel}>products</Text>
                    </View>
                  </View>

                  {store.categoryCount > 0 && (
                    <Text style={styles.categoryCount}>
                      {store.categoryCount} {store.categoryCount === 1 ? 'category' : 'categories'}
                    </Text>
                  )}

                  {store.avgPrice != null && (
                    <View style={styles.avgPriceRow}>
                      <Text style={styles.avgPriceLabel}>Avg price</Text>
                      <Text style={styles.avgPriceValue}>${store.avgPrice.toFixed(2)}</Text>
                    </View>
                  )}

                  <Text style={styles.lastUpdated}>
                    Updated {getTimeAgo(store.latestReport)}
                  </Text>
                </View>
              </ScalePressable>
            </StaggerItem>
          ))}
        </View>
      )}

      {/* Bottom spacing */}
      <View style={{ height: 32 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  content: { padding: 16, paddingBottom: 40 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: Colors.bg },
  loadingText: { color: Colors.textSecondary, marginTop: 12, fontSize: 14 },

  // Hero
  heroTitle: {
    fontSize: 26,
    fontWeight: '800',
    fontFamily: 'Inter_800ExtraBold',
    color: Colors.text,
    marginBottom: 6,
  },
  heroSub: {
    fontSize: 14,
    color: Colors.textSecondary,
    lineHeight: 20,
    marginBottom: 20,
  },

  // Search
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.bgInput,
    borderRadius: 12,
    paddingHorizontal: 14,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  searchIcon: { fontSize: 16, marginRight: 10 },
  searchInput: {
    flex: 1,
    paddingVertical: 14,
    fontSize: 15,
    color: Colors.text,
  },

  // Stats bar
  statsRow: {
    flexDirection: 'row',
    backgroundColor: Colors.bgElevated,
    borderRadius: 14,
    padding: 16,
    marginBottom: 20,
    alignItems: 'center',
    justifyContent: 'space-around',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  statItem: { alignItems: 'center' },
  statNumber: { fontSize: 22, fontWeight: '800', fontFamily: 'Inter_800ExtraBold', color: Colors.text },
  statLabel: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  statDivider: { width: 1, height: 30, backgroundColor: Colors.border },

  // Store grid
  storeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },

  storeCard: {
    width: '100%',
    backgroundColor: Colors.bgElevated,
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: Colors.border,
    minWidth: 155,
  },

  storeIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  storeIconText: {
    fontSize: 22,
    fontWeight: '800',
    fontFamily: 'Inter_800ExtraBold',
    color: '#fff',
  },

  storeName: {
    fontSize: 18,
    fontWeight: '700',
    fontFamily: 'Inter_700Bold',
    color: Colors.text,
    marginBottom: 10,
  },

  storeStats: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 8,
  },
  storeStat: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
  storeStatNum: { fontSize: 16, fontWeight: '700', fontFamily: 'Inter_700Bold', color: Colors.accent },
  storeStatLabel: { fontSize: 12, color: Colors.textSecondary },

  categoryCount: {
    fontSize: 12,
    color: Colors.textTertiary,
    marginBottom: 8,
  },

  avgPriceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: Colors.bgInput,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    marginBottom: 8,
  },
  avgPriceLabel: { fontSize: 12, color: Colors.textSecondary },
  avgPriceValue: { fontSize: 14, fontWeight: '700', fontFamily: 'Inter_700Bold', color: Colors.text },

  lastUpdated: {
    fontSize: 11,
    color: Colors.textTertiary,
    marginTop: 4,
  },

  // Empty state
  emptyState: {
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyIcon: { fontSize: 56, marginBottom: 16 },
  emptyTitle: { fontSize: 20, fontWeight: '700', fontFamily: 'Inter_700Bold', color: Colors.text, marginBottom: 8 },
  emptySub: { fontSize: 14, color: Colors.textSecondary, textAlign: 'center', maxWidth: 280, marginBottom: 20 },
  emptyBtn: {
    backgroundColor: Colors.accent,
    paddingHorizontal: 28,
    paddingVertical: 14,
    borderRadius: 12,
  },
  emptyBtnText: { color: '#fff', fontWeight: '700', fontFamily: 'Inter_700Bold', fontSize: 15 },
});
