import React from 'react';
import {
  StyleSheet,
  Text,
  View,
  Pressable,
  Modal,
  Platform,
  Linking,
} from 'react-native';
import { useRouter } from 'expo-router';
import Animated, { FadeIn, FadeOut, SlideInRight, SlideOutRight } from 'react-native-reanimated';
import { useAuth } from '@/hooks/useAuth';
import { usePremium } from '@/hooks/usePremium';

interface MenuDrawerProps {
  visible: boolean;
  onClose: () => void;
}

const MENU_ITEMS = [
  { key: 'profile', icon: '\u{1F464}', label: 'Profile', route: '/(tabs)/profile' },
  { key: 'stores', icon: '\u{1F3EA}', label: 'Store Comparison', route: '/(tabs)/stores' },
  { key: 'premium', icon: '\u{1F680}', label: 'Subscription', route: '/settings', premiumLabel: 'Premium' },
  { key: 'settings', icon: '\u{2699}\u{FE0F}', label: 'Settings', route: '/settings' },
  { key: 'divider1' },
  { key: 'help', icon: '\u{2753}', label: 'Help & FAQ', route: '/help' },
  { key: 'contact', icon: '\u{1F4E9}', label: 'Contact Us', route: '/contact' },
  { key: 'about', icon: '\u{2139}\u{FE0F}', label: 'About Shrunk', route: '/about' },
] as const;

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export default function MenuDrawer({ visible, onClose }: MenuDrawerProps) {
  const router = useRouter();
  const { session, signOut } = useAuth();
  const { isPremium } = usePremium();

  function handleNav(route: string) {
    onClose();
    setTimeout(() => router.push(route as any), 150);
  }

  async function handleSignOut() {
    onClose();
    await signOut();
  }

  if (!visible) return null;

  return (
    <Modal visible transparent animationType="none" statusBarTranslucent>
      {/* Backdrop */}
      <AnimatedPressable
        entering={FadeIn.duration(200)}
        exiting={FadeOut.duration(200)}
        style={styles.backdrop}
        onPress={onClose}
      />

      {/* Drawer panel */}
      <Animated.View
        entering={SlideInRight.duration(250).springify().damping(20)}
        exiting={SlideOutRight.duration(200)}
        style={styles.drawer}
      >
        {/* Header */}
        <View style={styles.drawerHeader}>
          {session ? (
            <>
              <View style={styles.avatarCircle}>
                <Text style={styles.avatarText}>
                  {(session.user.email ?? '?').charAt(0).toUpperCase()}
                </Text>
              </View>
              <View style={styles.headerInfo}>
                <Text style={styles.headerEmail} numberOfLines={1}>{session.user.email}</Text>
                <View style={[styles.planBadge, isPremium && styles.planBadgePremium]}>
                  <Text style={[styles.planBadgeText, isPremium && styles.planBadgeTextPremium]}>
                    {isPremium ? 'Premium' : 'Free Plan'}
                  </Text>
                </View>
              </View>
            </>
          ) : (
            <>
              <View style={[styles.avatarCircle, styles.avatarGuest]}>
                <Text style={styles.avatarText}>{'\u{1F464}'}</Text>
              </View>
              <View style={styles.headerInfo}>
                <Text style={styles.headerEmail}>Not signed in</Text>
              </View>
            </>
          )}
          <Pressable onPress={onClose} style={styles.closeBtn}>
            <Text style={styles.closeBtnText}>{'\u{2715}'}</Text>
          </Pressable>
        </View>

        {/* Premium upsell (free users only) */}
        {session && !isPremium && (
          <Pressable
            style={({ pressed }) => [styles.premiumBanner, pressed && { opacity: 0.9 }]}
            onPress={() => handleNav('/settings')}
          >
            <Text style={styles.premiumBannerIcon}>{'\u{2728}'}</Text>
            <View style={styles.premiumBannerInfo}>
              <Text style={styles.premiumBannerTitle}>Upgrade to Premium</Text>
              <Text style={styles.premiumBannerSub}>Unlock all features — $5/mo</Text>
            </View>
            <Text style={styles.premiumBannerArrow}>{'\u{203A}'}</Text>
          </Pressable>
        )}

        {/* Menu items */}
        <View style={styles.menuList}>
          {MENU_ITEMS.map((item) => {
            if (item.key.startsWith('divider')) {
              return <View key={item.key} style={styles.divider} />;
            }

            const menuItem = item as { key: string; icon: string; label: string; route: string; premiumLabel?: string };

            return (
              <Pressable
                key={menuItem.key}
                style={({ pressed }) => [styles.menuItem, pressed && styles.menuItemPressed]}
                onPress={() => handleNav(menuItem.route)}
              >
                <Text style={styles.menuIcon}>{menuItem.icon}</Text>
                <Text style={styles.menuLabel}>{menuItem.label}</Text>
                {menuItem.premiumLabel && isPremium && (
                  <View style={styles.activeBadge}>
                    <Text style={styles.activeBadgeText}>Active</Text>
                  </View>
                )}
                <Text style={styles.menuArrow}>{'\u{203A}'}</Text>
              </Pressable>
            );
          })}
        </View>

        {/* Sign in / Sign out at bottom */}
        <View style={styles.drawerFooter}>
          {session ? (
            <Pressable
              style={({ pressed }) => [styles.signOutRow, pressed && { opacity: 0.8 }]}
              onPress={handleSignOut}
            >
              <Text style={styles.signOutIcon}>{'\u{1F6AA}'}</Text>
              <Text style={styles.signOutText}>Sign Out</Text>
            </Pressable>
          ) : (
            <Pressable
              style={({ pressed }) => [styles.signInRow, pressed && { opacity: 0.9 }]}
              onPress={() => handleNav('/(tabs)/profile')}
            >
              <Text style={styles.signInText}>Sign In</Text>
            </Pressable>
          )}
          <Text style={styles.versionText}>Shrunk v1.0.0</Text>
        </View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
  },

  drawer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    width: 300,
    backgroundColor: '#1c1c1e',
    borderLeftWidth: 1,
    borderLeftColor: '#38383a',
    ...Platform.select({
      web: { boxShadow: '-4px 0 24px rgba(0,0,0,0.4)' },
      default: { shadowColor: '#000', shadowOffset: { width: -4, height: 0 }, shadowOpacity: 0.4, shadowRadius: 24, elevation: 20 },
    }),
  },

  // Header
  drawerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 20,
    paddingTop: Platform.OS === 'ios' ? 60 : 48,
    borderBottomWidth: 1,
    borderBottomColor: '#38383a',
    backgroundColor: '#2c2c2e',
  },
  avatarCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#e53935',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  avatarGuest: { backgroundColor: '#3a3a3c' },
  avatarText: { color: '#fff', fontSize: 18, fontWeight: '800', fontFamily: 'Inter_800ExtraBold' },
  headerInfo: { flex: 1 },
  headerEmail: { fontSize: 14, fontWeight: '600', fontFamily: 'Inter_600SemiBold', color: '#f2f2f7', marginBottom: 4 },
  planBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#3a3a3c',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 8,
  },
  planBadgePremium: {
    backgroundColor: 'rgba(229, 57, 53, 0.15)',
  },
  planBadgeText: { fontSize: 11, fontWeight: '600', fontFamily: 'Inter_600SemiBold', color: '#a1a1a6' },
  planBadgeTextPremium: { color: '#e53935' },
  closeBtn: { padding: 8, marginLeft: 4 },
  closeBtnText: { fontSize: 18, color: '#636366' },

  // Premium banner
  premiumBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    margin: 16,
    marginBottom: 8,
    padding: 14,
    backgroundColor: '#2c2c2e',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(229, 57, 53, 0.2)',
  },
  premiumBannerIcon: { fontSize: 20, marginRight: 10 },
  premiumBannerInfo: { flex: 1 },
  premiumBannerTitle: { fontSize: 14, fontWeight: '700', fontFamily: 'Inter_700Bold', color: '#f2f2f7', marginBottom: 2 },
  premiumBannerSub: { fontSize: 12, color: '#a1a1a6' },
  premiumBannerArrow: { fontSize: 22, color: '#e53935', fontWeight: '300', marginLeft: 8 },

  // Menu items
  menuList: { flex: 1, paddingTop: 8 },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 20,
  },
  menuItemPressed: { backgroundColor: '#2c2c2e' },
  menuIcon: { fontSize: 18, width: 28, textAlign: 'center', marginRight: 14 },
  menuLabel: { fontSize: 16, fontWeight: '500', color: '#f2f2f7', flex: 1 },
  menuArrow: { fontSize: 22, color: '#636366', fontWeight: '300' },
  activeBadge: {
    backgroundColor: 'rgba(76, 175, 80, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    marginRight: 8,
  },
  activeBadgeText: { fontSize: 11, fontWeight: '700', fontFamily: 'Inter_700Bold', color: '#66bb6a' },
  divider: {
    height: 1,
    backgroundColor: '#38383a',
    marginHorizontal: 20,
    marginVertical: 8,
  },

  // Footer
  drawerFooter: {
    borderTopWidth: 1,
    borderTopColor: '#38383a',
    padding: 20,
    paddingBottom: Platform.OS === 'ios' ? 36 : 20,
  },
  signOutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
  },
  signOutIcon: { fontSize: 18, marginRight: 12 },
  signOutText: { fontSize: 16, fontWeight: '600', fontFamily: 'Inter_600SemiBold', color: '#e53935' },
  signInRow: {
    backgroundColor: '#e53935',
    padding: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 8,
  },
  signInText: { color: '#fff', fontWeight: '700', fontFamily: 'Inter_700Bold', fontSize: 16 },
  versionText: { fontSize: 12, color: '#636366', textAlign: 'center', marginTop: 8 },
});
