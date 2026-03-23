import {
  StyleSheet,
  Text,
  View,
  TextInput,
  ScrollView,
  Pressable,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { useState, useEffect, useCallback } from 'react';
import { useRouter, useLocalSearchParams, useGlobalSearchParams } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { Colors, cardShadow } from '../../constants/Theme';
import { ScalePressable } from '../../components/Animated';
import type { Database } from '../../lib/database.types';

type Product = Database['public']['Tables']['products']['Row'];

const CATEGORIES = ['All', 'Beverages', 'Dairy', 'Snacks', 'Meat', 'Condiments', 'Bread & Bakery', 'Pantry', 'Produce', 'Cereal & Breakfast', 'Personal Care', 'Seafood', 'Frozen', 'Canned Goods', 'Household', 'Health & Supplements', 'Prepared Meals'];

function scoreBadgeColor(score: number): { bg: string; text: string } {
  if (score < 5) return { bg: 'rgba(76,175,80,0.15)', text: '#66bb6a' };
  if (score <= 15) return { bg: 'rgba(255,152,0,0.15)', text: '#ffa726' };
  return { bg: 'rgba(229,57,53,0.18)', text: '#ef5350' };
}

export default function SearchScreen() {
  const localParams = useLocalSearchParams<{ category?: string }>();
  const globalParams = useGlobalSearchParams<{ category?: string }>();
  // Use whichever param source has a value — global is more reliable for cross-tab nav
  const incomingCategory = localParams.category || globalParams.category;
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  // Accept category from navigation params (e.g. from home screen category chips)
  useEffect(() => {
    if (incomingCategory && CATEGORIES.includes(incomingCategory)) {
      setActiveCategory(incomingCategory);
    }
  }, [incomingCategory]);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      let q = supabase
        .from('products')
        .select('*')
        .order('shrinkflation_score', { ascending: false });

      if (query.trim()) {
        q = q.or(`name.ilike.%${query.trim()}%,brand.ilike.%${query.trim()}%`);
      }

      if (activeCategory !== 'All') {
        q = q.eq('category', activeCategory);
      }

      const { data, error } = await q.limit(50);
      if (error) {
        console.error('[Search] query error:', error);
        setProducts([]);
      } else {
        setProducts(data ?? []);
      }
    } catch (e) {
      console.error('[Search] exception:', e);
      setProducts([]);
    } finally {
      setLoading(false);
    }
  }, [query, activeCategory]);

  useEffect(() => {
    const timeout = setTimeout(fetchProducts, query ? 300 : 0);
    return () => clearTimeout(timeout);
  }, [fetchProducts, query]);

  return (
    <View style={styles.container}>
      {/* Search bar */}
      <View style={styles.searchBarWrap}>
        <View style={styles.searchBar}>
          <Text style={styles.searchIcon}>&#128269;</Text>
          <TextInput
            style={styles.input}
            placeholder="Search products or brands..."
            placeholderTextColor="#999"
            value={query}
            onChangeText={setQuery}
            autoCapitalize="none"
            autoCorrect={false}
          />
          {query.length > 0 && (
            <Pressable onPress={() => setQuery('')} style={styles.clearBtn}>
              <Text style={styles.clearBtnText}>&#10005;</Text>
            </Pressable>
          )}
        </View>
      </View>

      {/* Category filter chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filtersRow}
        contentContainerStyle={styles.filtersContent}
      >
        {CATEGORIES.map((cat) => (
          <Pressable
            key={cat}
            style={[styles.chip, activeCategory === cat && styles.chipActive]}
            onPress={() => setActiveCategory(cat)}
          >
            <Text style={[styles.chipText, activeCategory === cat && styles.chipTextActive]}>
              {cat}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      {/* Results */}
      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color="#e53935" />
        </View>
      ) : products.length === 0 ? (
        <View style={styles.centered}>
          <Text style={styles.emptyIcon}>&#128270;</Text>
          <Text style={styles.emptyTitle}>No products found</Text>
          <Text style={styles.emptySubtitle}>
            {query ? `No results for "${query}"` : 'Try a different category'}
          </Text>
        </View>
      ) : (
        <ScrollView style={styles.resultsList} contentContainerStyle={styles.resultsContent}>
          <Text style={styles.resultCount}>
            {products.length} product{products.length !== 1 ? 's' : ''}
          </Text>
          {products.map((product) => {
            const colors = scoreBadgeColor(product.shrinkflation_score);
            return (
              <ScalePressable
                key={product.id}
                style={styles.card}
                onPress={() => router.push(`/product/${product.id}`)}
              >
                <View style={styles.cardBody}>
                  <View style={styles.cardInfo}>
                    <Text style={styles.productName} numberOfLines={1}>
                      {product.name}
                    </Text>
                    <Text style={styles.brandName} numberOfLines={1}>
                      {product.brand}
                    </Text>
                    <View style={styles.metaRow}>
                      <Text style={styles.sizeText}>
                        {product.current_size} {product.current_unit}
                      </Text>
                      <Text style={styles.dot}>&#183;</Text>
                      <Text style={styles.priceText}>
                        ${product.current_price?.toFixed(2)}
                      </Text>
                    </View>
                  </View>
                  <View style={[styles.scoreBadge, { backgroundColor: colors.bg }]}>
                    <Text style={[styles.scoreValue, { color: colors.text }]}>
                      {product.shrinkflation_score.toFixed(1)}%
                    </Text>
                    <Text style={[styles.scoreLabel, { color: colors.text }]}>shrunk</Text>
                  </View>
                </View>
              </ScalePressable>
            );
          })}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },

  // Search bar
  searchBarWrap: {
    backgroundColor: Colors.bgElevated,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.bgInput,
    borderRadius: 12,
    paddingHorizontal: 12,
  },
  searchIcon: { fontSize: 16, marginRight: 8 },
  input: {
    flex: 1,
    paddingVertical: Platform.OS === 'web' ? 12 : 10,
    fontSize: 15,
    color: Colors.text,
  },
  clearBtn: {
    padding: 6,
    marginLeft: 4,
  },
  clearBtnText: { fontSize: 14, color: Colors.textSecondary, fontWeight: '700', fontFamily: 'Inter_700Bold' },

  // Filters
  filtersRow: {
    backgroundColor: Colors.bgElevated,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    maxHeight: 56,
  },
  filtersContent: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: Colors.bgInput,
    marginRight: 0,
  },
  chipActive: { backgroundColor: Colors.accent },
  chipText: { fontSize: 13, color: Colors.textSecondary, fontWeight: '600', fontFamily: 'Inter_600SemiBold' },
  chipTextActive: { color: '#fff' },

  // Empty / loading
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40, backgroundColor: Colors.bg },
  emptyIcon: { fontSize: 48, marginBottom: 12, opacity: 0.4 },
  emptyTitle: { fontSize: 18, fontWeight: '700', fontFamily: 'Inter_700Bold', color: Colors.textSecondary, marginBottom: 4 },
  emptySubtitle: { fontSize: 14, color: Colors.textTertiary, textAlign: 'center' },

  // Results list
  resultsList: { flex: 1 },
  resultsContent: { padding: 16, paddingBottom: 32 },
  resultCount: {
    fontSize: 13,
    fontWeight: '600',
    fontFamily: 'Inter_600SemiBold',
    color: Colors.textSecondary,
    marginBottom: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },

  // Card
  card: {
    backgroundColor: Colors.bgElevated,
    borderRadius: 14,
    marginBottom: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    ...cardShadow('medium'),
  },
  cardPressed: { opacity: 0.92, transform: [{ scale: 0.985 }] },
  cardBody: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardInfo: { flex: 1, marginRight: 12 },
  productName: {
    fontSize: 16,
    fontWeight: '700',
    fontFamily: 'Inter_700Bold',
    color: Colors.text,
    marginBottom: 2,
  },
  brandName: {
    fontSize: 13,
    color: Colors.textSecondary,
    fontWeight: '500',
    marginBottom: 8,
  },
  metaRow: { flexDirection: 'row', alignItems: 'center' },
  sizeText: { fontSize: 13, color: Colors.textSecondary, fontWeight: '500' },
  dot: { marginHorizontal: 6, fontSize: 16, color: Colors.border, fontWeight: '700', fontFamily: 'Inter_700Bold' },
  priceText: { fontSize: 13, color: Colors.textSecondary, fontWeight: '600', fontFamily: 'Inter_600SemiBold' },

  // Score badge
  scoreBadge: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    minWidth: 64,
  },
  scoreValue: { fontSize: 16, fontWeight: '800', fontFamily: 'Inter_800ExtraBold' },
  scoreLabel: { fontSize: 10, fontWeight: '600', fontFamily: 'Inter_600SemiBold', textTransform: 'uppercase', marginTop: 1 },
});
