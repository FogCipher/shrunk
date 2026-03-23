import { StyleSheet, Text, View, ScrollView, TouchableOpacity, Platform, ActivityIndicator } from 'react-native';
import { useState } from 'react';
import { useRouter } from 'expo-router';
import { usePremium } from '@/hooks/usePremium';
import { useAuth } from '@/hooks/useAuth';
import { getOfferings, purchasePackage, restorePurchases } from '@/lib/revenuecat';

function showAlert(title: string, message: string) {
  if (Platform.OS === 'web') {
    window.alert(`${title}\n${message}`);
  } else {
    const { Alert } = require('react-native');
    Alert.alert(title, message);
  }
}

export default function SettingsScreen() {
  const router = useRouter();
  const { isPremium, refreshPremium } = usePremium();
  const { session, signOut } = useAuth();
  const [purchasing, setPurchasing] = useState(false);
  const [restoring, setRestoring] = useState(false);

  function handleSignOut() {
    // Fire and forget — auth gate in _layout.tsx handles the redirect
    signOut();
  }

  async function handleUpgrade() {
    if (!session) {
      showAlert('Sign In Required', 'Please sign in before upgrading to Premium.');
      return;
    }

    setPurchasing(true);
    try {
      const offering = await getOfferings();

      if (!offering || !offering.availablePackages.length) {
        showAlert(
          'Premium Coming Soon',
          'In-app purchases are being set up. Premium will be available for $5/mo very soon!'
        );
        return;
      }

      // Get the monthly package (or first available)
      const monthlyPkg = offering.availablePackages.find(
        (p) => p.packageType === 'MONTHLY'
      ) ?? offering.availablePackages[0];

      const result = await purchasePackage(monthlyPkg);

      if (result.success) {
        await refreshPremium();
        showAlert('Welcome to Premium!', 'You now have full access to all Shrunk features.');
      } else if (result.error && result.error !== 'cancelled') {
        showAlert('Purchase Failed', result.error);
      }
    } catch (e: any) {
      showAlert('Error', e.message ?? 'Something went wrong. Please try again.');
    } finally {
      setPurchasing(false);
    }
  }

  async function handleRestore() {
    setRestoring(true);
    try {
      const restored = await restorePurchases();
      if (restored) {
        await refreshPremium();
        showAlert('Restored!', 'Your Premium subscription has been restored.');
      } else {
        showAlert('No Purchases Found', 'No previous Premium subscription was found for this account.');
      }
    } catch (e: any) {
      showAlert('Error', e.message ?? 'Could not restore purchases.');
    } finally {
      setRestoring(false);
    }
  }

  return (
    <ScrollView style={styles.container}>
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Subscription</Text>
        <View style={styles.card}>
          <Text style={styles.planLabel}>Current Plan</Text>
          <Text style={styles.planValue}>{isPremium ? 'Premium' : 'Free'}</Text>
          {!isPremium && (
            <>
              <View style={styles.tierInfo}>
                <Text style={styles.tierTitle}>Free Tier Includes:</Text>
                <Text style={styles.tierItem}>&#8226; Browse the shrinkflation database</Text>
                <Text style={styles.tierItem}>&#8226; Submit shrinkflation reports</Text>
                <Text style={styles.tierItem}>&#8226; View basic product details (old vs. new size, price)</Text>
                <Text style={styles.tierItem}>&#8226; Limited search &amp; filters</Text>
                <Text style={styles.tierItem}>&#8226; Ad-supported</Text>
              </View>
              <View style={styles.tierInfo}>
                <Text style={styles.tierTitlePremium}>Premium Unlocks:</Text>
                <Text style={styles.tierItemPremium}>&#8226; Ad-free experience</Text>
                <Text style={styles.tierItemPremium}>&#8226; Price history charts &amp; trends over time</Text>
                <Text style={styles.tierItemPremium}>&#8226; Alerts when products you buy get shrunk</Text>
                <Text style={styles.tierItemPremium}>&#8226; Advanced filters (brand, category, store, date range)</Text>
                <Text style={styles.tierItemPremium}>&#8226; Barcode scanner for instant lookups</Text>
                <Text style={styles.tierItemPremium}>&#8226; Export data &amp; shopping lists</Text>
                <Text style={styles.tierItemPremium}>&#8226; Early access to new reports</Text>
                <Text style={styles.tierItemPremium}>&#8226; "Worst Offenders" leaderboard &amp; monthly report</Text>
                <Text style={styles.tierItemPremium}>&#8226; Community voting on reports</Text>
              </View>
              <TouchableOpacity
                style={[styles.upgradeButton, purchasing && styles.buttonDisabled]}
                onPress={purchasing ? undefined : handleUpgrade}
              >
                {purchasing ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Text style={styles.upgradeText}>Upgrade to Premium — $5/mo</Text>
                )}
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.restoreButton, restoring && styles.buttonDisabled]}
                onPress={restoring ? undefined : handleRestore}
              >
                <Text style={styles.restoreText}>
                  {restoring ? 'Restoring...' : 'Restore Purchases'}
                </Text>
              </TouchableOpacity>
            </>
          )}
          {isPremium && (
            <View style={styles.premiumActive}>
              <Text style={styles.premiumActiveIcon}>{'\u{2728}'}</Text>
              <Text style={styles.premiumActiveText}>You have full access to all features</Text>
            </View>
          )}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Account</Text>
        <View style={styles.card}>
          {session ? (
            <>
              <Text style={styles.email}>{session.user.email}</Text>
              <TouchableOpacity style={styles.signOutButton} onPress={handleSignOut}>
                <Text style={styles.signOutText}>Sign Out</Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              <Text style={styles.notSignedIn}>You're not signed in</Text>
              <Text style={styles.notSignedInSub}>Sign in to report shrinkflation, save favorites, and unlock Premium.</Text>
              <TouchableOpacity style={styles.signInButton} onPress={() => router.navigate('/(tabs)/profile')}>
                <Text style={styles.signInButtonText}>Sign In or Create Account</Text>
              </TouchableOpacity>
            </>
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
  tierInfo: { marginBottom: 14 },
  tierTitle: { fontSize: 14, fontWeight: '600', fontFamily: 'Inter_600SemiBold', color: '#a1a1a6', marginBottom: 6 },
  tierTitlePremium: { fontSize: 14, fontWeight: '600', fontFamily: 'Inter_600SemiBold', color: '#e53935', marginBottom: 6 },
  tierItem: { fontSize: 13, color: '#636366', lineHeight: 20, paddingLeft: 4 },
  tierItemPremium: { fontSize: 13, color: '#a1a1a6', lineHeight: 20, paddingLeft: 4 },
  upgradeButton: { backgroundColor: '#e53935', padding: 14, borderRadius: 10, alignItems: 'center', marginBottom: 10 },
  upgradeText: { color: '#fff', fontWeight: '700', fontFamily: 'Inter_700Bold', fontSize: 15 },
  restoreButton: { padding: 12, borderRadius: 10, alignItems: 'center' },
  restoreText: { color: '#a1a1a6', fontWeight: '600', fontFamily: 'Inter_600SemiBold', fontSize: 14 },
  buttonDisabled: { opacity: 0.5 },
  premiumActive: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(76, 175, 80, 0.1)', padding: 12, borderRadius: 10 },
  premiumActiveIcon: { fontSize: 18, marginRight: 10 },
  premiumActiveText: { fontSize: 14, color: '#66bb6a', fontWeight: '600', fontFamily: 'Inter_600SemiBold' },
  email: { fontSize: 15, color: '#f2f2f7', marginBottom: 12 },
  notSignedIn: { fontSize: 17, fontWeight: '700', fontFamily: 'Inter_700Bold', color: '#f2f2f7', marginBottom: 6 },
  notSignedInSub: { fontSize: 13, color: '#636366', lineHeight: 18, marginBottom: 16 },
  signInButton: { backgroundColor: '#e53935', padding: 14, borderRadius: 10, alignItems: 'center' },
  signInButtonText: { color: '#fff', fontWeight: '700', fontFamily: 'Inter_700Bold', fontSize: 15 },
  signOutButton: { padding: 14, borderRadius: 10, alignItems: 'center', borderWidth: 1, borderColor: '#e53935' },
  signOutText: { color: '#e53935', fontWeight: '700', fontFamily: 'Inter_700Bold', fontSize: 15 },
  aboutText: { fontSize: 15, fontWeight: '600', fontFamily: 'Inter_600SemiBold', color: '#f2f2f7', marginBottom: 4 },
  aboutSub: { fontSize: 13, color: '#636366' },
});
