import { useEffect, useState } from 'react';
import { useAuth } from './useAuth';
import { checkPremiumStatus, configureRevenueCat, identifyUser } from '../lib/revenuecat';

export function usePremium() {
  const { profile, session, loading: authLoading } = useAuth();
  const [rcPremium, setRcPremium] = useState(false);
  const [rcLoading, setRcLoading] = useState(true);

  // Initialize RevenueCat and check premium status
  useEffect(() => {
    async function init() {
      try {
        await configureRevenueCat(session?.user?.id);

        if (session?.user?.id) {
          await identifyUser(session.user.id);
        }

        const isPremiumRC = await checkPremiumStatus();
        setRcPremium(isPremiumRC);
      } catch (e) {
        console.error('[usePremium] RC init error:', e);
      } finally {
        setRcLoading(false);
      }
    }

    init();
  }, [session?.user?.id]);

  // Premium if EITHER Supabase profile says so OR RevenueCat entitlement is active
  const supabasePremium =
    !!profile?.is_premium &&
    (!profile.premium_expires_at || new Date(profile.premium_expires_at) > new Date());

  const isPremium = supabasePremium || rcPremium;
  const loading = authLoading || rcLoading;

  return { isPremium, loading, refreshPremium: async () => {
    const status = await checkPremiumStatus();
    setRcPremium(status);
    return status;
  }};
}
