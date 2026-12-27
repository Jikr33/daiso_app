import { useMemo } from 'react';
import { useRouter } from 'expo-router';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import {
  Armchair,
  BadgeCheck,
  Blocks,
  ChevronRight,
  CookingPot,
  LifeBuoy,
  PencilRuler,
  Search,
  Sparkles,
  Store,
  Truck,
  Wallet,
} from 'lucide-react-native';
import { Card } from '@/components/Card';
import { ErrorState } from '@/components/ErrorState';
import { PrimaryButton } from '@/components/PrimaryButton';
import { ProductGrid } from '@/components/ProductGrid';
import { ProductImage } from '@/components/ProductImage';
import { TopBar } from '@/components/ScreenHeader';
import { useCatalog } from '@/lib/products-store';
import { CATEGORY_CODES, categoryLabel, priceMnt } from '@/lib/catalog';
import { useLanguage } from '@/lib/i18n';
import { formatMnt } from '@/lib/format';
import { colors, radius, spacing, typography } from '@/constants/theme';
import type { Product } from '@/lib/types';

const CATEGORY_ICONS: Record<string, { icon: typeof CookingPot; tint: string }> = {
  A: { icon: CookingPot, tint: '#FDECEC' },
  B: { icon: Blocks, tint: '#FEF4E1' },
  C: { icon: PencilRuler, tint: '#E8F0FE' },
  D: { icon: Sparkles, tint: '#F3E8FD' },
  E: { icon: Armchair, tint: '#E7F6EC' },
  F: { icon: CookingPot, tint: '#FFF3E0' },
  G: { icon: Sparkles, tint: '#E0F7FA' },
  H: { icon: Armchair, tint: '#F1E8E4' },
  I: { icon: CookingPot, tint: '#FFF8E1' },
  NEW: { icon: Sparkles, tint: '#FFE4E6' },
};

const DEFAULT_CATEGORY_ICON = { icon: Blocks, tint: '#F5F5F4' };

const TRUST = [
  { icon: BadgeCheck, key: 'home_value_quality' },
  { icon: Truck, key: 'home_value_delivery' },
  { icon: Store, key: 'home_value_pickup' },
  { icon: Wallet, key: 'home_value_price' },
] as const;

