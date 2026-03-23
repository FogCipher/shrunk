import { useState } from 'react';
import { Tabs, useRouter } from 'expo-router';
import { Text, Image, Pressable, StyleSheet, View, Platform } from 'react-native';
import { Colors } from '../../constants/Theme';
import MenuDrawer from '../../components/MenuDrawer';

export default function TabLayout() {
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <>
      <Tabs
        screenOptions={{
          tabBarActiveTintColor: '#e53935',
          tabBarInactiveTintColor: '#8e8e93',
          tabBarStyle: {
            backgroundColor: '#1c1c1e',
            borderTopColor: '#38383a',
            borderTopWidth: 0.5,
            paddingBottom: Platform.OS === 'ios' ? 20 : 8,
            paddingTop: 6,
            height: Platform.OS === 'ios' ? 84 : 64,
          },
          tabBarLabelStyle: {
            fontSize: 10,
            fontWeight: '600',
            fontFamily: 'Inter_600SemiBold',
            marginTop: 2,
          },
          headerStyle: { backgroundColor: Colors.bgElevated },
          headerTitleStyle: { fontWeight: '700', fontFamily: 'Inter_700Bold', color: Colors.text },
          headerShadowVisible: false,
          headerTitle: '',
          headerLeft: () => (
            <Pressable
              onPress={() => router.replace('/(tabs)')}
              style={({ pressed }) => [styles.logoBtn, pressed && { opacity: 0.7 }]}
            >
              <Image
                source={require('../../assets/logo.png')}
                style={styles.logo}
                resizeMode="contain"
              />
            </Pressable>
          ),
          headerRight: () => (
            <Pressable
              onPress={() => setMenuOpen(true)}
              style={({ pressed }) => [styles.hamburgerBtn, pressed && { opacity: 0.7 }]}
            >
              <View style={styles.hamburgerLines}>
                <View style={styles.hamburgerLine} />
                <View style={styles.hamburgerLine} />
                <View style={styles.hamburgerLine} />
              </View>
            </Pressable>
          ),
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: 'Home',
            tabBarIcon: ({ focused }) => (
              <Text style={{ fontSize: 24 }}>{focused ? '\u{1F3E0}' : '\u{1F3E1}'}</Text>
            ),
          }}
        />
        <Tabs.Screen
          name="search"
          options={{
            title: 'Search',
            tabBarIcon: ({ focused }) => (
              <Text style={{ fontSize: 24 }}>{'\u{1F50D}'}</Text>
            ),
          }}
        />
        <Tabs.Screen
          name="scan"
          options={{
            title: '',
            tabBarIcon: ({ focused }) => (
              <View style={[styles.scanBtn, focused && styles.scanBtnActive]}>
                <Text style={styles.scanBtnIcon}>{'\u{1F4F7}'}</Text>
              </View>
            ),
            tabBarLabel: () => null,
          }}
        />
        <Tabs.Screen
          name="community"
          options={{
            title: 'Community',
            tabBarIcon: ({ focused }) => (
              <Text style={{ fontSize: 24 }}>{'\u{1F4AC}'}</Text>
            ),
          }}
        />
        <Tabs.Screen
          name="profile"
          options={{
            title: 'Profile',
            tabBarIcon: ({ focused }) => (
              <Text style={{ fontSize: 24 }}>{'\u{1F464}'}</Text>
            ),
          }}
        />

        {/* Hidden tabs — accessible via hamburger menu or deep links, not shown in tab bar */}
        <Tabs.Screen
          name="stores"
          options={{
            href: null,
          }}
        />
      </Tabs>

      <MenuDrawer visible={menuOpen} onClose={() => setMenuOpen(false)} />
    </>
  );
}

const styles = StyleSheet.create({
  logoBtn: {
    marginLeft: 16,
    paddingVertical: 4,
  },
  logo: {
    width: 100,
    height: 32,
  },
  hamburgerBtn: {
    marginRight: 16,
    padding: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  hamburgerLines: {
    width: 22,
    height: 18,
    justifyContent: 'space-between',
  },
  hamburgerLine: {
    width: 22,
    height: 2.5,
    backgroundColor: Colors.text,
    borderRadius: 2,
  },

  // Raised center scan button
  scanBtn: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#e53935',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: -20,
    ...Platform.select({
      ios: {
        shadowColor: '#e53935',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.35,
        shadowRadius: 8,
      },
      android: {
        elevation: 8,
      },
    }),
  },
  scanBtnActive: {
    backgroundColor: '#c62828',
    transform: [{ scale: 1.05 }],
  },
  scanBtnIcon: {
    fontSize: 26,
  },
});
