import { useCallback, useEffect, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { BackLink } from '@/components/ScreenHeader';
import { ErrorState } from '@/components/ErrorState';
import { PrimaryButton } from '@/components/PrimaryButton';
import { ProductImage } from '@/components/ProductImage';
import { QuantityStepper } from '@/components/QuantityStepper';
import { ShareButton } from '@/components/ShareButton';
import { SimilarProducts } from '@/components/SimilarProducts';
import { buildProductSharePayload } from '@/lib/share';
import { useAuth } from '@/lib/auth';
import { useCatalog } from '@/lib/products-store';
import { categoryLabel, inStock, priceMnt } from '@/lib/catalog';
import { clampQuantity, isLowStock, maxPurchasable } from '@/lib/quantity';
import { useCart } from '@/lib/cart';
import { fetchReviews, submitReview } from '@/lib/api';
import { formatDate, formatMnt } from '@/lib/format';
import { useLanguage } from '@/lib/i18n';
import { colors, radius, spacing, typography } from '@/constants/theme';
import type { Product, Review } from '@/lib/types';

export default function ProductScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { t, language } = useLanguage();
  const { width } = useWindowDimensions();
  const { addItem } = useCart();
  const { profile } = useAuth();
  const { products, status, rate, rateStatus, refresh, fetchOne, coverageComplete } = useCatalog();
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const [remote, setRemote] = useState<Product | null>(null);

  // New product in the same screen: reset the local selection state.
  useEffect(() => {
    setQuantity(1);
    setAdded(false);
  }, [id]);

  const retry = useCallback(() => refresh(), [refresh]);
  const wide = width >= 800;
  const localProduct = products.find((candidate) => candidate.product_id === id);

  // Partial cache: one single-row fetch only when the product is not local.
  useEffect(() => {
    setRemote(null);
    if (localProduct || coverageComplete || status === 'error') return;
    let active = true;
    fetchOne(id).then((row) => {
      if (active) setRemote(row);
    });
    return () => {
      active = false;
    };
  }, [id, localProduct, coverageComplete, status, fetchOne]);

  const product = localProduct ?? remote;

  if (!product) {
    if (status === 'error') {
      return (
        <View style={styles.page}>
          <View style={styles.topPad}>
            <BackLink label={t('back')} onPress={() => router.back()} />
          </View>
          <ErrorState message={t('load_error')} onRetry={retry} />
        </View>
      );
    }
    if (status === 'ready') {
      return (
        <View style={styles.page}>
          <View style={styles.topPad}>
            <BackLink label={t('back')} onPress={() => router.back()} />
          </View>
          <Text style={styles.missing}>{t('product_not_found')}</Text>
        </View>
      );
    }
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  const available = inStock(product);
  // DAISO-REWRITE-05: clamp the selector to the server's stock (min(1000,
  // quantity); unknown quantity caps at 1000). Stepper floor of 1 keeps the
  // control usable; sold-out products never reach this branch.
  const maxQty = Math.max(maxPurchasable(product), 1);

  // DAISO-REWRITE-06: canonical share payload. Web shares the current origin
  // (clean /product/<id> URL); native uses the daisomall:// app scheme since
  // no storefront domain is configured. Same rate fallback as the price line.
  const shareBase =
    Platform.OS === 'web' && typeof window !== 'undefined'
      ? `${window.location.origin}/product`
      : 'daisomall://product';
  const sharePayload = buildProductSharePayload({
    productId: product.product_id,
    name: product.name,
    priceMnt: priceMnt(product, rate ?? 0),
    imageUrl: product.image,
    baseUrl: shareBase,
  });

  const handleAdd = () => {
    addItem(product.product_id, clampQuantity(product, quantity) || 1);
    setAdded(true);
  };

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <View style={styles.topPad}>
        <BackLink label={t('back')} onPress={() => router.back()} />
      </View>

      <View style={[styles.layout, wide && styles.layoutWide]}>
        <View style={[styles.imageWrap, wide && styles.imageWrapWide]}>
          <ProductImage category={product.categoryLargeCd} imageUrl={product.image} />
        </View>

        <View style={[styles.details, wide && styles.detailsWide]}>
          <Text style={styles.name}>{product.name}</Text>
          <Text style={styles.price}>
            {rateStatus === 'ready'
              ? formatMnt(priceMnt(product, rate ?? 0))
              : rateStatus === 'loading'
                ? t('price_loading')
                : t('price_unavailable')}
          </Text>
          <View style={[styles.stockPill, available ? styles.stockIn : styles.stockOut]}>
            <Text style={[styles.stockText, available ? styles.stockTextIn : styles.stockTextOut]}>
              {available ? t('in_stock') : t('out_of_stock')}
            </Text>
          </View>
          {available && isLowStock(product) ? (
            <Text style={styles.lowStock}>{t('low_stock')}</Text>
          ) : null}

          <ShareButton payload={sharePayload} label={t('share')} copiedLabel={t('link_copied')} />

          <Text style={styles.sectionLabel}>{t('category')}</Text>
          <Text style={styles.description}>{categoryLabel(product.categoryLargeCd ?? '', language)}</Text>

          {available ? (
            <>
              <Text style={styles.sectionLabel}>{t('quantity')}</Text>
              <QuantityStepper
                label={t('quantity')}
                value={quantity}
                min={1}
                max={maxQty}
                onChange={(next) => setQuantity(clampQuantity(product, next) || 1)}
              />
              <View style={styles.actions}>
                <PrimaryButton label={t('add_to_cart')} onPress={handleAdd} />
                {added && (
                  <View style={styles.addedRow}>
                    <Text style={styles.addedText}>{t('added_to_cart')}</Text>
                    <PrimaryButton label={t('view_cart')} onPress={() => router.navigate('/cart')} variant="outline" />
                  </View>
                )}
              </View>
            </>
          ) : null}
        </View>
      </View>

      <SimilarProducts current={product} />

      <ReviewsSection productId={product.product_id} signedIn={!!profile} />
    </ScrollView>
  );
}

