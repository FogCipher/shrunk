import { StyleSheet, Text, View, ScrollView, Image } from 'react-native';

export default function AboutScreen() {
  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.logoWrap}>
        <Image
          source={require('../assets/logo.png')}
          style={styles.logo}
          resizeMode="contain"
        />
      </View>

      <Text style={styles.tagline}>They shrink, But we're flink.</Text>
      <Text style={styles.version}>Version 1.0.0</Text>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>What is Shrunk?</Text>
        <Text style={styles.cardBody}>
          Shrunk is a community-powered app that tracks shrinkflation — when companies quietly reduce product sizes while keeping prices the same. We believe consumers deserve to know what they're paying for.
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>How it works</Text>
        <Text style={styles.cardBody}>
          Our community reports product changes they spot on shelves. We track size and price history over time, calculate shrinkflation scores, and surface the worst offenders so you can make informed choices.
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Our data</Text>
        <Text style={styles.cardBody}>
          We started with over 3,000 products from the Open Food Facts database, then enriched the top products with real pricing and historical data. Every day, community reports make our database more complete.
        </Text>
      </View>

      <View style={styles.footer}>
        <Text style={styles.footerText}>Made with {'\u{2764}\u{FE0F}'} by the Shrunk team</Text>
        <Text style={styles.footerSub}>{'\u{00A9}'} 2026 Shrunk. All rights reserved.</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#1c1c1e' },
  content: { padding: 20, paddingBottom: 40, alignItems: 'center' },

  logoWrap: { marginTop: 12, marginBottom: 16 },
  logo: { width: 180, height: 54 },
  tagline: { fontSize: 18, fontWeight: '700', fontFamily: 'Inter_700Bold', color: '#a1a1a6', textAlign: 'center', marginBottom: 6 },
  version: { fontSize: 14, color: '#636366', marginBottom: 28 },

  card: {
    width: '100%',
    backgroundColor: '#2c2c2e',
    borderRadius: 14,
    padding: 18,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#38383a',
  },
  cardTitle: { fontSize: 16, fontWeight: '700', fontFamily: 'Inter_700Bold', color: '#f2f2f7', marginBottom: 8 },
  cardBody: { fontSize: 14, color: '#a1a1a6', lineHeight: 21 },

  footer: { alignItems: 'center', paddingTop: 24 },
  footerText: { fontSize: 14, color: '#636366', marginBottom: 4 },
  footerSub: { fontSize: 12, color: '#48484a' },
});
