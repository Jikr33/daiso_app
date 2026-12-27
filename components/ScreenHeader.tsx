import { createContext, useContext, type ReactNode } from 'react';
import { useRouter } from 'expo-router';
import { Heart, Search } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { Logo } from '@/components/Logo';
import { useFavorites } from '@/lib/favorites-store';
import { useLanguage } from '@/lib/i18n';
import { colors, spacing, typography } from '@/constants/theme';

/**
 * True while the root layout renders the fixed global header (mobile TopBar
 * or desktop navbar) above the navigator. In-page `<TopBar />` calls then
 * render nothing so screens never duplicate the header.
 */
const GlobalTopBarContext = createContext(false);

export function GlobalTopBarProvider({ children }: { children: ReactNode }) {
  return <GlobalTopBarContext.Provider value={true}>{children}</GlobalTopBarContext.Provider>;
}

/** Mobile fixed top bar: brand, search and language switcher under the status bar. */
export function TopBar() {
  const suppliedGlobally = useContext(GlobalTopBarContext);
  if (suppliedGlobally) return null;
  return <TopBarContent />;
}

function TopBarContent() {
  const router = useRouter();
  const { t } = useLanguage();
  const { count: favoriteCount } = useFavorites();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const compact = width < 400;

  return (
    <View testID="mobile-top-bar" style={[styles.bar, { paddingTop: insets.top }]}>
      <View style={styles.barRow}>
        <Pressable
          accessibilityRole="link"
          accessibilityLabel="Daiso Mall home"
          testID="mobile-top-bar-brand"
          onPress={() => router.navigate('/')}
          style={({ pressed }: { pressed: boolean }) => [styles.brand, pressed && styles.pressed]}>
          <Logo height={compact ? 28 : 30} />
        </Pressable>
        <View style={styles.actions}>
          {/* DAISO-REWRITE-08: favorites link with live count badge. */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              favoriteCount > 0 ? `${t('favorites_title')} (${favoriteCount})` : t('favorites_title')
            }
            testID="mobile-top-bar-favorites"
            onPress={() => router.push('/favorites')}
            style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
              styles.iconButton,
              hovered && styles.iconButtonHovered,
              pressed && styles.pressed,
            ]}>
            <View>
              <Heart size={compact ? 20 : 22} color={colors.neutral900} strokeWidth={2} />
              {favoriteCount > 0 ? (
                <View style={styles.heartBadge} testID="mobile-top-bar-favorites-count">
                  <Text style={styles.heartBadgeText}>
                    {favoriteCount > 9 ? '9+' : String(favoriteCount)}
                  </Text>
                </View>
              ) : null}
            </View>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('search_title')}
            testID="mobile-top-bar-search"
            onPress={() => router.push('/shop')}
            style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
              styles.iconButton,
              hovered && styles.iconButtonHovered,
              pressed && styles.pressed,
            ]}>
            <Search size={compact ? 20 : 22} color={colors.neutral900} strokeWidth={2} />
          </Pressable>
          <View style={[styles.toggle, compact && styles.toggleCompact]} testID="mobile-top-bar-language">
            <LanguageSwitcher />
          </View>
        </View>
      </View>
    </View>
  );
}

export function ScreenTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  const { width } = useWindowDimensions();
  const compact = width < 400;

  return (
    <View style={styles.titleWrap}>
      <Text style={[styles.title, compact && styles.titleCompact]}>{title}</Text>
      {subtitle ? <Text style={[styles.subtitle, compact && styles.subtitleCompact]}>{subtitle}</Text> : null}
    </View>
  );
}

export function BackLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.back}>
      <Text style={styles.backText}>{'‹ ' + label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    backgroundColor: colors.background,
    borderBottomWidth: 1,
    borderBottomColor: colors.neutral200,
    zIndex: 10,
  },
  barRow: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.sm,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  toggle: {
    width: 150,
  },
  toggleCompact: {
    width: 138,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.neutral200,
  },
  iconButtonHovered: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryTint,
  },
  heartBadge: {
    position: 'absolute',
    top: -4,
    right: -6,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accent,
  },
  heartBadgeText: {
    fontSize: 10,
    lineHeight: 12,
    fontWeight: '700',
    color: colors.white,
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.97 }],
  },
  titleWrap: {
    gap: 4,
  },
  title: {
    ...typography.title,
    color: colors.neutral900,
  },
  titleCompact: {
    fontSize: 24,
    lineHeight: 30,
  },
  subtitle: {
    ...typography.body,
    color: colors.neutral500,
  },
  subtitleCompact: {
    fontSize: 14,
    lineHeight: 20,
  },
  back: {
    alignSelf: 'flex-start',
    paddingVertical: spacing.xs,
  },
  backText: {
    ...typography.label,
    color: colors.neutral700,
  },
});
