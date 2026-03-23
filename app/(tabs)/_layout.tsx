import { useState } from 'react';
import { Tabs, useRouter } from 'expo-router';
import { Text, Image, Pressable, StyleSheet, View } from 'react-native';
import { Colors } from '../../constants/Theme';
import MenuDrawer from '../../components/MenuDrawer';

export default function TabLayout() {
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <>
      <Tabs
        screenOptions={{
          tabBarActiveTintColor: Colors.accent,
          tabBarInactiveTintColor: Colors.textTertiary,
          tabBarStyle: {
            backgroundColor: Colors.bgElevated,
            borderTopColor: Colors.border,
            paddingBottom: 4,
            height: 56,
          },
          tabBarLabelStyle: {
            fontSize: 11,
            fontWeight: '600',
            fontFamily: 'Inter_600SemiBold',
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
            tabBarIcon: ({ color }) => <Text style={{ fontSize: 22 }}>&#127968;</Text>,
          }}
        />
        <Tabs.Screen
          name="search"
          options={{
            title: 'Search',
            tabBarIcon: ({ color }) => <Text style={{ fontSize: 22 }}>&#128269;</Text>,
          }}
        />
        <Tabs.Screen
          name="scan"
          options={{
            title: 'Scan',
            tabBarIcon: ({ color }) => <Text style={{ fontSize: 22 }}>&#128247;</Text>,
          }}
        />
        <Tabs.Screen
          name="stores"
          options={{
            title: 'Stores',
            tabBarIcon: ({ color }) => <Text style={{ fontSize: 22 }}>&#127978;</Text>,
          }}
        />
        <Tabs.Screen
          name="community"
          options={{
            title: 'Community',
            tabBarIcon: ({ color }) => <Text style={{ fontSize: 22 }}>&#128172;</Text>,
          }}
        />
        <Tabs.Screen
          name="profile"
          options={{
            title: 'Profile',
            tabBarIcon: ({ color }) => <Text style={{ fontSize: 22 }}>&#128100;</Text>,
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
});
