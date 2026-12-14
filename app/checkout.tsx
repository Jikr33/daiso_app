import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { ErrorState } from '@/components/ErrorState';
import { Field } from '@/components/Field';
import { PrimaryButton } from '@/components/PrimaryButton';
import { BackLink, ScreenTitle } from '@/components/ScreenHeader';
import { SegmentedControl } from '@/components/SegmentedControl';
import { fetchShippingRates, placeOrder } from '@/lib/api';
import { useCatalog } from '@/lib/products-store';
import { priceMnt } from '@/lib/catalog';
import { useCart } from '@/lib/cart';
import { formatMnt } from '@/lib/format';
import { getGuestDetails, saveGuestDetails } from '@/lib/guest-details';
import { useAuth } from '@/lib/auth';
import { useLanguage, type TranslationKey } from '@/lib/i18n';
import { colors, radius, spacing, typography } from '@/constants/theme';
import type { Fulfillment, FreightType, ShippingRate } from '@/lib/types';

const KNOWN_SERVER_ERRORS: Record<string, TranslationKey> = {
  invalid_name: 'err_invalid_name',
  invalid_phone: 'err_invalid_phone',
  invalid_items: 'err_invalid_items',
  invalid_quantity: 'err_invalid_quantity',
  product_unavailable: 'err_product_unavailable',
  pickup_store_required: 'err_pickup_store_required',
  address_required: 'err_address_required',
  invalid_freight: 'err_invalid_freight',
  invalid_fulfillment: 'err_invalid_fulfillment',
};

const PHONE_PATTERN = /^\+?[0-9 -]{6,20}$/;

type FormErrors = Partial<Record<'name' | 'phone' | 'pickupStore' | 'address' | 'freight', TranslationKey>>;

