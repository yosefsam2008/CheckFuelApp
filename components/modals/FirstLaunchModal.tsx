// Welcome sheet: one example of what the app gives you, the license-plate feature, and click-to-accept terms and privacy. Shown on first launch and after a LEGAL_VERSION bump.
import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { useState } from 'react';
import { Alert, Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import LegalScreen from '../../app/LegalScreen';
import { colors } from '../../constants/colors';
import { haptic } from '../../constants/motion';
import { LTR } from '../../constants/rtl';
import { Rubik } from '../../constants/themeV2';
import { LEGAL_VERSION, LegalTab } from '../../legal/LEGAL_CONTENT_HE';
import { PressableScale } from '../calculator/PressableScale';
import { Plate } from '../vehicles/ActiveVehicleHero';

export const LEGAL_VERSION_KEY = 'legal_accepted_version';

// a fixed example, marked as one: 92 km in a typical family car at December 2026 prices
const EXAMPLE = { route: 'תל אביב ← חיפה', total: 52, people: 4, each: 13 };

const Shekels = ({ value, big }: { value: number; big?: boolean }) => (
  <View {...LTR.props} style={[styles.money, LTR.style]}>
    <Text style={[styles.shekel, big && { fontSize: 26 }]}>₪</Text>
    <Text style={[styles.amount, big && { fontSize: 52, lineHeight: 58 }]}>{value}</Text>
  </View>
);

export function FirstLaunchModal({ visible, onAccept }: { visible: boolean; onAccept: () => void }) {
  const insets = useSafeAreaInsets();
  const [reading, setReading] = useState<LegalTab | null>(null);

  const accept = async () => {
    haptic.press();
    try {
      await AsyncStorage.multiSet([
        ['app_launched', 'true'],
        [LEGAL_VERSION_KEY, LEGAL_VERSION],
        ['legal_accepted_date', new Date().toISOString()],
      ]);
      onAccept();
    } catch {
      Alert.alert('שגיאה בשמירה', 'לא הצלחנו לשמור את האישור. נסו שוב.', [
        { text: 'נסה שוב', onPress: accept },
        { text: 'המשך בכל זאת', onPress: onAccept, style: 'destructive' },
      ]);
    }
  };

  return (
    // onRequestClose is a no-op: the Android back button must not skip acceptance
    <Modal visible={visible} transparent animationType="fade" onRequestClose={() => (reading ? setReading(null) : undefined)} statusBarTranslucent>
      {reading ? (
        // same Modal: iOS can't present a second modal on top of this one
        <LegalScreen initialTab={reading} onClose={() => setReading(null)} />
      ) : (
        <View style={styles.scrim}>
          <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) + 8 }]}>
            <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
              <Text style={styles.title} accessibilityRole="header">
                כמה תעלה הנסיעה, וכמה כל אחד משלם?
              </Text>

              <View style={styles.example} accessible accessibilityLabel={`דוגמה: תל אביב לחיפה, ${EXAMPLE.total} שקלים. ${EXAMPLE.people} אנשים ברכב, ${EXAMPLE.each} שקלים כל אחד`}>
                <View style={styles.exampleRow}>
                  <Text style={styles.route}>{EXAMPLE.route}</Text>
                  <Text style={styles.tag}>דוגמה</Text>
                </View>
                <View style={[styles.exampleRow, { alignItems: 'flex-end', marginTop: 6 }]}>
                  <Shekels value={EXAMPLE.total} big />
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={styles.tag}>{EXAMPLE.people} אנשים ברכב, כל אחד</Text>
                    <Shekels value={EXAMPLE.each} />
                  </View>
                </View>
              </View>

              <View style={styles.feature}>
                <Plate plate="00-000-00" />
                <Text style={styles.featureText}>מקלידים מספר רכב, והמחיר מדויק יותר</Text>
              </View>
            </ScrollView>

            <Text style={styles.legal}>
              התוצאה היא הערכה. לא להשתמש בזמן נהיגה. בלחיצה על {'"מסכים וממשיך"'} אתם מאשרים שאתם בני 17 ומעלה, ושקראתם ואתם מסכימים ל
              <Text style={styles.link} onPress={() => setReading('terms')} accessibilityRole="link">
                תנאי השימוש
              </Text>
              {' '}ול
              <Text style={styles.link} onPress={() => setReading('privacy')} accessibilityRole="link">
                מדיניות הפרטיות
              </Text>
              .
            </Text>

            <PressableScale onPress={accept} style={styles.cta} accessibilityRole="button">
              <Text style={styles.ctaText}>מסכים וממשיך</Text>
            </PressableScale>
          </View>
        </View>
      )}
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, justifyContent: 'flex-end', backgroundColor: colors.scrim },
  sheet: { backgroundColor: colors.surfaceRaised, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingTop: 26, paddingHorizontal: 20, width: '100%', maxWidth: 560, maxHeight: '94%', alignSelf: 'center' },
  // gives way first on a short screen or with large text, so the terms and the button always stay visible
  scroll: { flexGrow: 0, flexShrink: 1 },
  title: { fontFamily: Rubik.extra, fontSize: 25, lineHeight: 31, color: colors.text },
  example: { backgroundColor: colors.surfaceInverse, borderRadius: 24, paddingVertical: 16, paddingHorizontal: 18, marginTop: 16 },
  exampleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  route: { fontFamily: Rubik.bold, fontSize: 16, color: colors.textInverse },
  tag: { fontFamily: Rubik.regular, fontSize: 13, color: colors.textMutedInverse },
  money: { flexDirection: 'row', alignItems: 'baseline', gap: 3 },
  shekel: { fontFamily: Rubik.bold, fontSize: 18, color: colors.accent },
  amount: { fontFamily: Rubik.extra, fontSize: 28, lineHeight: 34, color: colors.textInverse },
  feature: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 18, marginBottom: 4 },
  featureText: { flex: 1, fontFamily: Rubik.semi, fontSize: 15, lineHeight: 21, color: colors.text },
  legal: { fontFamily: Rubik.regular, fontSize: 13, lineHeight: 19, color: colors.textMuted, marginTop: 14 },
  link: { fontFamily: Rubik.bold, color: colors.accentText, textDecorationLine: 'underline' },
  cta: { height: 56, borderRadius: 18, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', marginTop: 14 },
  ctaText: { fontFamily: Rubik.bold, fontSize: 17, color: colors.onPrimary },
});
