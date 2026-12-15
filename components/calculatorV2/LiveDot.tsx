// "Online" mark: a green dot with a ring that keeps spreading from it. Still under reduced motion.
import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { colors } from '../../constants/colors';
import { ease } from '../../constants/motion';

export function LiveDot() {
  const reduced = useReducedMotion();
  const p = useSharedValue(0);
  useEffect(() => {
    if (!reduced) p.value = withRepeat(withTiming(1, { duration: 1600, easing: ease.out }), -1);
    return () => cancelAnimation(p);
  }, [reduced, p]);
  const ring = useAnimatedStyle(() => ({ opacity: 0.55 * (1 - p.value), transform: [{ scale: 1 + 1.6 * p.value }] }));
  return (
    <View style={styles.box}>
      <Animated.View style={[styles.dot, styles.ring, ring]} />
      <View style={styles.dot} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { width: 8, height: 8, marginHorizontal: 5 }, // the margin is the ring's room
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.accent },
  ring: { position: 'absolute' },
});
