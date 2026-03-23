import { StyleSheet, Text, View, Pressable, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { usePremium } from '@/hooks/usePremium';

interface PremiumGateProps {
  feature: string;
  children: React.ReactNode;
}

const PERKS = [
  { icon: '\u{1F6AB}', label: 'Ad-Free Experience' },
  { icon: '\u{1F4C8}', label: 'Price History & Charts' },
  { icon: '\u{1F514}', label: 'Shrinkflation Alerts' },
  { icon: '\u{1F50D}', label: 'Advanced Filters' },
  { icon: '\u{1F4F7}', label: 'Barcode Scanner' },
  { icon: '\u{2705}', label: 'Vote on Reports' },
  { icon: '\u{1F4AC}', label: 'Direct Messages' },
];

export default function PremiumGate({ feature, children }: PremiumGateProps) {
  const { isPremium, loading } = usePremium();
  const router = useRouter();

  if (loading) {
    return (
      <View style={styles.container}>
        <Text style={styles.loadingText}>Loading...</Text>
      </View>
    );
  }

  if (isPremium) {
    return <>{children}</>;
  }

  return (
    <View style={styles.container}>
      <View style={styles.overlay}>
        <Text style={styles.icon}>{'\u{1F680}'}</Text>
        <Text style={styles.title}>Go Premium</Text>
        <Text style={styles.subtitle}>
          {feature} is a Premium feature. Unlock the full Shrunk experience.
        </Text>

        {/* Perks list */}
        <View style={styles.perksList}>
          {PERKS.map((perk) => (
            <View
              key={perk.label}
              style={[
                styles.perkRow,
                perk.label === feature && styles.perkRowHighlight,
              ]}
            >
              <Text style={styles.perkIcon}>{perk.icon}</Text>
              <Text
                style={[
                  styles.perkLabel,
                  perk.label === feature && styles.perkLabelHighlight,
                ]}
              >
                {perk.label}
              </Text>
              {perk.label === feature && (
                <View style={styles.currentBadge}>
                  <Text style={styles.currentBadgeText}>This one</Text>
                </View>
              )}
            </View>
          ))}
        </View>

        <Pressable
          style={({ pressed }) => [styles.button, pressed && { opacity: 0.9, transform: [{ scale: 0.97 }] }]}
          onPress={() => router.push('/settings')}
        >
          <Text style={styles.buttonText}>Upgrade — $5/mo</Text>
        </Pressable>
        <Text style={styles.priceNote}>Cancel anytime. No commitment.</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#1c1c1e' },
  loadingText: { color: '#636366', fontSize: 15 },
  overlay: { alignItems: 'center', paddingHorizontal: 32, paddingVertical: 40, maxWidth: 360 },
  icon: { fontSize: 48, marginBottom: 12 },
  title: { fontSize: 26, fontWeight: '800', fontFamily: 'Inter_800ExtraBold', color: '#f2f2f7', marginBottom: 8 },
  subtitle: { fontSize: 15, color: '#a1a1a6', textAlign: 'center', lineHeight: 22, marginBottom: 24 },

  // Perks
  perksList: { width: '100%', marginBottom: 28 },
  perkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 12,
    marginBottom: 4,
  },
  perkRowHighlight: {
    backgroundColor: 'rgba(229, 57, 53, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(229, 57, 53, 0.25)',
  },
  perkIcon: { fontSize: 18, marginRight: 12, width: 24, textAlign: 'center' },
  perkLabel: { fontSize: 15, color: '#a1a1a6', fontWeight: '500', flex: 1 },
  perkLabelHighlight: { color: '#f2f2f7', fontWeight: '600', fontFamily: 'Inter_600SemiBold' },
  currentBadge: {
    backgroundColor: 'rgba(229, 57, 53, 0.2)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  currentBadgeText: { fontSize: 11, color: '#e53935', fontWeight: '700', fontFamily: 'Inter_700Bold' },

  // Button
  button: {
    backgroundColor: '#e53935',
    paddingHorizontal: 36,
    paddingVertical: 16,
    borderRadius: 28,
    width: '100%',
    alignItems: 'center',
    ...Platform.select({
      web: { boxShadow: '0 4px 16px rgba(229,57,53,0.35)' },
      default: { shadowColor: '#e53935', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.35, shadowRadius: 16, elevation: 8 },
    }),
  },
  buttonText: { color: '#fff', fontWeight: '700', fontFamily: 'Inter_700Bold', fontSize: 17 },
  priceNote: { marginTop: 12, color: '#636366', fontSize: 12 },
});
