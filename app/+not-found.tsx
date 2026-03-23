import { Link, Stack } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

export default function NotFoundScreen() {
  return (
    <>
      <Stack.Screen options={{ title: 'Page Not Found' }} />
      <View style={styles.container}>
        <Text style={styles.title}>404</Text>
        <Text style={styles.subtitle}>This page doesn't exist.</Text>
        <Link href="/" style={styles.link}>
          <Text style={styles.linkText}>Go home</Text>
        </Link>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20, backgroundColor: '#1c1c1e' },
  title: { fontSize: 48, fontWeight: '800', color: '#e53935', marginBottom: 8 },
  subtitle: { fontSize: 16, color: '#a1a1a6', marginBottom: 24 },
  link: { paddingHorizontal: 20, paddingVertical: 10, backgroundColor: '#e53935', borderRadius: 20 },
  linkText: { color: '#fff', fontWeight: '700', fontSize: 15 },
});
