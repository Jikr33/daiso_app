import { useRouter } from 'expo-router';
import { Search } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Logo } from '@/components/Logo';
import { SegmentedControl } from '@/components/SegmentedControl';
import { useLanguage, type Language } from '@/lib/i18n';
import { colors, spacing, typography } from '@/constants/theme';

export function TopBar() {
  const router = useRouter();
  const { t, language, setLanguage } = useLanguage();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const compact = width < 400;

  return (
    <View style={[styles.bar, { paddingTop: Math.max(insets.top, compact ? 10 : 12) }]}>
      <Logo height={compact ? 28 : 30} />
      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('search_title')}
          onPress={() => router.push('/search')}
          style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
            styles.iconButton,
            hovered && styles.iconButtonHovered,
            pressed && styles.iconButtonPressed,
          ]}>
          <Search size={compact ? 20 : 22} color={colors.neutral900} strokeWidth={2} />
        </Pressable>
        <View style={[styles.toggle, compact && styles.toggleCompact]}>
          <SegmentedControl<Language>
            options={[
              { value: 'en', label: 'EN' },
              { value: 'mn', label: 'MN' },
            ]}
            value={language}
            onChange={setLanguage}
          />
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.sm,
    paddingBottom: spacing.xs,
    backgroundColor: colors.background,
  },
  toggle: {
    width: 120,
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
  iconButtonPressed: {
    transform: [{ scale: 0.96 }],
  },
  toggleCompact: {
    width: 104,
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
