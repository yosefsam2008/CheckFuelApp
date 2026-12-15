// Result screen: route choice, the dark cost card, the split with passengers, navigation. The trip is saved by itself.
// Motion: the screen slides in as one piece, then one hero (the total's digit roll); the rest only answers an event.
import Check from 'lucide-react-native/dist/esm/icons/check';
import ChevronDown from 'lucide-react-native/dist/esm/icons/chevron-down';
import ChevronLeft from 'lucide-react-native/dist/esm/icons/chevron-left';
import ChevronRight from 'lucide-react-native/dist/esm/icons/chevron-right';
import Navigation from 'lucide-react-native/dist/esm/icons/navigation';
import Send from 'lucide-react-native/dist/esm/icons/send';
import Route from 'lucide-react-native/dist/esm/icons/route';
import TriangleAlert from 'lucide-react-native/dist/esm/icons/triangle-alert';
import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Linking, Modal, Platform, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import Animated, {
  EntryExitAnimationFunction,
  FadeIn,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { captureRef } from 'react-native-view-shot';
import { PressableScale } from '../calculator/PressableScale';
import { RollingNumber } from '../motion/RollingNumber';
import { DUR, haptic, spring } from '../../constants/motion';
import { LTR } from '../../constants/rtl';
import { colors } from '../../constants/colors';
import { Rubik } from '../../constants/themeV2';
import type { ResultData } from '../../hooks/useFuelCalculator';
import { formatAmount, formatMoney, roundHalf } from '../../lib/format';
import { createBill } from '../../lib/bill';
import { shareSplit } from '../../lib/growth';
import type { TripBill } from '../../types/trip';
import type { RouteOption } from '../../lib/route';
import { formatDuration, RouteCards } from './RouteCards';
import { PlateField } from './PlateField';
import { ShareCard } from './ShareCard';

const BannerAd = Platform.OS === 'web' ? () => null : require('../BannerAd').default;

const MAX_PAX = 8;
const TOTAL_DELAY = 320; // the roll starts once the screen has slid in

export interface ResultRoutes {
  options: RouteOption[];
  costs: (number | null)[];
  tolls?: number[];
  /** routes with a toll the cost leaves out */
  unpriced: boolean[];
  selected: number;
  cheapest: number;
  onSelect: (i: number) => void;
}

interface Props {
  visible: boolean;
  data: ResultData | null;
  /** route choice; absent in manual-distance mode */
  routes?: ResultRoutes;
  /** clears the remembered ₪ per km */
  onRemoveExtra: () => void;
  /** the split went out with this bill (the screen keeps it on the history record) */
  onBillShared: (bill: TripBill) => void;
  onClose: () => void;
  /** set when the trip was priced with a typical car: offers the exact price by license plate */
  onAddVehicle?: () => void;
}

export function ResultV2(props: Props) {
  // the Modal mounts its children only while open, so the roll and the landing haptic start on every open
  return (
    <Modal visible={props.visible} animationType="slide" onRequestClose={props.onClose} statusBarTranslucent>
      {props.data && <ResultBody {...props} data={props.data} />}
    </Modal>
  );
}

function ResultBody({ visible, data, routes, onRemoveExtra, onBillShared, onClose, onAddVehicle }: Props & { data: ResultData }) {
  const insets = useSafeAreaInsets();
  const [pax, setPax] = useState(2);
  const [paxDir, setPaxDir] = useState<1 | -1>(1);
  const [landed, setLanded] = useState(false); // the total's entry roll has landed
  const totalCost = data.result.totalCost + data.toll + data.extra; // fuel, road 6 and the ₪ per km: what the trip costs, split and shared
  const total = formatAmount(totalCost, 0);
  const cardRef = useRef<View>(null);
  const onToll = (i: number) => !!routes && (!!routes.tolls?.[i] || routes.unpriced[i]);
  const avoidTolls = !!routes && !onToll(routes.selected) && routes.options.some((_, i) => onToll(i));
  const reduced = useReducedMotion();
  const shake = useSharedValue(0);
  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }));
  const pop = useSharedValue(1);
  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));

  useEffect(() => {
    if (visible) AccessibilityInfo.announceForAccessibility(`העלות המשוערת לנסיעה ${total} שקלים`);
  }, [visible, total]);

  const { result, unitPrice, vehicle, roundTrip, from, to, toll, extra } = data;
  const [details, setDetails] = useState(false);
  const [moreRoutes, setMoreRoutes] = useState(false);
  const ev = result.energyType === 'electricity';
  const perPerson = roundHalf(totalCost / pax); // same rounding as formatShare
  const stepPax = (d: 1 | -1) => {
    const next = pax + d;
    if (next < 1 || next > MAX_PAX) {
      haptic.warn();
      if (!reduced) {
        const step = (x: number) => withTiming(x, { duration: 48 });
        shake.value = withSequence(step(-6), step(6), step(-4), step(4), step(0));
      }
      return;
    }
    haptic.press();
    setPaxDir(d);
    setPax(next);
    if (!reduced) pop.value = withSequence(withTiming(1.08, { duration: 90 }), withSpring(1, spring.snappy));
  };
  // the bill this screen last shared: the same split again reuses its link; a change (passengers, route) replaces it
  const lastBill = useRef<{ bill: TripBill; pax: number; total: number } | null>(null);
  const share = async () => {
    const prev = lastBill.current;
    const same = prev && prev.pax === pax && Math.abs(prev.total - totalCost) < 0.01;
    // the picture and the bill are bonuses: if either fails, the text (with the download link) still goes out
    const [image, bill] = await Promise.all([
      captureRef(cardRef, { format: 'png', quality: 0.9, result: 'tmpfile', width: 1080, height: 1350 }).catch(() => undefined),
      same ? prev.bill : createBill({ from, to, km: result.distance, roundTrip, total: totalCost, toll, extra, people: pax }, prev?.bill),
    ]);
    if (bill) lastBill.current = { bill, pax, total: totalCost };
    const r = await shareSplit({ total: totalCost, km: result.distance, roundTrip, from, to, people: pax }, image, bill?.url);
    if (bill && r.action === Share.sharedAction) onBillShared(bill);
    return r;
  };
  const route = routes?.options[routes.selected];
  const manyRoutes = !!routes && routes.options.length > 1;
  const money = (n: number) => formatMoney(n, { decimals: 0 });

  return (
    <View style={styles.screen}>
      {/* the heavy parts (the share picture, the ad) wait for the total to land: mounting them earlier made the entrance stutter */}
      {landed && <ShareCard ref={cardRef} from={from} to={to} km={result.distance} roundTrip={roundTrip} total={totalCost} toll={toll} extra={extra} pax={pax} perPerson={perPerson} />}
      <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingTop: insets.top + 14, paddingBottom: insets.bottom + 16 }]}>
        <View style={styles.top}>
          <Pressable style={styles.iconBtn} onPress={onClose} accessibilityRole="button" accessibilityLabel="חזרה">
            <ChevronRight size={20} color={colors.text} strokeWidth={2} />
          </Pressable>
          <View style={styles.titleBox}>
            <Text style={styles.title} numberOfLines={1}>
              {from && to ? `${from} ← ${to}` : `${Math.round(result.distance)} ק״מ`}
            </Text>
            {route && (
              <Text style={styles.small} numberOfLines={1}>
                {route.name ? `דרך ${route.name}` : 'המסלול המהיר'} · {formatDuration(route.durationMin)}
              </Text>
            )}
          </View>
          <View style={styles.iconSpacer} />
        </View>

        {manyRoutes && (
          <View style={styles.routeBar}>
            <View style={styles.routeNote}>
              {routes.selected === routes.cheapest && <Check size={16} color={colors.accentText} strokeWidth={2.6} />}
              <Text style={styles.routeNoteText} numberOfLines={1}>
                {routes.selected === routes.cheapest ? 'מצאנו לכם את המסלול הזול ביותר' : 'בחרתם מסלול אחר'}
              </Text>
            </View>
            <Pressable style={styles.linkBtn} hitSlop={8} onPress={() => setMoreRoutes((v) => !v)} accessibilityRole="button" accessibilityState={{ expanded: moreRoutes }}>
              <Text style={styles.link}>{moreRoutes ? 'סגירה' : 'מסלולים אחרים'}</Text>
            </Pressable>
          </View>
        )}
        {manyRoutes && moreRoutes && (
          <Animated.View entering={reduced ? undefined : FadeIn.duration(200)}>
            <RouteCards {...routes} />
          </Animated.View>
        )}

        <View style={styles.hero}>
          <Text style={styles.heroLabel} numberOfLines={1}>
            {ev ? 'עלות הטעינה' : 'עלות הנסיעה'}
          </Text>
          <View {...LTR.props} style={[styles.totalRow, LTR.style]} accessible accessibilityLabel={`${total} שקלים`}>
            <Text style={styles.heroShekel}>₪</Text>
            <RollingNumber
              value={Math.round(totalCost)}
              delay={TOTAL_DELAY}
              duration={800}
              fontSize={72}
              fontFamily={Rubik.extra}
              color={colors.textInverse}
              dimColor={colors.inkFaint}
              onLanded={() => {
                haptic.success();
                setLanded(true);
              }}
            />
          </View>
          {(toll > 0 || data.unpricedTolls.length > 0) && (
            <View style={styles.chips}>
              {toll > 0 && (
                <View style={styles.chip}>
                  <Route size={13} color={colors.accent} strokeWidth={2.4} />
                  <Text style={styles.chipText}>כולל כביש אגרה (כביש 6)</Text>
                </View>
              )}
              {data.unpricedTolls.length > 0 && (
                <View style={[styles.chip, styles.chipWarn]}>
                  <TriangleAlert size={13} color={colors.dangerOnInverse} strokeWidth={2.4} />
                  <Text style={[styles.chipText, { color: colors.dangerOnInverse }]}>יש אגרה שלא נכללה: {data.unpricedTolls.join(', ')}</Text>
                </View>
              )}
            </View>
          )}
          <Pressable style={styles.sumRow} onPress={() => setDetails((v) => !v)} accessibilityRole="button" accessibilityLabel="פירוט" accessibilityState={{ expanded: details }}>
            <Text style={styles.heroLabel} numberOfLines={1}>
              {Math.round(result.distance)} ק״מ{roundTrip ? ' הלוך-חזור' : ''}
            </Text>
            <View style={styles.sumToggle}>
              <Text style={styles.sumToggleText}>פירוט</Text>
              <ChevronDown size={16} color={colors.textInverse} strokeWidth={2.4} style={details && styles.flip} />
            </View>
          </Pressable>
          {details && (
            <Animated.View entering={reduced ? undefined : FadeIn.duration(200)} style={styles.bill}>
              <Line label={onAddVehicle ? 'רכב (הערכה)' : 'רכב'} value={onAddVehicle ? `${vehicle.name} ממוצע` : vehicle.name} />
              <Line label={`${ev ? 'חשמל' : 'דלק'}: ${formatAmount(result.fuelConsumed, 1)} ${ev ? 'קוט״ש' : 'ליטר'} × ${formatMoney(unitPrice)}`} value={money(result.totalCost)} />
              {toll > 0 && <Line label="כביש 6" value={money(toll)} />}
              {extra > 0 && <Line label="תוספת לק״מ" value={money(extra)} />}
              <Line label="סה״כ" value={money(totalCost)} strong />
            </Animated.View>
          )}
          {/* the ₪ per km is remembered between trips, so a forgotten one is said here and goes away in one tap */}
          {extra > 0 && (
            <View style={styles.extra}>
              <Text style={styles.extraText}>כולל {money(extra)} תוספת לק״מ שהגדרתם</Text>
              <Pressable style={styles.extraOff} onPress={onRemoveExtra} hitSlop={8} accessibilityRole="button" accessibilityLabel="הסרת התוספת לק״מ">
                <Text style={styles.extraOffText}>הסרה</Text>
              </Pressable>
            </View>
          )}
        </View>

        {onAddVehicle && (
          <View style={[styles.card, styles.exact]}>
            <PlateField onPress={onAddVehicle} />
          </View>
        )}

        <View style={styles.card}>
          <View style={styles.shareTop}>
            <Text style={styles.question}>כמה אנשים בנסיעה?</Text>
            <View style={{ alignItems: 'center' }}>
              <Animated.View style={[styles.stepper, shakeStyle]}>
                <PressableScale style={styles.stepBtn} scaleTo={0.92} onPress={() => stepPax(1)} accessibilityState={{ disabled: pax >= MAX_PAX }} accessibilityRole="button" accessibilityLabel="הוסף נוסע">
                  <Text style={styles.stepText}>+</Text>
                </PressableScale>
                <PaxCount value={pax} dir={paxDir} />
                <PressableScale style={styles.stepBtn} scaleTo={0.92} onPress={() => stepPax(-1)} accessibilityState={{ disabled: pax <= 1 }} accessibilityRole="button" accessibilityLabel="הסר נוסע">
                  <Text style={styles.stepText}>−</Text>
                </PressableScale>
              </Animated.View>
            </View>
          </View>
          {pax > 1 && (
            <View style={styles.each} accessible accessibilityLabel={`כל אחד משלם ${formatAmount(perPerson, Number.isInteger(perPerson) ? 0 : 1)} שקלים`}>
              <Text style={styles.eachLabel}>כל אחד משלם</Text>
              <Animated.View {...LTR.props} style={[styles.totalRow, LTR.style, popStyle]}>
                <Text style={styles.eachShekel}>₪</Text>
                <RollingNumber
                  value={perPerson}
                  decimals={Number.isInteger(perPerson) ? 0 : 1}
                  play={landed}
                  duration={500}
                  spinsByPlace={[1, 0]}
                  fontSize={36}
                  fontFamily={Rubik.extra}
                  color={colors.text}
                  dimColor={colors.disabled}
                />
              </Animated.View>
            </View>
          )}
          {/* with passengers it sends the bill page (Bit or PayBox, "שילמתי"); alone it just shares the result */}
          <ShareButton share={share} label={pax > 1 ? 'בקשו מהחברים בביט' : 'שתפו את החישוב'} />
        </View>

        {!!data.destination && (
          <PressableScale
            style={styles.navBtn}
            scaleTo={0.97}
            onPress={() => Linking.openURL(`https://waze.com/ul?navigate=yes&q=${encodeURIComponent(data.destination)}${avoidTolls ? '&avoid_tolls=true' : ''}`)}
            accessibilityRole="button"
          >
            <View style={styles.wazeTile}>
              <Navigation size={18} color="#FFFFFF" strokeWidth={2.4} fill="#FFFFFF" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.navText}>ניווט ב-Waze</Text>
              {avoidTolls && <Text style={styles.small}>בלי אגרה, כמו המסלול שבחרתם</Text>}
            </View>
            <ChevronLeft size={18} color={colors.textMuted} strokeWidth={2} />
          </PressableScale>
        )}

        {landed && <BannerAd />}
      </ScrollView>
    </View>
  );
}

