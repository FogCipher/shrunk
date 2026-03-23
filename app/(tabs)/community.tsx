import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Pressable,
  TextInput,
  ActivityIndicator,
  Platform,
  Modal,
  KeyboardAvoidingView,
} from 'react-native';
import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../hooks/useAuth';
import { usePremium } from '../../hooks/usePremium';
import { Colors, CATEGORY_COLORS as THEME_CAT_COLORS, cardShadow, accentShadow, PREMIUM_PRICE } from '../../constants/Theme';
import { ScalePressable, AnimatedSection } from '../../components/Animated';
import type { Database } from '../../lib/database.types';

type Post = Database['public']['Tables']['community_posts']['Row'] & {
  profiles: { username: string | null; display_name: string | null } | null;
};

const CATEGORIES = ['All', 'general', 'tip', 'rant', 'question'];
const CATEGORY_LABELS: Record<string, string> = { general: 'General', tip: 'Tip', rant: 'Rant', question: 'Question' };
const CATEGORY_COLORS: Record<string, { bg: string; text: string }> = {
  general: { bg: 'rgba(21,101,192,0.2)', text: '#64b5f6' },
  tip: { bg: 'rgba(46,125,50,0.2)', text: '#81c784' },
  rant: { bg: 'rgba(198,40,40,0.2)', text: '#ef5350' },
  question: { bg: 'rgba(230,81,0,0.2)', text: '#ffb74d' },
};

