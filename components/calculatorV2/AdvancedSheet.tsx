// "אפשרויות מתקדמות": one line per option, everything on one screen. Closing the sheet in any way keeps the changes.
import { BottomSheetBackdrop, BottomSheetBackdropProps, BottomSheetModal, BottomSheetTextInput, BottomSheetView } from '@gorhom/bottom-sheet';
import React, { RefObject, useCallback, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PressableScale } from '../calculator/PressableScale';
import { LiveDot } from './LiveDot';
import { Segmented } from './Segmented';
import { Toggle } from './Toggle';
import { LTR, NO_OUTLINE } from '../../constants/rtl';
import { colors } from '../../constants/colors';
import { Rubik } from '../../constants/themeV2';
import type { PriceStatus } from '../../hooks/useFuelCalculator';
import { cleanPerKm, DriveMode, Octane, TripPrefs } from '../../lib/tripCost';

export interface Draft {
  octane: Octane;
  price: string;
  perKm: string; // ₪ per km as typed; '' = none
  prefs: TripPrefs;
}

export const MODES: Record<DriveMode, string> = { eco: 'חסכוני', normal: 'רגיל', sport: 'ספורט' };
const STATUS: Record<PriceStatus, string> = { live: 'מתעדכן אונליין', estimate: 'מחיר משוער', fallback: 'מחיר משוער', loading: 'בודק מחיר…' };
// same as PlaceSheet: BottomSheetTextInput's blur calls TextInput.State.currentlyFocusedInput, which web lacks
const SheetInput = Platform.OS === 'web' ? TextInput : BottomSheetTextInput;

interface Props {
  sheetRef: RefObject<BottomSheetModal | null>;
  initial: Draft; // read when the sheet opens
  showOctane: boolean; // 95/98 is petrol only
  unit: string; // "לליטר" / "לקוט״ש"
  autoPrice: (octane: Octane) => string;
  priceStatus: PriceStatus;
  onSave: (d: Draft) => void;
}

function Row({ label, sub, first, children }: { label: string; sub?: React.ReactNode; first?: boolean; children: React.ReactNode }) {
  return (
    <View style={[styles.row, !first && styles.divider]}>
      <View style={styles.rowText}>
        <Text style={styles.label}>{label}</Text>
        {sub}
      </View>
      {children}
    </View>
  );
}

function Money({ value, onChange, label, placeholder }: { value: string; onChange: (t: string) => void; label: string; placeholder?: string }) {
  return (
    <View {...LTR.props} style={[styles.money, LTR.style]}>
      <Text style={styles.shekel}>₪</Text>
      <SheetInput value={value} onChangeText={onChange} keyboardType="decimal-pad" placeholder={placeholder} placeholderTextColor={colors.textMuted} style={[styles.input, NO_OUTLINE]} accessibilityLabel={label} />
    </View>
  );
}

type BodyProps = Omit<Props, 'sheetRef' | 'onSave'> & { onClose: () => void; changed: React.MutableRefObject<Draft | null> };

