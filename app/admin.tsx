import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Field } from '@/components/Field';
import { PrimaryButton } from '@/components/PrimaryButton';
import { SegmentedControl } from '@/components/SegmentedControl';
import { ScreenTitle, TopBar } from '@/components/ScreenHeader';
import { useAuth, signInWithEmail, signOut } from '@/lib/auth';
import {
  checkIsAdmin,
  createProduct,
  fetchAdminOrders,
  fetchSupportRequests,
  updateOrderStatus,
  updatePaymentSetting,
  updateProduct,
  updateShippingRate,
  type AdminOrder,
  type ProductInput,
} from '@/lib/admin-api';
import { fetchProducts, fetchShippingRates } from '@/lib/api';
import { formatMnt } from '@/lib/format';
import { useLanguage, type TranslationKey } from '@/lib/i18n';
import { statusTranslationKey } from '@/lib/order-status';
import { colors, fonts, radius, spacing } from '@/constants/theme';
import type { Category, Product, ShippingRate } from '@/lib/types';

const NEXT_STATUSES = ['paid', 'ready_for_pickup', 'out_for_delivery', 'completed', 'cancelled'] as const;

const CATEGORY_VALUES: Category[] = ['kitchen', 'stationery', 'beauty', 'home', 'toys'];

type Tab = 'orders' | 'products' | 'shipping' | 'support';

export default function AdminScreen() {
  const { user, loading: authLoading } = useAuth();
  const { t } = useLanguage();
  const [adminState, setAdminState] = useState<'checking' | 'yes' | 'no'>('checking');
  const [tab, setTab] = useState<Tab>('orders');

  const check = useCallback(async () => {
    if (!user) {
      setAdminState('no');
      return;
    }
    const result = await checkIsAdmin();
    const isAdmin = !result.error && Boolean(result.data);
    setAdminState(isAdmin ? 'yes' : 'no');
    if (!isAdmin) await signOut();
  }, [user]);

  useEffect(() => {
    setAdminState('checking');
    check();
  }, [check]);

  if (authLoading || adminState === 'checking') {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <TopBar />
      <View style={styles.section}>
        <ScreenTitle title={t('admin_title')} />
        {adminState === 'no' ? <AdminLogin onSignedIn={check} /> : <AdminTabs tab={tab} setTab={setTab} />}
      </View>
    </ScrollView>
  );
}

function AdminLogin({ onSignedIn }: { onSignedIn: () => void }) {
  const { t } = useLanguage();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<TranslationKey | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    setError(null);
    setSubmitting(true);
    const result = await signInWithEmail(email.trim(), password);
    setSubmitting(false);
    if (result.error) return setError(result.error);
    onSignedIn();
  };

  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>{t('admin_login_title')}</Text>
      <Field label={t('auth_email_label')} value={email} onChangeText={setEmail} keyboardType="email-address" />
      <Field label={t('auth_password')} value={password} onChangeText={setPassword} secureTextEntry />
      {error ? <Text style={styles.error}>{t(error)}</Text> : null}
      <PrimaryButton label={t('auth_login_button')} onPress={submit} loading={submitting} />
    </View>
  );
}

