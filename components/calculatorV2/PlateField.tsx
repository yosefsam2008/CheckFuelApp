// The way in to the app's special feature, as a form field: what to fill in, why, and an empty plate with a blinking caret.
// Never a wide yellow strip with a button on it: that read as an ad.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { colors } from '../../constants/colors';
import { haptic, useLoop } from '../../constants/motion';
import { LTR } from '../../constants/rtl';
import { plate as P } from '../../constants/theme';
import { Rubik } from '../../constants/themeV2';
import { PressableScale } from '../calculator/PressableScale';

function Caret() {
  const blink = useLoop(1000, { rest: 0 }); // reduced motion: a steady caret
  const style = useAnimatedStyle(() => ({ opacity: blink.value < 0.5 ? 1 : 0 }));
  return <Animated.View style={[styles.caret, style]} />;
}

export function PlateField({ onPress }: { onPress: () => void }) {
  return (
    <PressableScale
      style={styles.row}
      scaleTo={0.98}
      onPress={() => {
        haptic.press();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel="מספר הרכב שלכם, כדי שהמחיר יהיה מדויק"
      accessibilityHint="פותח הקלדת מספר רכב"
    >
      <View style={styles.text}>
        <Text style={styles.label}>מספר הרכב שלכם</Text>
        <Text style={styles.why}>כדי שהמחיר יהיה מדויק</Text>
      </View>
      <View {...LTR.props} style={[styles.plate, LTR.style]}>
        <View style={styles.band}>
          <Text style={styles.il} maxFontSizeMultiplier={1}>IL</Text>
        </View>
        <View style={styles.number}>
          <Caret />
          <Text style={styles.digits} numberOfLines={1} maxFontSizeMultiplier={1}>
            00-000-00
          </Text>
        </View>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  text: { flex: 1, minWidth: 0, gap: 2, paddingStart: 4 },
  label: { fontFamily: Rubik.bold, fontSize: 16, color: colors.text },
  why: { fontFamily: Rubik.medium, fontSize: 13, color: colors.accentText },
  plate: { width: 144, height: 44, flexDirection: 'row', borderRadius: 8, borderWidth: 2, borderColor: P.ink, backgroundColor: P.fill, overflow: 'hidden' },
  band: { width: 18, backgroundColor: P.strip, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 4 },
  il: { fontFamily: Rubik.bold, fontSize: 9, color: P.stripText },
  number: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 2 },
  caret: { width: 2, height: 24, borderRadius: 1, backgroundColor: P.ink },
  digits: { fontFamily: Rubik.bold, fontSize: 19, letterSpacing: 0.3, color: P.ink, opacity: 0.35, fontVariant: ['tabular-nums'] },
});
