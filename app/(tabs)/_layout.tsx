import { Tabs, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { Home, LayoutGrid, ShoppingBag, UserRound } from 'lucide-react-native';
import { useIsDesktopLayout } from '@/components/LayoutHeader';
import { useAuth } from '@/lib/auth';
import { useCart } from '@/lib/cart';
import { useLanguage } from '@/lib/i18n';
import { colors, fonts } from '@/constants/theme';

export default function TabLayout() {
  const { t } = useLanguage();
  const { itemCount } = useCart();
  const router = useRouter();
  const { profile, loading } = useAuth();
  const isDesktop = useIsDesktopLayout();

  // Google sign-in can return without a phone number; the profile screen
  // fills it in. This makes app/complete-profile.tsx reachable.
  useEffect(() => {
    if (!loading && profile && !profile.phone) {
      router.replace('/complete-profile');
    }
  }, [loading, profile, router]);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.neutral500,
        tabBarStyle: {
          backgroundColor: colors.white,
          borderTopColor: colors.neutral200,
        },
        tabBarLabelStyle: {
          fontFamily: fonts.semibold,
          fontSize: 12,
        },
      }}
      // From 1024px the top navbar carries Home, Shop, Cart and Account, so
      // the bottom tab bar is hidden and the content fills the width.
      tabBar={isDesktop ? () => null : undefined}>
      <Tabs.Screen
        name="index"
        options={{
          title: t('tab_home'),
          tabBarIcon: ({ color, size }) => <Home color={color} size={size} strokeWidth={2} />,
        }}
      />
      <Tabs.Screen
        name="shop"
        options={{
          title: t('tab_shop'),
          tabBarIcon: ({ color, size }) => <LayoutGrid color={color} size={size} strokeWidth={2} />,
        }}
      />
      <Tabs.Screen
        name="cart"
        options={{
          title: t('tab_cart'),
          tabBarBadge: itemCount > 0 ? itemCount : undefined,
          tabBarBadgeStyle: { backgroundColor: colors.accent, color: colors.neutral900, fontFamily: fonts.bold },
          tabBarIcon: ({ color, size }) => <ShoppingBag color={color} size={size} strokeWidth={2} />,
        }}
      />
      <Tabs.Screen
        name="account"
        options={{
          title: t('tab_account'),
          tabBarIcon: ({ color, size }) => <UserRound color={color} size={size} strokeWidth={2} />,
        }}
      />
    </Tabs>
  );
}
