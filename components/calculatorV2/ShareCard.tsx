// The image that goes out with "שלח לחברים": the result's dark card as a 4:5 picture (1080x1350 once captured).
// Rendered behind the result screen, never seen there; view-shot draws it into a file when the user shares.
import React, { forwardRef } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { colors } from '../../constants/colors';
import { LTR, NO_TOUCH } from '../../constants/rtl';
import { Rubik } from '../../constants/themeV2';
import { formatAmount } from '../../lib/format';
import { STORE_URL } from '../../lib/growth';

export const SHARE_W = 360;
export const SHARE_H = 450;

interface Props {
  from: string;
  to: string;
  km: number;
  roundTrip: boolean;
  total: number;
  toll: number;
  pax: number;
  perPerson: number;
}

const money = (n: number) => formatAmount(n, Number.isInteger(n) ? 0 : 1);

export const ShareCard = forwardRef<View, Props>(function ShareCard({ from, to, km, roundTrip, total, toll, pax, perPerson }, ref) {
  const meta = [`${Math.round(km)} ק״מ`, roundTrip && 'הלוך-חזור', toll > 0 && 'כולל כביש 6'].filter(Boolean).join(' · ');
  return (
    <View ref={ref} collapsable={false} style={[styles.card, NO_TOUCH]} aria-hidden>
      <View {...LTR.props} style={[styles.brand, LTR.style]}>
        <Image source={require('../../assets/images/v2/mark-ink.png')} style={styles.mark} />
        <Text style={styles.heck}>
          heck<Text style={styles.fuel}>fuel</Text>
        </Text>
      </View>

      <View style={{ gap: 6 }}>
        <Text style={styles.route} numberOfLines={2}>
          {from && to ? `${from} ← ${to}` : 'כמה עלתה הנסיעה'}
        </Text>
        <Text style={styles.meta}>{meta}</Text>
      </View>

      <View style={{ gap: 2 }}>
        <Text style={styles.label}>עלות הנסיעה</Text>
        <View {...LTR.props} style={[styles.totalRow, LTR.style]}>
          <Text style={styles.shekel}>₪</Text>
          <Text style={styles.total}>{formatAmount(total, 0)}</Text>
        </View>
      </View>

      {pax > 1 ? (
        <View style={styles.split}>
          <Text style={styles.splitText}>{`כל אחד מעביר · ${pax} נוסעים`}</Text>
          <View {...LTR.props} style={[styles.totalRow, LTR.style]}>
            <Text style={styles.splitShekel}>₪</Text>
            <Text style={styles.splitAmount}>{money(perPerson)}</Text>
          </View>
        </View>
      ) : (
        <View />
      )}

      <View style={styles.foot}>
        <Text style={styles.footText}>חושב ב־CheckFuel, מחשבון הדלק החינמי</Text>
        <Text style={styles.url}>{`⁦${STORE_URL.replace('https://', '')}⁩`}</Text>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  // top-left of the result screen, under its opaque ScrollView
  card: { position: 'absolute', top: 0, start: 0, width: SHARE_W, height: SHARE_H, backgroundColor: colors.surfaceInverse, padding: 28, justifyContent: 'space-between' },
  brand: { flexDirection: 'row', alignItems: 'flex-end', alignSelf: 'flex-start' },
  mark: { width: 24, height: 24, marginRight: -1, marginBottom: 1, tintColor: colors.textInverse },
  heck: { fontFamily: Rubik.medium, fontSize: 22, letterSpacing: -0.5, lineHeight: 24, color: colors.textInverse },
  fuel: { fontFamily: Rubik.bold, color: colors.accent },
  route: { fontFamily: Rubik.bold, fontSize: 22, lineHeight: 28, color: colors.textInverse },
  meta: { fontFamily: Rubik.regular, fontSize: 14, color: colors.textMutedInverse },
  label: { fontFamily: Rubik.regular, fontSize: 14, color: colors.textMutedInverse },
  totalRow: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 4 },
  shekel: { fontFamily: Rubik.bold, fontSize: 40, color: colors.accent },
  total: { fontFamily: Rubik.extra, fontSize: 80, lineHeight: 92, color: colors.textInverse, fontVariant: ['tabular-nums'] },
  split: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: colors.surfaceInverseRaised, borderRadius: 16, paddingVertical: 12, paddingHorizontal: 16 },
  splitText: { fontFamily: Rubik.medium, fontSize: 15, color: colors.inkChip },
  splitShekel: { fontFamily: Rubik.bold, fontSize: 18, color: colors.accent },
  splitAmount: { fontFamily: Rubik.extra, fontSize: 26, color: colors.textInverse, fontVariant: ['tabular-nums'] },
  foot: { borderTopWidth: 1, borderTopColor: colors.lineInverse, paddingTop: 14, gap: 2 },
  footText: { fontFamily: Rubik.medium, fontSize: 13, color: colors.inkChip },
  url: { fontFamily: Rubik.regular, fontSize: 13, color: colors.textMutedInverse },
});
