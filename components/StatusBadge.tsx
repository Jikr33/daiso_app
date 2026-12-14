import { StyleSheet, Text, View } from 'react-native';
import { radius, semantic, typography } from '@/constants/theme';
import { statusTranslationKey } from '@/lib/order-status';
import { useLanguage } from '@/lib/i18n';

type StatusTone = { background: string; foreground: string };

function toneFor(status: string): StatusTone {
  const tones = semantic.status as Record<string, StatusTone | undefined>;
  return tones[status] ?? semantic.status.other;
}

/** Colored pill for an order status. Single source of status wording and
 * colors so my-orders, tracking, order detail and payment agree. */
export function StatusBadge({ status }: { status: string }) {
  const { t } = useLanguage();
  const tone = toneFor(status);

  return (
    <View style={[styles.badge, { backgroundColor: tone.background }]}>
      <Text style={[styles.text, { color: tone.foreground }]} numberOfLines={1}>
        {t(statusTranslationKey(status))}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  text: {
    ...typography.caption,
    fontFamily: typography.label.fontFamily,
  },
});
