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
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../hooks/useAuth';
import { usePremium } from '../../hooks/usePremium';
import type { Database } from '../../lib/database.types';

type Product = Database['public']['Tables']['products']['Row'];
type HistoryEntry = Database['public']['Tables']['product_history']['Row'];
type Report = Database['public']['Tables']['shrinkflation_reports']['Row'];
type Vote = Database['public']['Tables']['report_votes']['Row'];

function scoreBadgeColor(score: number) {
  if (score < 5) return { bg: 'rgba(76,175,80,0.15)', text: '#66bb6a', label: 'Minor' };
  if (score <= 15) return { bg: 'rgba(255,152,0,0.15)', text: '#ffa726', label: 'Significant' };
  return { bg: 'rgba(229,57,53,0.18)', text: '#ef5350', label: 'Severe' };
}

function formatDate(dateStr: string) {
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

function formatFullDate(dateStr: string) {
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

export default function ProductScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { session } = useAuth();
  const { isPremium } = usePremium();

  const [product, setProduct] = useState<Product | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [myVotes, setMyVotes] = useState<Record<string, number>>({}); // report_id -> vote (1 or -1)
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [votingId, setVotingId] = useState<string | null>(null);

  const userId = session?.user?.id;

  const loadReportsAndVotes = useCallback(async () => {
    const { data: reps } = await supabase
      .from('shrinkflation_reports')
      .select('*')
      .eq('product_id', id)
      .order('created_at', { ascending: false });
    setReports(reps ?? []);

    if (userId && reps && reps.length > 0) {
      const reportIds = reps.map((r) => r.id);
      const { data: votes } = await supabase
        .from('report_votes')
        .select('report_id, vote')
        .eq('user_id', userId)
        .in('report_id', reportIds);
      const voteMap: Record<string, number> = {};
      (votes ?? []).forEach((v) => { voteMap[v.report_id] = v.vote; });
      setMyVotes(voteMap);
    }
  }, [id, userId]);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const [productRes, historyRes] = await Promise.all([
          supabase.from('products').select('*').eq('id', id).single(),
          supabase
            .from('product_history')
            .select('*')
            .eq('product_id', id)
            .order('recorded_at', { ascending: true }),
        ]);

        if (productRes.error) {
          setError(productRes.error.message);
          return;
        }
        setProduct(productRes.data);
        setHistory(historyRes.data ?? []);
        await loadReportsAndVotes();
      } catch (e: any) {
        setError(e.message);
      } finally {
        setLoading(false);
      }
    }
    if (id) load();
  }, [id, loadReportsAndVotes]);

  async function handleVote(reportId: string, vote: number) {
    if (!userId || !isPremium || votingId) return;
    setVotingId(reportId);

    const existing = myVotes[reportId];

    if (existing === vote) {
      // Undo vote
      await supabase.from('report_votes').delete().eq('report_id', reportId).eq('user_id', userId);
    } else if (existing) {
      // Change vote
      await supabase.from('report_votes').update({ vote }).eq('report_id', reportId).eq('user_id', userId);
    } else {
      // New vote
      await supabase.from('report_votes').insert({ report_id: reportId, user_id: userId, vote });
    }

    await loadReportsAndVotes();
    setVotingId(null);
  }

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#e53935" />
      </View>
    );
  }

  if (error || !product) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorIcon}>&#9888;&#65039;</Text>
        <Text style={styles.errorTitle}>Product not found</Text>
        <Text style={styles.errorMsg}>{error || 'This product may have been removed.'}</Text>
      </View>
    );
  }

  const hasScore = product.shrinkflation_score > 0;
  const hasPrice = product.current_price != null;
  const hasHistory = history.length > 0;
  const colors = scoreBadgeColor(product.shrinkflation_score);
  const originalSize = hasHistory ? history[0].size : product.current_size;
  const originalPrice = hasHistory ? history[0].price : product.current_price;
  const sizeChange = originalSize && product.current_size
    ? originalSize - product.current_size
    : 0;
  const priceChange = originalPrice != null && product.current_price != null
    ? product.current_price - originalPrice
    : 0;

  // Chart calculations (only used when history exists)
  const allSizes = history.map((h) => h.size);
  const allPrices = history.map((h) => h.price ?? 0);
  const maxSize = Math.max(...allSizes, 1);
  const minSize = Math.min(...allSizes, 0);
  const maxPrice = Math.max(...allPrices, 1);
  const sizeRange = maxSize - minSize || 1;
  const priceRange = maxPrice - (Math.min(...allPrices, 0)) || 1;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Product image */}
      {product.image_url && (
        <View style={styles.imageWrap}>
          <Image source={{ uri: product.image_url }} style={styles.productImage} resizeMode="contain" />
        </View>
      )}

      {/* Hero section */}
      <View style={styles.hero}>
        <View style={styles.heroTop}>
          <View style={styles.heroInfo}>
            <Text style={styles.brand}>{product.brand}</Text>
            <Text style={styles.productName}>{product.name}</Text>
          </View>
          {hasScore ? (
            <View style={[styles.scoreBadgeLarge, { backgroundColor: colors.bg }]}>
              <Text style={[styles.scoreValue, { color: colors.text }]}>
                {product.shrinkflation_score.toFixed(1)}%
              </Text>
              <Text style={[styles.scoreLabel, { color: colors.text }]}>{colors.label}</Text>
            </View>
          ) : (
            <View style={[styles.scoreBadgeLarge, { backgroundColor: '#3a3a3c' }]}>
              <Text style={[styles.scoreValue, { color: '#636366' }]}>—</Text>
              <Text style={[styles.scoreLabel, { color: '#636366' }]}>No data</Text>
            </View>
          )}
        </View>

        {/* Stats row */}
        <View style={styles.statsRow}>
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>Size</Text>
            <Text style={styles.statValue}>
              {product.current_size != null ? `${product.current_size} ${product.current_unit ?? ''}` : '—'}
            </Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>Price</Text>
            <Text style={styles.statValue}>
              {hasPrice ? `$${product.current_price!.toFixed(2)}` : '—'}
            </Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>You Lost</Text>
            <Text style={[styles.statValue, sizeChange > 0 && { color: '#c62828' }]}>
              {sizeChange > 0 ? `-${sizeChange.toFixed(1)} ${product.current_unit}` : '—'}
            </Text>
          </View>
        </View>
      </View>

      {/* CTA for products missing data */}
      {(!hasPrice || !hasHistory) && (
        <Pressable
          style={styles.ctaCard}
          onPress={() => router.push('/report/new')}
        >
          <Text style={styles.ctaIcon}>&#128200;</Text>
          <View style={styles.ctaInfo}>
            <Text style={styles.ctaTitle}>
              {!hasPrice ? 'Be the first to report a price!' : 'No shrinkflation history yet'}
            </Text>
            <Text style={styles.ctaSub}>
              {!hasPrice
                ? 'Help the community by reporting what you paid for this product.'
                : 'Report this product to start tracking size changes over time.'}
            </Text>
          </View>
        </Pressable>
      )}

      {/* Premium gate for data retrieval */}
      {!isPremium && (
        <View style={styles.premiumGateCard}>
          <Text style={styles.premiumGateIcon}>{'\u{1F512}'}</Text>
          <Text style={styles.premiumGateTitle}>Unlock Full Product Data</Text>
          <Text style={styles.premiumGateSub}>
            Price history charts, size timeline, alerts, advanced filters, and community voting are Premium features.
          </Text>
          <Pressable
            style={({ pressed }) => [styles.premiumGateBtn, pressed && { opacity: 0.9 }]}
            onPress={() => router.push('/settings')}
          >
            <Text style={styles.premiumGateBtnText}>Upgrade — $5/mo</Text>
          </Pressable>
        </View>
      )}

      {/* Price vs size impact callout — PREMIUM ONLY */}
      {isPremium && sizeChange > 0 && hasPrice && (
        <View style={styles.impactCard}>
          <Text style={styles.impactIcon}>&#128680;</Text>
          <View style={styles.impactText}>
            <Text style={styles.impactTitle}>
              You're paying {priceChange > 0 ? `$${priceChange.toFixed(2)} more` : 'the same'} for {product.shrinkflation_score.toFixed(0)}% less product
            </Text>
            <Text style={styles.impactSub}>
              Was {originalSize} {product.current_unit} {originalPrice != null ? `at $${originalPrice.toFixed(2)}` : ''} — now {product.current_size} {product.current_unit} at ${product.current_price?.toFixed(2)}
            </Text>
          </View>
        </View>
      )}

      {/* === PREMIUM-ONLY DATA SECTIONS === */}
      {isPremium && (
      <>
      {/* Size timeline chart */}
      {history.length > 1 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Size Over Time</Text>
          <View style={styles.chartCard}>
            <View style={styles.chart}>
              {history.map((entry, i) => {
                const barHeight = 24 + ((entry.size - minSize) / sizeRange) * 100;
                const isLast = i === history.length - 1;
                const isFirst = i === 0;
                const shrank = i > 0 && entry.size < history[i - 1].size;
                return (
                  <View key={entry.id} style={styles.chartCol}>
                    <Text style={[styles.chartBarLabel, shrank && { color: '#c62828' }]}>
                      {entry.size}{product.current_unit ? ` ${product.current_unit}` : ''}
                    </Text>
                    <View
                      style={[
                        styles.chartBar,
                        {
                          height: barHeight,
                          backgroundColor: isFirst
                            ? '#4caf50'
                            : isLast
                            ? '#c62828'
                            : '#ff9800',
                        },
                      ]}
                    />
                    <Text style={styles.chartDate}>{formatDate(entry.recorded_at)}</Text>
                  </View>
                );
              })}
            </View>
            {/* Shrink arrows between bars */}
            <View style={styles.chartConnectors}>
              {history.slice(1).map((entry, i) => {
                const prev = history[i];
                const diff = prev.size - entry.size;
                if (diff <= 0) return null;
                return (
                  <Text key={`arrow-${i}`} style={styles.shrinkArrow}>
                    &#8595; {diff.toFixed(1)} {product.current_unit} less
                  </Text>
                );
              })}
            </View>
          </View>
        </View>
      )}

      {/* Price timeline chart */}
      {history.length > 1 && history.some((h) => h.price != null) && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Price Over Time</Text>
          <View style={styles.chartCard}>
            <View style={styles.chart}>
              {history.map((entry, i) => {
                const price = entry.price ?? 0;
                const minP = Math.min(...allPrices);
                const barHeight = 24 + ((price - minP) / priceRange) * 100;
                const isLast = i === history.length - 1;
                const isFirst = i === 0;
                const increased = i > 0 && price > (history[i - 1].price ?? 0);
                return (
                  <View key={entry.id} style={styles.chartCol}>
                    <Text style={[styles.chartBarLabel, increased && { color: '#c62828' }]}>
                      ${price.toFixed(2)}
                    </Text>
                    <View
                      style={[
                        styles.chartBar,
                        {
                          height: barHeight,
                          backgroundColor: isFirst
                            ? '#4caf50'
                            : isLast
                            ? '#c62828'
                            : '#ff9800',
                        },
                      ]}
                    />
                    <Text style={styles.chartDate}>{formatDate(entry.recorded_at)}</Text>
                  </View>
                );
              })}
            </View>
          </View>
        </View>
      )}

      {/* History timeline cards */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Change History</Text>
        {history.map((entry, i) => {
          const isFirst = i === 0;
          const isLast = i === history.length - 1;
          const prevEntry = i > 0 ? history[i - 1] : null;
          const sizeDiff = prevEntry ? prevEntry.size - entry.size : 0;
          const priceDiff = prevEntry && prevEntry.price != null && entry.price != null
            ? entry.price - prevEntry.price
            : 0;

          return (
            <View key={entry.id} style={styles.timelineItem}>
              {/* Timeline line + dot */}
              <View style={styles.timelineLine}>
                <View
                  style={[
                    styles.timelineDot,
                    {
                      backgroundColor: isFirst
                        ? '#4caf50'
                        : isLast
                        ? '#c62828'
                        : '#ff9800',
                    },
                  ]}
                />
                {!isLast && <View style={styles.timelineConnector} />}
              </View>

              {/* Timeline card */}
              <View style={[styles.timelineCard, isLast && styles.timelineCardLast]}>
                <Text style={styles.timelineDate}>{formatFullDate(entry.recorded_at)}</Text>
                <View style={styles.timelineRow}>
                  <Text style={styles.timelineSize}>
                    {entry.size} {product.current_unit}
                  </Text>
                  {entry.price != null && (
                    <Text style={styles.timelinePrice}>${entry.price.toFixed(2)}</Text>
                  )}
                </View>
                {sizeDiff > 0 && (
                  <View style={styles.changeBadge}>
                    <Text style={styles.changeBadgeText}>
                      &#8595; {sizeDiff.toFixed(1)} {product.current_unit}
                      {priceDiff > 0 ? ` · &#8593; $${priceDiff.toFixed(2)}` : ''}
                    </Text>
                  </View>
                )}
                {sizeDiff === 0 && priceDiff > 0 && (
                  <View style={[styles.changeBadge, { backgroundColor: '#fff3e0' }]}>
                    <Text style={[styles.changeBadgeText, { color: '#e65100' }]}>
                      Same size, price &#8593; ${priceDiff.toFixed(2)}
                    </Text>
                  </View>
                )}
                {isFirst && (
                  <Text style={styles.originalLabel}>Original size</Text>
                )}
              </View>
            </View>
          );
        })}
      </View>

      {/* Community Reports with voting */}
      {reports.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Community Reports ({reports.length})</Text>
          {reports.map((report) => {
            const myVote = myVotes[report.id] ?? 0;
            const isVoting = votingId === report.id;
            return (
              <View key={report.id} style={styles.voteCard}>
                {/* Vote buttons */}
                <View style={styles.voteCol}>
                  <Pressable
                    style={[styles.voteBtn, myVote === 1 && styles.voteBtnUpActive]}
                    onPress={() => handleVote(report.id, 1)}
                    disabled={!isPremium || !userId || isVoting}
                  >
                    <Text style={[styles.voteBtnText, myVote === 1 && styles.voteBtnTextActive]}>&#9650;</Text>
                  </Pressable>
                  <Text style={styles.voteCount}>{report.upvotes - report.downvotes}</Text>
                  <Pressable
                    style={[styles.voteBtn, myVote === -1 && styles.voteBtnDownActive]}
                    onPress={() => handleVote(report.id, -1)}
                    disabled={!isPremium || !userId || isVoting}
                  >
                    <Text style={[styles.voteBtnText, myVote === -1 && styles.voteBtnTextDownActive]}>&#9660;</Text>
                  </Pressable>
                </View>
                {/* Report info */}
                <View style={styles.voteInfo}>
                  <Text style={styles.voteSize}>
                    {report.old_size} &#8594; {report.new_size}
                  </Text>
                  {report.store_name && (
                    <Text style={styles.voteStore}>&#128205; {report.store_name}</Text>
                  )}
                  {report.reported_price != null && (
                    <Text style={styles.votePricePaid}>Paid ${report.reported_price.toFixed(2)}</Text>
                  )}
                  <Text style={styles.voteDate}>
                    {new Date(report.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                  </Text>
                </View>
              </View>
            );
          })}
          {!isPremium && userId && (
            <Pressable onPress={() => router.push('/settings')}>
              <Text style={styles.votePremiumHint}>&#128274; Upgrade to Premium to vote on reports</Text>
            </Pressable>
          )}
        </View>
      )}

      </>
      )}
      {/* END PREMIUM-ONLY DATA SECTIONS */}

      {/* Report button — FREE for everyone */}
      <View style={styles.section}>
        <Pressable
          style={({ pressed }) => [styles.reportBtn, pressed && styles.reportBtnPressed]}
          onPress={() => router.push('/report/new')}
        >
          <Text style={styles.reportBtnIcon}>&#128227;</Text>
          <View>
            <Text style={styles.reportBtnText}>Report Shrinkflation</Text>
            <Text style={styles.reportBtnSub}>Spotted a new change? Let others know.</Text>
          </View>
        </Pressable>
      </View>

      {/* Barcode */}
      {product.barcode && (
        <View style={styles.barcodeRow}>
          <Text style={styles.barcodeLabel}>UPC</Text>
          <Text style={styles.barcodeValue}>{product.barcode}</Text>
        </View>
      )}

      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#1c1c1e' },
  content: { paddingBottom: 40 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40, backgroundColor: '#1c1c1e' },
  errorIcon: { fontSize: 48, marginBottom: 12 },
  errorTitle: { fontSize: 20, fontWeight: '700', fontFamily: 'Inter_700Bold', color: '#a1a1a6', marginBottom: 4 },
  errorMsg: { fontSize: 14, color: '#636366', textAlign: 'center' },

  // Product image
  imageWrap: {
    backgroundColor: '#2c2c2e',
    alignItems: 'center',
    paddingVertical: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#38383a',
  },
  productImage: {
    width: 200,
    height: 200,
    borderRadius: 12,
  },

  // CTA for missing data
  ctaCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(33,150,243,0.15)',
    margin: 16,
    marginBottom: 0,
    padding: 16,
    borderRadius: 14,
    ...Platform.select({
      web: { boxShadow: '0 2px 8px rgba(100,181,246,0.1)' },
      default: { shadowColor: '#64b5f6', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 8, elevation: 3 },
    }),
  },
  ctaIcon: { fontSize: 28, marginRight: 12 },
  ctaInfo: { flex: 1 },
  ctaTitle: { fontSize: 15, fontWeight: '700', fontFamily: 'Inter_700Bold', color: '#64b5f6', lineHeight: 20, marginBottom: 4 },
  ctaSub: { fontSize: 13, color: '#a1a1a6', lineHeight: 18 },

  // Hero
  hero: {
    backgroundColor: '#2c2c2e',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#38383a',
  },
  heroTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 20,
  },
  heroInfo: { flex: 1, marginRight: 16 },
  brand: { fontSize: 14, fontWeight: '600', fontFamily: 'Inter_600SemiBold', color: '#636366', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 4 },
  productName: { fontSize: 24, fontWeight: '800', fontFamily: 'Inter_800ExtraBold', color: '#f2f2f7', lineHeight: 30 },

  scoreBadgeLarge: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 14,
    minWidth: 80,
  },
  scoreValue: { fontSize: 24, fontWeight: '900', fontFamily: 'Inter_800ExtraBold' },
  scoreLabel: { fontSize: 11, fontWeight: '700', fontFamily: 'Inter_700Bold', textTransform: 'uppercase', marginTop: 2 },

  // Stats
  statsRow: {
    flexDirection: 'row',
    backgroundColor: '#3a3a3c',
    borderRadius: 12,
    padding: 16,
  },
  statBox: { flex: 1, alignItems: 'center' },
  statDivider: { width: 1, backgroundColor: '#48484a' },
  statLabel: { fontSize: 11, fontWeight: '600', fontFamily: 'Inter_600SemiBold', color: '#636366', textTransform: 'uppercase', letterSpacing: 0.3, marginBottom: 4 },
  statValue: { fontSize: 16, fontWeight: '700', fontFamily: 'Inter_700Bold', color: '#f2f2f7' },

  // Impact callout
  impactCard: {
    flexDirection: 'row',
    backgroundColor: 'rgba(229,57,53,0.12)',
    margin: 16,
    marginBottom: 0,
    padding: 16,
    borderRadius: 14,
    alignItems: 'flex-start',
    ...Platform.select({
      web: { boxShadow: '0 2px 8px rgba(229,57,53,0.1)' },
      default: { shadowColor: '#ef5350', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 8, elevation: 3 },
    }),
  },
  impactIcon: { fontSize: 24, marginRight: 12, marginTop: 2 },
  impactText: { flex: 1 },
  impactTitle: { fontSize: 15, fontWeight: '700', fontFamily: 'Inter_700Bold', color: '#ef5350', lineHeight: 20, marginBottom: 4 },
  impactSub: { fontSize: 13, color: '#a1a1a6', lineHeight: 18 },

  // Section
  section: { padding: 16, paddingBottom: 0 },
  sectionTitle: { fontSize: 18, fontWeight: '700', fontFamily: 'Inter_700Bold', color: '#f2f2f7', marginBottom: 12 },

  // Chart
  chartCard: {
    backgroundColor: '#2c2c2e',
    borderRadius: 14,
    padding: 20,
    ...Platform.select({
      web: { boxShadow: '0 2px 8px rgba(0,0,0,0.3)' },
      default: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 2 },
    }),
  },
  chart: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'flex-end',
    minHeight: 160,
    paddingTop: 24,
  },
  chartCol: { alignItems: 'center', flex: 1 },
  chartBar: {
    width: 40,
    borderRadius: 6,
    marginVertical: 6,
    minHeight: 24,
  },
  chartBarLabel: { fontSize: 13, fontWeight: '700', fontFamily: 'Inter_700Bold', color: '#a1a1a6' },
  chartDate: { fontSize: 11, color: '#636366', fontWeight: '500' },
  chartConnectors: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: 8,
  },
  shrinkArrow: { fontSize: 11, color: '#ef5350', fontWeight: '600', fontFamily: 'Inter_600SemiBold', textAlign: 'center' },

  // Timeline
  timelineItem: {
    flexDirection: 'row',
    marginBottom: 0,
  },
  timelineLine: {
    width: 32,
    alignItems: 'center',
  },
  timelineDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    marginTop: 16,
    borderWidth: 3,
    borderColor: '#2c2c2e',
    ...Platform.select({
      web: { boxShadow: '0 1px 4px rgba(0,0,0,0.15)' },
      default: { shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.15, shadowRadius: 4, elevation: 2 },
    }),
  },
  timelineConnector: {
    width: 2,
    flex: 1,
    backgroundColor: '#48484a',
    marginVertical: 2,
  },
  timelineCard: {
    flex: 1,
    backgroundColor: '#2c2c2e',
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
    marginLeft: 8,
    ...Platform.select({
      web: { boxShadow: '0 1px 6px rgba(0,0,0,0.3)' },
      default: { shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.3, shadowRadius: 6, elevation: 2 },
    }),
  },
  timelineCardLast: {
    borderWidth: 1.5,
    borderColor: 'rgba(229,57,53,0.4)',
  },
  timelineDate: { fontSize: 12, fontWeight: '600', fontFamily: 'Inter_600SemiBold', color: '#636366', marginBottom: 6 },
  timelineRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  timelineSize: { fontSize: 17, fontWeight: '700', fontFamily: 'Inter_700Bold', color: '#f2f2f7' },
  timelinePrice: { fontSize: 17, fontWeight: '700', fontFamily: 'Inter_700Bold', color: '#f2f2f7' },
  changeBadge: {
    backgroundColor: 'rgba(229,57,53,0.15)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    marginTop: 8,
    alignSelf: 'flex-start',
  },
  changeBadgeText: { fontSize: 12, fontWeight: '700', fontFamily: 'Inter_700Bold', color: '#ef5350' },
  originalLabel: { fontSize: 11, fontWeight: '600', fontFamily: 'Inter_600SemiBold', color: '#66bb6a', marginTop: 6, textTransform: 'uppercase', letterSpacing: 0.5 },

  // Vote cards
  voteCard: {
    flexDirection: 'row',
    backgroundColor: '#2c2c2e',
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
    ...Platform.select({
      web: { boxShadow: '0 1px 6px rgba(0,0,0,0.3)' },
      default: { shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.3, shadowRadius: 6, elevation: 2 },
    }),
  },
  voteCol: { alignItems: 'center', marginRight: 14, width: 40 },
  voteBtn: { padding: 6, borderRadius: 8 },
  voteBtnUpActive: { backgroundColor: 'rgba(76,175,80,0.15)' },
  voteBtnDownActive: { backgroundColor: 'rgba(229,57,53,0.15)' },
  voteBtnText: { fontSize: 14, color: '#636366', fontWeight: '700', fontFamily: 'Inter_700Bold' },
  voteBtnTextActive: { color: '#66bb6a' },
  voteBtnTextDownActive: { color: '#ef5350' },
  voteCount: { fontSize: 16, fontWeight: '800', fontFamily: 'Inter_800ExtraBold', color: '#f2f2f7', marginVertical: 2 },
  voteInfo: { flex: 1 },
  voteSize: { fontSize: 15, fontWeight: '600', fontFamily: 'Inter_600SemiBold', color: '#f2f2f7', marginBottom: 4 },
  voteStore: { fontSize: 13, color: '#a1a1a6', marginBottom: 2 },
  votePricePaid: { fontSize: 13, color: '#ef5350', fontWeight: '600', fontFamily: 'Inter_600SemiBold', marginBottom: 2 },
  voteDate: { fontSize: 11, color: '#636366' },
  votePremiumHint: { fontSize: 12, color: '#636366', textAlign: 'center', marginTop: 8, fontStyle: 'italic' },

  // Report button
  reportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#e53935',
    padding: 18,
    borderRadius: 14,
    ...Platform.select({
      web: { boxShadow: '0 4px 12px rgba(229,57,53,0.3)' },
      default: { shadowColor: '#e53935', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 12, elevation: 6 },
    }),
  },
  reportBtnPressed: { opacity: 0.9, transform: [{ scale: 0.98 }] },
  reportBtnIcon: { fontSize: 28, marginRight: 14 },
  reportBtnText: { fontSize: 17, fontWeight: '700', fontFamily: 'Inter_700Bold', color: '#fff' },
  reportBtnSub: { fontSize: 13, color: 'rgba(255,255,255,0.8)', marginTop: 2 },

  // Premium gate
  premiumGateCard: {
    margin: 16,
    backgroundColor: '#2c2c2e',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(229, 57, 53, 0.2)',
  },
  premiumGateIcon: { fontSize: 36, marginBottom: 10 },
  premiumGateTitle: { fontSize: 18, fontWeight: '700', fontFamily: 'Inter_700Bold', color: '#f2f2f7', marginBottom: 6 },
  premiumGateSub: { fontSize: 14, color: '#a1a1a6', textAlign: 'center', lineHeight: 20, marginBottom: 18 },
  premiumGateBtn: {
    backgroundColor: '#e53935',
    paddingHorizontal: 28,
    paddingVertical: 14,
    borderRadius: 12,
    width: '100%',
    alignItems: 'center',
    ...Platform.select({
      web: { boxShadow: '0 4px 12px rgba(229,57,53,0.3)' },
      default: { shadowColor: '#e53935', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 12, elevation: 6 },
    }),
  },
  premiumGateBtnText: { color: '#fff', fontWeight: '700', fontFamily: 'Inter_700Bold', fontSize: 16 },

  // Barcode
  barcodeRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 16,
    marginTop: 8,
  },
  barcodeLabel: { fontSize: 12, fontWeight: '600', fontFamily: 'Inter_600SemiBold', color: '#636366', marginRight: 8, textTransform: 'uppercase', letterSpacing: 0.5 },
  barcodeValue: { fontSize: 14, color: '#a1a1a6', fontFamily: Platform.OS === 'web' ? 'monospace' : undefined, letterSpacing: 1 },
});