export default function CheckoutScreen() {
  const router = useRouter();
  const { t, language } = useLanguage();
  const { width } = useWindowDimensions();
  const { items, clear } = useCart();
  const { profile } = useAuth();
  const { products, status, rate, rateStatus, refresh } = useCatalog();

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [fulfillment, setFulfillment] = useState<Fulfillment>('pickup');
  const [pickupStore, setPickupStore] = useState('');
  const [address, setAddress] = useState('');
  const [freightType, setFreightType] = useState<FreightType | null>(null);
  const [errors, setErrors] = useState<FormErrors>({});
  const [serverError, setServerError] = useState<TranslationKey | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [rates, setRates] = useState<ShippingRate[]>([]);
  const [ratesFailed, setRatesFailed] = useState(false);
  const [shippingUnavailable, setShippingUnavailable] = useState(false);
  const seededRef = useRef(false);

  useEffect(() => {
    // Seed once, before the user types: later profile loads must not
    // overwrite what the user already entered.
    if (!seededRef.current) {
      seededRef.current = true;
      const saved = getGuestDetails();
      if (saved) {
        setName(saved.name);
        setPhone(saved.phone);
        setFulfillment(saved.fulfillment);
        setPickupStore(saved.pickupStore);
        setAddress(saved.address);
        setFreightType(saved.freightType);
      } else if (profile) {
        setName(profile.full_name);
        if (profile.phone) setPhone(profile.phone);
      }
    }
    fetchShippingRates().then((result) => {
      if (result.error !== null || (result.data ?? []).length === 0) {
        setRatesFailed(true);
        setShippingUnavailable(true);
        return;
      }
      setShippingUnavailable(false);
      setRates(result.data);
    });
  }, [profile]);

  const lines = useMemo(
    () =>
      items.flatMap((item) => {
        const product = products.find((candidate) => candidate.product_id === item.productId);
        return product ? [{ product, quantity: item.quantity }] : [];
      }),
    [items, products],
  );
  const priceReady = rateStatus === 'ready' && rate !== null;
  const subtotal = priceReady
    ? lines.reduce((sum, line) => sum + priceMnt(line.product, rate) * line.quantity, 0)
    : null;
  const selectedRate = rates.find((rateInfo) => rateInfo.freight_type === freightType) ?? null;
  const shippingFee = fulfillment === 'delivery' ? selectedRate?.fee_mnt ?? null : 0;
  const total = subtotal === null ? null : subtotal + (shippingFee ?? 0);
  const wide = width >= 800;

  if (status === 'error' && products.length === 0) {
    return (
      <View style={styles.page}>
        <View style={styles.topPad}>
          <BackLink label={t('back')} onPress={() => router.back()} />
        </View>
        <ErrorState message={t('load_error')} onRetry={refresh} />
      </View>
    );
  }

  if (items.length === 0) {
    return (
      <View style={styles.page}>
        <View style={styles.topPad}>
          <BackLink label={t('back')} onPress={() => router.back()} />
        </View>
        <Text style={styles.empty}>{t('checkout_empty')}</Text>
      </View>
    );
  }

  const validate = (): FormErrors => {
    const next: FormErrors = {};
    if (name.trim().length === 0) next.name = 'err_name_required';
    if (!PHONE_PATTERN.test(phone.trim())) next.phone = 'err_phone_required';
    if (fulfillment === 'pickup' && pickupStore.trim().length === 0) next.pickupStore = 'err_pickup_required';
    if (fulfillment === 'delivery') {
      if (address.trim().length < 5) next.address = 'err_address_required';
      if (!freightType) next.freight = 'err_freight_required';
    }
    return next;
  };

  const submit = async () => {
    setServerError(null);
    const nextErrors = validate();
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    if (fulfillment === 'delivery') {
      if (shippingUnavailable) {
        setServerError('err_shipping_not_configured');
        return;
      }
      if (freightType !== null && shippingFee === null) {
        setServerError('err_shipping_unavailable');
        return;
      }
    }

    setSubmitting(true);
    const result = await placeOrder({
      name: name.trim(),
      phone: phone.trim(),
      fulfillment,
      pickupStore: pickupStore.trim(),
      address: address.trim(),
      freightType: fulfillment === 'delivery' ? freightType : null,
      items,
    });
    setSubmitting(false);

    if (result.error || !result.data) {
      const code = result.error ?? '';
      setServerError(KNOWN_SERVER_ERRORS[code] ?? 'err_generic');
      return;
    }

    saveGuestDetails({
      name: name.trim(),
      phone: phone.trim(),
      fulfillment,
      pickupStore: pickupStore.trim(),
      address: address.trim(),
      freightType,
    });
    clear();
    router.replace({
      pathname: '/payment/[orderNumber]',
      params: { orderNumber: result.data.order_number, phone: phone.trim() },
    });
  };

  const freightOptions: { value: FreightType; labelKey: TranslationKey }[] = [
    { value: 'land', labelKey: 'checkout_land' },
    { value: 'air', labelKey: 'checkout_air' },
  ];

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <View style={styles.topPad}>
        <BackLink label={t('back')} onPress={() => router.back()} />
      </View>
      <View style={styles.section}>
        <ScreenTitle title={t('checkout_title')} />
      </View>

      <View style={[styles.layout, wide && styles.layoutWide]}>
        <View style={[styles.column, wide && styles.columnMain]}>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{t('checkout_details')}</Text>
            <Field
              label={t('checkout_name')}
              value={name}
              onChangeText={(value) => {
                setName(value);
                if (errors.name) setErrors((current) => ({ ...current, name: undefined }));
              }}
              error={errors.name ? t(errors.name) : null}
            />
            <Field
              label={t('checkout_phone')}
              value={phone}
              onChangeText={(value) => {
                setPhone(value);
                if (errors.phone) setErrors((current) => ({ ...current, phone: undefined }));
              }}
              keyboardType="phone-pad"
              placeholder="+976 9900 0000"
              error={errors.phone ? t(errors.phone) : null}
            />
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>{t('checkout_fulfillment')}</Text>
            <SegmentedControl<Fulfillment>
              options={[
                { value: 'pickup', label: t('checkout_pickup') },
                { value: 'delivery', label: t('checkout_delivery') },
              ]}
              value={fulfillment}
              onChange={setFulfillment}
            />

            {fulfillment === 'pickup' ? (
              <Field
                label={t('checkout_pickup_store')}
                value={pickupStore}
                onChangeText={(value) => {
                  setPickupStore(value);
                  if (errors.pickupStore) setErrors((current) => ({ ...current, pickupStore: undefined }));
                }}
                hint={t('checkout_pickup_store_hint')}
                error={errors.pickupStore ? t(errors.pickupStore) : null}
              />
            ) : (
              <>
                <Field
                  label={t('checkout_address')}
                  value={address}
                  onChangeText={(value) => {
                    setAddress(value);
                    if (errors.address) setErrors((current) => ({ ...current, address: undefined }));
                  }}
                  multiline
                  hint={t('checkout_address_hint')}
                  error={errors.address ? t(errors.address) : null}
                />
                <Text style={styles.label}>{t('checkout_freight')}</Text>
                <View style={styles.freightRow}>
                  {freightOptions.map((option) => {
                    const rate = rates.find((candidate) => candidate.freight_type === option.value);
                    const selected = freightType === option.value;
                    const feeText =
                      rate?.fee_mnt === null || rate === undefined
                        ? t('checkout_fee_tbc')
                        : formatMnt(rate.fee_mnt);
                    const eta = rate ? (language === 'mn' ? rate.eta_mn : rate.eta_en) : '';
                    return (
                      <Pressable
                        key={option.value}
                        accessibilityRole="radio"
                        accessibilityState={{ selected }}
                        onPress={() => setFreightType(option.value)}
                        style={({ hovered }: { pressed: boolean; hovered?: boolean }) => [
                          styles.freightCard,
                          selected && styles.freightCardSelected,
                          hovered && !selected && styles.freightCardHovered,
                        ]}>
                        <Text style={styles.freightTitle}>{t(option.labelKey)}</Text>
                        <Text style={styles.freightFee}>{feeText}</Text>
                        {eta ? <Text style={styles.freightEta}>{eta}</Text> : null}
                      </Pressable>
                    );
                  })}
                </View>
                {shippingUnavailable ? (
                  <Text style={styles.error}>{t('err_shipping_not_configured')}</Text>
                ) : ratesFailed ? (
                  <Text style={styles.error}>{t('load_error')}</Text>
                ) : null}
                {errors.freight ? <Text style={styles.error}>{t(errors.freight)}</Text> : null}
              </>
            )}
          </View>
        </View>

        <View style={[styles.column, wide && styles.columnSide]}>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{t('checkout_summary')}</Text>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>{t('checkout_items_total')}</Text>
              <Text style={styles.summaryValue}>
                {subtotal === null ? t('price_loading') : formatMnt(subtotal)}
              </Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>{t('checkout_shipping')}</Text>
              <Text style={styles.summaryValue}>
                {fulfillment === 'pickup'
                  ? t('checkout_shipping_pickup')
                  : shippingUnavailable
                    ? t('err_shipping_not_configured')
                    : shippingFee === null
                      ? t('checkout_fee_tbc')
                      : formatMnt(shippingFee)}
              </Text>
            </View>
            <View style={styles.divider} />
            <View style={styles.summaryRow}>
              <Text style={styles.totalLabel}>{t('checkout_total')}</Text>
              <Text style={styles.totalValue}>{total === null ? t('price_loading') : formatMnt(total)}</Text>
            </View>
            {fulfillment === 'delivery' && shippingFee === null ? (
              <Text style={freightType !== null ? styles.error : styles.note}>
                {shippingUnavailable
                  ? t('err_shipping_not_configured')
                  : t(freightType !== null ? 'err_shipping_unavailable' : 'checkout_shipping_tbc')}
              </Text>
            ) : null}
            {serverError ? <Text style={styles.error}>{t(serverError)}</Text> : null}
            {rateStatus === 'error' ? <Text style={styles.error}>{t('price_unavailable')}</Text> : null}
            <PrimaryButton
              label={submitting ? t('checkout_placing') : t('checkout_place_order')}
              onPress={submit}
              loading={submitting}
              disabled={
                lines.length === 0 ||
                !priceReady ||
                (fulfillment === 'delivery' &&
                  (shippingUnavailable || (freightType !== null && shippingFee === null)))
              }
            />
            <Text style={styles.note}>{t('checkout_payment_note')}</Text>
            <Text style={styles.note}>{t('checkout_saved_note')}</Text>
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    paddingBottom: spacing.xl,
    maxWidth: 1000,
    width: '100%',
    alignSelf: 'center',
    gap: spacing.sm,
  },
  topPad: {
    paddingHorizontal: spacing.sm,
    paddingTop: spacing.sm,
  },
  section: {
    paddingHorizontal: spacing.sm,
  },
  layout: {
    paddingHorizontal: spacing.sm,
    gap: spacing.sm,
  },
  layoutWide: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  column: {
    gap: spacing.sm,
  },
  columnMain: {
    flex: 1.4,
  },
  columnSide: {
    flex: 1,
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.neutral200,
    padding: spacing.sm,
    gap: spacing.sm,
  },
  cardTitle: {
    ...typography.subheading,
    fontSize: 18,
    color: colors.neutral900,
  },
  label: {
    ...typography.label,
    color: colors.neutral700,
  },
  freightRow: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  freightCard: {
    flex: 1,
    borderRadius: radius.sm,
    borderWidth: 1.5,
    borderColor: colors.neutral200,
    padding: spacing.xs + 4,
    gap: 4,
    transitionDuration: '200ms',
    transitionProperty: ['border-color', 'background-color'],
  } as object,
  freightCardSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryTint,
  },
  freightCardHovered: {
    borderColor: colors.neutral400,
  },
  freightTitle: {
    ...typography.bodyStrong,
    color: colors.neutral900,
  },
  freightFee: {
    ...typography.label,
    color: colors.neutral700,
  },
  freightEta: {
    ...typography.bodySmall,
    color: colors.neutral500,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryLabel: {
    ...typography.body,
    color: colors.neutral700,
  },
  summaryValue: {
    ...typography.bodyStrong,
    color: colors.neutral900,
  },
  divider: {
    height: 1,
    backgroundColor: colors.neutral200,
  },
  totalLabel: {
    ...typography.subheading,
    fontSize: 16,
    color: colors.neutral900,
  },
  totalValue: {
    ...typography.priceLarge,
    color: colors.primary,
  },
  note: {
    ...typography.bodySmall,
    color: colors.neutral500,
  },
  error: {
    ...typography.label,
    color: colors.error,
  },
  empty: {
    ...typography.body,
    color: colors.neutral500,
    padding: spacing.sm,
  },
});
