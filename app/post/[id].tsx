import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Pressable,
  TextInput,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../hooks/useAuth';
import { usePremium } from '../../hooks/usePremium';
import type { Database } from '../../lib/database.types';

type Post = Database['public']['Tables']['community_posts']['Row'] & {
  profiles: { username: string | null; display_name: string | null } | null;
};

type Comment = Database['public']['Tables']['comments']['Row'] & {
  profiles: { username: string | null; display_name: string | null } | null;
};

type CommentTree = Comment & { replies: CommentTree[] };

const CATEGORY_LABELS: Record<string, string> = { general: 'General', tip: 'Tip', rant: 'Rant', question: 'Question' };
const CATEGORY_COLORS: Record<string, { bg: string; text: string }> = {
  general: { bg: 'rgba(21,101,192,0.2)', text: '#64b5f6' },
  tip: { bg: 'rgba(46,125,50,0.2)', text: '#81c784' },
  rant: { bg: 'rgba(198,40,40,0.2)', text: '#ef5350' },
  question: { bg: 'rgba(230,81,0,0.2)', text: '#ffb74d' },
};

function formatDate(dateStr: string) {
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
}

function timeAgo(dateStr: string) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return `${Math.floor(days / 30)}mo ago`;
}

function authorName(p: { username: string | null; display_name: string | null } | null): string {
  if (!p) return 'Anonymous';
  return p.display_name || p.username || 'Anonymous';
}

function buildCommentTree(comments: Comment[]): CommentTree[] {
  const map = new Map<string, CommentTree>();
  const roots: CommentTree[] = [];

  comments.forEach((c) => map.set(c.id, { ...c, replies: [] }));

  comments.forEach((c) => {
    const node = map.get(c.id)!;
    if (c.parent_id && map.has(c.parent_id)) {
      map.get(c.parent_id)!.replies.push(node);
    } else {
      roots.push(node);
    }
  });

  return roots;
}

export default function PostScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { session } = useAuth();
  const { isPremium } = usePremium();
  const userId = session?.user?.id;

  const [post, setPost] = useState<Post | null>(null);
  const [comments, setComments] = useState<CommentTree[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Comment input
  const [commentBody, setCommentBody] = useState('');
  const [replyTo, setReplyTo] = useState<{ id: string; author: string } | null>(null);
  const [posting, setPosting] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    const [postRes, commentsRes] = await Promise.all([
      supabase
        .from('community_posts')
        .select('*, profiles(username, display_name)')
        .eq('id', id)
        .single(),
      supabase
        .from('comments')
        .select('*, profiles(username, display_name)')
        .eq('post_id', id)
        .order('created_at', { ascending: true }),
    ]);

    if (postRes.error) {
      setError(postRes.error.message);
      setLoading(false);
      return;
    }

    setPost(postRes.data as Post);
    setComments(buildCommentTree((commentsRes.data as Comment[] | null) ?? []));
    setLoading(false);
  }, [id]);

  useEffect(() => { if (id) fetchData(); }, [fetchData, id]);

  async function handlePostComment() {
    if (!commentBody.trim() || !session) return;
    setPosting(true);

    const { error: err } = await supabase.from('comments').insert({
      post_id: id!,
      author_id: session.user.id,
      body: commentBody.trim(),
      parent_id: replyTo?.id ?? null,
    });

    if (err) {
      console.error('[Post] comment error:', err);
      if (Platform.OS === 'web') window.alert('Error\n' + err.message);
    } else {
      setCommentBody('');
      setReplyTo(null);
      fetchData();
    }
    setPosting(false);
  }

  if (loading) {
    return <View style={styles.centered}><ActivityIndicator size="large" color="#e53935" /></View>;
  }

  if (error || !post) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorIcon}>&#9888;&#65039;</Text>
        <Text style={styles.errorTitle}>Post not found</Text>
        <Text style={styles.errorMsg}>{error}</Text>
      </View>
    );
  }

  const catColor = CATEGORY_COLORS[post.category] ?? CATEGORY_COLORS.general;
  const flatCommentCount = comments.reduce(function count(acc: number, c: CommentTree): number {
    return acc + 1 + c.replies.reduce(count, 0);
  }, 0);

  return (
    <View style={styles.container}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        {/* Post */}
        <View style={styles.postCard}>
          <View style={styles.postMeta}>
            <View style={[styles.catBadge, { backgroundColor: catColor.bg }]}>
              <Text style={[styles.catBadgeText, { color: catColor.text }]}>
                {CATEGORY_LABELS[post.category] ?? post.category}
              </Text>
            </View>
            <Text style={styles.postDate}>{formatDate(post.created_at)}</Text>
          </View>

          <Text style={styles.postTitle}>{post.title}</Text>

          <View style={styles.authorRow}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{authorName(post.profiles).charAt(0).toUpperCase()}</Text>
            </View>
            <Text style={styles.authorName}>{authorName(post.profiles)}</Text>
            {isPremium && post.author_id !== userId && (
              <Pressable style={styles.dmBtn} onPress={() => router.push(`/messages/${post.author_id}`)}>
                <Text style={styles.dmBtnText}>Message</Text>
              </Pressable>
            )}
          </View>

          {post.body && <Text style={styles.postBody}>{post.body}</Text>}

          <View style={styles.statsRow}>
            <Text style={styles.statItem}>&#9650; {post.likes_count} likes</Text>
            <Text style={styles.statItem}>&#128172; {flatCommentCount} comments</Text>
          </View>
        </View>

        {/* Comments */}
        <View style={styles.commentsSection}>
          <Text style={styles.commentsTitle}>Comments ({flatCommentCount})</Text>
          {comments.length === 0 && (
            <Text style={styles.noComments}>No comments yet. Be the first!</Text>
          )}
          {comments.map((c) => (
            <CommentNode key={c.id} comment={c} depth={0} onReply={(cId, author) => { setReplyTo({ id: cId, author }); }} isPremium={isPremium} userId={userId} router={router} />
          ))}
        </View>

        <View style={{ height: 100 }} />
      </ScrollView>

      {/* Comment input */}
      {session && isPremium ? (
        <View style={styles.commentBar}>
          {replyTo && (
            <View style={styles.replyTag}>
              <Text style={styles.replyTagText}>Replying to {replyTo.author}</Text>
              <Pressable onPress={() => setReplyTo(null)}>
                <Text style={styles.replyTagClose}>&#10005;</Text>
              </Pressable>
            </View>
          )}
          <View style={styles.commentInputRow}>
            <TextInput
              style={styles.commentInput}
              placeholder={replyTo ? `Reply to ${replyTo.author}...` : 'Add a comment...'}
              placeholderTextColor="#999"
              value={commentBody}
              onChangeText={setCommentBody}
              multiline
            />
            <Pressable
              style={[styles.sendBtn, (!commentBody.trim() || posting) && { opacity: 0.4 }]}
              onPress={(!commentBody.trim() || posting) ? undefined : handlePostComment}
            >
              {posting ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.sendBtnText}>&#10148;</Text>}
            </Pressable>
          </View>
        </View>
      ) : session ? (
        <Pressable style={styles.commentBar} onPress={() => router.push('/settings')}>
          <View style={styles.premiumPrompt}>
            <Text style={styles.premiumPromptIcon}>&#128274;</Text>
            <Text style={styles.premiumPromptText}>Upgrade to Premium to comment</Text>
          </View>
        </Pressable>
      ) : (
        <Pressable style={styles.commentBar} onPress={() => router.navigate('/(tabs)/profile')}>
          <Text style={styles.signInPrompt}>Sign in to comment</Text>
        </Pressable>
      )}
    </View>
  );
}

