import { StyleSheet, Text, View, ScrollView, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import { usePremium } from '@/hooks/usePremium';
import { useAuth } from '@/hooks/useAuth';

export default function SettingsScreen() {
  const router = useRouter();
  const { isPremium } = usePremium();
  const { session, signOut } = useAuth();

  async function handleSignOut() {
    await signOut();
    router.replace('/(tabs)/profile');
  }

  return (
    <ScrollView style={styles.container}>
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Subscription</Text>
        <View style={styles.card}>
          <Text style={styles.planLabel}>Current Plan</Text>
          <Text style={styles.planValue}>{isPremium ? 'Premium' : 'Free'}</Text>
          {!isPremium && (
            <TouchableOpacity style={styles.upgradeButton}>
              <Text style={styles.upgradeText}>Upgrade to Premium</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Account</Text>
        <View style={styles.card}>
          <Text style={styles.email}>{session?.user?.email ?? 'Not signed in'}</Text>
          {session && (
            <TouchableOpacity style={styles.signOutButton} onPress={handleSignOut}>
              <Text style={styles.signOutText}>Sign Out</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>About</Text>
        <View style={styles.card}>
          <Text style={styles.aboutText}>Shrunk v1.0.0</Text>
          <Text style={styles.aboutSub}>Spotting sneaky downsizes before your wallet does.</Text>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#1c1c1e' },
  section: { padding: 20 },
  sectionTitle: { fontSize: 16, fontWeight: '700', fontFamily: 'Inter_700Bold', color: '#f2f2f7', marginBottom: 10 },
  card: { backgroundColor: '#2c2c2e', padding: 20, borderRadius: 12, borderWidth: 1, borderColor: '#38383a' },
  planLabel: { fontSize: 13, color: '#636366', marginBottom: 4 },
  planValue: { fontSize: 20, fontWeight: '700', fontFamily: 'Inter_700Bold', color: '#f2f2f7', marginBottom: 12 },
  upgradeButton: { backgroundColor: '#e53935', padding: 14, borderRadius: 10, alignItems: 'center' },
  upgradeText: { color: '#fff', fontWeight: '700', fontFamily: 'Inter_700Bold', fontSize: 15 },
  email: { fontSize: 15, color: '#f2f2f7', marginBottom: 12 },
  signOutButton: { padding: 14, borderRadius: 10, alignItems: 'center', borderWidth: 1, borderColor: '#e53935' },
  signOutText: { color: '#e53935', fontWeight: '700', fontFamily: 'Inter_700Bold', fontSize: 15 },
  aboutText: { fontSize: 15, fontWeight: '600', fontFamily: 'Inter_600SemiBold', color: '#f2f2f7', marginBottom: 4 },
  aboutSub: { fontSize: 13, color: '#636366' },
});
