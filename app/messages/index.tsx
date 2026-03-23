import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Pressable,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../hooks/useAuth';
import PremiumGate from '../../components/PremiumGate';

type Conversation = {
  userId: string;
  username: string;
  displayName: string;
  lastMessage: string;
  lastAt: string;
  unreadCount: number;
};

function timeAgo(dateStr: string) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'now';
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d`;
  return `${Math.floor(days / 7)}w`;
}

export default function MessagesScreen() {
  return (
    <PremiumGate feature="Direct Messages">
      <MessagesContent />
    </PremiumGate>
  );
}

function MessagesContent() {
  const router = useRouter();
  const { session } = useAuth();
  const userId = session?.user?.id;

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);

  const loadConversations = useCallback(async () => {
    if (!userId) return;
    setLoading(true);

    // Fetch all DMs involving this user
    const { data: messages } = await supabase
      .from('direct_messages')
      .select('*')
      .or(`sender_id.eq.${userId},receiver_id.eq.${userId}`)
      .order('created_at', { ascending: false });

    if (!messages || messages.length === 0) {
      setConversations([]);
      setLoading(false);
      return;
    }

    // Group by other user
    const convMap = new Map<string, { lastMsg: typeof messages[0]; unread: number }>();
    for (const msg of messages) {
      const otherId = msg.sender_id === userId ? msg.receiver_id : msg.sender_id;
      if (!convMap.has(otherId)) {
        convMap.set(otherId, { lastMsg: msg, unread: 0 });
      }
      if (msg.receiver_id === userId && !msg.read) {
        const entry = convMap.get(otherId)!;
        entry.unread++;
      }
    }

    // Fetch profiles for all other users
    const otherIds = Array.from(convMap.keys());
    const { data: profiles } = await supabase
      .from('profiles')
      .select('id, username, display_name')
      .in('id', otherIds);

    const profileMap = new Map<string, { username: string | null; display_name: string | null }>();
    (profiles ?? []).forEach((p) => profileMap.set(p.id, p));

    const convList: Conversation[] = otherIds.map((id) => {
      const entry = convMap.get(id)!;
      const profile = profileMap.get(id);
      return {
        userId: id,
        username: profile?.username || 'unknown',
        displayName: profile?.display_name || profile?.username || 'Unknown User',
        lastMessage: entry.lastMsg.body,
        lastAt: entry.lastMsg.created_at,
        unreadCount: entry.unread,
      };
    });

    // Sort by most recent
    convList.sort((a, b) => new Date(b.lastAt).getTime() - new Date(a.lastAt).getTime());
    setConversations(convList);
    setLoading(false);
  }, [userId]);

  useEffect(() => { loadConversations(); }, [loadConversations]);

  if (loading) {
    return <View style={styles.centered}><ActivityIndicator size="large" color="#e53935" /></View>;
  }

  if (conversations.length === 0) {
    return (
      <View style={styles.centered}>
        <Text style={styles.emptyIcon}>&#9993;</Text>
        <Text style={styles.emptyTitle}>No messages yet</Text>
        <Text style={styles.emptySub}>Start a conversation from a community post or user profile.</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {conversations.map((conv) => (
        <Pressable
          key={conv.userId}
          style={({ pressed }) => [styles.convCard, pressed && { opacity: 0.92 }]}
          onPress={() => router.push(`/messages/${conv.userId}`)}
        >
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{conv.displayName.charAt(0).toUpperCase()}</Text>
          </View>
          <View style={styles.convInfo}>
            <View style={styles.convTop}>
              <Text style={styles.convName} numberOfLines={1}>{conv.displayName}</Text>
              <Text style={styles.convTime}>{timeAgo(conv.lastAt)}</Text>
            </View>
            <Text style={styles.convPreview} numberOfLines={1}>{conv.lastMessage}</Text>
          </View>
          {conv.unreadCount > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{conv.unreadCount}</Text>
            </View>
          )}
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#1c1c1e' },
  content: { padding: 16 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40, backgroundColor: '#1c1c1e' },

  emptyIcon: { fontSize: 56, marginBottom: 16, opacity: 0.4 },
  emptyTitle: { fontSize: 20, fontWeight: '700', fontFamily: 'Inter_700Bold', color: '#a1a1a6', marginBottom: 6 },
  emptySub: { fontSize: 14, color: '#636366', textAlign: 'center', maxWidth: 260 },

  convCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2c2c2e',
    padding: 14,
    borderRadius: 14,
    marginBottom: 8,
    ...Platform.select({
      web: { boxShadow: '0 1px 6px rgba(0,0,0,0.3)' },
      default: { shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.3, shadowRadius: 6, elevation: 2 },
    }),
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#e53935',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  avatarText: { color: '#fff', fontSize: 20, fontWeight: '800', fontFamily: 'Inter_800ExtraBold' },
  convInfo: { flex: 1, marginRight: 8 },
  convTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  convName: { fontSize: 16, fontWeight: '700', fontFamily: 'Inter_700Bold', color: '#f2f2f7', flex: 1, marginRight: 8 },
  convTime: { fontSize: 12, color: '#636366', fontWeight: '500' },
  convPreview: { fontSize: 14, color: '#a1a1a6', lineHeight: 18 },
  badge: {
    backgroundColor: '#e53935',
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  badgeText: { color: '#fff', fontSize: 12, fontWeight: '800', fontFamily: 'Inter_800ExtraBold' },
});
