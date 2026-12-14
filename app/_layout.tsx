import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
  Manrope_800ExtraBold,
} from '@expo-google-fonts/manrope';
import { useFrameworkReady } from '@/hooks/useFrameworkReady';
import { AuthProvider } from '@/lib/auth';
import { CartProvider } from '@/lib/cart';
import { CatalogProvider } from '@/lib/products-store';
import { LanguageProvider } from '@/lib/i18n';
import { colors } from '@/constants/theme';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  useFrameworkReady();

  const [fontsLoaded, fontError] = useFonts({
    'Manrope-Regular': Manrope_400Regular,
    'Manrope-Medium': Manrope_500Medium,
    'Manrope-SemiBold': Manrope_600SemiBold,
    'Manrope-Bold': Manrope_700Bold,
    'Manrope-ExtraBold': Manrope_800ExtraBold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <SafeAreaProvider>
      <LanguageProvider>
        <CatalogProvider>
          <AuthProvider>
            <CartProvider>
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: colors.background },
              }}>
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="product/[id]" />
              <Stack.Screen name="checkout" />
              <Stack.Screen name="payment/[orderNumber]" />
              <Stack.Screen name="order/[orderNumber]" />
              <Stack.Screen name="track" />
              <Stack.Screen name="search" />
              <Stack.Screen name="support" />
              <Stack.Screen name="login" />
              <Stack.Screen name="signup" />
              <Stack.Screen name="forgot-password" />
              <Stack.Screen name="complete-profile" />
              <Stack.Screen name="edit-profile" />
              <Stack.Screen name="my-orders" />
              <Stack.Screen name="legal/[doc]" />
              <Stack.Screen name="admin" />
              <Stack.Screen name="+not-found" />
            </Stack>
            <StatusBar style="dark" />
          </CartProvider>
        </AuthProvider>
        </CatalogProvider>
      </LanguageProvider>
    </SafeAreaProvider>
  );
}
