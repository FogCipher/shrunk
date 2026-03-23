import { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  Pressable,
  Platform,
  KeyboardAvoidingView,
  ScrollView,
  ActivityIndicator,
  Image,
} from 'react-native';
import { useAuth } from '../hooks/useAuth';

function showAlert(title: string, message: string) {
  if (Platform.OS === 'web') {
    window.alert(`${title}\n${message}`);
  } else {
    const { Alert } = require('react-native');
    Alert.alert(title, message);
  }
}

export default function AuthGate() {
  const { signIn, signUp } = useAuth();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  async function handleSignIn() {
    if (!email.trim() || !password.trim()) {
      setErrorMsg('Please enter your email and password.');
      return;
    }
    setErrorMsg('');
    setLoading(true);
    try {
      const { error } = await signIn(email.trim(), password);
      if (error) {
        setErrorMsg(error.message);
      }
      // Session updates automatically via useAuth → parent re-renders → gate lifts
    } catch (e: any) {
      setErrorMsg(e.message || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  }

  async function handleSignUp() {
    if (!email.trim() || !password.trim()) {
      setErrorMsg('Please enter your email and password.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Passwords don\'t match.');
      return;
    }
    setErrorMsg('');
    setLoading(true);
    try {
      const { error } = await signUp(email.trim(), password);
      if (error) {
        setErrorMsg(error.message);
      } else {
        showAlert('Check Your Email', 'We sent you a confirmation link. Tap it, then come back and sign in.');
        setMode('signin');
        setPassword('');
        setConfirmPassword('');
      }
    } catch (e: any) {
      setErrorMsg(e.message || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.wrapper}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        {/* Logo & Branding */}
        <View style={styles.brandSection}>
          <Image
            source={require('../assets/logo.png')}
            style={styles.logo}
            resizeMode="contain"
          />
          <Text style={styles.tagline}>Track shrinkflation. Protect your wallet.</Text>
        </View>

        {/* Form */}
        <View style={styles.formCard}>
          <Text style={styles.formTitle}>
            {mode === 'signin' ? 'Welcome Back' : 'Create Account'}
          </Text>

          {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}

          <TextInput
            style={styles.input}
            placeholder="Email"
            placeholderTextColor="#636366"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            autoComplete="email"
            textContentType="emailAddress"
          />

          <TextInput
            style={styles.input}
            placeholder="Password"
            placeholderTextColor="#636366"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
            textContentType={mode === 'signup' ? 'newPassword' : 'password'}
          />

          {mode === 'signup' && (
            <TextInput
              style={styles.input}
              placeholder="Confirm Password"
              placeholderTextColor="#636366"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry
              autoComplete="new-password"
              textContentType="newPassword"
            />
          )}

          <Pressable
            style={({ pressed }) => [
              styles.primaryBtn,
              loading && styles.btnDisabled,
              pressed && { opacity: 0.9 },
            ]}
            onPress={loading ? undefined : (mode === 'signin' ? handleSignIn : handleSignUp)}
          >
            {loading ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <Text style={styles.primaryBtnText}>
                {mode === 'signin' ? 'Sign In' : 'Create Account'}
              </Text>
            )}
          </Pressable>

          {/* Toggle mode */}
          <Pressable
            style={styles.toggleRow}
            onPress={() => {
              setMode(mode === 'signin' ? 'signup' : 'signin');
              setErrorMsg('');
              setConfirmPassword('');
            }}
          >
            <Text style={styles.toggleText}>
              {mode === 'signin'
                ? "Don't have an account? "
                : 'Already have an account? '}
            </Text>
            <Text style={styles.toggleLink}>
              {mode === 'signin' ? 'Sign Up' : 'Sign In'}
            </Text>
          </Pressable>
        </View>

        {/* Footer */}
        <Text style={styles.footerText}>
          By continuing, you agree to Shrunk's Terms of Service and Privacy Policy.
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    flex: 1,
    backgroundColor: '#1c1c1e',
  },
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 24,
    paddingTop: Platform.OS === 'ios' ? 80 : 60,
    paddingBottom: 40,
  },

  // Brand
  brandSection: {
    alignItems: 'center',
    marginBottom: 40,
  },
  logo: {
    width: 180,
    height: 56,
    marginBottom: 12,
  },
  tagline: {
    fontSize: 15,
    color: '#a1a1a6',
    textAlign: 'center',
    fontFamily: 'Inter_400Regular',
  },

  // Form card
  formCard: {
    backgroundColor: '#2c2c2e',
    borderRadius: 20,
    padding: 24,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#38383a',
  },
  formTitle: {
    fontSize: 22,
    fontWeight: '700',
    fontFamily: 'Inter_700Bold',
    color: '#f2f2f7',
    textAlign: 'center',
    marginBottom: 20,
  },
  errorText: {
    color: '#e53935',
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 16,
    fontWeight: '600',
    fontFamily: 'Inter_600SemiBold',
  },
  input: {
    backgroundColor: '#3a3a3c',
    padding: 16,
    borderRadius: 12,
    fontSize: 16,
    color: '#f2f2f7',
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#48484a',
    fontFamily: 'Inter_400Regular',
  },
  primaryBtn: {
    backgroundColor: '#e53935',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 4,
    marginBottom: 16,
    minHeight: 52,
    justifyContent: 'center',
  },
  primaryBtnText: {
    color: '#fff',
    fontWeight: '700',
    fontFamily: 'Inter_700Bold',
    fontSize: 17,
  },
  btnDisabled: {
    opacity: 0.6,
  },

  // Toggle
  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  toggleText: {
    fontSize: 14,
    color: '#a1a1a6',
    fontFamily: 'Inter_400Regular',
  },
  toggleLink: {
    fontSize: 14,
    color: '#e53935',
    fontWeight: '700',
    fontFamily: 'Inter_700Bold',
  },

  // Footer
  footerText: {
    fontSize: 12,
    color: '#636366',
    textAlign: 'center',
    lineHeight: 17,
    fontFamily: 'Inter_400Regular',
  },
});
