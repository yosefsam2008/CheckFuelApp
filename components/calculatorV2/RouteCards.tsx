// Route choice (2-3 routes): a light segmented control, one option per route with its name, cost and time; green dot =
// cheapest. Every option keeps its price, the selected one included; only its background changes (a crossfade).
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { DUR, haptic } from '../../constants/motion';
import { colors } from '../../constants/colors';
import { Rubik } from '../../constants/themeV2';
import { formatAmount } from '../../lib/format';
import type { RouteOption } from '../../lib/route';

export const routeName = (o: RouteOption, i: number) => o.name || `מסלול ${i + 1}`;

/** 42 -> "42 דק׳", 75 -> "1:15 ש׳" */
export const formatDuration = (min: number) => (min < 60 ? `${min} דק׳` : `${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')} ש׳`);

interface Props {
  options: RouteOption[];
  /** fuel plus road 6 toll */
  costs: (number | null)[];
  /** road 6 toll per route, 0 off road 6 */
  tolls?: number[];
  selected: number;
  cheapest: number;
  onSelect: (i: number) => void;
}

export function RouteCards({ options, costs, selected, cheapest, onSelect }: Props) {
  const fade = { transitionDuration: `${useReducedMotion() ? DUR.fade : 200}ms` };
  return (
    <View style={styles.row} accessibilityRole="radiogroup" accessibilityLabel="בחירת מסלול">
      {options.map((o, i) => {
        const on = i === selected;
        const time = formatDuration(o.durationMin);
        const cost = costs[i];
        return (
          <Pressable
            key={i}
            style={styles.slot}
            onPress={() => {
              if (on) return;
              haptic.select();
              onSelect(i);
            }}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            accessibilityLabel={`${routeName(o, i)}, ${time}${cost == null ? '' : `, ${formatAmount(cost, 0)} שקלים`}${i === cheapest ? ', הכי זול' : ''}`}
          >
            <Animated.View style={[styles.card, on && styles.cardOn, styles.bgFade, fade]}>
              <View style={styles.nameRow}>
                {i === cheapest && <View style={styles.dot} />}
                <Text style={[styles.name, !on && styles.off]} numberOfLines={1}>
                  {routeName(o, i)}
                </Text>
              </View>
              <Text style={styles.time} numberOfLines={1}>
                {cost != null && <Text style={[styles.cost, !on && styles.off]}>{`⁦₪${formatAmount(cost, 0)}⁩ · `}</Text>}
                {time}
              </Text>
            </Animated.View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 4, backgroundColor: colors.surfaceSunken, borderRadius: 16, padding: 4 },
  slot: { flex: 1, minWidth: 0 },
  card: { flex: 1, minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: 'transparent', paddingVertical: 7, paddingHorizontal: 10, gap: 1, justifyContent: 'center' },
  cardOn: { backgroundColor: colors.surfaceRaised, borderColor: colors.line },
  bgFade: { transitionProperty: ['backgroundColor', 'borderColor'] },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.accent },
  name: { flexShrink: 1, fontFamily: Rubik.semi, fontSize: 14, color: colors.text },
  off: { color: colors.textMuted },
  time: { fontFamily: Rubik.regular, fontSize: 12, color: colors.textMuted },
  cost: { fontFamily: Rubik.bold, fontSize: 12, color: colors.text },
});
