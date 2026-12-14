// The calculator's state and logic, shared by the calculator screens. Moved unchanged out of app/(tabs)/calculator.tsx.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import * as Location from 'expo-location';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Keyboard, Linking, Platform } from 'react-native';
import type { PriceStatus } from '../components/calculator/FuelPriceDisplay';
import type { ResultData } from '../components/calculator/ResultSheet';
import type { InputMode, OriginStatus, RouteStatus } from '../components/calculator/RouteCard';
import { LEGAL_UI_STRINGS } from '../legal/LEGAL_UI_STRINGS_HE';
import { afterCalculation, afterShown, AdState, loadAdState, saveAdState, shouldShowInterstitial } from '../lib/ads/policy';
import { attachBill, saveTrip } from '../lib/calc/history';
import { markSessionError, onTripSaved } from '../lib/growth';
import { syncReminders } from '../lib/reminders';
import { addRecent, Favorites, FavKey, isGpsPlace, loadFavorites, loadOrigin, loadRecents, MY_LOCATION, Place, placeEndpoint, placeLabel, saveFavorites, saveOrigin, saveRecents } from '../lib/places';
import { DEFAULT_PRICES, defaultIO, getPrices, PriceInfo, PriceResult } from '../lib/prices';
import { endpointKey, getRoute, LatLng, RouteResult, routeOptions as toOptions, routeProviderConfigured } from '../lib/route';
import { road6Toll } from '../lib/tolls';
import { cheapestIndex, computeTrip, DEFAULT_PREFS, FuelPrices, Octane, priceField, priceFor, routeCosts, TripPrefs, tripInputs, TYPICAL_CARS, Vehicle } from '../lib/tripCost';
import type { TripBill, TripRecord } from '../types/trip';

const ROUND_TRIP_KEY = 'roundTrip';
const PREFS_KEY = 'tripPrefs'; // octane, mode, AC and ₪ per km: they belong to the driver, not to one trip

type ToastMsg = { text: string; type: 'success' | 'error' };

interface Options {
  /** show the result UI (sheet or screen) */
  presentResult: () => void;
  /** hide it after a successful save */
  dismissResult: () => void;
}

// one per app session: sessionShown must not reset when the screen remounts
let adState: AdState | null = null;