// ── Comment component ───────────────────────────────────────────────────────

function CommentNode({ comment, depth, onReply, isPremium, userId, router }: { comment: CommentTree; depth: number; onReply: (id: string, author: string) => void; isPremium: boolean; userId?: string; router: any }) {
  const name = authorName(comment.profiles);
  const maxDepth = 3;

  return (
    <View style={[styles.commentItem, { marginLeft: Math.min(depth, maxDepth) * 20 }]}>
      {depth > 0 && <View style={styles.commentLine} />}
      <View style={styles.commentCard}>
        <View style={styles.commentHeader}>
          <View style={styles.commentAvatar}>
            <Text style={styles.commentAvatarText}>{name.charAt(0).toUpperCase()}</Text>
          </View>
          <Text style={styles.commentAuthor}>{name}</Text>
          <Text style={styles.commentTime}>{timeAgo(comment.created_at)}</Text>
        </View>
        <Text style={styles.commentBody}>{comment.body}</Text>
        <View style={styles.commentActions}>
          <Pressable style={styles.replyBtn} onPress={() => onReply(comment.id, name)}>
            <Text style={styles.replyBtnText}>Reply</Text>
          </Pressable>
          {isPremium && comment.author_id !== userId && (
            <Pressable style={styles.replyBtn} onPress={() => router.push(`/messages/${comment.author_id}`)}>
              <Text style={styles.dmBtnSmallText}>Message</Text>
            </Pressable>
          )}
        </View>
      </View>
      {comment.replies.map((r) => (
        <CommentNode key={r.id} comment={r} depth={depth + 1} onReply={onReply} isPremium={isPremium} userId={userId} router={router} />
      ))}
    </View>
  );
}

