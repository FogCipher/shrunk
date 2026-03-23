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
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { Colors, cardShadow } from '../../constants/Theme';
import { FadeInView, StaggerItem, ScalePressable } from '../../components/Animated';

interface CategoryData {
  category: string;
  avgPrice: number;
  reportCount: number;
  productCount: number;
  products: { name: string; brand: string | null; price: number }[];
}

interface StoreRanking {
  storeName: string;
  avgPrice: number;
  reportCount: number;
  isCurrent: boolean;
}

interface CategoryComparison {
  category: string;
  stores: StoreRanking[];
  currentStoreRank: number;
  cheapestStore: string;
  cheapestPrice: number;
  currentStoreAvg: number | null;
}

export default function StoreDetailScreen() {
  const { name } = useLocalSearchParams<{ name: string }>();
  const router = useRouter();
  const storeName = decodeURIComponent(name ?? '');

  const [categories, setCategories] = useState<CategoryComparison[]>([]);
  const [storeCategories, setStoreCategories] = useState<CategoryData[]>([]);
  const [totalReports, setTotalReports] = useState(0);
  const [totalProducts, setTotalProducts] = useState(0);
  const [overallAvg, setOverallAvg] = useState<number | null>(null);
  const [overallRank, setOverallRank] = useState<{ rank: number; total: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [expandedCategory, setExpandedCategory] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    if (!storeName) return;

    // Fetch ALL reports with product info (we need cross-store comparison)
    const { data: allReports, error } = await supabase
      .from('shrinkflation_reports')
      .select('store_name, new_price, reported_price, product_id, products(name, brand, category)')
      .not('store_name', 'is', null);

    if (error || !allReports) {
      console.error('[StoreDetail] fetch error:', error);
      setLoading(false);
      setRefreshing(false);
      return;
    }

    // Normalize store names
    function normalize(n: string) {
      return n.trim().toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
    }

    const currentStoreName = normalize(storeName);

    // Build a map: category -> store -> prices[]
    const categoryStoreMap = new Map<string, Map<string, { prices: number[]; products: Set<string> }>>();
    // Also build current store's category data
    const currentStoreData = new Map<string, {
      prices: number[];
      products: Map<string, { name: string; brand: string | null; price: number }>;
    }>();

    // Track overall store prices for ranking
    const storeOverall = new Map<string, number[]>();

    for (const row of allReports) {
      const sName = normalize(row.store_name ?? '');
      if (!sName) continue;

      const product = row.products as any;
      const category = product?.category || 'Uncategorized';
      const price = row.new_price ?? row.reported_price;

      if (price == null || price <= 0) continue;

      // Overall store prices
      const oPrices = storeOverall.get(sName) ?? [];
      oPrices.push(price);
      storeOverall.set(sName, oPrices);

      // Category -> Store map
      if (!categoryStoreMap.has(category)) {
        categoryStoreMap.set(category, new Map());
      }
      const storeMap = categoryStoreMap.get(category)!;
      if (!storeMap.has(sName)) {
        storeMap.set(sName, { prices: [], products: new Set() });
      }
      const storeEntry = storeMap.get(sName)!;
      storeEntry.prices.push(price);
      storeEntry.products.add(row.product_id);

      // Current store detailed data
      if (sName === currentStoreName) {
        if (!currentStoreData.has(category)) {
          currentStoreData.set(category, { prices: [], products: new Map() });
        }
        const catData = currentStoreData.get(category)!;
        catData.prices.push(price);
        catData.products.set(row.product_id, {
          name: product?.name ?? 'Unknown',
          brand: product?.brand ?? null,
          price,
        });
      }
    }

    // Build category comparisons
    const comparisons: CategoryComparison[] = [];
    for (const [category, storeMap] of categoryStoreMap.entries()) {
      // Only include categories where the current store has data
      if (!storeMap.has(currentStoreName)) continue;

      const storeRankings: StoreRanking[] = [];
      for (const [sName, data] of storeMap.entries()) {
        const avg = data.prices.reduce((a, b) => a + b, 0) / data.prices.length;
        storeRankings.push({
          storeName: sName,
          avgPrice: avg,
          reportCount: data.prices.length,
          isCurrent: sName === currentStoreName,
        });
      }

      // Sort by average price (cheapest first)
      storeRankings.sort((a, b) => a.avgPrice - b.avgPrice);

      const currentRank = storeRankings.findIndex((s) => s.isCurrent) + 1;
      const currentAvg = storeRankings.find((s) => s.isCurrent)?.avgPrice ?? null;

      comparisons.push({
        category,
        stores: storeRankings,
        currentStoreRank: currentRank,
        cheapestStore: storeRankings[0].storeName,
        cheapestPrice: storeRankings[0].avgPrice,
        currentStoreAvg: currentAvg,
      });
    }

    // Sort categories by number of stores (more competition = more interesting)
    comparisons.sort((a, b) => b.stores.length - a.stores.length);

    // Build current store's category breakdown
    const storeCats: CategoryData[] = [];
    let totalRpt = 0;
    const allProducts = new Set<string>();
    const allPrices: number[] = [];

    for (const [category, data] of currentStoreData.entries()) {
      const avg = data.prices.reduce((a, b) => a + b, 0) / data.prices.length;
      storeCats.push({
        category,
        avgPrice: avg,
        reportCount: data.prices.length,
        productCount: data.products.size,
        products: Array.from(data.products.values()),
      });
      totalRpt += data.prices.length;
      for (const pid of data.products.keys()) allProducts.add(pid);
      allPrices.push(...data.prices);
    }

    storeCats.sort((a, b) => b.reportCount - a.reportCount);

    // Overall rank
    const storeAvgs = Array.from(storeOverall.entries()).map(([sn, prices]) => ({
      name: sn,
      avg: prices.reduce((a, b) => a + b, 0) / prices.length,
    }));
    storeAvgs.sort((a, b) => a.avg - b.avg);
    const rank = storeAvgs.findIndex((s) => s.name === currentStoreName) + 1;

    setCategories(comparisons);
    setStoreCategories(storeCats);
    setTotalReports(totalRpt);
    setTotalProducts(allProducts.size);
    setOverallAvg(allPrices.length > 0 ? allPrices.reduce((a, b) => a + b, 0) / allPrices.length : null);
    setOverallRank(rank > 0 ? { rank, total: storeAvgs.length } : null);
    setLoading(false);
    setRefreshing(false);
  }, [storeName]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchData();
  }, [fetchData]);

  // Rank badge color
  function rankColor(rank: number, total: number) {
    const pct = rank / total;
    if (pct <= 0.33) return '#43a047'; // cheap (green)
    if (pct <= 0.66) return '#fb8c00'; // mid (orange)
    return '#e53935'; // expensive (red)
  }

  function rankEmoji(rank: number, total: number) {
    if (rank === 1) return '\u{1F3C6}'; // trophy
    const pct = rank / total;
    if (pct <= 0.33) return '\u{2705}'; // green check
    if (pct <= 0.66) return '\u{26A0}\u{FE0F}'; // warning
    return '\u{1F534}'; // red circle
  }

  // Category icon mapping
  function categoryIcon(cat: string) {
    const lower = cat.toLowerCase();
    if (lower.includes('produce') || lower.includes('fruit') || lower.includes('vegeta')) return '\u{1F34E}';
    if (lower.includes('cereal') || lower.includes('breakfast')) return '\u{1F35C}';
    if (lower.includes('canned') || lower.includes('can')) return '\u{1F96B}';
    if (lower.includes('dairy') || lower.includes('milk')) return '\u{1F95B}';
    if (lower.includes('bread') || lower.includes('bakery')) return '\u{1F35E}';
    if (lower.includes('meat') || lower.includes('poultry')) return '\u{1F969}';
    if (lower.includes('frozen')) return '\u{1F9CA}';
    if (lower.includes('snack') || lower.includes('chip')) return '\u{1F36A}';
    if (lower.includes('beverage') || lower.includes('drink') || lower.includes('soda')) return '\u{1F964}';
    if (lower.includes('cleaning') || lower.includes('household')) return '\u{1F9F4}';
    if (lower.includes('personal') || lower.includes('hygiene') || lower.includes('bath')) return '\u{1F6BF}';
    return '\u{1F6D2}';
  }

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={Colors.accent} />
        <Text style={styles.loadingText}>Loading store data...</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.accent} />}
    >
      {/* Store header */}
      <FadeInView direction="down" duration={400}>
        <View style={styles.header}>
          <Text style={styles.storeName}>{storeName}</Text>
          {overallRank && (
            <View style={[styles.rankBadge, { backgroundColor: rankColor(overallRank.rank, overallRank.total) + '22' }]}>
              <Text style={styles.rankEmoji}>{rankEmoji(overallRank.rank, overallRank.total)}</Text>
              <Text style={[styles.rankText, { color: rankColor(overallRank.rank, overallRank.total) }]}>
                #{overallRank.rank} of {overallRank.total} stores overall
              </Text>
            </View>
          )}
        </View>
      </FadeInView>

      {/* Quick stats */}
      <FadeInView direction="up" delay={100} duration={400}>
        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>{totalReports}</Text>
            <Text style={styles.statLabel}>Reports</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>{totalProducts}</Text>
            <Text style={styles.statLabel}>Products</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>
              {overallAvg != null ? `$${overallAvg.toFixed(2)}` : '—'}
            </Text>
            <Text style={styles.statLabel}>Avg Price</Text>
          </View>
        </View>
      </FadeInView>

      {/* Category comparisons — the main event */}
      <FadeInView direction="up" delay={200} duration={400}>
        <Text style={styles.sectionTitle}>Price by Category</Text>
        <Text style={styles.sectionSub}>
          Average price compared to other stores. Lower rank = cheaper.
        </Text>
      </FadeInView>

      {categories.length === 0 ? (
        <FadeInView direction="up" delay={250}>
          <View style={styles.emptyCard}>
            <Text style={styles.emptyIcon}>{'\u{1F4CA}'}</Text>
            <Text style={styles.emptyText}>Not enough data for category comparisons yet.</Text>
          </View>
        </FadeInView>
      ) : (
        categories.map((comp, index) => {
          const isExpanded = expandedCategory === comp.category;

          return (
            <StaggerItem key={comp.category} index={index}>
              <Pressable
                onPress={() => setExpandedCategory(isExpanded ? null : comp.category)}
                style={({ pressed }) => [pressed && { opacity: 0.95 }]}
              >
                <View style={[styles.categoryCard, cardShadow(1)]}>
                  {/* Category header */}
                  <View style={styles.catHeader}>
                    <Text style={styles.catIcon}>{categoryIcon(comp.category)}</Text>
                    <View style={styles.catInfo}>
                      <Text style={styles.catName}>{comp.category}</Text>
                      <Text style={styles.catSub}>
                        {comp.stores.length} stores compared
                      </Text>
                    </View>
                    <View style={[
                      styles.catRankBadge,
                      { backgroundColor: rankColor(comp.currentStoreRank, comp.stores.length) + '22' },
                    ]}>
                      <Text style={[
                        styles.catRankText,
                        { color: rankColor(comp.currentStoreRank, comp.stores.length) },
                      ]}>
                        #{comp.currentStoreRank}
                      </Text>
                    </View>
                  </View>

                  {/* Price comparison bar */}
                  <View style={styles.priceCompare}>
                    <View style={styles.priceCol}>
                      <Text style={styles.priceLabel}>This store</Text>
                      <Text style={styles.priceValue}>
                        ${comp.currentStoreAvg?.toFixed(2) ?? '—'}
                      </Text>
                    </View>
                    <View style={styles.vsCircle}>
                      <Text style={styles.vsText}>vs</Text>
                    </View>
                    <View style={[styles.priceCol, { alignItems: 'flex-end' }]}>
                      <Text style={styles.priceLabel}>Cheapest</Text>
                      <Text style={[styles.priceValue, styles.cheapestPrice]}>
                        ${comp.cheapestPrice.toFixed(2)}
                      </Text>
                      <Text style={styles.cheapestName}>{comp.cheapestStore}</Text>
                    </View>
                  </View>

                  {/* Savings indicator */}
                  {comp.currentStoreAvg != null && comp.currentStoreAvg > comp.cheapestPrice && (
                    <View style={styles.savingsRow}>
                      <Text style={styles.savingsText}>
                        You'd save ~${(comp.currentStoreAvg - comp.cheapestPrice).toFixed(2)} avg at {comp.cheapestStore}
                      </Text>
                    </View>
                  )}

                  {comp.currentStoreRank === 1 && (
                    <View style={styles.winnerRow}>
                      <Text style={styles.winnerText}>
                        {'\u{1F3C6}'} Cheapest option for {comp.category.toLowerCase()}!
                      </Text>
                    </View>
                  )}

                  {/* Expand indicator */}
                  <Text style={styles.expandHint}>
                    {isExpanded ? '\u{25B2} Hide rankings' : '\u{25BC} See all stores'}
                  </Text>

                  {/* Expanded: full store ranking list */}
                  {isExpanded && (
                    <View style={styles.rankingList}>
                      {comp.stores.map((store, i) => (
                        <View
                          key={store.storeName}
                          style={[
                            styles.rankingRow,
                            store.isCurrent && styles.rankingRowCurrent,
                            i === 0 && styles.rankingRowFirst,
                          ]}
                        >
                          <Text style={styles.rankingPosition}>#{i + 1}</Text>
                          <Text style={[
                            styles.rankingName,
                            store.isCurrent && styles.rankingNameCurrent,
                          ]} numberOfLines={1}>
                            {store.storeName}
                            {store.isCurrent ? ' (this store)' : ''}
                          </Text>
                          <View style={styles.rankingRight}>
                            <Text style={styles.rankingPrice}>
                              ${store.avgPrice.toFixed(2)}
                            </Text>
                            <Text style={styles.rankingReports}>
                              {store.reportCount} rpt{store.reportCount !== 1 ? 's' : ''}
                            </Text>
                          </View>
                        </View>
                      ))}
                    </View>
                  )}
                </View>
              </Pressable>
            </StaggerItem>
          );
        })
      )}

      {/* This store's products by category */}
      {storeCategories.length > 0 && (
        <>
          <FadeInView direction="up" delay={300} duration={400}>
            <Text style={[styles.sectionTitle, { marginTop: 28 }]}>Products at {storeName}</Text>
            <Text style={styles.sectionSub}>Everything reported at this location</Text>
          </FadeInView>

          {storeCategories.map((cat, index) => (
            <StaggerItem key={cat.category} index={index}>
              <View style={[styles.productCatCard, cardShadow(1)]}>
                <View style={styles.productCatHeader}>
                  <Text style={styles.productCatIcon}>{categoryIcon(cat.category)}</Text>
                  <Text style={styles.productCatName}>{cat.category}</Text>
                  <Text style={styles.productCatAvg}>${cat.avgPrice.toFixed(2)} avg</Text>
                </View>
                {cat.products.slice(0, 5).map((p, i) => (
                  <View key={`${p.name}-${i}`} style={styles.productRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.productName} numberOfLines={1}>{p.name}</Text>
                      {p.brand && <Text style={styles.productBrand}>{p.brand}</Text>}
                    </View>
                    <Text style={styles.productPrice}>${p.price.toFixed(2)}</Text>
                  </View>
                ))}
                {cat.products.length > 5 && (
                  <Text style={styles.moreProducts}>
                    +{cat.products.length - 5} more products
                  </Text>
                )}
              </View>
            </StaggerItem>
          ))}
        </>
      )}

      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  content: { padding: 16, paddingBottom: 40 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: Colors.bg },
  loadingText: { color: Colors.textSecondary, marginTop: 12, fontSize: 14 },

  // Header
  header: { marginBottom: 16 },
  storeName: {
    fontSize: 28,
    fontWeight: '800',
    fontFamily: 'Inter_800ExtraBold',
    color: Colors.text,
    marginBottom: 8,
  },
  rankBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    gap: 8,
  },
  rankEmoji: { fontSize: 18 },
  rankText: { fontSize: 14, fontWeight: '700', fontFamily: 'Inter_700Bold' },

  // Stats
  statsRow: {
    flexDirection: 'row',
    backgroundColor: Colors.bgElevated,
    borderRadius: 14,
    padding: 16,
    marginBottom: 24,
    alignItems: 'center',
    justifyContent: 'space-around',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  statItem: { alignItems: 'center' },
  statNumber: { fontSize: 20, fontWeight: '800', fontFamily: 'Inter_800ExtraBold', color: Colors.text },
  statLabel: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  statDivider: { width: 1, height: 28, backgroundColor: Colors.border },

  // Section
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    fontFamily: 'Inter_700Bold',
    color: Colors.text,
    marginBottom: 4,
  },
  sectionSub: {
    fontSize: 13,
    color: Colors.textSecondary,
    marginBottom: 16,
  },

  // Category comparison card
  categoryCard: {
    backgroundColor: Colors.bgElevated,
    borderRadius: 16,
    padding: 18,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  catHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  catIcon: { fontSize: 28, marginRight: 12 },
  catInfo: { flex: 1 },
  catName: { fontSize: 17, fontWeight: '700', fontFamily: 'Inter_700Bold', color: Colors.text },
  catSub: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  catRankBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
  },
  catRankText: { fontSize: 16, fontWeight: '800', fontFamily: 'Inter_800ExtraBold' },

  // Price comparison
  priceCompare: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.bgInput,
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
  },
  priceCol: { flex: 1 },
  priceLabel: { fontSize: 11, color: Colors.textTertiary, marginBottom: 4 },
  priceValue: { fontSize: 20, fontWeight: '800', fontFamily: 'Inter_800ExtraBold', color: Colors.text },
  cheapestPrice: { color: '#43a047' },
  cheapestName: { fontSize: 11, color: Colors.textSecondary, marginTop: 2 },
  vsCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 10,
  },
  vsText: { fontSize: 11, fontWeight: '700', fontFamily: 'Inter_700Bold', color: Colors.textSecondary },

  // Savings
  savingsRow: {
    backgroundColor: 'rgba(229, 57, 53, 0.1)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    marginBottom: 8,
  },
  savingsText: { fontSize: 13, color: '#e53935', fontWeight: '600', fontFamily: 'Inter_600SemiBold' },

  winnerRow: {
    backgroundColor: 'rgba(67, 160, 71, 0.1)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    marginBottom: 8,
  },
  winnerText: { fontSize: 13, color: '#43a047', fontWeight: '600', fontFamily: 'Inter_600SemiBold' },

  // Expand
  expandHint: {
    fontSize: 12,
    color: Colors.textTertiary,
    textAlign: 'center',
    marginTop: 4,
  },

  // Ranking list
  rankingList: {
    marginTop: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    paddingTop: 12,
  },
  rankingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 8,
  },
  rankingRowCurrent: {
    backgroundColor: 'rgba(229, 57, 53, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(229, 57, 53, 0.2)',
  },
  rankingRowFirst: {},
  rankingPosition: {
    width: 32,
    fontSize: 14,
    fontWeight: '700',
    fontFamily: 'Inter_700Bold',
    color: Colors.textSecondary,
  },
  rankingName: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
    color: Colors.text,
  },
  rankingNameCurrent: {
    fontWeight: '700',
    fontFamily: 'Inter_700Bold',
    color: Colors.accent,
  },
  rankingRight: { alignItems: 'flex-end' },
  rankingPrice: {
    fontSize: 14,
    fontWeight: '700',
    fontFamily: 'Inter_700Bold',
    color: Colors.text,
  },
  rankingReports: {
    fontSize: 11,
    color: Colors.textTertiary,
    marginTop: 1,
  },

  // Products by category
  productCatCard: {
    backgroundColor: Colors.bgElevated,
    borderRadius: 14,
    padding: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  productCatHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  productCatIcon: { fontSize: 20, marginRight: 10 },
  productCatName: { flex: 1, fontSize: 15, fontWeight: '700', fontFamily: 'Inter_700Bold', color: Colors.text },
  productCatAvg: { fontSize: 13, fontWeight: '600', fontFamily: 'Inter_600SemiBold', color: Colors.textSecondary },

  productRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  productName: { fontSize: 14, fontWeight: '500', color: Colors.text },
  productBrand: { fontSize: 12, color: Colors.textTertiary, marginTop: 1 },
  productPrice: { fontSize: 14, fontWeight: '700', fontFamily: 'Inter_700Bold', color: Colors.text, marginLeft: 8 },
  moreProducts: { fontSize: 12, color: Colors.textTertiary, textAlign: 'center', marginTop: 10 },

  // Empty
  emptyCard: {
    backgroundColor: Colors.bgElevated,
    borderRadius: 14,
    padding: 32,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  emptyIcon: { fontSize: 40, marginBottom: 12 },
  emptyText: { fontSize: 14, color: Colors.textSecondary, textAlign: 'center' },
});
