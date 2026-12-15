// The calculator's state and logic.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import * as Location from 'expo-location';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Keyboard, Linking, Platform } from 'react-native';
import { LEGAL_UI_STRINGS } from '../legal/LEGAL_UI_STRINGS_HE';
import { afterCalculation, afterShown, AdState, loadAdState, saveAdState, shouldShowInterstitial } from '../lib/ads/policy';
import { attachBill, saveTrip } from '../lib/calc/history';
import { markSessionError, onResultClosed } from '../lib/growth';
import { syncReminders } from '../lib/reminders';
import { addRecent, Favorites, FavKey, isGpsPlace, loadFavorites, loadOrigin, loadRecents, MY_LOCATION, Place, placeEndpoint, placeLabel, saveFavorites, saveOrigin, saveRecents } from '../lib/places';
import { DEFAULT_PRICES, defaultIO, getPrices, PriceInfo, PriceResult } from '../lib/prices';
import { endpointKey, getRoute, LatLng, RouteResult, routeOptions as toOptions, routeProviderConfigured } from '../lib/route';
import { road6Toll, unpricedTolls } from '../lib/tolls';
import { CalculationResult, cheapestIndex, computeTrip, DEFAULT_PREFS, FuelPrices, Octane, priceField, priceFor, routeCosts, TripPrefs, tripInputs, TYPICAL_CARS, Vehicle } from '../lib/tripCost';
import type { TripBill, TripRecord } from '../types/trip';

const ROUND_TRIP_KEY = 'roundTrip';
const FIX_TTL_MS = 120_000; // an older GPS fix may be another place: the driver has moved since
const PREFS_KEY = 'tripPrefs'; // octane, mode, AC and ₪ per km: they belong to the driver, not to one trip

const AD_LOAD_DELAY_MS = 1500; // loading an ad freezes the UI for a moment: wait until the result has opened and rolled

type ToastMsg = { text: string; type: 'success' | 'error' };
type InputMode = 'route' | 'manual';
type OriginStatus = 'locating' | 'ok' | 'denied';
type RouteStatus = 'idle' | 'loading' | 'ok' | 'error';
export type PriceStatus = 'loading' | 'live' | 'estimate' | 'fallback';

export interface ResultData {
  result: CalculationResult;
  unitPrice: number;
  vehicle: Vehicle;
  roundTrip: boolean;
  toll: number; // road 6 for the whole trip (both ways on a round trip); 0 off road 6 and in manual-distance mode
  unpricedTolls: string[]; // toll roads on the route that the total leaves out
  extra: number; // the driver's ₪ per km times the trip's km; 0 when not set
  destination: string; // navigation query; empty in manual-distance mode
  from: string; // place names for the split message
  to: string;
}

// one per app session: sessionShown must not reset when the screen remounts
let adState: AdState | null = null;

