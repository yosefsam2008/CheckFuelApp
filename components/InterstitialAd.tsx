// components/InterstitialAd.tsx
// Mounted while the result is open: the ad loads in the background and shows when `show` turns true (the result closed).
// Not loaded by then = no ad this time: an ad must never pop up later, over whatever the user moved on to.

import React, { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import { adsAllowed } from '../lib/ads/initAds';

interface InterstitialAdProps {
  show: boolean;
  /** shown and closed, failed, or skipped: the parent unmounts this */
  onDone: () => void;
}

const SHOW_DELAY_MS = 400; // lets the result screen's close animation finish; iOS can't present over a dismissing modal

const InterstitialAd: React.FC<InterstitialAdProps> = ({ show, onDone }) => {
  const adRef = useRef<{ show: () => Promise<void> } | null>(null);
  const loadedRef = useRef(false);
  const doneRef = useRef(false);
  // the parent passes a new callback on every render; reading it through a ref keeps the effects from restarting
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  const done = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    onDoneRef.current();
  };

  useEffect(() => {
    if (Platform.OS === 'web' || !adsAllowed()) return done();
    let unsubs: (() => void)[] = [];
    let alive = true;
    (async () => {
      try {
        const { InterstitialAd: AdMobInterstitialAd, TestIds, AdEventType } = await import('react-native-google-mobile-ads');
        if (!alive) return;
        const adUnitId = __DEV__
          ? TestIds.INTERSTITIAL
          : Platform.OS === 'ios'
            ? 'ca-app-pub-6526080198496101/4281078249'
            : 'ca-app-pub-6526080198496101/6661960899';
        const ad = AdMobInterstitialAd.createForAdRequest(adUnitId, { requestNonPersonalizedAdsOnly: true });
        unsubs = [
          ad.addAdEventListener(AdEventType.LOADED, () => {
            loadedRef.current = true;
          }),
          ad.addAdEventListener(AdEventType.CLOSED, done),
          ad.addAdEventListener(AdEventType.ERROR, (error: unknown) => {
            if (__DEV__) console.log('InterstitialAd: error', error);
            done();
          }),
        ];
        adRef.current = ad;
        ad.load();
      } catch (error) {
        if (__DEV__) console.log('InterstitialAd: module unavailable (Expo Go?)', error);
        done();
      }
    })();
    return () => {
      alive = false;
      unsubs.forEach((u) => u());
    };
    // mount-only: one ad per mount
  }, []);

  useEffect(() => {
    if (!show) return;
    if (!loadedRef.current || !adRef.current) return done();
    const t = setTimeout(() => adRef.current?.show().catch(done), SHOW_DELAY_MS);
    return () => clearTimeout(t);
  }, [show]);

  return null;
};

export default InterstitialAd;
