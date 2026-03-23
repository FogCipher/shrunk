import {
  StyleSheet,
  Text,
  View,
  FlatList,
  TextInput,
  Pressable,
  ActivityIndicator,
  Platform,
  KeyboardAvoidingView,
} from 'react-native';
import { useLocalSearchParams, Stack } from 'expo-router';
import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../hooks/useAuth';
import PremiumGate from '../../components/PremiumGate';
import type { Database } from '../../lib/database.types';

type Message = Database['public']['Tables']['direct_messages']['Row'];

function formatTime(dateStr: string) {
  const d = new Date(dateStr);
  const now = new Date();
  const diffDays = Math.floor((now.getTime() - d.getTime()) / 86400000);
  const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  if (diffDays === 0) return time;
  if (diffDays === 1) return `Yesterday ${time}`;
  if (diffDays < 7) return `${d.toLocaleDateString('en-US', { weekday: 'short' })} ${time}`;
  return `${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} ${time}`;
}

export default function ConversationScreen() {
  const { conversationId: otherUserId } = useLocalSearchParams<{ conversationId: string }>();

  return (
    <PremiumGate feature="Direct Messages">
      <ChatContent otherUserId={otherUserId!} />
    </PremiumGate>
  );
}

function ChatContent({ otherUserId }: { otherUserId: string }) {
  const { session } = useAuth();
  const userId = session?.user?.id;

  const [messages, setMessages] = useState<Message[]>([]);
  const [otherName, setOtherName] = useState('');
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const flatListRef = useRef<FlatList>(null);

  const loadMessages = useCallback(async () => {
    if (!userId) return;

    // Fetch other user's profile
    const { data: profile } = await supabase
      .from('profiles')
      .select('username, display_name')
      .eq('id', otherUserId)
      .single();
    setOtherName(profile?.display_name || profile?.username || 'User');

    // Fetch messages between the two users
    const { data } = await supabase
      .from('direct_messages')
      .select('*')
      .or(
        `and(sender_id.eq.${userId},receiver_id.eq.${otherUserId}),and(sender_id.eq.${otherUserId},receiver_id.eq.${userId})`
      )
      .order('created_at', { ascending: true });

    setMessages(data ?? []);
    setLoading(false);

    // Mark unread messages as read
    if (data && data.length > 0) {
      const unreadIds = data
        .filter((m) => m.receiver_id === userId && !m.read)
        .map((m) => m.id);
      if (unreadIds.length > 0) {
        await supabase
          .from('direct_messages')
          .update({ read: true })
          .in('id', unreadIds);
      }
    }
  }, [userId, otherUserId]);

  useEffect(() => { loadMessages(); }, [loadMessages]);

  // Poll for new messages every 5 seconds
  useEffect(() => {
    const interval = setInterval(loadMessages, 5000);
    return () => clearInterval(interval);
  }, [loadMessages]);

  async function handleSend() {
    if (!text.trim() || !userId || sending) return;
    setSending(true);

    const { error } = await supabase.from('direct_messages').insert({
      sender_id: userId,
      receiver_id: otherUserId,
      body: text.trim(),
    });

    if (error) {
      console.error('[DM] send error:', error);
      if (Platform.OS === 'web') window.alert('Error\n' + error.message);
    } else {
      setText('');
      await loadMessages();
      setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
    }
    setSending(false);
  }

  if (loading) {
    return <View style={styles.centered}><ActivityIndicator size="large" color="#e53935" /></View>;
  }

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <Stack.Screen options={{ title: otherName }} />

      <FlatList
        ref={flatListRef}
        data={messages}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.messagesList}
        onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: false })}
        ListEmptyComponent={
          <View style={styles.emptyChat}>
            <Text style={styles.emptyChatText}>No messages yet. Say hello!</Text>
          </View>
        }
        renderItem={({ item, index }) => {
          const isMine = item.sender_id === userId;
          const prev = index > 0 ? messages[index - 1] : null;
          const showTime = !prev || (new Date(item.created_at).getTime() - new Date(prev.created_at).getTime()) > 300000;

          return (
            <View>
              {showTime && (
                <Text style={styles.timeStamp}>{formatTime(item.created_at)}</Text>
              )}
              <View style={[styles.bubble, isMine ? styles.bubbleMine : styles.bubbleTheirs]}>
                <Text style={[styles.bubbleText, isMine ? styles.bubbleTextMine : styles.bubbleTextTheirs]}>
                  {item.body}
                </Text>
              </View>
            </View>
          );
        }}
      />

      {/* Input */}
      <View style={styles.inputBar}>
        <TextInput
          style={styles.input}
          placeholder="Type a message..."
          placeholderTextColor="#999"
          value={text}
          onChangeText={setText}
          multiline
          maxLength={2000}
          onSubmitEditing={handleSend}
        />
        <Pressable
          style={[styles.sendBtn, (!text.trim() || sending) && { opacity: 0.4 }]}
          onPress={(!text.trim() || sending) ? undefined : handleSend}
        >
          {sending ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Text style={styles.sendBtnText}>&#10148;</Text>
          )}
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#1c1c1e' },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },

  messagesList: { padding: 16, paddingBottom: 8 },
  emptyChat: { alignItems: 'center', paddingVertical: 60 },
  emptyChatText: { fontSize: 14, color: '#636366', fontStyle: 'italic' },

  timeStamp: { fontSize: 11, color: '#636366', textAlign: 'center', marginVertical: 12, fontWeight: '500' },

  bubble: {
    maxWidth: '78%',
    padding: 12,
    borderRadius: 18,
    marginBottom: 4,
  },
  bubbleMine: {
    alignSelf: 'flex-end',
    backgroundColor: '#e53935',
    borderBottomRightRadius: 4,
  },
  bubbleTheirs: {
    alignSelf: 'flex-start',
    backgroundColor: '#2c2c2e',
    borderBottomLeftRadius: 4,
    ...Platform.select({
      web: { boxShadow: '0 1px 4px rgba(0,0,0,0.3)' },
      default: { shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.3, shadowRadius: 4, elevation: 1 },
    }),
  },
  bubbleText: { fontSize: 15, lineHeight: 20 },
  bubbleTextMine: { color: '#fff' },
  bubbleTextTheirs: { color: '#f2f2f7' },

  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    backgroundColor: '#2c2c2e',
    padding: 10,
    paddingBottom: Platform.OS === 'ios' ? 28 : 10,
    borderTopWidth: 1,
    borderTopColor: '#38383a',
    gap: 8,
  },
  input: {
    flex: 1,
    backgroundColor: '#3a3a3c',
    padding: 12,
    borderRadius: 20,
    fontSize: 15,
    color: '#f2f2f7',
    maxHeight: 100,
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#e53935',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnText: { color: '#fff', fontSize: 18 },
});
