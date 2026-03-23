import { StyleSheet, Text, View, TextInput, Pressable, Platform, ScrollView } from 'react-native';
import { useState } from 'react';
import { useRouter } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { usePremium } from '../../hooks/usePremium';
import { Colors } from '../../constants/Theme';

function showAlert(title: string, message: string) {
  if (Platform.OS === 'web') {
    window.alert(`${title}\n${message}`);
  } else {
    const { Alert } = require('react-native');
    Alert.alert(title, message);
  }
}

export default function ProfileScreen() {
  const router = useRouter();
  const { isPremium } = usePremium();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [session, setSession] = useState<any>(null);
  const [errorMsg, setErrorMsg] = useState('');

  async function handleSignUp() {
    console.log('[Profile] Sign up pressed, email:', email);
    setErrorMsg('');
    setLoading(true);
    try {
      const { error } = await supabase.auth.signUp({ email, password });
      console.log('[Profile] Sign up result, error:', error);
      if (error) {
        setErrorMsg(error.message);
        showAlert('Sign Up Error', error.message);
      } else {
        showAlert('Success', 'Check your email to confirm your account!');
      }
    } catch (e: any) {
      console.error('[Profile] Sign up exception:', e);
      setErrorMsg(e.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleSignIn() {
    console.log('[Profile] Sign in pressed, email:', email);
    setErrorMsg('');
    setLoading(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      console.log('[Profile] Sign in result, error:', error, 'session:', !!data?.session);
      if (error) {
        setErrorMsg(error.message);
        showAlert('Sign In Error', error.message);
      } else {
        setSession(data.session);
      }
    } catch (e: any) {
      console.error('[Profile] Sign in exception:', e);
      setErrorMsg(e.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleSignOut() {
    console.log('[Profile] Sign out pressed');
    await supabase.auth.signOut();
    setSession(null);
  }

  if (session) {
    return (
      <ScrollView style={styles.signedInContainer} contentContainerStyle={styles.signedInContent}>
        {/* User info */}
        <View style={styles.userCard}>
          <View style={styles.avatarCircle}>
            <Text style={styles.avatarText}>{(session.user.email ?? '?').charAt(0).toUpperCase()}</Text>
          </View>
          <Text style={styles.welcome}>Signed in as</Text>
          <Text style={styles.email}>{session.user.email}</Text>
          <View style={styles.planRow}>
            <View style={[styles.planBadge, isPremium && styles.planBadgePremium]}>
              <Text style={[styles.planBadgeText, isPremium && styles.planBadgeTextPremium]}>
                {isPremium ? 'Premium' : 'Free Plan'}
              </Text>
            </View>
          </View>
        </View>

        {/* Premium upsell (only for free users) */}
        {!isPremium && (
          <Pressable
            style={({ pressed }) => [styles.upgradeCard, pressed && { opacity: 0.9, transform: [{ scale: 0.98 }] }]}
            onPress={() => router.push('/settings')}
          >
            <Text style={styles.upgradeIcon}>{'\u{1F680}'}</Text>
            <View style={styles.upgradeInfo}>
              <Text style={styles.upgradeTitle}>Upgrade to Premium</Text>
              <Text style={styles.upgradeSub}>Barcode scanner, DMs, create posts, vote on reports</Text>
            </View>
            <Text style={styles.upgradePrice}>$5/mo</Text>
          </Pressable>
        )}

        {/* Settings link */}
        <Pressable
          style={({ pressed }) => [styles.settingsRow, pressed && { opacity: 0.8 }]}
          onPress={() => router.push('/settings')}
        >
          <Text style={styles.settingsIcon}>{'\u{2699}\u{FE0F}'}</Text>
          <Text style={styles.settingsText}>Settings</Text>
          <Text style={styles.settingsArrow}>{'\u{203A}'}</Text>
        </Pressable>

        {/* Sign out */}
        <Pressable
          style={({ pressed }) => [styles.signOutBtn, pressed && { opacity: 0.8 }]}
          onPress={handleSignOut}
        >
          <Text style={styles.signOutText}>Sign Out</Text>
        </Pressable>
      </ScrollView>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Welcome to Shrunk</Text>
      <Text style={styles.subtitle}>Sign in or create an account</Text>

      {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}

      <TextInput
        style={styles.input}
        placeholder="Email"
        placeholderTextColor="#999"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
      />
      <TextInput
        style={styles.input}
        placeholder="Password"
        placeholderTextColor="#999"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
      />

      <Pressable style={[styles.button, loading && styles.buttonDisabled]} onPress={loading ? undefined : handleSignIn}>
        <Text style={styles.buttonText}>{loading ? 'Loading...' : 'Sign In'}</Text>
      </Pressable>

      <Pressable style={[styles.secondaryButton, loading && styles.buttonDisabled]} onPress={loading ? undefined : handleSignUp}>
        <Text style={styles.secondaryButtonText}>Create Account</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  // Auth form
  container: { flex: 1, justifyContent: 'center', padding: 24, backgroundColor: '#1c1c1e' },
  title: { fontSize: 26, fontWeight: '800', fontFamily: 'Inter_800ExtraBold', color: '#f2f2f7', textAlign: 'center', marginBottom: 4 },
  subtitle: { fontSize: 15, color: '#a1a1a6', textAlign: 'center', marginBottom: 32 },
  input: { backgroundColor: '#3a3a3c', padding: 14, borderRadius: 10, fontSize: 15, color: '#f2f2f7', marginBottom: 12, borderWidth: 1, borderColor: '#38383a' },
  button: { backgroundColor: '#e53935', padding: 16, borderRadius: 10, alignItems: 'center', marginBottom: 12 },
  buttonText: { color: '#fff', fontWeight: '700', fontFamily: 'Inter_700Bold', fontSize: 16 },
  secondaryButton: { padding: 16, borderRadius: 10, alignItems: 'center', borderWidth: 1, borderColor: '#e53935' },
  secondaryButtonText: { color: '#e53935', fontWeight: '700', fontFamily: 'Inter_700Bold', fontSize: 16 },
  buttonDisabled: { opacity: 0.5 },
  errorText: { color: '#e53935', fontSize: 14, textAlign: 'center', marginBottom: 16, fontWeight: '600', fontFamily: 'Inter_600SemiBold' },

  // Signed-in view
  signedInContainer: { flex: 1, backgroundColor: '#1c1c1e' },
  signedInContent: { padding: 24, paddingTop: 32 },

  userCard: {
    alignItems: 'center',
    backgroundColor: '#2c2c2e',
    borderRadius: 20,
    padding: 28,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#38383a',
  },
  avatarCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#e53935',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  avatarText: { color: '#fff', fontSize: 28, fontWeight: '800', fontFamily: 'Inter_800ExtraBold' },
  welcome: { fontSize: 14, color: '#a1a1a6', textAlign: 'center', marginBottom: 4 },
  email: { fontSize: 18, fontWeight: '700', fontFamily: 'Inter_700Bold', color: '#f2f2f7', textAlign: 'center', marginBottom: 12 },
  planRow: { flexDirection: 'row' },
  planBadge: {
    backgroundColor: '#3a3a3c',
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 10,
  },
  planBadgePremium: {
    backgroundColor: 'rgba(229, 57, 53, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(229, 57, 53, 0.3)',
  },
  planBadgeText: { fontSize: 13, fontWeight: '600', fontFamily: 'Inter_600SemiBold', color: '#a1a1a6' },
  planBadgeTextPremium: { color: '#e53935' },

  // Upgrade card
  upgradeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2c2c2e',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(229, 57, 53, 0.2)',
  },
  upgradeIcon: { fontSize: 28, marginRight: 14 },
  upgradeInfo: { flex: 1, marginRight: 12 },
  upgradeTitle: { fontSize: 16, fontWeight: '700', fontFamily: 'Inter_700Bold', color: '#f2f2f7', marginBottom: 3 },
  upgradeSub: { fontSize: 13, color: '#a1a1a6', lineHeight: 17 },
  upgradePrice: { fontSize: 15, fontWeight: '800', fontFamily: 'Inter_800ExtraBold', color: '#e53935' },

  // Settings row
  settingsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2c2c2e',
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#38383a',
  },
  settingsIcon: { fontSize: 20, marginRight: 12 },
  settingsText: { fontSize: 16, fontWeight: '600', fontFamily: 'Inter_600SemiBold', color: '#f2f2f7', flex: 1 },
  settingsArrow: { fontSize: 24, color: '#636366', fontWeight: '300' },

  // Sign out
  signOutBtn: {
    padding: 16,
    borderRadius: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e53935',
    marginTop: 8,
  },
  signOutText: { color: '#e53935', fontWeight: '700', fontFamily: 'Inter_700Bold', fontSize: 16 },
});