/** One row of the breakdown: label at the start, amount at the end */
function Line({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <View style={[styles.line, strong && styles.lineSum]}>
      <Text style={[styles.lineLabel, strong && styles.lineStrong]} numberOfLines={1}>
        {label}
      </Text>
      <Text style={[styles.lineValue, strong && styles.lineStrong]}>{value}</Text>
    </View>
  );
}

/** Passenger count: the new digit slides in 10px from below on + (from above on −); the old one just goes.
 * No `exiting`: on Android it kept the digit's card alive on a blank white page while the result screen closed. */
function PaxCount({ value, dir }: { value: number; dir: 1 | -1 }) {
  const reduced = useReducedMotion();
  const dy = reduced ? 0 : 10 * dir;
  const ms = reduced ? DUR.fade : 220;
  const entering: EntryExitAnimationFunction = () => {
    'worklet';
    return {
      initialValues: { opacity: 0, transform: [{ translateY: dy }] },
      animations: { opacity: withTiming(1, { duration: ms }), transform: [{ translateY: withTiming(0, { duration: ms }) }] },
    };
  };
  return (
    <View style={styles.pax} accessibilityLiveRegion="polite" accessibilityLabel={`${value} נוסעים`}>
      <Animated.Text key={value} entering={entering} style={styles.paxText}>
        {value}
      </Animated.Text>
    </View>
  );
}

