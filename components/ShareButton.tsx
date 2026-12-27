import { useCallback, useState } from 'react';
import { Alert, Platform, Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { Share2 } from 'lucide-react-native';
import { chooseShareStrategy, type ProductSharePayload } from '@/lib/share';
import { colors, radius, spacing, typography } from '@/constants/theme';

type ShareButtonProps = {
  payload: ProductSharePayload;
  label: string;
  copiedLabel: string;
};

/**
 * Product share button (DAISO-REWRITE-06). Native platforms open the RN share
 * sheet; web uses the Web Share API when present, else copies the canonical
 * URL to the clipboard and shows inline "Link copied" feedback (Alert.alert is
 * a no-op on react-native-web, matching Cream's approach).
 */
export function ShareButton({ payload, label, copiedLabel }: ShareButtonProps) {
  const [copied, setCopied] = useState(false);

  const copyToClipboard = useCallback(async (url: string): Promise<boolean> => {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(url);
        return true;
      } catch {
        // fall through to the textarea fallback
      }
    }
    if (typeof document !== 'undefined') {
      try {
        const textarea = document.createElement('textarea');
        textarea.value = url;
        textarea.style.position = 'fixed';
        document.body.appendChild(textarea);
        textarea.select();
        const copiedNow = document.execCommand('copy');
        document.body.removeChild(textarea);
        return copiedNow;
      } catch {
        return false;
      }
    }
    return false;
  }, []);

  const handlePress = useCallback(async () => {
    const strategy = chooseShareStrategy(
      Platform.OS === 'web' ? 'web' : 'native',
      typeof navigator !== 'undefined' && typeof navigator.share === 'function',
    );

    if (strategy === 'native-share') {
      try {
        await Share.share(Platform.OS === 'ios' ? { url: payload.url } : { message: payload.message });
      } catch (error) {
        // User dismissed the sheet or the sheet failed; not a copy action.
        console.error('[ShareButton] native share failed:', error);
        Alert.alert(label, payload.url);
      }
      return;
    }

    if (strategy === 'web-share-api') {
      try {
        await navigator.share({ title: payload.title, text: payload.message, url: payload.url });
        return;
      } catch (shareError: unknown) {
        if (shareError && typeof shareError === 'object' && (shareError as { name?: string }).name === 'AbortError') {
          return; // user dismissed the share sheet - normal cancel
        }
        // fall through to clipboard copy
      }
    }

    const copiedNow = await copyToClipboard(payload.url);
    setCopied(copiedNow);
  }, [copyToClipboard, label, payload]);

  return (
    <View style={styles.wrap}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={handlePress}
        style={({ pressed }: { pressed: boolean }) => [styles.button, pressed && styles.pressed]}>
        <Share2 size={16} color={colors.primary} strokeWidth={2} />
        <Text style={styles.buttonText}>{label}</Text>
      </Pressable>
      {copied ? <Text style={styles.copied}>{copiedLabel}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.neutral200,
    alignSelf: 'flex-start',
  },
  pressed: {
    opacity: 0.85,
  },
  buttonText: {
    ...typography.label,
    color: colors.primary,
  },
  copied: {
    ...typography.caption,
    color: colors.success,
  },
});