/**
 * Reviews read/write for this product (DAISO-APP-CHANGES-2026-12-26 Part 1).
 * Reads are public (RLS select_reviews); writes go through submitReview, which
 * takes the owner from the signed-in session, never from a client field.
 */
function ReviewsSection({ productId, signedIn }: { productId: string; signedIn: boolean }) {
  const router = useRouter();
  const { t, language } = useLanguage();
  const [reviews, setReviews] = useState<Review[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    let active = true;
    setLoadFailed(false);
    fetchReviews(productId).then((result) => {
      if (!active) return;
      if (result.data === null) setLoadFailed(true);
      else setReviews(result.data);
    });
    return () => {
      active = false;
    };
  }, [productId]);

  useEffect(() => {
    setReviews(null);
    setSaved(false);
    return load();
  }, [load]);

  const handleSubmit = async () => {
    if (rating < 1) {
      setError(t('reviews_err_rating'));
      return;
    }
    setSubmitting(true);
    setError(null);
    const result = await submitReview({
      productId,
      rating,
      comment: comment.trim() ? comment.trim() : null,
    });
    setSubmitting(false);
    if (result.data) {
      setSaved(true);
      setRating(0);
      setComment('');
      load();
    } else {
      setError(t('reviews_err_generic'));
    }
  };

  const average =
    reviews && reviews.length > 0
      ? reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length
      : null;

  return (
    <View style={styles.reviews}>
      <Text style={styles.reviewsTitle}>{t('reviews_title')}</Text>

      {reviews && reviews.length > 0 ? (
        <Text style={styles.reviewsMeta}>
          {`★ ${average?.toFixed(1) ?? '0.0'} · ${reviews.length}`}
        </Text>
      ) : null}

      {loadFailed ? <Text style={styles.reviewsError}>{t('err_generic')}</Text> : null}

      {reviews !== null && reviews.length === 0 && !loadFailed ? (
        <Text style={styles.reviewsEmpty}>{t('reviews_empty')}</Text>
      ) : null}

      {(reviews ?? []).map((review) => (
        <View key={review.id} style={styles.reviewItem}>
          <Text style={styles.reviewStars}>{'★'.repeat(review.rating) + '☆'.repeat(5 - review.rating)}</Text>
          {review.comment ? <Text style={styles.reviewComment}>{review.comment}</Text> : null}
          <Text style={styles.reviewDate}>{formatDate(review.created_at, language === 'ko' ? 'en' : language)}</Text>
        </View>
      ))}

      {signedIn ? (
        <View style={styles.reviewForm}>
          <Text style={styles.formLabel}>{t('reviews_rate_label')}</Text>
          <View style={styles.starRow}>
            {[1, 2, 3, 4, 5].map((value) => (
              <Pressable
                key={value}
                accessibilityRole="button"
                accessibilityLabel={`${value}`}
                onPress={() => setRating(value)}
                style={styles.starButton}>
                <Text style={[styles.starPick, value <= rating && styles.starPicked]}>
                  {value <= rating ? '★' : '☆'}
                </Text>
              </Pressable>
            ))}
          </View>
          <TextInput
            style={styles.commentInput}
            placeholder={t('reviews_comment_placeholder')}
            placeholderTextColor={colors.neutral500}
            multiline
            maxLength={1000}
            value={comment}
            onChangeText={setComment}
          />
          <PrimaryButton
            label={submitting ? t('reviews_sending') : t('reviews_submit')}
            onPress={handleSubmit}
          />
          {saved ? <Text style={styles.reviewsSaved}>{t('reviews_thanks')}</Text> : null}
          {error ? <Text style={styles.reviewsError}>{error}</Text> : null}
        </View>
      ) : (
        <Pressable accessibilityRole="button" onPress={() => router.push('/login')}>
          <Text style={styles.reviewsSignIn}>{t('reviews_sign_in')}</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: colors.background,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  topPad: {
    paddingHorizontal: spacing.sm,
    paddingTop: spacing.sm,
  },
  content: {
    paddingBottom: spacing.xl,
    maxWidth: 1100,
    width: '100%',
    alignSelf: 'center',
  },
  layout: {
    padding: spacing.sm,
    gap: spacing.md,
  },
  layoutWide: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.lg,
  },
  imageWrap: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: radius.lg,
    overflow: 'hidden',
    backgroundColor: colors.neutral100,
  },
  imageWrapWide: {
    width: '50%',
    flexShrink: 0,
  },
  details: {
    gap: spacing.xs,
  },
  detailsWide: {
    flex: 1,
    paddingTop: spacing.sm,
  },
  name: {
    ...typography.title,
    color: colors.neutral900,
  },
  price: {
    ...typography.priceLarge,
    fontSize: 24,
    color: colors.primary,
  },
  stockPill: {
    alignSelf: 'flex-start',
    borderRadius: radius.pill,
    paddingHorizontal: spacing.xs + 4,
    paddingVertical: 4,
  },
  stockIn: {
    backgroundColor: colors.successTint,
  },
  stockOut: {
    backgroundColor: colors.neutral200,
  },
  stockText: {
    ...typography.caption,
  },
  stockTextIn: {
    color: colors.success,
  },
  stockTextOut: {
    color: colors.neutral700,
  },
  lowStock: {
    ...typography.caption,
    color: colors.warning,
  },
  sectionLabel: {
    marginTop: spacing.sm,
    ...typography.eyebrow,
    letterSpacing: 0.8,
    color: colors.neutral500,
  },
  description: {
    ...typography.body,
    fontSize: 16,
    color: colors.neutral700,
  },
  actions: {
    marginTop: spacing.sm,
    gap: spacing.sm,
  },
  addedRow: {
    gap: spacing.xs,
    alignItems: 'stretch',
  },
  addedText: {
    ...typography.bodyStrong,
    color: colors.success,
    textAlign: 'center',
  },
  missing: {
    ...typography.body,
    color: colors.neutral500,
    padding: spacing.sm,
  },
  reviews: {
    padding: spacing.sm,
    gap: spacing.xs,
    maxWidth: 1100,
    width: '100%',
    alignSelf: 'center',
  },
  reviewsTitle: {
    ...typography.title,
    fontSize: 20,
    color: colors.neutral900,
  },
  reviewsMeta: {
    ...typography.caption,
    color: colors.neutral700,
  },
  reviewsEmpty: {
    ...typography.body,
    color: colors.neutral500,
  },
  reviewItem: {
    paddingVertical: spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: colors.neutral200,
    gap: 2,
  },
  reviewStars: {
    color: colors.accent,
    fontSize: 14,
  },
  reviewComment: {
    ...typography.body,
    color: colors.neutral900,
  },
  reviewDate: {
    ...typography.caption,
    color: colors.neutral500,
  },
  reviewForm: {
    marginTop: spacing.sm,
    gap: spacing.xs,
  },
  formLabel: {
    ...typography.label,
    color: colors.neutral700,
  },
  starRow: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  starButton: {
    padding: 4,
  },
  starPick: {
    fontSize: 26,
    color: colors.neutral400,
  },
  starPicked: {
    color: colors.accent,
  },
  commentInput: {
    borderWidth: 1,
    borderColor: colors.neutral200,
    borderRadius: radius.md,
    backgroundColor: colors.white,
    padding: spacing.sm,
    minHeight: 80,
    textAlignVertical: 'top',
    ...typography.body,
    color: colors.neutral900,
  },
  reviewsSaved: {
    ...typography.bodyStrong,
    color: colors.success,
  },
  reviewsError: {
    ...typography.body,
    color: colors.error,
  },
  reviewsSignIn: {
    ...typography.label,
    color: colors.primary,
    paddingVertical: spacing.xs,
  },
});
