import { StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from '@/constants/theme';

type LogoProps = {
  height?: number;
};

export function Logo({ height = 32 }: LogoProps) {
  return (
    <View accessibilityLabel="Daiso Mall" style={[styles.logo, { height, width: height * 1.9 }]}>
      <Text style={[styles.logoText, { fontSize: height * 0.55 }]}>daiso</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  logo: {
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoText: {
    fontFamily: fonts.extrabold,
    color: colors.white,
    letterSpacing: -1,
  },
});
