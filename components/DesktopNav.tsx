import { usePathname, useRouter } from 'expo-router';
import { useState } from 'react';
import { Heart, Search, ShoppingBag, UserRound } from 'lucide-react-native';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { Logo } from '@/components/Logo';
import { useCart } from '@/lib/cart';
import { useFavorites } from '@/lib/favorites-store';
import { useLanguage, type TranslationKey } from '@/lib/i18n';
import { colors, fonts, radius, spacing, typography } from '@/constants/theme';

type NavKey = 'home' | 'shop' | 'cart' | 'account';

const NAV_LINKS: { key: NavKey; href: '/' | '/shop'; labelKey: TranslationKey }[] = [
  { key: 'home', href: '/', labelKey: 'tab_home' },
  { key: 'shop', href: '/shop', labelKey: 'tab_shop' },
];

function activeNavKey(pathname: string): NavKey | null {
  const path = pathname || '/';
  if (path === '/' || path === '/index') return 'home';
  if (path.startsWith('/shop') || path.startsWith('/product')) return 'shop';
  if (path.startsWith('/cart') || path.startsWith('/checkout')) return 'cart';
  if (path.startsWith('/account')) return 'account';
  return null;
}

/**
 * Desktop / landscape top navbar in the style of Cream's DesktopHeader:
 * brand + text links on the left, a centered pill search box, then cart,
 * account and the shared language switcher on the right.
 */
