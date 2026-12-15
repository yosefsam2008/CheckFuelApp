// Custom switch: the native Android Switch draws its thumb outside the track under forced RTL.
// Track and knob sit in an LTR layer so I18nManager can't flip the offset; off = knob on the right (RTL start).
import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle, useDerivedValue, withTiming } from 'react-native-reanimated';
import { colors } from '../../constants/colors';
import { LTR, NO_TOUCH } from '../../constants/rtl';

const TRACK_W = 52, KNOB = 26, PAD = 3;
// onInk: on the dark route card, where the light off-track would shout
export function Toggle({ value, onChange, label, onInk }: { value: boolean; onChange: (v: boolean) => void; label: string; onInk?: boolean }) {
  const off = onInk ? colors.inkFaint : colors.disabled;
  const p = useDerivedValue(() => withTiming(value ? 1 : 0, { duration: 180 }), [value]);
  const track = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(p.value, [0, 1], [off, colors.accentTextLarge]) }));
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: -(TRACK_W - KNOB - 2 * PAD) * p.value }] }));
  return (
    <Pressable onPress={() => onChange(!value)} accessibilityRole="switch" accessibilityState={{ checked: value }} accessibilityLabel={label} hitSlop={8}>
      <Animated.View {...LTR.props} style={[styles.track, LTR.style, track]}>
        <Animated.View style={[styles.knob, NO_TOUCH, knob]} />
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  track: { width: TRACK_W, height: 32, borderRadius: 16 },
  knob: { position: 'absolute', top: PAD, left: TRACK_W - KNOB - PAD, width: KNOB, height: KNOB, borderRadius: KNOB / 2, backgroundColor: colors.textInverse },
});