function AdminTabs({ tab, setTab }: { tab: Tab; setTab: (tab: Tab) => void }) {
  const { t } = useLanguage();
  return (
    <>
      <SegmentedControl<Tab>
        options={[
          { value: 'orders', label: t('admin_tab_orders') },
          { value: 'products', label: t('admin_tab_products') },
          { value: 'shipping', label: t('admin_tab_shipping') },
          { value: 'support', label: t('admin_tab_support') },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === 'orders' ? <OrdersPanel /> : null}
      {tab === 'products' ? <ProductsPanel /> : null}
      {tab === 'shipping' ? <ShippingPanel /> : null}
      {tab === 'support' ? <SupportPanel /> : null}
    </>
  );
}

function OrdersPanel() {
  const { t } = useLanguage();
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');

  const load = useCallback(async () => {
    setState('loading');
    const result = await fetchAdminOrders();
    if (result.error || result.data === null) return setState('error');
    setOrders(result.data);
    setState('ready');
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const setStatus = async (orderId: string, status: string) => {
    const result = await updateOrderStatus(orderId, status);
    if (!result.error) load();
  };

  if (state === 'loading') return <ActivityIndicator color={colors.primary} style={styles.loader} />;
  if (state === 'error') return <Text style={styles.error}>{t('load_error')}</Text>;
  if (orders.length === 0) return <Text style={styles.muted}>{t('admin_orders_empty')}</Text>;

  return (
    <View style={styles.stack}>
      {orders.map((order) => (
        <View key={order.id} style={styles.card}>
          <View style={styles.row}>
            <Text style={styles.orderNumber}>{order.order_number}</Text>
            <View style={[styles.pill, order.status === 'awaiting_payment' ? styles.pillWarn : styles.pillOk]}>
              <Text style={[styles.pillText, order.status === 'awaiting_payment' ? styles.pillTextWarn : styles.pillTextOk]}>
                {t(statusTranslationKey(order.status))}
              </Text>
            </View>
          </View>
          <Text style={styles.meta}>
            {order.customer_name} · {order.customer_phone} · {formatMnt(order.total_mnt)}
            {order.payment_method ? ` · ${order.payment_method === 'qpay' ? 'QPay' : t('payment_bank')}` : ''}
          </Text>
          {order.order_items.map((item, index) => (
            <Text key={index} style={styles.item}>
              {item.product_name_en} x{item.quantity}
            </Text>
          ))}
          <View style={styles.statusRow}>
            {NEXT_STATUSES.map((status) => (
              <Pressable
                key={status}
                accessibilityRole="button"
                onPress={() => setStatus(order.id, status)}
                style={[styles.statusChip, order.status === status && styles.statusChipActive]}>
                <Text style={[styles.statusChipText, order.status === status && styles.statusChipTextActive]}>
                  {t(statusTranslationKey(status))}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      ))}
    </View>
  );
}

function ProductsPanel() {
  const { t } = useLanguage();
  const [products, setProducts] = useState<Product[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [showNew, setShowNew] = useState(false);

  const load = useCallback(async () => {
    setState('loading');
    const result = await fetchProducts();
    if (result.error || result.data === null) return setState('error');
    setProducts(result.data);
    setState('ready');
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const toggle = async (product: Product, field: 'in_stock' | 'is_featured') => {
    const result = await updateProduct(product.id, {
      price_mnt: product.price_mnt,
      in_stock: field === 'in_stock' ? !product.in_stock : product.in_stock,
      is_featured: field === 'is_featured' ? !product.is_featured : product.is_featured,
    });
    if (!result.error) load();
  };

  if (state === 'loading') return <ActivityIndicator color={colors.primary} style={styles.loader} />;
  if (state === 'error') return <Text style={styles.error}>{t('load_error')}</Text>;

  return (
    <View style={styles.stack}>
      <PrimaryButton label={showNew ? t('admin_new_hide') : t('admin_new_product')} onPress={() => setShowNew(!showNew)} variant="outline" />
      {showNew ? <NewProductForm onCreated={() => { setShowNew(false); load(); }} /> : null}
      {products.map((product) => (
        <View key={product.id} style={styles.card}>
          <Text style={styles.orderNumber}>{languageName(product)}</Text>
          <Text style={styles.meta}>{formatMnt(product.price_mnt)}</Text>
          <View style={styles.statusRow}>
            <Pressable
              accessibilityRole="button"
              onPress={() => toggle(product, 'in_stock')}
              style={[styles.statusChip, product.in_stock && styles.statusChipActive]}>
              <Text style={[styles.statusChipText, product.in_stock && styles.statusChipTextActive]}>
                {product.in_stock ? t('in_stock') : t('out_of_stock')}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => toggle(product, 'is_featured')}
              style={[styles.statusChip, product.is_featured && styles.statusChipActive]}>
              <Text style={[styles.statusChipText, product.is_featured && styles.statusChipTextActive]}>
                {t('home_featured')}
              </Text>
            </Pressable>
          </View>
        </View>
      ))}
    </View>
  );
}

function languageName(product: Product): string {
  return product.name_en;
}

function NewProductForm({ onCreated }: { onCreated: () => void }) {
  const { t } = useLanguage();
  const [form, setForm] = useState<ProductInput>({
    name_en: '',
    name_mn: '',
    category: 'kitchen',
    price_mnt: 0,
    in_stock: true,
    is_featured: false,
  });
  const [error, setError] = useState(false);
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    setError(false);
    if (form.name_en.trim().length === 0 || form.name_mn.trim().length === 0 || form.price_mnt <= 0) {
      setError(true);
      return;
    }
    setSaving(true);
    const result = await createProduct({
      ...form,
      name_en: form.name_en.trim(),
      name_mn: form.name_mn.trim(),
    });
    setSaving(false);
    if (!result.error) onCreated();
  };

  return (
    <View style={styles.card}>
      <Field label={t('admin_field_name_en')} value={form.name_en} onChangeText={(value) => setForm({ ...form, name_en: value })} />
      <Field label={t('admin_field_name_mn')} value={form.name_mn} onChangeText={(value) => setForm({ ...form, name_mn: value })} />
      <Field
        label={t('admin_field_price_mnt')}
        value={String(form.price_mnt || '')}
        onChangeText={(value) => setForm({ ...form, price_mnt: Number(value.replace(/\D/g, '')) || 0 })}
        keyboardType="number-pad"
      />
      <SegmentedControl<Category>
        options={CATEGORY_VALUES.map((value) => ({ value, label: value }))}
        value={form.category}
        onChange={(category) => setForm({ ...form, category })}
      />
      {error ? <Text style={styles.error}>{t('admin_form_error')}</Text> : null}
      <PrimaryButton label={t('admin_save_product')} onPress={submit} loading={saving} />
    </View>
  );
}

function ShippingPanel() {
  const { t } = useLanguage();
  const [, setRates] = useState<ShippingRate[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [feeInputs, setFeeInputs] = useState<Record<string, string>>({});
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState(false);

  const load = useCallback(async () => {
    setState('loading');
    const [ratesResult, settingsResult] = await Promise.all([
      fetchShippingRates(),
      import('@/lib/api').then((api) => api.fetchPaymentSettings()),
    ]);
    if (ratesResult.error || ratesResult.data === null || settingsResult.error || settingsResult.data === null) {
      return setState('error');
    }
    setRates(ratesResult.data);
    setSettings(settingsResult.data);
    setFeeInputs(
      Object.fromEntries(ratesResult.data.map((rate) => [rate.freight_type, rate.fee_mnt === null ? '' : String(rate.fee_mnt)])),
    );
    setState('ready');
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const saveFee = async (freightType: 'land' | 'air') => {
    const raw = feeInputs[freightType].replace(/\D/g, '');
    const result = await updateShippingRate(freightType, raw.length === 0 ? null : Number(raw));
    if (!result.error) setSaved(true);
  };

  if (state === 'loading') return <ActivityIndicator color={colors.primary} style={styles.loader} />;
  if (state === 'error') return <Text style={styles.error}>{t('load_error')}</Text>;

  return (
    <View style={styles.stack}>
      {(['land', 'air'] as const).map((freightType) => (
        <View key={freightType} style={styles.card}>
          <Text style={styles.orderNumber}>{freightType === 'land' ? t('checkout_land') : t('checkout_air')}</Text>
          <Field
            label={t('admin_fee_label')}
            value={feeInputs[freightType] ?? ''}
            onChangeText={(value) => setFeeInputs({ ...feeInputs, [freightType]: value.replace(/\D/g, '') })}
            keyboardType="number-pad"
            hint={t('admin_fee_hint')}
          />
          <PrimaryButton label={t('admin_save_fee')} onPress={() => saveFee(freightType)} variant="outline" />
        </View>
      ))}
      <View style={styles.card}>
        <Text style={styles.orderNumber}>{t('admin_payment_details')}</Text>
        {(['bank_name', 'bank_account_number', 'bank_account_holder', 'qpay_instructions'] as const).map((key) => (
          <Field
            key={key}
            label={t(`admin_setting_${key}` as TranslationKey)}
            value={settings[key] ?? ''}
            onChangeText={(value) => setSettings({ ...settings, [key]: value })}
            multiline={key === 'qpay_instructions'}
          />
        ))}
        <PrimaryButton
          label={t('admin_save_payment')}
          onPress={() => {
            void (async () => {
              for (const key of ['bank_name', 'bank_account_number', 'bank_account_holder', 'qpay_instructions']) {
                await updatePaymentSetting(key, settings[key] ?? '');
              }
              setSaved(true);
            })();
          }}
          variant="outline"
        />
      </View>
      {saved ? <Text style={styles.saved}>{t('edit_saved')}</Text> : null}
    </View>
  );
}

function SupportPanel() {
  const { t } = useLanguage();
  const [requests, setRequests] = useState<import('@/lib/types').SupportRequest[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');

  const load = useCallback(async () => {
    setState('loading');
    const result = await fetchSupportRequests();
    if (result.error || result.data === null) return setState('error');
    setRequests(result.data);
    setState('ready');
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (state === 'loading') return <ActivityIndicator color={colors.primary} style={styles.loader} />;
  if (state === 'error') return <Text style={styles.error}>{t('load_error')}</Text>;
  if (requests.length === 0) return <Text style={styles.muted}>{t('admin_support_empty')}</Text>;

  return (
    <View style={styles.stack}>
      {requests.map((request) => (
        <View key={request.id} style={styles.card}>
          <Text style={styles.orderNumber}>
            {request.request_type === 'cancel' ? t('type_cancel') : request.request_type === 'return' ? t('type_return') : t('type_other')}
          </Text>
          <Text style={styles.meta}>
            {request.order_number ? `${request.order_number} · ` : ''}
            {request.phone}
          </Text>
          <Text style={styles.item}>{request.message}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  content: {
    paddingBottom: spacing.xl,
    maxWidth: 720,
    width: '100%',
    alignSelf: 'center',
    gap: spacing.md,
  },
  section: {
    paddingHorizontal: spacing.sm,
    gap: spacing.sm,
  },
  stack: {
    gap: spacing.sm,
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.neutral200,
    padding: spacing.sm,
    gap: spacing.xs,
  },
  cardTitle: {
    fontFamily: fonts.bold,
    fontSize: 18,
    color: colors.neutral900,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  orderNumber: {
    fontFamily: fonts.bold,
    fontSize: 16,
    color: colors.neutral900,
  },
  meta: {
    fontFamily: fonts.medium,
    fontSize: 14,
    color: colors.neutral500,
  },
  item: {
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 22,
    color: colors.neutral700,
  },
  pill: {
    borderRadius: radius.pill,
    paddingHorizontal: spacing.xs + 4,
    paddingVertical: 4,
  },
  pillWarn: {
    backgroundColor: colors.warningTint,
  },
  pillOk: {
    backgroundColor: colors.successTint,
  },
  pillText: {
    fontFamily: fonts.semibold,
    fontSize: 13,
  },
  pillTextWarn: {
    color: colors.warning,
  },
  pillTextOk: {
    color: colors.success,
  },
  statusRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  statusChip: {
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.neutral200,
    paddingHorizontal: spacing.xs + 4,
    paddingVertical: 4,
  },
  statusChipActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryTint,
  },
  statusChipText: {
    fontFamily: fonts.semibold,
    fontSize: 13,
    color: colors.neutral500,
  },
  statusChipTextActive: {
    color: colors.primary,
  },
  error: {
    fontFamily: fonts.medium,
    fontSize: 14,
    color: colors.error,
    paddingVertical: spacing.sm,
  },
  muted: {
    fontFamily: fonts.medium,
    fontSize: 15,
    color: colors.neutral500,
    paddingVertical: spacing.sm,
  },
  loader: {
    paddingVertical: spacing.lg,
  },
  saved: {
    fontFamily: fonts.medium,
    fontSize: 14,
    color: colors.success,
  },
});
