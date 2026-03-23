import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { Platform, Text, TextInput } from 'react-native';
import { Colors } from '../constants/Theme';

export { ErrorBoundary } from 'expo-router';

export const unstable_settings = {
  initialRouteName: '(tabs)',
};

SplashScreen.preventAutoHideAsync();

// Set Inter as the default font for ALL Text and TextInput components globally.
// Uses defaultProps with a plain style object (not an array) to avoid
// "Failed to set indexed property on CSSStyleDeclaration" on React Native Web.
function setDefaultFont() {
  const defaultStyle = { fontFamily: 'Inter_400Regular' };

  const textProps = (Text as any).defaultProps || {};
  (Text as any).defaultProps = { ...textProps, style: defaultStyle };

  const inputProps = (TextInput as any).defaultProps || {};
  (TextInput as any).defaultProps = { ...inputProps, style: defaultStyle };
}

export default function RootLayout() {
  const [loaded, error] = useFonts({
    SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
    Inter_400Regular: require('@expo-google-fonts/inter/400Regular/Inter_400Regular.ttf'),
    Inter_600SemiBold: require('@expo-google-fonts/inter/600SemiBold/Inter_600SemiBold.ttf'),
    Inter_700Bold: require('@expo-google-fonts/inter/700Bold/Inter_700Bold.ttf'),
    Inter_800ExtraBold: require('@expo-google-fonts/inter/800ExtraBold/Inter_800ExtraBold.ttf'),
  });

  useEffect(() => {
    if (error) throw error;
  }, [error]);

  useEffect(() => {
    if (loaded) {
      setDefaultFont();
      SplashScreen.hideAsync();
    }
  }, [loaded]);

  if (!loaded) return null;

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: Colors.bgElevated },
        headerTitleStyle: { fontWeight: '700', color: Colors.text, fontFamily: 'Inter_700Bold' },
        headerTintColor: Colors.accent,
        headerBackTitleStyle: { fontFamily: 'Inter_400Regular' },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: Colors.bg },
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="product/[id]" options={{ title: 'Product' }} />
      <Stack.Screen name="report/new" options={{ title: 'New Report' }} />
      <Stack.Screen name="post/[id]" options={{ title: 'Post' }} />
      <Stack.Screen name="messages/index" options={{ title: 'Messages' }} />
      <Stack.Screen name="messages/[conversationId]" options={{ title: 'Conversation' }} />
      <Stack.Screen name="store/[name]" options={{ title: 'Store' }} />
      <Stack.Screen name="settings" options={{ title: 'Settings' }} />
      <Stack.Screen name="help" options={{ title: 'Help & FAQ' }} />
      <Stack.Screen name="contact" options={{ title: 'Contact Us' }} />
      <Stack.Screen name="about" options={{ title: 'About' }} />
    </Stack>
  );
}