function Body({ initial, showOctane, unit, autoPrice, priceStatus, onClose, changed }: BodyProps) {
  const insets = useSafeAreaInsets();
  const [d, setD] = useState(initial);
  const set = (patch: Partial<Draft>) => {
    changed.current = { ...d, ...patch };
    setD(changed.current);
  };
  const setPrefs = (patch: Partial<TripPrefs>) => set({ prefs: { ...d.prefs, ...patch } });
  const custom = parseFloat(d.price) !== parseFloat(autoPrice(d.octane));

  return (
    <BottomSheetView style={[styles.body, { paddingBottom: insets.bottom + 16 }]}>
      <Text style={styles.h2} accessibilityRole="header">
        אפשרויות מתקדמות
      </Text>

      <Row first label="מזגן">
        <Toggle value={d.prefs.ac} onChange={(ac) => setPrefs({ ac })} label="מזגן דולק" />
      </Row>

      <Row label="נהיגה">
        <Segmented
          compact
          height={36}
          value={d.prefs.mode}
          onChange={(mode) => setPrefs({ mode })}
          accessibilityLabel="סגנון נהיגה"
          options={(['eco', 'normal', 'sport'] as const).map((m) => ({ value: m, label: MODES[m] }))}
        />
      </Row>

      {showOctane && (
        <Row label="בנזין">
          <Segmented
            compact
            height={36}
            value={d.octane}
            onChange={(octane) => set({ octane, price: autoPrice(octane) })}
            accessibilityLabel="סוג בנזין"
            options={(['95', '98'] as const).map((o) => ({ value: o, label: o }))}
          />
        </Row>
      )}

      <Row
        label={`מחיר ${unit}`}
        sub={
          custom ? (
            <Pressable onPress={() => set({ price: autoPrice(d.octane) })} hitSlop={12} accessibilityRole="button">
              <Text style={[styles.sub, styles.link]}>חזרה למחיר הרגיל</Text>
            </Pressable>
          ) : (
            <View style={styles.status}>
              {priceStatus === 'live' && <LiveDot />}
              <Text style={[styles.sub, priceStatus === 'live' && styles.link]}>{STATUS[priceStatus]}</Text>
            </View>
          )
        }
      >
        <Money value={d.price} onChange={(t) => set({ price: t.replace(/[^0-9.]/g, '').slice(0, 5) })} label={`מחיר ${unit}`} />
      </Row>

      <Row label="תוספת לק״מ" sub={<Text style={styles.sub}>ביטוח או בלאי, נוסף לכל נסיעה</Text>}>
        <Money value={d.perKm} onChange={(t) => set({ perKm: cleanPerKm(t) })} label="תוספת בשקלים לכל קילומטר" placeholder="0" />
      </Row>

      <PressableScale style={styles.save} scaleTo={0.97} onPress={onClose} accessibilityRole="button">
        <Text style={styles.saveText}>שמירה</Text>
      </PressableScale>
    </BottomSheetView>
  );
}

export function AdvancedSheet({ sheetRef, onSave, ...rest }: Props) {
  const changed = useRef<Draft | null>(null); // null = nothing was touched, so closing must not overwrite anything
  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => <BottomSheetBackdrop {...props} appearsOnIndex={0} disappearsOnIndex={-1} opacity={1} style={[props.style, { backgroundColor: colors.scrim }]} pressBehavior="close" />,
    [],
  );
  return (
    <BottomSheetModal
      ref={sheetRef}
      enablePanDownToClose
      keyboardBehavior="interactive"
      keyboardBlurBehavior="restore"
      backdropComponent={renderBackdrop}
      backgroundStyle={styles.sheet}
      handleIndicatorStyle={styles.handle}
      accessibilityLabel="אפשרויות מתקדמות"
      onDismiss={() => {
        if (changed.current) onSave(changed.current);
        changed.current = null;
      }}
    >
      {/* remounts on every open, so the draft starts from the committed values */}
      <Body {...rest} changed={changed} onClose={() => sheetRef.current?.dismiss()} />
    </BottomSheetModal>
  );
}

const styles = StyleSheet.create({
  sheet: { backgroundColor: colors.surfaceRaised, borderTopLeftRadius: 28, borderTopRightRadius: 28 },
  handle: { backgroundColor: colors.disabled, width: 40, height: 5 },
  body: { paddingHorizontal: 20, paddingTop: 4 },
  h2: { fontFamily: Rubik.extra, fontSize: 21, color: colors.text, marginBottom: 6 },
  row: { minHeight: 64, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  divider: { borderTopWidth: 1, borderTopColor: colors.lineSubtle },
  rowText: { flex: 1, gap: 2 },
  label: { fontFamily: Rubik.semi, fontSize: 16, color: colors.text },
  sub: { fontFamily: Rubik.regular, fontSize: 13, color: colors.textMuted },
  status: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  link: { fontFamily: Rubik.semi, color: colors.accentText },
  money: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 46, backgroundColor: colors.surfaceSunken, borderRadius: 14, paddingHorizontal: 14 },
  shekel: { fontFamily: Rubik.bold, fontSize: 17, color: colors.accentText },
  input: { width: 58, height: 46, textAlign: 'left', padding: 0, fontFamily: Rubik.bold, fontSize: 20, color: colors.text, fontVariant: ['tabular-nums'] },
  save: { height: 56, borderRadius: 18, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', marginTop: 14 },
  saveText: { fontFamily: Rubik.bold, fontSize: 16, color: colors.onPrimary },
});
