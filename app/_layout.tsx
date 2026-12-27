import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
  Manrope_800ExtraBold,
} from '@expo-google-fonts/manrope';
import { useFrameworkReady } from '@/hooks/useFrameworkReady';
import { LayoutHeader } from '@/components/LayoutHeader';
import { GlobalTopBarProvider } from '@/components/ScreenHeader';
import { AuthProvider } from '@/lib/auth';
import { CartProvider } from '@/lib/cart';
import { FavoritesProvider } from '@/lib/favorites-store';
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
            <FavoritesProvider>
              <CartProvider>
              <View style={styles.root}>
                {/* One fixed header for every route: mobile TopBar below the
                    breakpoint, Cream-style desktop navbar from 1024px. It sits
                    above the navigator in normal flow, so screens scroll below
                    it and never underneath it. */}
                <LayoutHeader />
                {/* In-page <TopBar /> calls render null inside this provider. */}
                <GlobalTopBarProvider>
                  <View style={styles.navigator} testID="app-navigator">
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
                      <Stack.Screen name="support" />
                      <Stack.Screen name="login" />
                      <Stack.Screen name="signup" />
                      <Stack.Screen name="forgot-password" />
                      <Stack.Screen name="complete-profile" />
                      <Stack.Screen name="edit-profile" />
                      <Stack.Screen name="my-orders" />
                      <Stack.Screen name="favorites" />
                      <Stack.Screen name="legal/[doc]" />
                      <Stack.Screen name="admin" />
                      <Stack.Screen name="+not-found" />
                    </Stack>
                  </View>
                </GlobalTopBarProvider>
                <StatusBar style="dark" />
              </View>
              </CartProvider>
            </FavoritesProvider>
          </AuthProvider>
        </CatalogProvider>
      </LanguageProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  navigator: {
    flex: 1,
    // Lets the navigator shrink inside the flex column on web so each screen's
    // ScrollView (not the window) scrolls underneath the fixed header.
    minHeight: 0,
  },
});