function timeAgo(dateStr: string) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d`;
  return `${Math.floor(days / 30)}mo`;
}

function authorName(p: Post['profiles']): string {
  if (!p) return 'Anonymous';
  return p.display_name || p.username || 'Anonymous';
}

export default function CommunityScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const { isPremium, loading: premiumLoading } = usePremium();

  const [tab, setTab] = useState<'forum' | 'feed'>('forum');
  const [activeCategory, setActiveCategory] = useState('All');
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);

  // Create post modal
  const [showCreate, setShowCreate] = useState(false);
  const [showUpgrade, setShowUpgrade] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newBody, setNewBody] = useState('');
  const [newCategory, setNewCategory] = useState('general');
  const [creating, setCreating] = useState(false);
  const [createErrors, setCreateErrors] = useState<Record<string, string>>({});

  const fetchPosts = useCallback(async () => {
    setLoading(true);
    let q = supabase
      .from('community_posts')
      .select('*, profiles(username, display_name)');

    if (activeCategory !== 'All') {
      q = q.eq('category', activeCategory);
    }

    if (tab === 'forum') {
      q = q.order('likes_count', { ascending: false }).order('comments_count', { ascending: false });
    } else {
      q = q.order('created_at', { ascending: false });
    }

    q = q.limit(30);

    const { data, error } = await q;
    if (error) console.error('[Community] fetch error:', error);
    setPosts((data as Post[] | null) ?? []);
    setLoading(false);
  }, [tab, activeCategory]);

  useEffect(() => { fetchPosts(); }, [fetchPosts]);

  function handleFabPress() {
    if (!session) {
      if (Platform.OS === 'web') window.alert('Sign in required\nGo to the Profile tab to sign in.');
      return;
    }
    if (!isPremium && !premiumLoading) {
      setShowUpgrade(true);
      return;
    }
    setShowCreate(true);
  }

  async function handleCreatePost() {
    const e: Record<string, string> = {};
    if (!newTitle.trim()) e.title = 'Title is required';
    if (!newBody.trim()) e.body = 'Body is required';
    setCreateErrors(e);
    if (Object.keys(e).length > 0) return;

    setCreating(true);
    const { error } = await supabase.from('community_posts').insert({
      author_id: session!.user.id,
      title: newTitle.trim(),
      body: newBody.trim(),
      category: newCategory,
    });

    if (error) {
      console.error('[Community] create error:', error);
      if (Platform.OS === 'web') window.alert('Error\n' + error.message);
      setCreating(false);
      return;
    }

    setCreating(false);
    setShowCreate(false);
    setNewTitle('');
    setNewBody('');
    setNewCategory('general');
    fetchPosts();
  }

  return (
    <View style={styles.container}>
      {/* Tab bar */}
      <View style={styles.tabRow}>
        <Pressable style={[styles.tab, tab === 'forum' && styles.tabActive]} onPress={() => setTab('forum')}>
          <Text style={[styles.tabText, tab === 'forum' && styles.tabTextActive]}>Forum</Text>
          <Text style={[styles.tabSub, tab === 'forum' && styles.tabSubActive]}>Top posts</Text>
        </Pressable>
        <Pressable style={[styles.tab, tab === 'feed' && styles.tabActive]} onPress={() => setTab('feed')}>
          <Text style={[styles.tabText, tab === 'feed' && styles.tabTextActive]}>Feed</Text>
          <Text style={[styles.tabSub, tab === 'feed' && styles.tabSubActive]}>Latest</Text>
        </Pressable>
      </View>

      {/* Category filters */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filtersRow} contentContainerStyle={styles.filtersContent}>
        {CATEGORIES.map((c) => (
          <Pressable
            key={c}
            style={[styles.chip, activeCategory === c && styles.chipActive]}
            onPress={() => setActiveCategory(c)}
          >
            <Text style={[styles.chipText, activeCategory === c && styles.chipTextActive]}>
              {c === 'All' ? 'All' : CATEGORY_LABELS[c] ?? c}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      {/* Posts list */}
      {loading ? (
        <View style={styles.centered}><ActivityIndicator size="large" color="#e53935" /></View>
      ) : posts.length === 0 ? (
        <View style={styles.centered}>
          <Text style={styles.emptyIcon}>&#128172;</Text>
          <Text style={styles.emptyTitle}>No posts yet</Text>
          <Text style={styles.emptySub}>Be the first to start a conversation!</Text>
        </View>
      ) : (
        <ScrollView style={styles.postsList} contentContainerStyle={styles.postsContent}>
          {posts.map((post) => {
            const catColor = CATEGORY_COLORS[post.category] ?? CATEGORY_COLORS.general;
            return (
              <ScalePressable
                key={post.id}
                style={styles.postCard}
                scaleDown={0.99}
                onPress={() => router.push(`/post/${post.id}`)}
              >
                <View style={styles.postTop}>
                  <View style={[styles.catBadge, { backgroundColor: catColor.bg }]}>
                    <Text style={[styles.catBadgeText, { color: catColor.text }]}>
                      {CATEGORY_LABELS[post.category] ?? post.category}
                    </Text>
                  </View>
                  <Text style={styles.postTime}>{timeAgo(post.created_at)}</Text>
                </View>
                <Text style={styles.postTitle} numberOfLines={2}>{post.title}</Text>
                {post.body && (
                  <Text style={styles.postBody} numberOfLines={3}>{post.body}</Text>
                )}
                <View style={styles.postFooter}>
                  <Text style={styles.postAuthor}>{authorName(post.profiles)}</Text>
                  <View style={styles.postStats}>
                    <Text style={styles.postStat}>&#9650; {post.likes_count}</Text>
                    <Text style={styles.postStat}>&#128172; {post.comments_count}</Text>
                  </View>
                </View>
              </ScalePressable>
            );
          })}
        </ScrollView>
      )}

      {/* FAB */}
      <ScalePressable
        style={styles.fab}
        scaleDown={0.95}
        onPress={handleFabPress}
      >
        <Text style={styles.fabText}>+</Text>
      </ScalePressable>

      {/* Upgrade modal */}
      <Modal visible={showUpgrade} transparent animationType="fade">
        <Pressable style={styles.modalOverlay} onPress={() => setShowUpgrade(false)}>
          <View style={styles.modalCard}>
            <Text style={styles.modalIcon}>{'\u{1F680}'}</Text>
            <Text style={styles.modalTitle}>Go Premium</Text>
            <Text style={styles.modalSub}>Create posts, DM users, scan barcodes, and vote on reports — all for $5/mo.</Text>
            <Pressable style={styles.modalBtn} onPress={() => { setShowUpgrade(false); router.push('/settings'); }}>
              <Text style={styles.modalBtnText}>Upgrade — $5/mo</Text>
            </Pressable>
            <Pressable onPress={() => setShowUpgrade(false)} style={styles.modalCancel}>
              <Text style={styles.modalCancelText}>Maybe later</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>

      {/* Create post modal */}
      <Modal visible={showCreate} transparent animationType="slide">
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <Pressable style={styles.modalOverlay} onPress={() => setShowCreate(false)}>
            <Pressable style={styles.createCard} onPress={() => {}}>
              <View style={styles.createHeader}>
                <Text style={styles.createTitle}>New Post</Text>
                <Pressable onPress={() => setShowCreate(false)}>
                  <Text style={styles.createClose}>&#10005;</Text>
                </Pressable>
              </View>

              {/* Category picker */}
              <Text style={styles.fieldLabel}>Category</Text>
              <View style={styles.catPicker}>
                {(['general', 'tip', 'rant', 'question'] as const).map((c) => {
                  const color = CATEGORY_COLORS[c];
                  const active = newCategory === c;
                  return (
                    <Pressable
                      key={c}
                      style={[styles.catPickerChip, active && { backgroundColor: color.bg, borderColor: color.text }]}
                      onPress={() => setNewCategory(c)}
                    >
                      <Text style={[styles.catPickerText, active && { color: color.text }]}>
                        {CATEGORY_LABELS[c]}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={styles.fieldLabel}>Title *</Text>
              <TextInput
                style={[styles.input, createErrors.title && styles.inputError]}
                placeholder="What's on your mind?"
                placeholderTextColor="#999"
                value={newTitle}
                onChangeText={setNewTitle}
              />
              {createErrors.title && <Text style={styles.errorText}>{createErrors.title}</Text>}

              <Text style={styles.fieldLabel}>Body *</Text>
              <TextInput
                style={[styles.input, styles.textArea, createErrors.body && styles.inputError]}
                placeholder="Share your thoughts, tips, or frustrations..."
                placeholderTextColor="#999"
                value={newBody}
                onChangeText={setNewBody}
                multiline
                numberOfLines={5}
                textAlignVertical="top"
              />
              {createErrors.body && <Text style={styles.errorText}>{createErrors.body}</Text>}

              <Pressable
                style={[styles.createBtn, creating && { opacity: 0.6 }]}
                onPress={creating ? undefined : handleCreatePost}
              >
                {creating ? <ActivityIndicator color="#fff" /> : <Text style={styles.createBtnText}>Post</Text>}
              </Pressable>
            </Pressable>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#1c1c1e' },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40 },

  // Tabs
  tabRow: { flexDirection: 'row', backgroundColor: '#2c2c2e', borderBottomWidth: 1, borderBottomColor: '#38383a' },
  tab: { flex: 1, paddingVertical: 12, alignItems: 'center' },
  tabActive: { borderBottomWidth: 2, borderBottomColor: '#e53935' },
  tabText: { fontSize: 15, fontWeight: '700', fontFamily: 'Inter_700Bold', color: '#636366' },
  tabTextActive: { color: '#e53935' },
  tabSub: { fontSize: 10, color: '#636366', marginTop: 1 },
  tabSubActive: { color: '#e53935' },

  // Filters
  filtersRow: { backgroundColor: '#2c2c2e', borderBottomWidth: 1, borderBottomColor: '#38383a', maxHeight: 54 },
  filtersContent: { paddingHorizontal: 12, paddingVertical: 10, gap: 8 },
  chip: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, backgroundColor: '#3a3a3c' },
  chipActive: { backgroundColor: '#e53935' },
  chipText: { fontSize: 13, color: '#a1a1a6', fontWeight: '600', fontFamily: 'Inter_600SemiBold' },
  chipTextActive: { color: '#fff' },

  // Empty
  emptyIcon: { fontSize: 48, marginBottom: 12, opacity: 0.4 },
  emptyTitle: { fontSize: 18, fontWeight: '700', fontFamily: 'Inter_700Bold', color: '#a1a1a6', marginBottom: 4 },
  emptySub: { fontSize: 14, color: '#636366' },

  // Posts list
  postsList: { flex: 1 },
  postsContent: { padding: 16, paddingBottom: 80 },

  // Post card
  postCard: {
    backgroundColor: '#2c2c2e',
    borderRadius: 14,
    padding: 16,
    marginBottom: 10,
    ...Platform.select({
      web: { boxShadow: '0 2px 8px rgba(0,0,0,0.3)' },
      default: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 2 },
    }),
  },
  postTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  catBadge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 8 },
  catBadgeText: { fontSize: 11, fontWeight: '700', fontFamily: 'Inter_700Bold', textTransform: 'uppercase', letterSpacing: 0.3 },
  postTime: { fontSize: 12, color: '#636366', fontWeight: '500' },
  postTitle: { fontSize: 16, fontWeight: '700', fontFamily: 'Inter_700Bold', color: '#f2f2f7', marginBottom: 4, lineHeight: 22 },
  postBody: { fontSize: 14, color: '#a1a1a6', lineHeight: 20, marginBottom: 10 },
  postFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  postAuthor: { fontSize: 12, color: '#636366', fontWeight: '600', fontFamily: 'Inter_600SemiBold' },
  postStats: { flexDirection: 'row', gap: 12 },
  postStat: { fontSize: 12, color: '#636366', fontWeight: '600', fontFamily: 'Inter_600SemiBold' },

  // FAB
  fab: {
    position: 'absolute',
    bottom: 20,
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#e53935',
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      web: { boxShadow: '0 4px 14px rgba(229,57,53,0.4)' },
      default: { shadowColor: '#e53935', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.4, shadowRadius: 14, elevation: 8 },
    }),
  },
  fabText: { fontSize: 28, color: '#fff', fontWeight: '400', marginTop: -2 },

  // Modal shared
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', justifyContent: 'center', alignItems: 'center' },
  modalCard: { backgroundColor: '#2c2c2e', borderRadius: 20, padding: 32, alignItems: 'center', width: 300 },
  modalIcon: { fontSize: 48, marginBottom: 12 },
  modalTitle: { fontSize: 20, fontWeight: '800', fontFamily: 'Inter_800ExtraBold', color: '#f2f2f7', marginBottom: 6 },
  modalSub: { fontSize: 14, color: '#a1a1a6', textAlign: 'center', lineHeight: 20, marginBottom: 20 },
  modalBtn: { backgroundColor: '#e53935', paddingHorizontal: 28, paddingVertical: 14, borderRadius: 12, width: '100%', alignItems: 'center' },
  modalBtnText: { color: '#fff', fontWeight: '700', fontFamily: 'Inter_700Bold', fontSize: 16 },
  modalCancel: { paddingVertical: 12 },
  modalCancelText: { color: '#636366', fontSize: 14, fontWeight: '600', fontFamily: 'Inter_600SemiBold' },

  // Create modal
  createCard: {
    backgroundColor: '#2c2c2e',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    width: '100%',
    maxWidth: 500,
    maxHeight: '85%',
    position: 'absolute',
    bottom: 0,
    alignSelf: 'center',
  },
  createHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  createTitle: { fontSize: 20, fontWeight: '800', fontFamily: 'Inter_800ExtraBold', color: '#f2f2f7' },
  createClose: { fontSize: 20, color: '#636366', padding: 4 },

  fieldLabel: { fontSize: 13, fontWeight: '600', fontFamily: 'Inter_600SemiBold', color: '#a1a1a6', marginBottom: 6, marginTop: 12 },
  input: { backgroundColor: '#3a3a3c', padding: 14, borderRadius: 10, fontSize: 15, color: '#f2f2f7', marginBottom: 4, borderWidth: 1.5, borderColor: 'transparent' },
  inputError: { borderColor: '#e53935', backgroundColor: 'rgba(229,57,53,0.08)' },
  textArea: { minHeight: 120, paddingTop: 14 },
  errorText: { color: '#e53935', fontSize: 12, fontWeight: '600', fontFamily: 'Inter_600SemiBold', marginTop: 2 },

  catPicker: { flexDirection: 'row', gap: 8, marginTop: 4 },
  catPickerChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10, backgroundColor: '#3a3a3c', borderWidth: 1.5, borderColor: 'transparent' },
  catPickerText: { fontSize: 13, fontWeight: '600', fontFamily: 'Inter_600SemiBold', color: '#a1a1a6' },

  createBtn: {
    backgroundColor: '#e53935',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 20,
    ...Platform.select({
      web: { boxShadow: '0 4px 12px rgba(229,57,53,0.3)' },
      default: { shadowColor: '#e53935', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 12, elevation: 6 },
    }),
  },
  createBtnText: { color: '#fff', fontWeight: '700', fontFamily: 'Inter_700Bold', fontSize: 16 },
});
