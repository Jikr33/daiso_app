import { useEffect, useState } from 'react';
import { useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Card } from '@/components/Card';
import { PrimaryButton } from '@/components/PrimaryButton';
import { SignInPrompt } from '@/components/SignInPrompt';
import { ScreenTitle, TopBar } from '@/components/ScreenHeader';
import { deleteAccount, signOut, useAuth } from '@/lib/auth';
import { clearGuestDetails, getGuestDetails, type GuestDetails } from '@/lib/guest-details';
import { useLanguage, type TranslationKey } from '@/lib/i18n';
import { LEGAL_DOCS } from '@/lib/legal';
import { readJson, writeJson } from '@/lib/storage';
import { colors, radius, spacing, typography } from '@/constants/theme';

const NOTIFICATION_KEY = 'daisomall.notifications';

type NotificationPrefs = { orders: boolean; promos: boolean };

const DEFAULT_PREFS: NotificationPrefs = { orders: false, promos: false };

function notificationsSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export default function AccountScreen() {
  const router = useRouter();
  const { t } = useLanguage();
  const { profile, loading } = useAuth();
  const [prefs, setPrefs] = useState<NotificationPrefs>(DEFAULT_PREFS);
  const [notice, setNotice] = useState<TranslationKey | null>(null);
  const [saved, setSaved] = useState<GuestDetails | null>(null);
  const [cleared, setCleared] = useState(false);
  const signedIn = profile !== null;

  useEffect(() => {
    setPrefs(readJson<NotificationPrefs>(NOTIFICATION_KEY, DEFAULT_PREFS));
    setSaved(getGuestDetails());
  }, []);

  const togglePref = async (key: keyof NotificationPrefs) => {
    setNotice(null);
    const nextValue = !prefs[key];
    if (nextValue) {
      if (!notificationsSupported()) {
        setNotice('notif_unsupported');
        return;
      }
      if (Notification.permission !== 'granted') {
        const permission = await Notification.requestPermission();
        if (permission !== 'granted') {
          setNotice('notif_denied');
          return;
        }
      }
    }
    const next = { ...prefs, [key]: nextValue };
    setPrefs(next);
    writeJson(NOTIFICATION_KEY, next);
  };

  const clearSaved = () => {
    clearGuestDetails();
    setSaved(null);
    setCleared(true);
  };

  const confirmDelete = () => {
    if (typeof window === 'undefined' || !window.confirm) return;
    if (!window.confirm(t('delete_confirm'))) return;
    void (async () => {
      const result = await deleteAccount();
      if (result.error) setNotice('auth_err_generic');
    })();
  };

  const address = saved?.fulfillment === 'delivery' ? saved.address : saved?.pickupStore;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <TopBar />
      <View style={styles.section}>
        <ScreenTitle
          title={t('account_title')}
          subtitle={signedIn ? t('account_member') : t('account_guest')}
        />

        {loading ? null : signedIn && profile ? (
          <>
            <Card>
              <Text style={styles.savedName}>{profile.full_name}</Text>
              {profile.phone ? <Text style={styles.savedLine}>{profile.phone}</Text> : null}
              {profile.contact_email ? <Text style={styles.savedLine}>{profile.contact_email}</Text> : null}
              <View style={styles.divider} />
              <Pressable accessibilityRole="button" onPress={() => router.push('/edit-profile')} style={styles.linkRow}>
                <Text style={styles.linkText}>{t('account_edit_profile')}</Text>
                <Text style={styles.chevron}>›</Text>
              </Pressable>
              <View style={styles.divider} />
              <Pressable accessibilityRole="button" onPress={() => router.push('/my-orders')} style={styles.linkRow}>
                <Text style={styles.linkText}>{t('account_my_orders')}</Text>
                <Text style={styles.chevron}>›</Text>
              </Pressable>
            </Card>
            <Card>
              <Pressable accessibilityRole="button" onPress={() => signOut()} style={styles.linkRow}>
                <Text style={[styles.linkText, styles.signOut]}>{t('account_logout')}</Text>
                <Text style={styles.chevron}>›</Text>
              </Pressable>
              <View style={styles.divider} />
              <Pressable accessibilityRole="button" onPress={confirmDelete} style={styles.linkRow}>
                <Text style={[styles.linkText, styles.danger]}>{t('account_delete')}</Text>
                <Text style={styles.chevron}>›</Text>
              </Pressable>
            </Card>
          </>
        ) : (
          <>
            <SignInPrompt />
            <Card>
              <Pressable accessibilityRole="button" onPress={() => router.push('/track')} style={styles.linkRow}>
                <Text style={styles.linkText}>{t('account_track')}</Text>
                <Text style={styles.chevron}>›</Text>
              </Pressable>
              <View style={styles.divider} />
              <Pressable accessibilityRole="button" onPress={() => router.push('/support')} style={styles.linkRow}>
                <Text style={styles.linkText}>{t('account_support')}</Text>
                <Text style={styles.chevron}>›</Text>
              </Pressable>
            </Card>
          </>
        )}

        <Text style={styles.heading}>{t('account_notifications')}</Text>
        <Card>
          <View style={styles.toggleRow}>
            <View style={styles.toggleText}>
              <Text style={styles.linkText}>{t('notif_orders')}</Text>
              <Text style={styles.description}>{t('notif_orders_desc')}</Text>
            </View>
            <Switch value={prefs.orders} onToggle={() => togglePref('orders')} />
          </View>
          <View style={styles.divider} />
          <View style={styles.toggleRow}>
            <View style={styles.toggleText}>
              <Text style={styles.linkText}>{t('notif_promos')}</Text>
              <Text style={styles.description}>{t('notif_promos_desc')}</Text>
            </View>
            <Switch value={prefs.promos} onToggle={() => togglePref('promos')} />
          </View>
          {notice ? <Text style={styles.notice}>{t(notice)}</Text> : null}
        </Card>

        <Text style={styles.heading}>{t('account_saved_details')}</Text>
        <Card>
          {saved ? (
            <>
              <Text style={styles.savedName}>{saved.name}</Text>
              <Text style={styles.savedLine}>{saved.phone}</Text>
              {address ? <Text style={styles.savedLine}>{address}</Text> : null}
              <PrimaryButton label={t('account_clear_saved')} onPress={clearSaved} variant="outline" />
            </>
          ) : (
            <Text style={styles.savedLine}>{t('account_saved_none')}</Text>
          )}
          {cleared ? <Text style={styles.notice}>{t('account_cleared')}</Text> : null}
        </Card>

        <Text style={styles.heading}>{t('account_legal')}</Text>
        <Card>
          {(Object.keys(LEGAL_DOCS) as (keyof typeof LEGAL_DOCS)[]).map((doc, index) => (
            <View key={doc}>
              {index > 0 ? <View style={styles.divider} /> : null}
              <Pressable
                accessibilityRole="link"
                onPress={() => router.push(`/legal/${doc}`)}
                style={styles.linkRow}>
                <Text style={styles.linkText}>{t(LEGAL_DOCS[doc].title)}</Text>
                <Text style={styles.chevron}>›</Text>
              </Pressable>
            </View>
          ))}
        </Card>
      </View>
    </ScrollView>
  );
}

