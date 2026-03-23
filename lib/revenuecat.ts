import Purchases, { LOG_LEVEL, PurchasesPackage, CustomerInfo } from 'react-native-purchases';
import { Platform } from 'react-native';

// RevenueCat API keys — replace with your actual keys from the RevenueCat dashboard
const REVENUECAT_API_KEY_ANDROID = 'goog_VsJaaIyPlUHcofCzuyNmIKQFhtM';
const REVENUECAT_API_KEY_IOS = 'appc74866a16f';

// The entitlement ID you set up in RevenueCat dashboard
export const PREMIUM_ENTITLEMENT = 'premium';

let isConfigured = false;

export async function configureRevenueCat(userId?: string) {
  if (isConfigured) return;

  const apiKey = Platform.OS === 'ios' ? REVENUECAT_API_KEY_IOS : REVENUECAT_API_KEY_ANDROID;

  if (apiKey.startsWith('YOUR_')) {
    console.warn('[RevenueCat] API key not configured — running in mock mode');
    return;
  }

  try {
    Purchases.setLogLevel(LOG_LEVEL.DEBUG);

    if (userId) {
      await Purchases.configure({ apiKey, appUserID: userId });
    } else {
      await Purchases.configure({ apiKey });
    }

    isConfigured = true;
    console.log('[RevenueCat] Configured successfully');
  } catch (e) {
    console.error('[RevenueCat] Configuration failed:', e);
  }
}

export async function identifyUser(userId: string) {
  if (!isConfigured) return;
  try {
    await Purchases.logIn(userId);
  } catch (e) {
    console.error('[RevenueCat] Login failed:', e);
  }
}

export async function logoutUser() {
  if (!isConfigured) return;
  try {
    await Purchases.logOut();
  } catch (e) {
    console.error('[RevenueCat] Logout failed:', e);
  }
}

export async function checkPremiumStatus(): Promise<boolean> {
  if (!isConfigured) return false;
  try {
    const customerInfo = await Purchases.getCustomerInfo();
    return customerInfo.entitlements.active[PREMIUM_ENTITLEMENT] !== undefined;
  } catch (e) {
    console.error('[RevenueCat] Failed to check premium:', e);
    return false;
  }
}

export async function getOfferings() {
  if (!isConfigured) return null;
  try {
    const offerings = await Purchases.getOfferings();
    return offerings.current;
  } catch (e) {
    console.error('[RevenueCat] Failed to get offerings:', e);
    return null;
  }
}

export async function purchasePackage(pkg: PurchasesPackage): Promise<{ success: boolean; customerInfo?: CustomerInfo; error?: string }> {
  if (!isConfigured) return { success: false, error: 'RevenueCat not configured' };
  try {
    const { customerInfo } = await Purchases.purchasePackage(pkg);
    const isPremium = customerInfo.entitlements.active[PREMIUM_ENTITLEMENT] !== undefined;
    return { success: isPremium, customerInfo };
  } catch (e: any) {
    if (e.userCancelled) {
      return { success: false, error: 'cancelled' };
    }
    console.error('[RevenueCat] Purchase failed:', e);
    return { success: false, error: e.message };
  }
}

export async function restorePurchases(): Promise<boolean> {
  if (!isConfigured) return false;
  try {
    const customerInfo = await Purchases.restorePurchases();
    return customerInfo.entitlements.active[PREMIUM_ENTITLEMENT] !== undefined;
  } catch (e) {
    console.error('[RevenueCat] Restore failed:', e);
    return false;
  }
}
