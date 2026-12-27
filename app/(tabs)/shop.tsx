import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { CategoryChips, type CategoryFilter } from '@/components/CategoryChips';
import { ErrorState } from '@/components/ErrorState';
import { PrimaryButton } from '@/components/PrimaryButton';
import { ProductGrid } from '@/components/ProductGrid';
import { ScreenTitle, TopBar } from '@/components/ScreenHeader';
import { CATEGORY_CODES, PAGE_SIZE } from '@/lib/catalog';
import { SearchCoordinator, SEARCH_SERVER_LIMIT, matchesQuery } from '@/lib/search';
import { useCatalog } from '@/lib/products-store';
import { useLanguage } from '@/lib/i18n';
import { colors, radius, spacing, typography } from '@/constants/theme';
import type { Product } from '@/lib/types';

function isCategoryCode(value: string | undefined): value is string {
  return !!value && (CATEGORY_CODES as readonly string[]).includes(value);
}

type SortOption = 'default' | 'new' | 'price_asc' | 'price_desc';

const SORT_OPTIONS: SortOption[] = ['default', 'new', 'price_asc', 'price_desc'];

const SORT_KEY: Record<SortOption, 'sort_default' | 'sort_new' | 'sort_price_asc' | 'sort_price_desc'> = {
  default: 'sort_default',
  new: 'sort_new',
  price_asc: 'sort_price_asc',
  price_desc: 'sort_price_desc',
};