export function DesktopNav() {
  const router = useRouter();
  const pathname = usePathname();
  const { t } = useLanguage();
  const { itemCount } = useCart();
  const { count: favoriteCount } = useFavorites();
  const [navQuery, setNavQuery] = useState('');
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const active = activeNavKey(pathname);
  const showWordmark = width >= 1100;
  const cartBadge = itemCount > 99 ? '99+' : String(itemCount);

  return (
    <View testID="desktop-nav" style={[styles.bar, { paddingTop: insets.top }]}>
      <View style={styles.inner}>
        <View style={styles.left}>
          <Pressable
            accessibilityRole="link"
            accessibilityLabel="Daiso Mall home"
            testID="desktop-nav-brand"
            onPress={() => router.navigate('/')}
            style={({ pressed }: { pressed: boolean }) => [styles.brand, pressed && styles.pressed]}>
            <Logo height={32} />
            {showWordmark ? (
              <Text style={styles.wordmark} numberOfLines={1}>
                MONGOLIA
              </Text>
            ) : null}
          </Pressable>
          <View style={styles.links}>
            {NAV_LINKS.map((item) => {
              const selected = active === item.key;
              return (
                <Pressable
                  key={item.key}
                  accessibilityRole="link"
                  accessibilityLabel={t(item.labelKey)}
                  accessibilityState={{ selected }}
                  testID={`desktop-nav-${item.key}`}
                  onPress={() => router.navigate(item.href)}
                  style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
                    styles.navLink,
                    hovered && styles.hovered,
                    pressed && styles.pressed,
                  ]}>
                  <Text style={[styles.navLinkText, selected && styles.navLinkTextActive]} numberOfLines={1}>
                    {t(item.labelKey)}
                  </Text>
                  {selected ? <View style={styles.activeBar} /> : null}
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.center}>
          {/* DAISO-REWRITE-09: a real search input (no separate search page).
              Submitting lands on the shop page with ?q=, where the in-shop
              search section filters the catalogue. */}
          <View style={styles.searchBox}>
            <Search size={18} color={colors.neutral500} strokeWidth={2} />
            <TextInput
              accessibilityRole="search"
              accessibilityLabel={t('search_title')}
              testID="desktop-nav-search"
              value={navQuery}
              onChangeText={setNavQuery}
              onSubmitEditing={() => {
                const query = navQuery.trim();
                router.push(query.length > 0 ? `/shop?q=${encodeURIComponent(query)}` : '/shop');
              }}
              placeholder={t('search_placeholder')}
              placeholderTextColor={colors.neutral500}
              returnKeyType="search"
              style={styles.searchInput}
            />
          </View>
        </View>

        <View style={styles.right}>
          {/* DAISO-REWRITE-08: favorites link with live count badge. */}
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={
              favoriteCount > 0 ? `${t('favorites_title')} (${favoriteCount})` : t('favorites_title')
            }
            testID="desktop-nav-favorites"
            onPress={() => router.push('/favorites')}
            style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
              styles.iconLink,
              hovered && styles.hovered,
              pressed && styles.pressed,
            ]}>
            <View style={styles.iconWrap}>
              <Heart size={21} color={colors.neutral900} strokeWidth={2} />
              {favoriteCount > 0 ? (
                <View style={styles.badge} testID="desktop-nav-favorites-count">
                  <Text style={styles.badgeText}>{favoriteCount > 99 ? '99+' : String(favoriteCount)}</Text>
                </View>
              ) : null}
            </View>
            <Text style={styles.iconLabel} numberOfLines={1}>
              {t('favorites_title')}
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="link"
            accessibilityLabel={itemCount > 0 ? `${t('tab_cart')} (${itemCount})` : t('tab_cart')}
            accessibilityState={{ selected: active === 'cart' }}
            testID="desktop-nav-cart"
            onPress={() => router.navigate('/cart')}
            style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
              styles.iconLink,
              hovered && styles.hovered,
              pressed && styles.pressed,
            ]}>
            <View style={styles.iconWrap}>
              <ShoppingBag size={21} color={active === 'cart' ? colors.primary : colors.neutral900} strokeWidth={2} />
              {itemCount > 0 ? (
                <View style={styles.badge} testID="desktop-nav-cart-count">
                  <Text style={styles.badgeText}>{cartBadge}</Text>
                </View>
              ) : null}
            </View>
            <Text style={[styles.iconLabel, active === 'cart' && styles.iconLabelActive]} numberOfLines={1}>
              {t('tab_cart')}
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="link"
            accessibilityLabel={t('tab_account')}
            accessibilityState={{ selected: active === 'account' }}
            testID="desktop-nav-account"
            onPress={() => router.navigate('/account')}
            style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
              styles.iconLink,
              hovered && styles.hovered,
              pressed && styles.pressed,
            ]}>
            <UserRound size={21} color={active === 'account' ? colors.primary : colors.neutral900} strokeWidth={2} />
            <Text style={[styles.iconLabel, active === 'account' && styles.iconLabelActive]} numberOfLines={1}>
              {t('tab_account')}
            </Text>
          </Pressable>

          <View style={styles.divider} />
          <View style={styles.language} testID="desktop-nav-language">
            <LanguageSwitcher />
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    backgroundColor: colors.background,
    borderBottomWidth: 1,
    borderBottomColor: colors.neutral200,
    zIndex: 10,
  },
  inner: {
    height: 64,
    width: '100%',
    maxWidth: 1280,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flexShrink: 0,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: spacing.xs,
    paddingRight: 2,
  },
  wordmark: {
    fontFamily: fonts.extrabold,
    fontSize: 14,
    lineHeight: 18,
    letterSpacing: 1.6,
    color: colors.neutral900,
  },
  links: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  navLink: {
    position: 'relative',
    paddingVertical: 10,
    paddingHorizontal: spacing.xs,
    borderRadius: radius.sm,
  },
  navLinkText: {
    fontFamily: fonts.medium,
    fontSize: 14,
    lineHeight: 20,
    color: colors.neutral500,
  },
  navLinkTextActive: {
    fontFamily: fonts.bold,
    color: colors.neutral900,
  },
  activeBar: {
    position: 'absolute',
    left: spacing.xs,
    right: spacing.xs,
    bottom: 2,
    height: 2,
    borderRadius: 1,
    backgroundColor: colors.primary,
  },
  center: {
    flex: 1,
    minWidth: 150,
    alignItems: 'center',
  },
  searchBox: {
    width: '100%',
    maxWidth: 440,
    height: 42,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.neutral200,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 0,
    ...typography.caption,
    color: colors.neutral900,
  },
  searchBoxHovered: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryTint,
  },
  searchText: {
    flex: 1,
    ...typography.bodySmall,
    color: colors.neutral500,
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flexShrink: 0,
  },
  iconLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: spacing.xs,
    paddingHorizontal: 6,
    borderRadius: radius.sm,
  },
  iconWrap: {
    position: 'relative',
  },
  iconLabel: {
    fontFamily: fonts.medium,
    fontSize: 13,
    lineHeight: 18,
    color: colors.neutral500,
  },
  iconLabelActive: {
    fontFamily: fonts.bold,
    color: colors.neutral900,
  },
  badge: {
    position: 'absolute',
    top: -8,
    right: -11,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 4,
    backgroundColor: colors.primary,
    borderWidth: 2,
    borderColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    fontFamily: fonts.bold,
    fontSize: 10,
    lineHeight: 12,
    color: colors.white,
  },
  divider: {
    width: 1,
    height: 24,
    backgroundColor: colors.neutral200,
  },
  language: {
    width: 160,
  },
  hovered: {
    backgroundColor: colors.neutral100,
  },
  pressed: {
    opacity: 0.85,
  },
});