function Switch({ value, onToggle }: { value: boolean; onToggle: () => void }) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      onPress={onToggle}
      style={[styles.track, value && styles.trackOn]}>
      <View style={[styles.thumb, value && styles.thumbOn]} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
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
  heading: {
    ...typography.subheading,
    color: colors.neutral900,
    marginTop: spacing.xs,
  },
  divider: {
    height: 1,
    backgroundColor: colors.neutral200,
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
  },
  linkText: {
    ...typography.bodyStrong,
    fontSize: 16,
    color: colors.neutral900,
  },
  signOut: {
    color: colors.neutral700,
  },
  danger: {
    color: colors.error,
  },
  chevron: {
    ...typography.heading,
    color: colors.neutral400,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  toggleText: {
    flex: 1,
    gap: 2,
  },
  description: {
    ...typography.bodySmall,
    color: colors.neutral500,
  },
  track: {
    width: 48,
    height: 28,
    borderRadius: radius.pill,
    backgroundColor: colors.neutral200,
    padding: 3,
    justifyContent: 'center',
    transitionDuration: '200ms',
    transitionProperty: ['background-color'],
  } as object,
  trackOn: {
    backgroundColor: colors.success,
  },
  thumb: {
    width: 22,
    height: 22,
    borderRadius: radius.pill,
    backgroundColor: colors.white,
    alignSelf: 'flex-start',
    transitionDuration: '200ms',
    transitionProperty: ['transform'],
  } as object,
  thumbOn: {
    alignSelf: 'flex-end',
  },
  notice: {
    ...typography.label,
    color: colors.warning,
  },
  savedName: {
    ...typography.subheading,
    fontSize: 16,
    color: colors.neutral900,
  },
  savedLine: {
    ...typography.body,
    color: colors.neutral700,
  },
});
