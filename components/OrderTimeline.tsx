import { Check } from 'lucide-react-native';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, typography } from '@/constants/theme';
import { useLanguage, type TranslationKey } from '@/lib/i18n';
import type { Fulfillment } from '@/lib/types';

const STEP_INDEX: Record<string, number> = {
  awaiting_payment: 0,
  payment_reported: 0,
  paid: 1,
  ready_for_pickup: 2,
  out_for_delivery: 2,
  completed: 3,
};

type Step = {
  title: TranslationKey;
  body: TranslationKey;
};

function stepsFor(fulfillment: Fulfillment): Step[] {
  return [
    { title: 'timeline_placed', body: 'timeline_placed_body' },
    { title: 'timeline_payment', body: 'timeline_payment_body' },
    fulfillment === 'delivery'
      ? { title: 'timeline_out', body: 'timeline_out_body' }
      : { title: 'timeline_ready', body: 'timeline_ready_body' },
    { title: 'timeline_done', body: 'timeline_done_body' },
  ];
}

type OrderTimelineProps = {
  status: string;
  fulfillment: Fulfillment;
};

/** Vertical progress list for the post-purchase flow. Completed steps get a
 * check, the current step is highlighted, future steps stay muted. */
export function OrderTimeline({ status, fulfillment }: OrderTimelineProps) {
  const { t } = useLanguage();

  if (status === 'cancelled') {
    return (
      <View style={styles.cancelled}>
        <Text style={styles.cancelledText}>{t('timeline_cancelled')}</Text>
      </View>
    );
  }

  const steps = stepsFor(fulfillment);
  const currentIndex = STEP_INDEX[status] ?? 0;

  return (
    <View>
      {steps.map((step, index) => {
        const done = index < currentIndex;
        const current = index === currentIndex;
        const last = index === steps.length - 1;

        return (
          <View key={step.title} style={styles.step}>
            <View style={styles.markerColumn}>
              <View
                style={[
                  styles.marker,
                  done && styles.markerDone,
                  current && styles.markerCurrent,
                ]}>
                {done ? (
                  <Check size={14} color={colors.white} strokeWidth={3} />
                ) : (
                  <View style={[styles.dot, current && styles.dotCurrent]} />
                )}
              </View>
              {last ? null : <View style={[styles.connector, done && styles.connectorDone]} />}
            </View>
            <View style={styles.stepText}>
              <Text style={[styles.title, current && styles.titleCurrent, !done && !current && styles.titleMuted]}>
                {t(step.title)}
              </Text>
              <Text style={[styles.body, !done && !current && styles.bodyMuted]}>{t(step.body)}</Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  step: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  markerColumn: {
    alignItems: 'center',
    width: 28,
  },
  marker: {
    width: 28,
    height: 28,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.neutral200,
    backgroundColor: colors.white,
  },
  markerDone: {
    backgroundColor: colors.success,
    borderColor: colors.success,
  },
  markerCurrent: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryTint,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.neutral200,
  },
  dotCurrent: {
    backgroundColor: colors.primary,
  },
  connector: {
    width: 2,
    flex: 1,
    minHeight: 26,
    backgroundColor: colors.neutral200,
  },
  connectorDone: {
    backgroundColor: colors.success,
  },
  stepText: {
    flex: 1,
    paddingBottom: spacing.sm,
    gap: 2,
  },
  title: {
    ...typography.bodyStrong,
    color: colors.neutral900,
  },
  titleCurrent: {
    color: colors.primary,
  },
  titleMuted: {
    color: colors.neutral500,
  },
  body: {
    ...typography.bodySmall,
    color: colors.neutral700,
  },
  bodyMuted: {
    color: colors.neutral400,
  },
  cancelled: {
    backgroundColor: colors.errorTint,
    borderRadius: radius.sm,
    padding: spacing.sm,
  },
  cancelledText: {
    ...typography.bodySmall,
    color: colors.error,
  },
});