/** The share button: only a completed share answers (plane flies off, check + "נשלח!" for 1.5s, then back). Cancel = nothing.
 * While the bill link is made (up to a few seconds offline) the label says so and a second tap is ignored. */
function ShareButton({ share, label, sub }: { share: () => Promise<{ action: string }>; label: string; sub?: string }) {
  const reduced = useReducedMotion();
  const [busy, setBusy] = useState(false);
  const fly = useSharedValue(0); // plane flight 0..1
  const sent = useSharedValue(0); // crossfade plane + label -> check + "נשלח!"
  const pop = useSharedValue(1); // check scale
  const plane = useAnimatedStyle(() => ({
    opacity: 1 - sent.value,
    transform: [{ translateX: -24 * fly.value }, { rotate: `${-12 * fly.value}deg` }],
  }));
  const check = useAnimatedStyle(() => ({ opacity: sent.value, transform: [{ scale: pop.value }] }));
  const idleLabel = useAnimatedStyle(() => ({ opacity: 1 - sent.value }));
  const sentLabel = useAnimatedStyle(() => ({ opacity: sent.value }));

  const press = async () => {
    if (busy) return;
    setBusy(true);
    const r = await share().catch(() => null);
    setBusy(false);
    if (r?.action !== Share.sharedAction) return;
    const hold = 1500;
    if (reduced) {
      sent.value = withSequence(withTiming(1, { duration: DUR.fade }), withDelay(hold, withTiming(0, { duration: DUR.fade })));
      return;
    }
    sent.value = withSequence(withTiming(1, { duration: 280 }), withDelay(hold - 280, withTiming(0, { duration: 200 })));
    fly.value = withSequence(withTiming(1, { duration: 280 }), withDelay(hold, withTiming(0, { duration: 0 })));
    pop.value = 0.6;
    pop.value = withSpring(1, spring.snappy);
  };

  return (
    <PressableScale style={styles.shareBtn} scaleTo={0.97} onPress={press} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ busy }}>
      <View style={styles.shareIcon}>
        <Animated.View style={plane}>
          <Send size={18} color={colors.onAccent} strokeWidth={2} />
        </Animated.View>
        <Animated.View style={[StyleSheet.absoluteFill, styles.center, check]}>
          <Check size={18} color={colors.onAccent} strokeWidth={2.4} />
        </Animated.View>
      </View>
      <View>
        <Animated.Text style={[styles.shareBtnText, idleLabel]}>{busy ? 'מכין את הקישור…' : label}</Animated.Text>
        {!!sub && <Animated.Text style={[styles.shareSub, idleLabel]}>{sub}</Animated.Text>}
        <Animated.View style={[StyleSheet.absoluteFill, styles.sentBox, sentLabel]}>
          <Text style={styles.shareBtnText}>נשלח!</Text>
        </Animated.View>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  content: { paddingHorizontal: 16, gap: 12 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  iconBtn: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surfaceRaised, alignItems: 'center', justifyContent: 'center' },
  iconSpacer: { width: 44 }, // keeps the title centred opposite the back button
  titleBox: { flex: 1, alignItems: 'center' },
  small: { fontFamily: Rubik.regular, fontSize: 13, color: colors.textMuted },
  title: { fontFamily: Rubik.bold, fontSize: 18, color: colors.text },
  hero: { backgroundColor: colors.surfaceInverse, borderRadius: 24, paddingVertical: 20, paddingHorizontal: 22, gap: 4 },
  heroLabel: { fontFamily: Rubik.regular, fontSize: 14, lineHeight: 20, color: colors.textMutedInverse },
  totalRow: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 4 },
  heroShekel: { fontFamily: Rubik.bold, fontSize: 36, color: colors.accent },
  extra: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 8, borderTopWidth: 1, borderTopColor: colors.lineInverse, paddingTop: 10 },
  extraText: { flexShrink: 1, fontFamily: Rubik.medium, fontSize: 14, lineHeight: 20, color: colors.dangerOnInverse },
  extraOff: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 },
  extraOffText: { fontFamily: Rubik.semi, fontSize: 14, color: colors.textInverse, textDecorationLine: 'underline' },
  card: { backgroundColor: colors.surfaceRaised, borderWidth: 1, borderColor: colors.line, borderRadius: 24, padding: 18, gap: 16 },
  exact: { padding: 12 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 2, backgroundColor: colors.surfaceSunken, borderRadius: 14, padding: 3 },
  stepBtn: { width: 44, height: 44, borderRadius: 11, backgroundColor: colors.surfaceRaised, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontFamily: Rubik.regular, fontSize: 22, color: colors.text },
  pax: { width: 30, height: 24, alignItems: 'center', justifyContent: 'center' },
  paxText: { position: 'absolute', fontFamily: Rubik.bold, fontSize: 18, color: colors.text, fontVariant: ['tabular-nums'] },
  shareTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  question: { flexShrink: 1, fontFamily: Rubik.bold, fontSize: 16, color: colors.text },
  each: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 14 },
  eachLabel: { fontFamily: Rubik.regular, fontSize: 15, color: colors.textMuted },
  eachShekel: { fontFamily: Rubik.bold, fontSize: 20, color: colors.accentText },
  shareBtn: { height: 52, borderRadius: 16, backgroundColor: colors.accent, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  shareIcon: { width: 22, height: 22, alignItems: 'center', justifyContent: 'center' },
  shareSub: { fontFamily: Rubik.regular, fontSize: 13, color: colors.onAccent, opacity: 0.75 },
  sentBox: { alignItems: 'center', justifyContent: 'center' },
  center: { alignItems: 'center', justifyContent: 'center' },
  centerText: { textAlign: 'center' },
  shareBtnText: { fontFamily: Rubik.bold, fontSize: 16, color: colors.onAccent },
  navBtn: { minHeight: 64, borderRadius: 20, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surfaceRaised, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 10 },
  // Waze's light blue, so the row reads as "opens Waze" at a glance
  wazeTile: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#33CCFF', alignItems: 'center', justifyContent: 'center' },
  navText: { fontFamily: Rubik.bold, fontSize: 16, color: colors.text },
  routeBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: 4 },
  routeNote: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  routeNoteText: { flexShrink: 1, fontFamily: Rubik.semi, fontSize: 14, color: colors.accentText },
  linkBtn: { minHeight: 44, justifyContent: 'center' },
  link: { fontFamily: Rubik.medium, fontSize: 14, color: colors.text, textDecorationLine: 'underline' },
  sumRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 44, marginTop: 6, borderTopWidth: 1, borderTopColor: colors.lineInverse },
  sumToggle: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  sumToggleText: { fontFamily: Rubik.semi, fontSize: 14, color: colors.textInverse },
  flip: { transform: [{ rotate: '180deg' }] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 999, borderWidth: 1, borderColor: colors.lineInverse, paddingVertical: 5, paddingHorizontal: 10, maxWidth: '100%' },
  chipWarn: { borderColor: colors.dangerOnInverse },
  chipText: { flexShrink: 1, fontFamily: Rubik.medium, fontSize: 13, color: colors.textInverse },
  bill: { paddingBottom: 4, gap: 2 },
  line: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, paddingVertical: 4 },
  lineSum: { borderTopWidth: 1, borderTopColor: colors.lineInverse, borderStyle: 'dashed', marginTop: 4, paddingTop: 8 },
  lineLabel: { flexShrink: 1, fontFamily: Rubik.regular, fontSize: 14, color: colors.textMutedInverse },
  lineValue: { fontFamily: Rubik.medium, fontSize: 14, color: colors.textInverse },
  lineStrong: { fontFamily: Rubik.bold, color: colors.accent },
});