export function useFuelCalculator({ presentResult, dismissResult }: Options) {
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
  const priceDate = vehicle && priceField(vehicle) === 'Gasoline' ? priceInfo?.effectiveFrom : undefined; // the feed's date is the gasoline row's

  // ---------- route ----------
  const [originStatus, setOriginStatus] = useState<OriginStatus>('locating');
  const [here, setHere] = useState<LatLng | null>(null); // GPS
  const [originPlace, setOriginPlace] = useState<Place | null>(null); // null = GPS
  const [destPlace, setDestPlace] = useState<Place | null>(null);
  const [route, setRoute] = useState<RouteResult | null>(null);
  const [routeStatus, setRouteStatus] = useState<RouteStatus>('idle');
  const [routeError, setRouteError] = useState<string | null>(null);
  const [routePick, setRoutePick] = useState<number | null>(null); // null = the cheapest route
  const [inputMode, setInputMode] = useState<InputMode>('route');
  const [manualText, setManualText] = useState('');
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
      const perm = await Location.requestForegroundPermissionsAsync();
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
      if (!from && !here) setRouteStatus('loading'); // locating can take seconds
      const a = from ? placeEndpoint(from) : here ?? (await locate()); // retries after a denial or a failed fix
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
      markSessionError();
      const msg = (e as Error).message;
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

  // GPS origin becomes a fixed "my location" destination, so take a fresh fix first
  const swap = async () => {
    if (!destPlace) return;
    const nextOrigin = isGpsPlace(destPlace) ? null : destPlace;
    let nextDest = originPlace;
    if (!nextDest) {
      const pos = await locate();
      if (!pos) {
        setRouteStatus('error');
        setRouteError('אין גישה למיקום, אי אפשר להחליף כיוון');
        return;
      }
      nextDest = { main: MY_LOCATION, lat: pos.latitude, lng: pos.longitude };
    }
    setOriginPlace(nextOrigin);
    saveOrigin(nextOrigin);
    setDestPlace(nextDest);
    searchRoute(nextOrigin, nextDest);
  };

  const retryRoute = async () => {
    // a blocked permission can only be fixed in Settings; once granted there, the next tap searches
    if (!originPlace && locError.current === 'blocked') {
      const p = await Location.getForegroundPermissionsAsync().catch(() => null);
      if (!p?.granted) return void Linking.openSettings();
    }
    if (destPlace) searchRoute(originPlace, destPlace);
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
  const cheapestRouteIndex = cheapestIndex(routeTotals.map((c) => (c == null ? null : { totalCost: c })));
  const selectedRouteIndex = routePick ?? Math.max(cheapestRouteIndex, 0);

  const manual = inputMode === 'manual';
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
  const disabledReason = missing?.hint ?? null;

  const [resultData, setResultData] = useState<ResultData | null>(null);
  // an interstitial is due: the screen loads it while the result is open and shows it once the result closes
  const [adDue, setAdDue] = useState(false);
  const adDone = () => setAdDue(false);

  const buildResult = (): ResultData | null => {
    if (disabledReason || !vehicle) return null;
    const result = computeTrip(vehicle, km, price, prefs);
    const ecoCost = computeTrip(vehicle, km, price, { ...prefs, mode: 'eco' }).totalCost;
    const routed = !manual && !!destPlace;
    return {
      result, ecoCost, mode: prefs.mode, unitPrice: price, vehicle, roundTrip,
      toll: routed ? (routeTolls[selectedRouteIndex] ?? 0) : 0,
      extra: result.distance * prefs.perKm,
      destination: routed ? destination : '',
      from: routed ? (originPlace?.main ?? MY_LOCATION) : '',
      to: routed ? destPlace.main : '',
    };
  };

  /** Recompute the shown result from the current inputs, without the ad flow (for edits made on the result screen). */
  const refreshResult = () => {
    const data = buildResult();
    if (data) setResultData(data);
  };

  const calculate = async () => {
    const data = buildResult();
    if (!data) return;
    Keyboard.dismiss();
    setResultData(data);
    presentResult(); // the result never waits on an ad

    if (Platform.OS === 'web') return;
    try {
      // frequency caps live in lib/ads/policy (never the first result, >=3 calcs and >=3 min apart, <=2 per session)
      const s = (adState ??= await loadAdState());
      const now = Date.now();
      const show = shouldShowInterstitial(s, now);
      adState = show ? afterShown(s, now) : afterCalculation(s);
      saveAdState(adState);
      if (show) setAdDue(true);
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

  // the result this sheet already saved (or is saving): a double tap or a tap during dismiss must not insert twice
  const savedFor = useRef<ResultData | null>(null);
  const savedId = useRef<string | null>(null);
  const saveToHistory = async () => {
    if (!resultData) return;
    if (savedFor.current === resultData) {
      dismissResult(); // saved already, e.g. with the bill it was shared with
      return setToast({ text: 'כבר נשמר', type: 'success' });
    }
    savedFor.current = resultData;
    try {
      const { status, id } = await saveTrip(recordOf(resultData, Date.now()));
      savedId.current = id;
      dismissResult();
      setToast({ text: status === 'duplicate' ? 'כבר נשמר' : LEGAL_UI_STRINGS.toasts.dataSaved, type: 'success' });
      if (status === 'saved') {
        onTripSaved();
        setTimeout(() => syncReminders(true), 1500); // ask for notifications once the result sheet has closed
      }
    } catch (error) {
      savedFor.current = null; // nothing was written, so a retry must be allowed
      console.error('Failed to save calculation:', error);
      markSessionError();
      setToast({ text: LEGAL_UI_STRINGS.errors.apiError, type: 'error' });
    }
  };

  /** The split went out with a bill: the trip goes to history with it (or gets it, if saved already), so the
   * history row can show who paid. Silent: the result screen stays open. */
  const billShared = async (bill: TripBill) => {
    const data = resultData;
    if (!data) return;
    try {
      let id = savedFor.current === data ? savedId.current : null;
      if (!id) {
        savedFor.current = data;
        const r = await saveTrip({ ...recordOf(data, Date.now()), bill });
        savedId.current = r.id;
        if (r.status === 'saved') return onTripSaved();
        id = r.id; // the same trip was saved a moment ago: give it the bill
      }
      await attachBill(id, bill);
    } catch (error) {
      console.error('Failed to save the bill:', error);
    } finally {
      syncReminders(false); // schedules tomorrow evening's "not everyone paid" nudge, if notifications are on
    }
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
    livePrices, pricesLoading, priceStatus, priceDate, octane, fuelPrice, setFuelPrice,
    // route
    here, originStatus, originPlace, destPlace, route, routeStatus, routeError, inputMode, setInputMode,
    manual, manualText, setManualText, manualError, roundTrip, changeRoundTrip, recents, favorites,
    pickDestination, pickOrigin, swap, retryRoute, saveFavorite, km,
    routeOptions, routeTotals, routeTolls, cheapestRouteIndex, selectedRouteIndex, selectRoute: setRoutePick,
    // trip factors
    prefs, setPrefs: changePrefs,
    // calculate
    missing, disabledReason, calculate, resultData, refreshResult, saveToHistory, billShared, adDue, adDone,
  };
}
