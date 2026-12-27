import { SegmentedControl } from '@/components/SegmentedControl';
import { LANGUAGE_OPTIONS, useLanguage, type Language } from '@/lib/i18n';

/**
 * Language selector over the shared LANGUAGE_OPTIONS (mn default, en, ko).
 * Owned by DAISO-APP-CHANGES-2026-12-26 Part 5; TopBar imports this.
 */
export function LanguageSwitcher() {
  const { language, setLanguage } = useLanguage();

  return (
    <SegmentedControl<Language>
      options={LANGUAGE_OPTIONS.map((option) => ({
        value: option.value,
        label: option.label,
      }))}
      value={language}
      onChange={setLanguage}
    />
  );
}
