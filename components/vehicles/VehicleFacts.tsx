// Two quiet lines under the active car, in one grouped card: the license (test) date from the registry, and what an
// electric car would save a year. Either line can be missing; with neither, nothing renders.
import CalendarCheck from 'lucide-react-native/dist/esm/icons/calendar-check';
import Zap from 'lucide-react-native/dist/esm/icons/zap';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../../constants/colors';
import { Rubik } from '../../constants/themeV2';
import type { Vehicle } from '../../lib/data/vehiclesData';
import { formatAmount } from '../../lib/format';
import type { FuelPrices } from '../../lib/tripCost';
import { evSavingPerYear, EV_KM_YEAR } from '../../lib/vehicles/display';
import { daysLeft, formatDay } from '../../lib/vehicles/license';

const SOON = 30; // days: from here the line turns into a nudge

/** "בתוקף עד 26.10.2027", or the nudge near or past the date */
export function licenseText(until: string, now: Date) {
  const left = daysLeft(until, now);
  const date = `⁦${formatDay(until)}⁩`;
  if (left < 0) return { title: 'רישיון הרכב פג', sub: `ב־${date}. אם כבר עשית טסט, התאריך יתעדכן תוך יום`, warn: true };
  if (left <= SOON) return { title: left === 0 ? 'הרישיון פג היום' : `עוד ${left} ימים לטסט`, sub: `רישיון הרכב בתוקף עד ${date}`, warn: true };
  return { title: 'רישיון רכב וטסט', sub: `בתוקף עד ${date}`, warn: false };
}

export function VehicleFacts({ vehicle, prices }: { vehicle: Vehicle; prices: FuelPrices | null }) {
  const license = vehicle.licenseUntil ? licenseText(vehicle.licenseUntil, new Date()) : null;
  const saving = prices ? evSavingPerYear(vehicle, prices) : null;
  if (!license && !saving) return null;
  return (
    <View style={styles.card}>
      {license && (
        <View style={styles.row} accessible accessibilityLabel={`${license.title}, ${license.sub.replace(/[⁦⁩]/g, '')}`}>
          <CalendarCheck size={20} color={license.warn ? colors.warn : colors.textMuted} strokeWidth={2} />
          <View style={styles.text}>
            <Text style={[styles.title, license.warn && { color: colors.warn }]}>{license.title}</Text>
            <Text style={styles.sub}>{license.sub}</Text>
          </View>
        </View>
      )}
      {!!saving && (
        <View style={[styles.row, license && styles.divider]} accessible accessibilityLabel={`ברכב חשמלי היית חוסך כ־${formatAmount(saving, 0)} שקלים בשנה`}>
          <Zap size={20} color={colors.textMuted} strokeWidth={2} />
          <View style={styles.text}>
            <Text style={styles.title}>{`ברכב חשמלי היית חוסך כ־⁦₪${formatAmount(saving, 0)}⁩ בשנה`}</Text>
            <Text style={styles.sub}>{`לפי ${formatAmount(EV_KM_YEAR, 0)} ק״מ בשנה וטעינה בבית`}</Text>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // same card as the switch list below it
  card: { backgroundColor: colors.surfaceRaised, borderWidth: 1, borderColor: colors.line, borderRadius: 22, paddingHorizontal: 18 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, minHeight: 56 },
  divider: { borderTopWidth: 1, borderTopColor: colors.line },
  text: { flex: 1, gap: 2 },
  title: { fontFamily: Rubik.semi, fontSize: 15, color: colors.text },
  sub: { fontFamily: Rubik.regular, fontSize: 13, color: colors.textMuted },
});
