import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Pressable,
  ActivityIndicator,
  Platform,
  Image,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { usePremium } from '../../hooks/usePremium';
import type { Database } from '../../lib/database.types';
import { FadeInView, StaggerItem, ScalePressable, AnimatedSection } from '../../components/Animated';

type Product = Database['public']['Tables']['products']['Row'];
type Report = Database['public']['Tables']['shrinkflation_reports']['Row'] & {
  products: { name: string; brand: string | null } | null;
};
type CategoryCount = { category: string; count: number };

function scoreBadgeColor(score: number) {
  if (score < 5) return { bg: 'rgba(76,175,80,0.15)', text: '#66bb6a' };
  if (score <= 15) return { bg: 'rgba(255,152,0,0.15)', text: '#ffa726' };
  return { bg: 'rgba(229,57,53,0.18)', text: '#ef5350' };
}

function timeAgo(dateStr: string) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return `${Math.floor(days / 30)}mo ago`;
}

export default function HomeScreen() {
  const router = useRouter();
  const { isPremium } = usePremium();
  const [worstOffenders, setWorstOffenders] = useState<Product[]>([]);
  const [recentReports, setRecentReports] = useState<Report[]>([]);
  const [categories, setCategories] = useState<CategoryCount[]>([]);
  const [loading, setLoading] = useState(true);

  // Hardcoded clean categories — avoids fetching all 67K products just for counts
  const CLEAN_CATEGORIES = [
    'Beverages', 'Dairy', 'Snacks', 'Meat', 'Condiments',
    'Bread & Bakery', 'Pantry', 'Produce', 'Cereal & Breakfast',
    'Personal Care', 'Seafood', 'Frozen', 'Canned Goods',
    'Household', 'Health & Supplements', 'Prepared Meals',
  ];

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const [offendersRes, reportsRes] = await Promise.all([
        supabase
          .from('products')
          .select('*')
          .gt('shrinkflation_score', 0)
          .order('shrinkflation_score', { ascending: false })
          .limit(5),
        supabase
          .from('shrinkflation_reports')
          .select('*, products(name, brand)')
          .order('created_at', { ascending: false })
          .limit(5),
      ]);

      if (cancelled) return;

      setWorstOffenders(offendersRes.data ?? []);
      setRecentReports((reportsRes.data as Report[] | null) ?? []);

      // Use hardcoded categories instead of fetching all products
      setCategories(CLEAN_CATEGORIES.map((cat) => ({ category: cat, count: 0 })));

      setLoading(false);
    }

    load();
    return () => { cancelled = true; };
  }, []);

  return (
    <View style={styles.root}>
      <LinearGradient colors={['#222224', '#1c1c1e', '#1c1c1e']} style={StyleSheet.absoluteFill} />
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>

        {/* Hero */}
        <View style={styles.heroWrap}>
          <LinearGradient
            colors={['#c62828', '#e53935', '#d32f2f']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.heroGradient}
          />
          {/* Decorative glow */}
          <View style={styles.heroGlow} />
          <Animated.View entering={FadeInDown.duration(600).springify().damping(18)} style={styles.heroContent}>
            <Image
              source={require('../../assets/logo.png')}
              style={styles.heroLogo}
              resizeMode="contain"
            />
            <Text style={styles.heroTitle}>They Shrink,{'\n'}We Think.</Text>
            <Text style={styles.heroSub}>Spotting sneaky downsizes before your wallet does.</Text>
            <ScalePressable
              style={styles.ctaButton}
              onPress={() => router.push('/report/new')}
            >
              <Text style={styles.ctaText}>Report Shrinkflation</Text>
            </ScalePressable>
          </Animated.View>

        </View>

        {/* Premium upsell */}
        {!isPremium && (
          <AnimatedSection delay={100}>
            <ScalePressable
              style={styles.premiumCard}
              onPress={() => router.push('/settings')}
            >
              <LinearGradient
                colors={['#2c2c2e', '#332028']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={StyleSheet.absoluteFill}
              />
              <View style={styles.premiumContent}>
                <View style={styles.premiumInfo}>
                  <Text style={styles.premiumTitle}>{'\u{1F680}'} Unlock Premium</Text>
                  <Text style={styles.premiumSub}>Ad-free, price history charts, alerts, advanced filters, and more.</Text>
                </View>
                <View style={styles.premiumPriceBadge}>
                  <Text style={styles.premiumPriceText}>$5/mo</Text>
                </View>
              </View>
            </ScalePressable>
          </AnimatedSection>
        )}

        {loading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="large" color="#e53935" />
          </View>
        ) : (
          <>
            {/* Worst Offenders — Premium only */}
            {worstOffenders.length > 0 && (
              <AnimatedSection delay={200} style={styles.section}>
                <View style={styles.sectionHeader}>
                  <View>
                    <Text style={styles.sectionTitle}>Worst Offenders</Text>
                    <Text style={styles.sectionSub}>Products that shrank the most</Text>
                  </View>
                  {isPremium && (
                    <Pressable onPress={() => router.navigate('/(tabs)/search')}>
                      <Text style={styles.seeAll}>See all &#8594;</Text>
                    </Pressable>
                  )}
                </View>
                {isPremium ? (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.hScroll}
                  >
                    {worstOffenders.map((product, i) => {
                      const colors = scoreBadgeColor(product.shrinkflation_score);
                      return (
                        <ScalePressable
                          key={product.id}
                          style={styles.offenderCard}
                          onPress={() => router.push(`/product/${product.id}`)}
                        >
                          {/* Rank */}
                          <View style={[styles.offenderRank, i === 0 && styles.offenderRankGold]}>
                            <Text style={styles.offenderRankText}>#{i + 1}</Text>
                          </View>
                          {/* Score */}
                          <View style={[styles.offenderBadge, { backgroundColor: colors.bg }]}>
                            <Text style={[styles.offenderScore, { color: colors.text }]}>
                              {product.shrinkflation_score.toFixed(1)}%
                            </Text>
                            <Text style={[styles.offenderScoreLabel, { color: colors.text }]}>shrunk</Text>
                          </View>
                          <Text style={styles.offenderName} numberOfLines={2}>{product.name}</Text>
                          <Text style={styles.offenderBrand} numberOfLines={1}>{product.brand}</Text>
                          <View style={styles.offenderMeta}>
                            <Text style={styles.offenderSize}>
                              {product.current_size} {product.current_unit}
                            </Text>
                            {product.current_price != null && (
                              <Text style={styles.offenderPrice}>${product.current_price.toFixed(2)}</Text>
                            )}
                          </View>
                        </ScalePressable>
                      );
                    })}
                  </ScrollView>
                ) : (
                  <ScalePressable
                    style={styles.lockedSection}
                    onPress={() => router.push('/settings')}
                  >
                    <Text style={styles.lockedIcon}>{'\u{1F512}'}</Text>
                    <Text style={styles.lockedTitle}>Premium Feature</Text>
                    <Text style={styles.lockedSub}>Unlock the Worst Offenders leaderboard with Premium — $5/mo</Text>
                  </ScalePressable>
                )}
              </AnimatedSection>
            )}

            {/* Recently Reported */}
            {recentReports.length > 0 && (
              <AnimatedSection delay={300} style={styles.section}>
                <Text style={styles.sectionTitle}>Recently Reported</Text>
                {recentReports.map((report) => (
                  <ScalePressable
                    key={report.id}
                    style={styles.reportCard}
                    onPress={() => router.push(`/product/${report.product_id}`)}
                  >
                    <View style={styles.reportDot} />
                    <View style={styles.reportInfo}>
                      <Text style={styles.reportProduct} numberOfLines={1}>
                        {report.products?.name ?? 'Unknown Product'}
                      </Text>
                      <Text style={styles.reportMeta}>
                        {report.old_size} &#8594; {report.new_size}
                        {report.store_name ? ` · ${report.store_name}` : ''}
                      </Text>
                    </View>
                    <Text style={styles.reportTime}>{timeAgo(report.created_at)}</Text>
                  </ScalePressable>
                ))}
              </AnimatedSection>
            )}

            {/* Browse Categories */}
            {categories.length > 0 && (
              <AnimatedSection delay={400} style={styles.section}>
                <Text style={styles.sectionTitle}>Browse Categories</Text>
                <View style={styles.catGrid}>
                  {categories.map(({ category }) => (
                    <Pressable
                      key={category}
                      style={({ pressed }) => [styles.catChip, pressed && { opacity: 0.8 }]}
                      onPress={() => router.navigate({ pathname: '/(tabs)/search', params: { category } })}
                    >
                      <Text style={styles.catName}>{category}</Text>
                    </Pressable>
                  ))}
                </View>
              </AnimatedSection>
            )}

            {/* Empty */}
            {worstOffenders.length === 0 && recentReports.length === 0 && (
              <View style={styles.emptyState}>
                <Text style={styles.emptyIcon}>&#128270;</Text>
                <Text style={styles.emptyTitle}>No data yet</Text>
                <Text style={styles.emptySub}>Be the first to report shrinkflation!</Text>
              </View>
            )}
          </>
        )}


        <View style={{ height: 32 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#1c1c1e' },
  container: { flex: 1 },
  content: { paddingBottom: 20 },
  loadingWrap: { paddingVertical: 60, alignItems: 'center' },

  // Premium card
  premiumCard: {
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(229, 57, 53, 0.2)',
  },
  premiumContent: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
  },
  premiumInfo: { flex: 1, marginRight: 12 },
  premiumTitle: { fontSize: 16, fontWeight: '700', fontFamily: 'Inter_700Bold', color: '#f2f2f7', marginBottom: 4 },
  premiumSub: { fontSize: 13, color: '#a1a1a6', lineHeight: 18 },
  premiumPriceBadge: {
    backgroundColor: '#e53935',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
  },
  premiumPriceText: { color: '#fff', fontWeight: '800', fontFamily: 'Inter_800ExtraBold', fontSize: 14 },

  // Hero
  heroWrap: {
    overflow: 'hidden',
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
  },
  heroGradient: {
    ...StyleSheet.absoluteFillObject,
  },
  heroGlow: {
    position: 'absolute',
    top: -60,
    right: -60,
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  heroContent: {
    paddingHorizontal: 24,
    paddingTop: 40,
    paddingBottom: 36,
    alignItems: 'center',
  },
  heroLogo: {
    width: 200,
    height: 60,
    marginBottom: 16,
  },
  heroTitle: {
    fontSize: 32,
    fontWeight: '900',
    fontFamily: 'Inter_800ExtraBold',
    color: '#fff',
    textAlign: 'center',
    marginBottom: 10,
    lineHeight: 40,
  },
  heroSub: {
    fontSize: 15,
    color: 'rgba(255,255,255,0.75)',
    textAlign: 'center',
    marginBottom: 28,
    maxWidth: 280,
    lineHeight: 22,
  },
  ctaButton: {
    backgroundColor: '#fff',
    paddingHorizontal: 30,
    paddingVertical: 15,
    borderRadius: 28,
    ...Platform.select({
      web: { boxShadow: '0 6px 20px rgba(0,0,0,0.25)' },
      default: { shadowColor: '#000', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.25, shadowRadius: 20, elevation: 10 },
    }),
  },
  ctaText: { color: '#e53935', fontWeight: '800', fontFamily: 'Inter_800ExtraBold', fontSize: 16 },

  // Sections
  section: { paddingHorizontal: 16, paddingTop: 28 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 },
  sectionTitle: { fontSize: 20, fontWeight: '800', fontFamily: 'Inter_800ExtraBold', color: '#fff', marginBottom: 2 },
  sectionSub: { fontSize: 12, color: '#636366', marginTop: 2 },
  seeAll: { fontSize: 14, color: '#e53935', fontWeight: '600', fontFamily: 'Inter_600SemiBold', marginTop: 2 },

  // Horizontal scroll
  hScroll: { paddingRight: 16, gap: 12 },

  // Offender cards
  offenderCard: {
    backgroundColor: '#2c2c2e',
    borderRadius: 18,
    padding: 16,
    width: 165,
    borderWidth: 1,
    borderColor: '#38383a',
    ...Platform.select({
      web: { boxShadow: '0 4px 16px rgba(0,0,0,0.4)' },
      default: { shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.4, shadowRadius: 16, elevation: 8 },
    }),
  },
  cardPressed: { opacity: 0.88, transform: [{ scale: 0.96 }] },
  offenderRank: {
    position: 'absolute',
    top: 10,
    left: 10,
    backgroundColor: '#3a3a3c',
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  offenderRankGold: { backgroundColor: '#e53935' },
  offenderRankText: { color: '#fff', fontSize: 11, fontWeight: '800', fontFamily: 'Inter_800ExtraBold' },
  offenderBadge: {
    alignSelf: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 14,
    marginBottom: 14,
    marginTop: 6,
  },
  offenderScore: { fontSize: 24, fontWeight: '900', fontFamily: 'Inter_800ExtraBold' },
  offenderScoreLabel: { fontSize: 9, fontWeight: '700', fontFamily: 'Inter_700Bold', textTransform: 'uppercase', marginTop: 1, letterSpacing: 0.5 },
  offenderName: { fontSize: 14, fontWeight: '700', fontFamily: 'Inter_700Bold', color: '#f0f0f0', marginBottom: 3, textAlign: 'center', lineHeight: 18 },
  offenderBrand: { fontSize: 12, color: '#a1a1a6', textAlign: 'center', marginBottom: 8 },
  offenderMeta: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6 },
  offenderSize: { fontSize: 11, color: '#636366', fontWeight: '600', fontFamily: 'Inter_600SemiBold' },
  offenderPrice: { fontSize: 11, color: '#e53935', fontWeight: '700', fontFamily: 'Inter_700Bold' },

  // Report cards
  reportCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2c2c2e',
    padding: 14,
    borderRadius: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#38383a',
    ...Platform.select({
      web: { boxShadow: '0 2px 8px rgba(0,0,0,0.3)' },
      default: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 4 },
    }),
  },
  reportDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#e53935',
    marginRight: 12,
    ...Platform.select({
      web: { boxShadow: '0 0 6px rgba(229,57,53,0.5)' },
      default: { shadowColor: '#e53935', shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.5, shadowRadius: 6 },
    }),
  },
  reportInfo: { flex: 1, marginRight: 8 },
  reportProduct: { fontSize: 15, fontWeight: '600', fontFamily: 'Inter_600SemiBold', color: '#eee', marginBottom: 3 },
  reportMeta: { fontSize: 12, color: '#636366' },
  reportTime: { fontSize: 11, color: '#636366', fontWeight: '600', fontFamily: 'Inter_600SemiBold' },

  // Category chips
  catGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  catChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2c2c2e',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#38383a',
  },
  catName: { fontSize: 14, fontWeight: '600', fontFamily: 'Inter_600SemiBold', color: '#a1a1a6', marginRight: 6 },
  catCount: {
    fontSize: 11,
    fontWeight: '800',
    fontFamily: 'Inter_800ExtraBold',
    color: '#e53935',
    backgroundColor: 'rgba(229,57,53,0.12)',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 8,
    overflow: 'hidden',
  },

  // Locked/Premium gate
  lockedSection: {
    backgroundColor: '#2c2c2e',
    borderRadius: 18,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(229, 57, 53, 0.2)',
  },
  lockedIcon: { fontSize: 32, marginBottom: 10 },
  lockedTitle: { fontSize: 16, fontWeight: '700', fontFamily: 'Inter_700Bold', color: '#f2f2f7', marginBottom: 6 },
  lockedSub: { fontSize: 13, color: '#a1a1a6', textAlign: 'center', lineHeight: 18 },

  // Empty
  emptyState: { alignItems: 'center', paddingVertical: 48 },
  emptyIcon: { fontSize: 48, marginBottom: 12, opacity: 0.3 },
  emptyTitle: { fontSize: 18, fontWeight: '700', fontFamily: 'Inter_700Bold', color: '#a1a1a6', marginBottom: 4 },
  emptySub: { fontSize: 14, color: '#636366' },
});