// ── Styles ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#1c1c1e' },
  scroll: { flex: 1 },
  content: { paddingBottom: 20 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40, backgroundColor: '#1c1c1e' },
  errorIcon: { fontSize: 48, marginBottom: 12 },
  errorTitle: { fontSize: 20, fontWeight: '700', fontFamily: 'Inter_700Bold', color: '#a1a1a6', marginBottom: 4 },
  errorMsg: { fontSize: 14, color: '#636366' },

  // Post card
  postCard: {
    backgroundColor: '#2c2c2e',
    padding: 20,
    margin: 16,
    marginBottom: 0,
    borderRadius: 16,
    ...Platform.select({
      web: { boxShadow: '0 2px 10px rgba(0,0,0,0.06)' },
      default: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 10, elevation: 3 },
    }),
  },
  postMeta: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  catBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  catBadgeText: { fontSize: 11, fontWeight: '700', fontFamily: 'Inter_700Bold', textTransform: 'uppercase', letterSpacing: 0.3 },
  postDate: { fontSize: 12, color: '#636366' },
  postTitle: { fontSize: 22, fontWeight: '800', fontFamily: 'Inter_800ExtraBold', color: '#f2f2f7', lineHeight: 28, marginBottom: 12 },
  authorRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  avatar: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#e53935', alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  avatarText: { color: '#fff', fontWeight: '800', fontFamily: 'Inter_800ExtraBold', fontSize: 14 },
  authorName: { fontSize: 14, fontWeight: '600', fontFamily: 'Inter_600SemiBold', color: '#a1a1a6' },
  postBody: { fontSize: 15, color: '#a1a1a6', lineHeight: 24, marginBottom: 16 },
  statsRow: { flexDirection: 'row', gap: 16, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#38383a' },
  statItem: { fontSize: 13, color: '#636366', fontWeight: '600', fontFamily: 'Inter_600SemiBold' },

  // Comments section
  commentsSection: { padding: 16 },
  commentsTitle: { fontSize: 18, fontWeight: '700', fontFamily: 'Inter_700Bold', color: '#f2f2f7', marginBottom: 16 },
  noComments: { fontSize: 14, color: '#636366', fontStyle: 'italic', textAlign: 'center', paddingVertical: 20 },

  // Comment item
  commentItem: { marginBottom: 4 },
  commentLine: { position: 'absolute', left: -10, top: 0, bottom: 0, width: 2, backgroundColor: '#38383a', borderRadius: 1 },
  commentCard: {
    backgroundColor: '#2c2c2e',
    padding: 14,
    borderRadius: 12,
    marginBottom: 6,
    ...Platform.select({
      web: { boxShadow: '0 1px 4px rgba(0,0,0,0.04)' },
      default: { shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.04, shadowRadius: 4, elevation: 1 },
    }),
  },
  commentHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  commentAvatar: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#3a3a3c', alignItems: 'center', justifyContent: 'center', marginRight: 8 },
  commentAvatarText: { fontSize: 11, fontWeight: '700', fontFamily: 'Inter_700Bold', color: '#a1a1a6' },
  commentAuthor: { fontSize: 13, fontWeight: '600', fontFamily: 'Inter_600SemiBold', color: '#f2f2f7', flex: 1 },
  commentTime: { fontSize: 11, color: '#636366' },
  commentBody: { fontSize: 14, color: '#a1a1a6', lineHeight: 20 },
  commentActions: { flexDirection: 'row', gap: 14, marginTop: 6 },
  replyBtn: { alignSelf: 'flex-start' },
  replyBtnText: { fontSize: 12, color: '#e53935', fontWeight: '600', fontFamily: 'Inter_600SemiBold' },
  dmBtnSmallText: { fontSize: 12, color: '#64b5f6', fontWeight: '600', fontFamily: 'Inter_600SemiBold' },
  dmBtn: { marginLeft: 'auto', backgroundColor: 'rgba(21,101,192,0.2)', paddingHorizontal: 12, paddingVertical: 5, borderRadius: 8 },
  dmBtnText: { fontSize: 12, color: '#64b5f6', fontWeight: '600', fontFamily: 'Inter_600SemiBold' },

  // Comment bar
  commentBar: {
    backgroundColor: '#2c2c2e',
    borderTopWidth: 1,
    borderTopColor: '#38383a',
    padding: 12,
    paddingBottom: Platform.OS === 'ios' ? 28 : 12,
  },
  replyTag: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#3a3a3c', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, marginBottom: 8 },
  replyTagText: { fontSize: 12, color: '#a1a1a6', fontWeight: '600', fontFamily: 'Inter_600SemiBold' },
  replyTagClose: { fontSize: 14, color: '#636366', paddingLeft: 8 },
  commentInputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  commentInput: { flex: 1, backgroundColor: '#3a3a3c', padding: 12, borderRadius: 12, fontSize: 14, color: '#f2f2f7', maxHeight: 100 },
  sendBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#e53935', alignItems: 'center', justifyContent: 'center' },
  sendBtnText: { color: '#fff', fontSize: 18 },
  premiumPrompt: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 4 },
  premiumPromptIcon: { fontSize: 16, marginRight: 6 },
  premiumPromptText: { fontSize: 13, color: '#636366', fontWeight: '600', fontFamily: 'Inter_600SemiBold' },
  signInPrompt: { fontSize: 13, color: '#636366', fontWeight: '600', fontFamily: 'Inter_600SemiBold', textAlign: 'center', paddingVertical: 4 },
});
