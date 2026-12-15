// Per-weight imports: the package index pulls every weight into the build
import { Rubik_400Regular } from '@expo-google-fonts/rubik/400Regular';
import { Rubik_500Medium } from '@expo-google-fonts/rubik/500Medium';
import { Rubik_600SemiBold } from '@expo-google-fonts/rubik/600SemiBold';
import { Rubik_700Bold } from '@expo-google-fonts/rubik/700Bold';
import { Rubik_800ExtraBold } from '@expo-google-fonts/rubik/800ExtraBold';
import { useFonts } from 'expo-font';
import { BottomSheetModalProvider, useBottomSheetModal } from '@gorhom/bottom-sheet';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useEffect } from 'react';
import { BackHandler, I18nManager } from 'react-native';
import { isDark } from '../constants/scheme';
import { colors } from '../constants/theme';
import { initAds } from '../lib/ads/initAds';
import { useReviewAfterShare } from '../lib/growth';
import { useReminders } from '../lib/reminders';
import { runAutoMigration } from '../lib/utils/evDataMigration';
import * as Updates from 'expo-updates';

export default function RootLayout() {
  const [fontsLoaded] = useFonts({ Rubik_400Regular, Rubik_500Medium, Rubik_600SemiBold, Rubik_700Bold, Rubik_800ExtraBold });

  useReviewAfterShare();
  useReminders(fontsLoaded); // the Stack must be mounted before a tapped reminder navigates

  useEffect(() => {
    const initializeApp = async () => {
      try {
        // 1. טיפול ב-RTL
        if (!I18nManager.isRTL) {
          I18nManager.allowRTL(true);
          I18nManager.forceRTL(true);
          if (!__DEV__) {
            Updates.reloadAsync();
          }
        }

        // 2. פרסומות: הסכמה (UMP) ואז אתחול יחיד
        await initAds();

        // 3. הגירת נתונים (Android edge-to-edge is always on in SDK 54; no status/nav bar setup needed)
        await runAutoMigration();
      } catch (error) {
        console.error('❌ App initialization failed:', error);
      }
    };

    initializeApp();
  }, []);

  if (!fontsLoaded) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
    <StatusBar style={isDark ? 'light' : 'dark'} />
    <BottomSheetModalProvider>
    <SheetBack />
    <Stack screenOptions={{
      headerShown: false,
      contentStyle: { backgroundColor: colors.bg }
    }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="addVehicle" />
      <Stack.Screen name="LegalScreen" />
    </Stack>
    </BottomSheetModalProvider>
    </GestureHandlerRootView>
  );
}

/** Android back closes the top open sheet (advanced settings, place search, vehicle picker) before it may leave the app */
function SheetBack() {
  const { dismiss } = useBottomSheetModal();
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => dismiss());
    return () => sub.remove();
  }, [dismiss]);
  return null;
}