export function useFuelCalculator(presentResult: () => void) {
  const [toast, setToast] = useState<ToastMsg | null>(null);

  // ---------- vehicles ----------
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [vehiclesLoaded, setVehiclesLoaded] = useState(false);
  const [vehicle, setVehicle] = useState<Vehicle | null>(null);

  const loadVehicles = useCallback(async () => {
    try {
      const stored = await AsyncStorage.getItem('vehicles');
      setVehicles(stored ? (JSON.parse(stored) as Vehicle[]) : []);
    } catch (error) {
      console.error('Failed to load vehicles:', error);
      markSessionError();
      setToast({ text: LEGAL_UI_STRINGS.errors.apiError, type: 'error' });
    } finally {
      setVehiclesLoaded(true);
    }
  }, []);
  useFocusEffect(
    useCallback(() => {
      loadVehicles();
    }, [loadVehicles]),
  );

  // Preselect the last-used vehicle (or the first); also re-picks if the selected one was deleted.
  // With no saved vehicle the choice is a typical car by size, so the calculator works before anything is added.
  useEffect(() => {
    if (!vehiclesLoaded) return;
    const list = vehicles.length ? vehicles : TYPICAL_CARS;
    if (vehicle && list.some((v) => v.id === vehicle.id)) return;
    const first = vehicles[0] ?? TYPICAL_CARS[1];
    AsyncStorage.getItem('lastVehicleId')
      .then((id) => setVehicle(list.find((v) => v.id === id) ?? first))
      .catch(() => setVehicle(first));
  }, [vehicle, vehicles, vehiclesLoaded]);

  const selectVehicle = (v: Vehicle) => {
    setVehicle(v);
    AsyncStorage.setItem('lastVehicleId', v.id).catch(() => {});
  };

  // ---------- fuel price ----------
  const [livePrices, setLivePrices] = useState<FuelPrices | null>(null);
  const [priceInfo, setPriceInfo] = useState<PriceInfo>();
  const [pricesLoading, setPricesLoading] = useState(true);
  const [octane, setOctane] = useState<Octane>('95');
  const [fuelPrice, setFuelPrice] = useState(DEFAULT_PRICES.Gasoline.toFixed(2));

  useEffect(() => {
    let cancelled = false;
    const apply = (r: PriceResult) => {
      if (cancelled) return;
      if (r.source === 'default') markSessionError(); // live fetch failed and nothing cached
      setLivePrices(r.source === 'default' ? null : r.prices);
      setPriceInfo(r.info);
    };
    getPrices(defaultIO, apply)
      .then(apply)
      .finally(() => !cancelled && setPricesLoading(false));
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (vehicle) setFuelPrice(priceFor(vehicle, livePrices ?? DEFAULT_PRICES, octane).toFixed(2));
  }, [vehicle, livePrices, octane]);

  const priceStatus: PriceStatus =
    pricesLoading ? 'loading'
    : !livePrices ? 'fallback'
    : octane === '98' && vehicle?.fueltype !== 'Diesel' ? 'estimate'
    : vehicle && priceInfo?.computed?.[priceField(vehicle)] === false ? 'estimate' // server sent its fixed fallback
    : 'live';

  // ---------- route ----------
  const [originStatus, setOriginStatus] = useState<OriginStatus>('locating');
  const [here, setHere] = useState<LatLng | null>(null); // GPS
  const hereAt = useRef(0); // when `here` was taken
  const [originPlace, setOriginPlace] = useState<Place | null>(null); // null = GPS
  const [destPlace, setDestPlace] = useState<Place | null>(null);
  const [route, setRoute] = useState<RouteResult | null>(null);
  const [routeStatus, setRouteStatus] = useState<RouteStatus>('idle');
  const [routeError, setRouteError] = useState<string | null>(null);
  const [routePick, setRoutePick] = useState<number | null>(null); // null = the cheapest route
  const [inputMode, setInputMode] = useState<InputMode>('route');
  const [manualText, setManualText] = useState('');
  const manual = inputMode === 'manual';
  const [roundTrip, setRoundTrip] = useState(false);
  const [recents, setRecents] = useState<Place[]>([]);
  const [favorites, setFavorites] = useState<Favorites>({});
  const routeRequest = useRef(0);
  const routeCache = useRef(new Map<string, RouteResult>()); // per app session, so swapping back costs nothing

  // why the last locate() failed: 'blocked' = the OS won't ask again, only Settings can fix it
  const locError = useRef<'denied' | 'blocked' | 'no_fix' | null>(null);

  const locate = async (): Promise<LatLng | null> => {
    setOriginStatus('locating');
    try {
      // ask only when needed: on Android every request opens a system screen over the app, even when already granted
      let perm = await Location.getForegroundPermissionsAsync();
      if (!perm.granted) perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) {
        locError.current = perm.canAskAgain ? 'denied' : 'blocked';
        setOriginStatus('denied');
        return null;
      }
      // a recent fix answers at once; a fresh one can hang indoors, so it gets 12s
      const pos =
        (await Location.getLastKnownPositionAsync({ maxAge: 120_000 })) ??
        (await Promise.race([
          Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
          new Promise<null>((resolve) => setTimeout(() => resolve(null), 12_000)),
        ]));
      if (!pos) throw new Error('timeout');
      const p = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
      locError.current = null;
      setHere(p);
      hereAt.current = Date.now();
      setOriginStatus('ok');
      return p;
    } catch {
      locError.current = 'no_fix'; // location services off, or no fix in time
      setOriginStatus('denied');
      return null;
    }
  };

  useEffect(() => {
    loadRecents().then(setRecents);
    loadFavorites().then(setFavorites);
    loadOrigin().then((p) => p && setOriginPlace(p));
    AsyncStorage.getItem(ROUND_TRIP_KEY)
      .then((v) => setRoundTrip(v === '1'))
      .catch(() => {});
    AsyncStorage.getItem(PREFS_KEY)
      .then((v) => {
        const { octane: o, ...p } = JSON.parse(v ?? '{}') as Partial<TripPrefs> & { octane?: Octane };
        setPrefs({ ...DEFAULT_PREFS, ...p });
        if (o) setOctane(o);
      })
      .catch(() => {});
    // no prompt on launch: the OS dialog shows on the first route search, when the reason is obvious
    Location.getForegroundPermissionsAsync()
      .then((p) => {
        if (p.granted) locate();
        else setOriginStatus(p.canAskAgain ? 'ok' : 'denied');
      })
      .catch(() => setOriginStatus('ok'));
  }, []);

  const changeRoundTrip = (on: boolean) => {
    setRoundTrip(on);
    AsyncStorage.setItem(ROUND_TRIP_KEY, on ? '1' : '0').catch(() => {});
  };

  /** `from` null = GPS. Only placeIds or coords reach the route API. */
  const searchRoute = async (from: Place | null, to: Place) => {
    Keyboard.dismiss();
    setInputMode('route');
    setManualText('');
    const id = ++routeRequest.current;
    setRouteError(null);
    setRoutePick(null);
    try {
      if (!routeProviderConfigured) throw new Error('not_configured');
      const fresh = !!here && Date.now() - hereAt.current < FIX_TTL_MS;
      if (!from && !fresh) {
        setRoute(null); // never price the old spot while locating, which can take seconds
        setRouteStatus('loading');
      }
      const a = from ? placeEndpoint(from) : fresh ? here : await locate(); // retries after a denial or a failed fix
      if (id !== routeRequest.current) return;
      const b = placeEndpoint(to);
      if (!a && !from) throw new Error('no_origin');
      if (!a || !b) throw new Error('unresolved');
      const key = `${endpointKey(a)}|${endpointKey(b)}`;
      const hit = routeCache.current.get(key);
      if (hit) {
        setRoute(hit);
        setRouteStatus('ok');
        return;
      }
      setRoute(null);
      setRouteStatus('loading');
      const r = await getRoute(a, b);
      if (id !== routeRequest.current) return;
      routeCache.current.set(key, r);
      setRoute(r);
      setRouteStatus('ok');
    } catch (e) {
      if (id !== routeRequest.current) return;
      const msg = (e as Error).message;
      // saying no to location is a choice, not a failure: it must not cancel the review prompt
      if (msg !== 'no_origin' || locError.current === 'no_fix') markSessionError();
      setRoute(null);
      setRouteStatus('error');
      setRouteError(
        msg === 'not_configured' ? 'חישוב מסלול עדיין לא מחובר. אפשר להקליד מרחק ידנית'
        : msg === 'no_origin'
          ? locError.current === 'blocked' ? 'אין גישה למיקום. הקישו לפתיחת ההגדרות, או בחרו נקודת מוצא'
          : locError.current === 'no_fix' ? 'לא הצלחנו לאתר את המיקום. הקישו לנסות שוב, או בחרו נקודת מוצא'
          : 'אין גישה למיקום. אפשר לבחור נקודת מוצא או להקליד מרחק ידנית'
        : msg === 'unresolved' ? 'בחרו את המקום מחדש מהחיפוש'
        : 'לא הצלחנו לחשב את המסלול',
      );
    }
  };

  // the updater writes storage too: harmless if StrictMode runs it twice, and never works from a stale list
  const remember = (p: Place) =>
    setRecents((prev) => {
      const next = addRecent(prev, p);
      saveRecents(next);
      return next;
    });

  const saveFavorite = (k: FavKey, p: Place) =>
    setFavorites((prev) => {
      const next = { ...prev, [k]: { ...p, lastUsed: p.lastUsed ?? Date.now() } };
      saveFavorites(next);
      return next;
    });

  const pickDestination = (p: Place | null) => {
    if (!p) return;
    remember(p);
    setDestPlace(p);
    searchRoute(originPlace, p);
  };

  const pickOrigin = (p: Place | null) => {
    if (p) remember(p);
    setOriginPlace(p);
    saveOrigin(p);
    if (destPlace) searchRoute(p, destPlace);
  };

  const retryRoute = async () => {
    // a blocked permission can only be fixed in Settings; once granted there, the next tap searches
    if (!originPlace && locError.current === 'blocked') {
      const p = await Location.getForegroundPermissionsAsync().catch(() => null);
      if (!p?.granted) return void Linking.openSettings();
    }
    if (destPlace) searchRoute(originPlace, destPlace);
  };

  /** Back in the app, or back from the result: a GPS trip is measured again if the driver may have moved. */
  const refreshOrigin = () => {
    if (originPlace || !destPlace || manual || !here || Date.now() - hereAt.current < FIX_TTL_MS) return;
    searchRoute(null, destPlace);
  };

  const destination = destPlace ? (isGpsPlace(destPlace) ? `${destPlace.lat},${destPlace.lng}` : placeLabel(destPlace)) : '';

  // ---------- trip factors ----------
  const [prefs, setPrefs] = useState<TripPrefs>(DEFAULT_PREFS);
  const changePrefs = (p: TripPrefs, o: Octane) => {
    setPrefs(p);
    setOctane(o);
    AsyncStorage.setItem(PREFS_KEY, JSON.stringify({ ...p, octane: o })).catch(() => {});
  };

  // every route option is priced by the same checks + formula as the trip itself, plus its road 6 toll and ₪ per km
  const routeOptions = route ? toOptions(route) : [];
  const routeTrips = routeCosts(routeOptions.map((o) => o.distanceKm), { vehicle, roundTrip, fuelPrice }, prefs);
  const routeTolls = useMemo(() => (route ? toOptions(route).map((o) => road6Toll(o.polyline) * (roundTrip ? 2 : 1)) : []), [route, roundTrip]);
  const routeTotals = routeTrips.map((t, i) => (t ? t.totalCost + (routeTolls[i] ?? 0) + t.distance * prefs.perKm : null));
  // a route with a toll we can't price never counts as the cheapest, unless that is true of all of them
  const routeUnpriced = useMemo(() => (route ? toOptions(route).map((o, i) => unpricedTolls(o.polyline).length > 0 || (o.hasToll && !routeTolls[i])) : []), [route, routeTolls]);
  const allUnpriced = routeUnpriced.every(Boolean);
  const cheapestRouteIndex = cheapestIndex(routeTotals.map((c, i) => (c == null || (routeUnpriced[i] && !allUnpriced) ? null : { totalCost: c })));
  const selectedRouteIndex = routePick ?? Math.max(cheapestRouteIndex, 0);

  const { manualError, km, price, missing } = tripInputs({
    vehicle,
    manual,
    manualText,
    routeKm: routeOptions[selectedRouteIndex]?.distanceKm ?? null,
    routeLoading: routeStatus === 'loading',
    roundTrip,
    fuelPrice,
  });

  // ---------- calculate ----------
  const [resultData, setResultData] = useState<ResultData | null>(null);
  // an interstitial is due: the screen loads it while the result is open and shows it once the result closes
  const [adDue, setAdDue] = useState(false);
  const adDone = () => setAdDue(false);

  const buildResult = (): ResultData | null => {
    if (missing || !vehicle) return null;
    const result = computeTrip(vehicle, km, price, prefs);
    const routed = !manual && !!destPlace;
    return {
      result, unitPrice: price, vehicle, roundTrip,
      toll: routed ? (routeTolls[selectedRouteIndex] ?? 0) : 0,
      unpricedTolls: routed ? unpricedTolls(routeOptions[selectedRouteIndex]?.polyline ?? '') : [],
      extra: result.distance * prefs.perKm,
      destination: routed ? destination : '',
      from: routed ? (originPlace?.main ?? MY_LOCATION) : '',
      to: routed ? destPlace.main : '',
    };
  };

  /** Recompute the shown result from the current inputs, without the ad flow (for edits made on the result screen). */
  const refreshResult = () => {
    const data = buildResult();
    if (data) show(data);
  };

  // every result goes to history by itself; a change made on the result screen updates the same record
  const tripId = useRef<string | null>(null);
  const saves = useRef(Promise.resolve()); // one at a time, so a quick change never writes a second record
  const show = (data: ResultData) => {
    setResultData(data);
    saves.current = saves.current
      .then(async () => {
        tripId.current = await saveTrip(recordOf(data, Date.now()), tripId.current);
      })
      .catch((error) => {
        console.error('Failed to save the trip:', error);
        markSessionError();
      });
  };

  const calculate = async () => {
    const data = buildResult();
    if (!data) return;
    Keyboard.dismiss();
    saves.current = saves.current.then(() => void (tripId.current = null));
    show(data);
    presentResult(); // the result never waits on an ad

    if (Platform.OS === 'web') return;
    try {
      // frequency caps live in lib/ads/policy (never the first result, >=3 calcs and >=3 min apart, <=2 per session)
      const s = (adState ??= await loadAdState());
      const now = Date.now();
      const due = shouldShowInterstitial(s, now);
      adState = due ? afterShown(s, now) : afterCalculation(s);
      saveAdState(adState);
      if (due) setTimeout(() => setAdDue(true), AD_LOAD_DELAY_MS);
    } catch {}
  };

  const recordOf = (d: ResultData, now: number): TripRecord => ({
    id: String(now), // saveTrip makes it unique
    date: new Date(now).toLocaleDateString('he-IL'),
    timestamp: now,
    distance: d.result.distance,
    vehicleName: d.vehicle.name,
    vehicleModel: d.vehicle.model,
    fuelType: d.vehicle.fueltype,
    totalCost: d.result.totalCost + d.toll + d.extra, // what the trip cost, as the result screen showed it
    fuelConsumed: d.result.fuelConsumed,
    costPerKm: d.result.costPerKm,
    consumption: d.result.consumption,
    energyType: d.result.energyType,
    // undefined is dropped from the stored JSON: no toll, and no places in manual-distance mode
    toll: d.toll || undefined,
    extra: d.extra || undefined,
    from: d.from || undefined,
    to: d.to || undefined,
  });

  /** The split went out with a bill: it joins the trip's record, so the history row can show who paid. */
  const billSent = useRef(false);
  const billShared = async (bill: TripBill) => {
    billSent.current = true;
    await saves.current;
    if (tripId.current) await attachBill(tripId.current, bill).catch((error) => console.error('Failed to save the bill:', error));
    syncReminders(false); // schedules tomorrow evening's "not everyone paid" nudge, if notifications are on
  };

  /** At most one question after a result: notifications once a split went out (the nudge needs them), else a review. */
  const resultClosed = () => {
    if (adDue) return;
    if (!billSent.current) return void onResultClosed();
    billSent.current = false;
    setTimeout(() => syncReminders(true), 1500); // once the result screen has closed
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2400);
    return () => clearTimeout(t);
  }, [toast]);

  return {
    toast,
    // vehicles
    vehicles, vehicle, selectVehicle,
    // price
    livePrices, priceStatus, octane, fuelPrice, setFuelPrice,
    // route
    here, originStatus, originPlace, destPlace, routeStatus, routeError, inputMode, setInputMode,
    manual, manualText, setManualText, manualError, roundTrip, changeRoundTrip, recents, favorites,
    pickDestination, pickOrigin, retryRoute, refreshOrigin, saveFavorite, km,
    routeOptions, routeTotals, routeTolls, routeUnpriced, cheapestRouteIndex, selectedRouteIndex, selectRoute: setRoutePick,
    // trip factors
    prefs, setPrefs: changePrefs,
    // calculate
    missing, calculate, resultData, refreshResult, resultClosed, billShared, adDue, adDone,
  };
}
