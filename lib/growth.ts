// Growth: a download link in the split message, and the in-app review prompt (no "do you like us?" gate: stores forbid it).
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as StoreReview from 'expo-store-review';
import { useEffect } from 'react';
import { Alert, AppState, Linking, Platform, Share } from 'react-native';
import { loadAdState } from './ads/policy';
import { CONTACT_EMAIL } from '../legal/LEGAL_CONTENT_HE';
import { splitMessage } from './format';

// one download page for both stores (it sends each phone to its own store), so every shared message carries it
export const STORE_URL = 'https://checkfuel-seven.vercel.app';
const APP_STORE_ID = '6777985598'; // eas.json submit.ios.ascAppId
const K = { pending: 'cf.reviewPending', askedAt: 'cf.reviewAskedAt', closed: 'cf.resultsClosed' };
const DAY = 86_400_000;
const GAP = 90 * DAY; // the stores cap it too; this keeps us from burning the quota
const AD_QUIET = 120_000; // not right after a fullscreen ad
const MIN_TIMES = 2; // the second result seen

let sessionError = false;
/** Call in a catch where a request or calculation failed: no review prompt for the rest of this session. */
export const markSessionError = () => {
  sessionError = true;
};

export type SplitShare = Parameters<typeof splitMessage>[0] & { people: number };

/** The split text; the link stays alone on the last line so chat apps make it tappable. With a bill it is the payment
 * page (which also offers the app); without one (offline, or alone in the car) the download page. */
export const buildShareMessage = (s: SplitShare, billUrl?: string) =>
  billUrl ? `${splitMessage(s, s.people)}\nלתשלום בביט או בפייבוקס:\n${billUrl}` : `${splitMessage(s, s.people)}\n${STORE_URL}`;

/** The split text plus, when given, the result card as an image file (file:// from view-shot) and the bill's page. */
export async function shareSplit(s: SplitShare, image?: string, billUrl?: string) {
  const message = buildShareMessage(s, billUrl);
  let r: { action: string };
  if (image && Platform.OS === 'android') {
    // RN's Share has no file attachment on Android; react-native-share sends the image with the text as its caption.
    // Required here, not imported: growth.check.ts runs this file under node.
    // Any failure (a build without the native module throws synchronously) falls back to the text share.
    const res = await (async () => {
      const RNShare = require('react-native-share').default as typeof import('react-native-share').default;
      return RNShare.open({ message, url: image, type: 'image/png', failOnCancel: false });
    })().catch(() => null);
    r = res ? { action: res.success ? Share.sharedAction : Share.dismissedAction } : await Share.share({ message });
  } else {
    r = await Share.share(image ? { message, url: image } : { message });
  }
  if (r.action === Share.sharedAction) AsyncStorage.setItem(K.pending, '1').catch(() => {});
  return r;
}

const num = (v: string | null) => (v ? Number(v) || null : null);

export const reviewDue = (now: number, o: { askedAt: number | null; adAt: number; error: boolean }) =>
  !o.error && (o.askedAt == null || now - o.askedAt >= GAP) && now - o.adAt >= AD_QUIET;

async function maybeAskReview() {
  try {
    const asked = await AsyncStorage.getItem(K.askedAt);
    const now = Date.now();
    const { lastShownAt } = await loadAdState();
    if (!reviewDue(now, { askedAt: num(asked), adAt: lastShownAt, error: sessionError })) return;
    // isAvailableAsync, not hasAction: requestReview's fallback would open the store page unasked
    if (!(await StoreReview.isAvailableAsync())) return;
    await AsyncStorage.setItem(K.askedAt, String(now));
    await StoreReview.requestReview();
  } catch {}
}

/** The user closed a result. Not when an ad is about to show. */
export async function onResultClosed() {
  const n = (num(await AsyncStorage.getItem(K.closed).catch(() => null)) ?? 0) + 1;
  AsyncStorage.setItem(K.closed, String(n)).catch(() => {});
  if (n >= MIN_TIMES) setTimeout(maybeAskReview, 1500); // once the result screen has closed
}

/** Root layout: when the user comes back from sharing a split, ask then. */
export function useReviewAfterShare() {
  useEffect(() => {
    const sub = AppState.addEventListener('change', async (state) => {
      if (state !== 'active' || (await AsyncStorage.getItem(K.pending).catch(() => null)) !== '1') return;
      await AsyncStorage.removeItem(K.pending).catch(() => {});
      setTimeout(maybeAskReview, 1000);
    });
    return () => sub.remove();
  }, []);
}


/** Menu: a plain recommendation to a friend. */
export const shareApp = () => Share.share({ message: `כמה תעלה הנסיעה, וכמה כל אחד משלם? CheckFuel מחשבת לפי הרכב והיעד, בחינם:\n${STORE_URL}?utm_source=app_menu` }).catch(() => {});

/** Menu: a bug report by mail. The version and system save a round of questions; without a mail app, show the address. */
export const reportProblem = (version: string) =>
  Linking.openURL(`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(`CheckFuel ${version} (${Platform.OS} ${Platform.Version})`)}`).catch(() => Alert.alert('כתבו לנו', CONTACT_EMAIL));

export const openStorePage = () =>
  Linking.openURL(Platform.OS === 'ios' ? `itms-apps://apps.apple.com/app/id${APP_STORE_ID}?action=write-review` : 'market://details?id=com.checkfuel.app').catch(() =>
    Linking.openURL(Platform.OS === 'ios' ? `https://apps.apple.com/app/id${APP_STORE_ID}` : 'https://play.google.com/store/apps/details?id=com.checkfuel.app').catch(() => {}),
  );
