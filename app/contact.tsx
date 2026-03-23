import { StyleSheet, Text, View, TextInput, Pressable, Platform, ScrollView, ActivityIndicator } from 'react-native';
import { useState } from 'react';
import { useAuth } from '../hooks/useAuth';

function showAlert(title: string, msg: string) {
  if (Platform.OS === 'web') window.alert(`${title}\n${msg}`);
  else {
    const { Alert } = require('react-native');
    Alert.alert(title, msg);
  }
}

export default function ContactScreen() {
  const { session } = useAuth();
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSend() {
    if (!subject.trim() || !message.trim()) {
      showAlert('Missing info', 'Please fill in both subject and message.');
      return;
    }
    setSending(true);
    // Simulate send — replace with real endpoint later
    await new Promise((r) => setTimeout(r, 1000));
    setSending(false);
    setSent(true);
  }

  if (sent) {
    return (
      <View style={styles.centered}>
        <Text style={styles.sentIcon}>{'\u{2705}'}</Text>
        <Text style={styles.sentTitle}>Message Sent!</Text>
        <Text style={styles.sentSub}>We'll get back to you as soon as possible.</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.header}>Contact Us</Text>
      <Text style={styles.subheader}>Have a question, bug report, or suggestion? Let us know.</Text>

      {/* Email (auto-filled if signed in) */}
      <Text style={styles.label}>Your email</Text>
      <View style={styles.emailRow}>
        <Text style={styles.emailValue}>
          {session?.user?.email ?? 'Sign in to auto-fill your email'}
        </Text>
      </View>

      <Text style={styles.label}>Subject</Text>
      <TextInput
        style={styles.input}
        placeholder="What's this about?"
        placeholderTextColor="#636366"
        value={subject}
        onChangeText={setSubject}
      />

      <Text style={styles.label}>Message</Text>
      <TextInput
        style={[styles.input, styles.textArea]}
        placeholder="Describe your issue or feedback..."
        placeholderTextColor="#636366"
        value={message}
        onChangeText={setMessage}
        multiline
        numberOfLines={6}
        textAlignVertical="top"
      />

      <Pressable
        style={({ pressed }) => [styles.sendBtn, pressed && { opacity: 0.9, transform: [{ scale: 0.98 }] }, sending && { opacity: 0.6 }]}
        onPress={sending ? undefined : handleSend}
      >
        {sending ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.sendBtnText}>Send Message</Text>
        )}
      </Pressable>

      <View style={styles.altContact}>
        <Text style={styles.altTitle}>Other ways to reach us</Text>
        <Text style={styles.altText}>{'\u{1F4E7}'} support@shrunkapp.com</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#1c1c1e' },
  content: { padding: 20, paddingBottom: 40 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40, backgroundColor: '#1c1c1e' },

  header: { fontSize: 28, fontWeight: '800', fontFamily: 'Inter_800ExtraBold', color: '#f2f2f7', marginBottom: 6 },
  subheader: { fontSize: 15, color: '#a1a1a6', marginBottom: 24 },

  label: { fontSize: 13, fontWeight: '600', fontFamily: 'Inter_600SemiBold', color: '#a1a1a6', marginBottom: 6, marginTop: 14 },
  emailRow: {
    backgroundColor: '#2c2c2e',
    padding: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#38383a',
  },
  emailValue: { fontSize: 15, color: '#636366' },

  input: {
    backgroundColor: '#3a3a3c',
    padding: 14,
    borderRadius: 10,
    fontSize: 15,
    color: '#f2f2f7',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  textArea: { minHeight: 140, paddingTop: 14 },

  sendBtn: {
    backgroundColor: '#e53935',
    padding: 16,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 24,
    ...Platform.select({
      web: { boxShadow: '0 4px 14px rgba(229,57,53,0.35)' },
      default: { shadowColor: '#e53935', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.35, shadowRadius: 14, elevation: 8 },
    }),
  },
  sendBtnText: { color: '#fff', fontWeight: '700', fontFamily: 'Inter_700Bold', fontSize: 17 },

  altContact: { alignItems: 'center', paddingTop: 32 },
  altTitle: { fontSize: 14, fontWeight: '600', fontFamily: 'Inter_600SemiBold', color: '#636366', marginBottom: 8 },
  altText: { fontSize: 14, color: '#a1a1a6' },

  sentIcon: { fontSize: 56, marginBottom: 16 },
  sentTitle: { fontSize: 24, fontWeight: '800', fontFamily: 'Inter_800ExtraBold', color: '#f2f2f7', marginBottom: 8 },
  sentSub: { fontSize: 15, color: '#a1a1a6', textAlign: 'center' },
});
