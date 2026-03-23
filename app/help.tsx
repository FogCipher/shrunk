import { StyleSheet, Text, View, ScrollView, Pressable } from 'react-native';

const FAQ = [
  {
    q: 'What is shrinkflation?',
    a: 'Shrinkflation is when companies reduce the size or quantity of a product while keeping the price the same (or even raising it). You pay the same but get less.',
  },
  {
    q: 'How does the shrinkflation score work?',
    a: 'The score shows the percentage decrease from a product\'s original size. Green (<5%) is minor, yellow (5-15%) is significant, and red (>15%) is severe.',
  },
  {
    q: 'How do I report shrinkflation?',
    a: 'Tap "Report Shrinkflation" on the home screen or go to any product page and tap the report button. You\'ll need the store name, price you paid, and the size on the shelf.',
  },
  {
    q: 'What does Premium include?',
    a: 'Premium ($5/mo) removes ads and unlocks price history charts, shrinkflation alerts, advanced filters, barcode scanner, data export, community voting, and the Worst Offenders leaderboard.',
  },
  {
    q: 'How do I cancel my subscription?',
    a: 'Go to Settings → Subscription. You can cancel anytime and your premium access continues until the end of your billing period.',
  },
  {
    q: 'Is my data private?',
    a: 'Your reports are public and help the community. Your email and personal info are private. We never sell your data.',
  },
];

export default function HelpScreen() {
  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.header}>Help & FAQ</Text>
      <Text style={styles.subheader}>Everything you need to know about Shrunk.</Text>

      {FAQ.map((item, i) => (
        <View key={i} style={styles.card}>
          <Text style={styles.question}>{item.q}</Text>
          <Text style={styles.answer}>{item.a}</Text>
        </View>
      ))}

      <View style={styles.moreHelp}>
        <Text style={styles.moreHelpText}>Still need help?</Text>
        <Text style={styles.moreHelpSub}>Reach out to us on the Contact page.</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#1c1c1e' },
  content: { padding: 20, paddingBottom: 40 },
  header: { fontSize: 28, fontWeight: '800', fontFamily: 'Inter_800ExtraBold', color: '#f2f2f7', marginBottom: 6 },
  subheader: { fontSize: 15, color: '#a1a1a6', marginBottom: 24 },
  card: {
    backgroundColor: '#2c2c2e',
    borderRadius: 14,
    padding: 18,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#38383a',
  },
  question: { fontSize: 16, fontWeight: '700', fontFamily: 'Inter_700Bold', color: '#f2f2f7', marginBottom: 8 },
  answer: { fontSize: 14, color: '#a1a1a6', lineHeight: 21 },
  moreHelp: { alignItems: 'center', paddingVertical: 24 },
  moreHelpText: { fontSize: 16, fontWeight: '600', fontFamily: 'Inter_600SemiBold', color: '#636366' },
  moreHelpSub: { fontSize: 14, color: '#636366', marginTop: 4 },
});