export default function HomeScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { t, language } = useLanguage();
  const { products, status, rate, rateStatus, refreshing, refresh } = useCatalog();

  const featured = useMemo(() => products.slice(0, 8), [products]);
  const newArrivals = useMemo(() => products.slice(0, 8), [products]);
  const refreshIds = useMemo(() => featured.map((product) => product.product_id), [featured]);
  const hero = products[0];
  const heroIsFeatured = false;

  const priceText = (product: Product) =>
    rateStatus === 'ready'
      ? formatMnt(priceMnt(product, rate ?? 0))
      : rateStatus === 'loading'
        ? t('price_loading')
        : t('price_unavailable');

  const compact = width < 400;
  const gutter = clamp(width * 0.05, 16, 32);
  const railCardWidth = clamp((width - gutter * 2) * 0.38, compact ? 132 : 156, 230);

  const openProduct = (product: Product) => router.push(`/product/${product.product_id}`);
  const openCategory = (category: string) => router.push(`/shop?category=${category}`);

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => refresh(refreshIds)} />} >
      <TopBar />

      <View style={[styles.page, { paddingHorizontal: gutter }]}>
        {hero ? (
          <View style={[styles.hero, { minHeight: clamp(width * 0.55, 250, 380) }]}>
            <View style={styles.heroImage}>
              <ProductImage category={hero.categoryLargeCd} imageUrl={hero.image} />
            </View>
            <View style={styles.heroOverlay} />
            <View style={styles.heroText}>
              {heroIsFeatured ? (
                <View style={styles.heroBadge}>
                  <Text style={styles.heroBadgeText}>{t('home_featured')}</Text>
                </View>
              ) : (
                <Text style={styles.heroEyebrow}>{t('home_eyebrow')}</Text>
              )}
              <Text style={[styles.heroTitle, compact && styles.heroTitleCompact]} numberOfLines={2}>
                {hero.name}
              </Text>
              <Text style={styles.heroPrice}>
                {`${priceText(hero)} · ${t('home_fair_price')}`}
              </Text>
              <View style={styles.heroActions}>
                <View style={styles.heroCta}>
                  <PrimaryButton label={t('home_view_product')} onPress={() => openProduct(hero)} variant="outline" />
                </View>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => router.push('/shop')}
                  style={({ pressed }: { pressed: boolean }) => [styles.heroGhost, pressed && styles.pressed]}>
                  <Text style={styles.heroGhostText}>{t('home_shop_now')}</Text>
                </Pressable>
              </View>
            </View>
          </View>
        ) : (
          <View style={[styles.hero, styles.heroStatic, { minHeight: clamp(width * 0.5, 230, 320) }]}>
            <View style={styles.heroText}>
              <Text style={styles.heroEyebrow}>{t('home_eyebrow')}</Text>
              <Text style={[styles.heroTitle, compact && styles.heroTitleCompact]}>{t('home_title')}</Text>
              <Text style={styles.heroSubtitle}>{t('home_subtitle')}</Text>
              <View style={styles.heroActions}>
                <View style={styles.heroCta}>
                  <PrimaryButton label={t('home_shop_now')} onPress={() => router.push('/shop')} variant="outline" />
                </View>
              </View>
            </View>
          </View>
        )}

        <Pressable
          accessibilityRole="search"
          accessibilityLabel={t('search_title')}
          // DAISO-REWRITE-09: search happens in the shop page now.
          onPress={() => router.push('/shop')}
          style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
            styles.searchBar,
            hovered && styles.searchBarHovered,
            pressed && styles.pressed,
          ]}>
          <Search size={20} color={colors.neutral500} strokeWidth={2} />
          <Text style={styles.searchText} numberOfLines={1}>
            {t('home_search_placeholder')}
          </Text>
          <ChevronRight size={18} color={colors.neutral400} strokeWidth={2} />
        </Pressable>

        <Text accessibilityRole="button" style={styles.refreshText} onPress={() => refresh(refreshIds)}>
          {t('refresh')}
        </Text>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('home_categories')}</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.categoryRow}>
            {CATEGORY_CODES.map((code) => {
              const meta = CATEGORY_ICONS[code] ?? DEFAULT_CATEGORY_ICON;
              return (
                <Pressable
                  key={code}
                  accessibilityRole="button"
                  onPress={() => openCategory(code)}
                  style={({ pressed }: { pressed: boolean }) => [styles.category, pressed && styles.pressed]}>
                  <View style={[styles.categoryIcon, { backgroundColor: meta.tint }]}>
                    <meta.icon size={22} color={colors.neutral900} strokeWidth={2} />
                  </View>
                  <Text style={styles.categoryLabel} numberOfLines={1}>
                    {categoryLabel(code, language)}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </View>

      {featured.length > 0 ? (
        <View style={styles.railSection}>
          <View style={[styles.sectionHeader, { paddingHorizontal: gutter }]}>
            <Text style={styles.sectionTitle}>{t('home_featured')}</Text>
            <Pressable accessibilityRole="button" onPress={() => router.push('/shop')}>
              <Text style={styles.link}>{t('view_all')}</Text>
            </Pressable>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={[styles.rail, { paddingHorizontal: gutter }]}>
            {featured.map((product) => (
              <Pressable
                key={product.product_id}
                accessibilityRole="button"
                onPress={() => openProduct(product)}
                style={({ pressed }: { pressed: boolean }) => [{ width: railCardWidth }, pressed && styles.pressed]}>
                <Card padded={false} style={styles.railCard}>
                  <View style={styles.railImage}>
                    <ProductImage category={product.categoryLargeCd} imageUrl={product.image} compact />
                  </View>
                  <View style={styles.railBody}>
                    <Text style={styles.railName} numberOfLines={2}>
                      {product.name}
                    </Text>
                    <Text style={styles.railPrice}>{priceText(product)}</Text>
                  </View>
                </Card>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      ) : null}

      <View style={[styles.page, { paddingHorizontal: gutter }]}>
        <View style={styles.sectionHeader}>
          <View style={styles.sectionHeading}>
            <Text style={styles.sectionTitle}>{t('home_new_arrivals')}</Text>
            <Text style={styles.sectionBody}>{t('home_new_arrivals_body')}</Text>
          </View>
          <Pressable accessibilityRole="button" onPress={() => router.push('/shop')}>
            <Text style={styles.link}>{t('view_all')}</Text>
          </Pressable>
        </View>

        {status === 'loading' && products.length === 0 ? (
          <ActivityIndicator color={colors.primary} style={styles.loader} />
        ) : status === 'error' && products.length === 0 ? (
          <ErrorState message={t('load_error')} onRetry={() => refresh(refreshIds)} />
        ) : (
          <ProductGrid products={newArrivals.slice(0, 4)} onPressProduct={openProduct} />
        )}

        <Card tone="muted" style={styles.trustCard}>
          <Text style={styles.trustTitle}>{t('home_trust_title')}</Text>
          <View style={styles.trustGrid}>
            {TRUST.map((item) => (
              <View key={item.key} style={styles.trustItem}>
                <item.icon size={18} color={colors.primary} strokeWidth={2} />
                <Text style={styles.trustText}>{t(item.key)}</Text>
              </View>
            ))}
          </View>
        </Card>

        <Card tone="tint" style={styles.helpCard}>
          <View style={styles.helpHeader}>
            <View style={styles.helpIcon}>
              <LifeBuoy size={20} color={colors.primary} strokeWidth={2} />
            </View>
            <Text style={styles.helpTitle}>{t('home_help_title')}</Text>
          </View>
          <Text style={styles.helpBody}>{t('home_help_body')}</Text>
          <View style={styles.helpActions}>
            <View style={styles.helpAction}>
              <PrimaryButton label={t('home_help_track')} onPress={() => router.push('/track')} />
            </View>
            <View style={styles.helpAction}>
              <PrimaryButton label={t('home_help_support')} onPress={() => router.push('/support')} variant="outline" />
            </View>
          </View>
        </Card>
      </View>
    </ScrollView>
  );
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    paddingBottom: spacing.xl,
    maxWidth: 1200,
    width: '100%',
    alignSelf: 'center',
    gap: spacing.md,
  },
  page: {
    gap: spacing.sm,
  },
  hero: {
    borderRadius: radius.lg,
    overflow: 'hidden',
    justifyContent: 'flex-end',
    backgroundColor: colors.neutral900,
  },
  heroStatic: {
    backgroundColor: colors.secondary,
  },
  heroImage: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  heroOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(28, 25, 23, 0.58)',
  },
  heroText: {
    padding: spacing.md,
    gap: spacing.xs,
  },
  heroEyebrow: {
    ...typography.eyebrow,
    color: colors.accent,
  },
  heroBadge: {
    alignSelf: 'flex-start',
    backgroundColor: colors.accent,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.xs + 4,
    paddingVertical: 4,
  },
  heroBadgeText: {
    ...typography.eyebrow,
    color: colors.neutral900,
  },
  heroTitle: {
    ...typography.hero,
    color: colors.white,
  },
  heroTitleCompact: {
    fontSize: 27,
    lineHeight: 33,
  },
  heroPrice: {
    ...typography.bodyStrong,
    color: colors.white,
  },
  heroSubtitle: {
    ...typography.body,
    color: colors.neutral200,
    maxWidth: 520,
  },
  heroActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  heroCta: {
    minWidth: 170,
  },
  heroGhost: {
    minHeight: 52,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.7)',
  },
  heroGhostText: {
    ...typography.bodyStrong,
    color: colors.white,
  },
  pressed: {
    opacity: 0.85,
  },
  refreshText: {
    ...typography.label,
    color: colors.primary,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.white,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.neutral200,
    paddingHorizontal: spacing.sm,
    minHeight: 52,
  },
  searchBarHovered: {
    borderColor: colors.primary,
  },
  searchText: {
    ...typography.body,
    flex: 1,
    color: colors.neutral500,
  },
  section: {
    gap: spacing.sm,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    gap: spacing.sm,
  },
  sectionHeading: {
    flex: 1,
    gap: 2,
  },
  sectionTitle: {
    ...typography.heading,
    color: colors.neutral900,
  },
  sectionBody: {
    ...typography.bodySmall,
    color: colors.neutral500,
  },
  link: {
    ...typography.label,
    color: colors.primary,
  },
  categoryRow: {
    gap: spacing.sm,
    paddingVertical: 2,
  },
  category: {
    alignItems: 'center',
    gap: 6,
    width: 76,
  },
  categoryIcon: {
    width: 60,
    height: 60,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryLabel: {
    ...typography.caption,
    color: colors.neutral900,
    textAlign: 'center',
  },
  railSection: {
    gap: spacing.sm,
  },
  rail: {
    gap: spacing.sm,
    paddingVertical: 2,
  },
  railCard: {
    overflow: 'hidden',
  },
  railImage: {
    width: '100%',
    aspectRatio: 1,
    backgroundColor: colors.neutral100,
  },
  railBody: {
    padding: spacing.xs + 4,
    gap: 4,
  },
  railName: {
    ...typography.bodyStrong,
    fontFamily: typography.label.fontFamily,
    fontSize: 14,
    lineHeight: 18,
    minHeight: 36,
    color: colors.neutral900,
  },
  railPrice: {
    ...typography.price,
    color: colors.primary,
  },
  loader: {
    paddingVertical: spacing.lg,
  },
  trustCard: {
    marginTop: spacing.xs,
    gap: spacing.sm,
  },
  trustTitle: {
    ...typography.subheading,
    color: colors.neutral900,
  },
  trustGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  trustItem: {
    flexGrow: 1,
    flexBasis: 140,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  trustText: {
    ...typography.label,
    flexShrink: 1,
    color: colors.neutral700,
  },
  helpCard: {
    gap: spacing.sm,
  },
  helpHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  helpIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  helpTitle: {
    ...typography.subheading,
    flex: 1,
    color: colors.neutral900,
  },
  helpBody: {
    ...typography.body,
    color: colors.neutral700,
  },
  helpActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  helpAction: {
    flexGrow: 1,
    flexBasis: 160,
  },
});
