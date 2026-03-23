import { StyleSheet, Text, View } from 'react-native';
import PremiumGate from '@/components/PremiumGate';
import { Colors } from '../../constants/Theme';

export default function ScanScreen() {
  return (
    <PremiumGate feature="Barcode Scanner">
      <View style={styles.container}>
        <Text style={styles.icon}>&#128247;</Text>
        <Text style={styles.title}>Scan a Barcode</Text>
        <Text style={styles.subtitle}>Point your camera at a product barcode to instantly check for shrinkflation.</Text>
      </View>
    </PremiumGate>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40, backgroundColor: Colors.bg },
  icon: { fontSize: 64, marginBottom: 16 },
  title: { fontSize: 22, fontWeight: '700', fontFamily: 'Inter_700Bold', color: Colors.text, marginBottom: 8 },
  subtitle: { fontSize: 15, color: Colors.textSecondary, textAlign: 'center', lineHeight: 22 },
});