export default function ShopScreen() {
  const router = useRouter();
  const { t } = useLanguage();
  const params = useLocalSearchParams<{ category?: string; q?: string }>();
  const [selected, setSelected] = useState<CategoryFilter>(
    isCategoryCode(params.category) ? params.category : 'all',
  );
  const [sort, setSort] = useState<SortOption>('default');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [serverRows, setServerRows] = useState<Product[]>([]);
  const { products, status, refreshing, refresh, queryServer, coverageComplete } = useCatalog();

  // DAISO-REWRITE-09: search lives INSIDE the shop page. `searchInput` mirrors
  // the field on every keystroke; `searchQuery` (debounced 300ms via
  // SearchCoordinator) drives filtering. The desktop navbar input lands here
  // through the ?q= route param.
  const [searchInput, setSearchInput] = useState(typeof params.q === 'string' ? params.q : '');
  const [searchQuery, setSearchQuery] = useState(typeof params.q === 'string' ? params.q : '');
  const queryCoordinatorRef = useRef<SearchCoordinator<string> | null>(null);
  const serverSearchRef = useRef<SearchCoordinator<Product> | null>(null);

  useEffect(() => {
    if (isCategoryCode(params.category)) setSelected(params.category);
  }, [params.category]);

  // Desktop navbar submits ?q=: mirror it into the input and query states.
  useEffect(() => {
    const routeQuery = typeof params.q === 'string' ? params.q : '';
    setSearchInput(routeQuery);
    setSearchQuery(routeQuery);
  }, [params.q]);

  useEffect(() => {
    const coordinator = new SearchCoordinator<string>({
      run: (value) => Promise.resolve([value]),
      onResult: (value) => setSearchQuery(value),
    });
    queryCoordinatorRef.current = coordinator;
    const serverCoordinator = new SearchCoordinator<Product>({
      delayMs: 0,
      run: (value) => queryServer({ search: value }),
      onResult: (value, rows) => {
        setServerRows(rows.slice(0, SEARCH_SERVER_LIMIT));
        setSearchQuery(value);
      },
    });
    serverSearchRef.current = serverCoordinator;
    return () => {
      coordinator.cancel();
      serverCoordinator.cancel();
    };
  }, [queryServer]);

  const commitSearch = (value: string) => {
    setSearchInput(value);
    setVisibleCount(PAGE_SIZE);
    setServerRows([]);
    // Empty input clears immediately (no debounce lag on backspace-to-empty);
    // non-empty values go through the debounced coordinator.
    if (value.trim().length === 0) {
      queryCoordinatorRef.current?.cancel();
      serverSearchRef.current?.cancel();
      setSearchQuery('');
    } else {
      queryCoordinatorRef.current?.request(value);
    }
  };

  useEffect(() => {
    // New filter: show the first page again.
    setVisibleCount(PAGE_SIZE);
  }, [selected, sort, searchQuery]);

  const filtered = useMemo(() => {
    const byQuery =
      searchQuery.trim().length === 0
        ? products
        : products.filter((product) => matchesQuery(product.name, searchQuery));
    const inCategory =
      selected === 'all' ? byQuery : byQuery.filter((product) => product.categoryLargeCd === selected);
    switch (sort) {
      case 'new':
        return [...inCategory].sort((a, b) => (b.isNew ?? 0) - (a.isNew ?? 0));
      case 'price_asc':
        return [...inCategory].sort((a, b) => a.price - b.price);
      case 'price_desc':
        return [...inCategory].sort((a, b) => b.price - a.price);
      default:
        return inCategory;
    }
  }, [products, selected, sort, searchQuery]);

  // Partial cache: one server query for a category with no local rows yet, and
  // one for a search with no local matches (capped at SEARCH_SERVER_LIMIT).
  useEffect(() => {
    setServerRows([]);
    const searching = searchQuery.trim().length > 0;
    if (searching) {
      if (filtered.length > 0 || coverageComplete) return;
      serverSearchRef.current?.request(searchQuery.trim());
      return;
    }
    if (selected === 'all' || filtered.length > 0 || coverageComplete) return;
    let active = true;
    queryServer({ category: selected }).then((rows) => {
      if (active) setServerRows(rows);
    });
    return () => {
      active = false;
    };
  }, [selected, searchQuery, filtered.length, coverageComplete, queryServer]);

  const searching = searchQuery.trim().length > 0;
  const display = filtered.length > 0 ? filtered : serverRows;
  const visible = display.slice(0, visibleCount);
  const refreshIds = useMemo(() => visible.map((product) => product.product_id), [visible]);
  const hasMore = display.length > visible.length;

  const openProduct = (product: Product) => router.push(`/product/${product.product_id}`);

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => refresh(refreshIds)} />} >
      <TopBar />
      <View style={styles.section}>
        <ScreenTitle title={t('shop_title')} />
        {/* DAISO-REWRITE-09: in-shop search field (the desktop navbar input
            mirrors into it via ?q=). No separate search page anymore. */}
        <TextInput
          accessibilityRole="search"
          accessibilityLabel={t('search_label')}
          testID="shop-search-input"
          value={searchInput}
          onChangeText={commitSearch}
          placeholder={t('search_placeholder')}
          placeholderTextColor={colors.neutral500}
          style={styles.searchInput}
        />
        <CategoryChips value={selected} onChange={setSelected} />
        <View style={styles.sortRow}>
          {SORT_OPTIONS.map((option) => {
            const active = sort === option;
            return (
              <Pressable
                key={option}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => setSort(option)}
                style={[styles.sortChip, active && styles.sortChipActive]}>
                <Text style={[styles.sortText, active && styles.sortTextActive]}>
                  {t(SORT_KEY[option])}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <Text accessibilityRole="button" style={styles.refreshText} onPress={() => refresh(refreshIds)}>
          {t('refresh')}
        </Text>
      </View>
      <View style={styles.section}>
        {searching ? (
          <Text style={styles.resultsTitle}>{t('search_results')}</Text>
        ) : null}
        {status !== 'ready' && products.length === 0 ? (
          status === 'error' ? (
            <ErrorState message={t('load_error')} onRetry={() => refresh(refreshIds)} />
          ) : (
            <ActivityIndicator color={colors.primary} style={styles.loader} />
          )
        ) : display.length === 0 ? (
          <Text style={styles.empty}>{searching ? t('search_no_results') : t('shop_empty')}</Text>
        ) : (
          <>
            <Text style={styles.count}>{`${visible.length} / ${display.length}`}</Text>
            <ProductGrid products={visible} onPressProduct={openProduct} />
            {hasMore ? (
              <View style={styles.more}>
                <PrimaryButton
                  label={t('load_more')}
                  onPress={() => setVisibleCount((current) => current + PAGE_SIZE)}
                  variant="outline"
                />
              </View>
            ) : null}
          </>
        )}
      </View>
    </ScrollView>
  );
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
  section: {
    paddingHorizontal: spacing.sm,
    gap: spacing.sm,
  },
  loader: {
    paddingVertical: spacing.lg,
  },
  searchInput: {
    borderWidth: 1,
    borderColor: colors.neutral200,
    borderRadius: radius.sm,
    backgroundColor: colors.white,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs + 2,
    ...typography.body,
    color: colors.neutral900,
  },
  resultsTitle: {
    ...typography.subheading,
    color: colors.neutral900,
  },
  sortRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  sortChip: {
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.neutral200,
    backgroundColor: colors.white,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
  },
  sortChipActive: {
    backgroundColor: colors.neutral900,
    borderColor: colors.neutral900,
  },
  sortText: {
    ...typography.caption,
    color: colors.neutral700,
  },
  sortTextActive: {
    color: colors.white,
  },
  empty: {
    ...typography.body,
    color: colors.neutral500,
    textAlign: 'center',
    paddingVertical: spacing.lg,
  },
  count: {
    ...typography.caption,
    color: colors.neutral500,
  },
  more: {
    paddingTop: spacing.sm,
  },
  refreshText: {
    ...typography.label,
    color: colors.primary,
  },
});
