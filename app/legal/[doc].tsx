import { useLocalSearchParams, useRouter } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { BackLink, ScreenTitle, TopBar } from '@/components/ScreenHeader';
import { LEGAL_DOCS, isLegalDoc } from '@/lib/legal';
import { useLanguage } from '@/lib/i18n';
import { colors, fonts, radius, spacing } from '@/constants/theme';

export default function LegalScreen() {
  const router = useRouter();
  const { t, language } = useLanguage();
  const { doc } = useLocalSearchParams<{ doc?: string }>();

  if (!isLegalDoc(doc)) {
    return (
      <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
        <TopBar />
        <View style={styles.section}>
          <BackLink label={t('back')} onPress={() => router.back()} />
          <Text style={styles.body}>{t('load_error')}</Text>
        </View>
      </ScrollView>
    );
  }

  const info = LEGAL_DOCS[doc];
  const paragraphs = language === 'mn' ? info.mn : info.en;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <TopBar />
      <View style={styles.section}>
        <BackLink label={t('back')} onPress={() => router.back()} />
        <ScreenTitle title={t(info.title)} />
        <View style={styles.card}>
          {paragraphs.map((paragraph, index) => (
            <Text key={index} style={styles.body}>
              {paragraph}
            </Text>
          ))}
        </View>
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
    maxWidth: 720,
    width: '100%',
    alignSelf: 'center',
    gap: spacing.md,
  },
  section: {
    paddingHorizontal: spacing.sm,
    gap: spacing.sm,
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.neutral200,
    padding: spacing.sm,
    gap: spacing.sm,
  },
  body: {
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 23,
    color: colors.neutral700,
  },
});
