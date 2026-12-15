// Trip cost: the calculator's formula, extracted unchanged from the old wizard's handleCalculate
import { calculateAdjustedConsumption, calculateVehicleAge } from './data/fuelConsumptionAdjustments';
import { LEGAL_UI_STRINGS } from '../legal/LEGAL_UI_STRINGS_HE';

export interface Vehicle {
  id: string;
  name: string;
  brand?: string; // maker, English
  model: string;
  engine: string;
  fueltype: string;
  avgConsumption?: number; // km/L, or kWh/km for Electric
  type?: string;
  tankCapacity?: number;
  year?: number;
}

// shortcut: rough real-world figures by size, used until a vehicle is added; a plate lookup gives the car's own
const typical = (id: string, name: string, avgConsumption: number): Vehicle => ({ id, name, model: '', engine: '', fueltype: 'Gasoline', avgConsumption });
export const TYPICAL_CARS: Vehicle[] = [typical('typical-small', 'רכב קטן', 16), typical('typical-family', 'רכב משפחתי', 14), typical('typical-large', 'רכב גדול', 11)];

export type DriveMode = 'eco' | 'normal' | 'sport';
export interface TripPrefs {
  mode: DriveMode;
  ac: boolean;
  perKm: number; // ₪ added per km driven (pay-per-km insurance, wear); 0 = none
}
export const DEFAULT_PREFS: TripPrefs = { mode: 'normal', ac: true, perKm: 0 };

// Multipliers on fuel/energy used, applied on top of the formula's own result
export const MODE_FACTOR: Record<DriveMode, number> = { eco: 0.93, normal: 1, sport: 1.12 };
export const AC_FACTOR = 1.04;

export interface CalculationResult {
  totalCost: number;
  consumption: number; // km/L, or kWh/km for Electric
  costPerKm: number;
  fuelConsumed: number; // liters, or kWh for Electric
  energyType: 'fuel' | 'electricity';
  distance: number;
}

export interface FuelPrices {
  Gasoline: number;
  Diesel: number;
  Electric: number;
}

export function computeTrip(vehicle: Vehicle, km: number, price: number, prefs: TripPrefs): CalculationResult {
  const isElectric = vehicle.fueltype === 'Electric';
  const avg = vehicle.avgConsumption ?? 0;
  const base = isElectric ? avg * 100 : avg; // the formula takes kWh/100km for EVs
  // road type is not asked (factor 1), style and AC are applied below as the owner's mode multipliers
  const adjusted = calculateAdjustedConsumption(base, {
    vehicleAge: calculateVehicleAge(vehicle.year || new Date().getFullYear()),
    fuelType: isElectric ? 'Electric' : vehicle.fueltype === 'Diesel' ? 'Diesel' : 'Gasoline',
    drivingStyle: 'normal',
    climate: 'hot',
    tripType: 'mixed',
    vehicleCondition: 'good',
    useAC: false,
    shortTrips: false,
  }).adjustedConsumption;

  const mult = MODE_FACTOR[prefs.mode] * (prefs.ac ? AC_FACTOR : 1);
  const fuelConsumed = (isElectric ? (km / 100) * adjusted : km / Math.max(adjusted, 0.1)) * mult;
  const totalCost = fuelConsumed * price;
  return {
    totalCost,
    consumption: isElectric ? fuelConsumed / km : km / fuelConsumed, // kWh/km, or km/L
    costPerKm: totalCost / km,
    fuelConsumed,
    energyType: isElectric ? 'electricity' : 'fuel',
    distance: km,
  };
}

// shortcut: the price feed has no 98 price, so 98 is shown as the 95 price plus this estimate; replace when the feed has it
export const OCTANE_98_PREMIUM = 0.5;
export type Octane = '95' | '98';

/** Keeps what is typed as ₪ per km in a valid shape, up to 99.99. */
export const cleanPerKm = (t: string) => t.replace(',', '.').match(/^\d{0,2}(\.\d{0,2})?/)![0];

/** Same price pick as the old wizard's auto-fill; 98 only applies to petrol. */
export function priceFor(vehicle: Vehicle, prices: FuelPrices, octane: Octane = '95'): number {
  const field = priceField(vehicle);
  return prices[field] + (field === 'Gasoline' && octane === '98' ? OCTANE_98_PREMIUM : 0);
}

/** Which price feed field a vehicle uses; trucks count as diesel. */
export function priceField(vehicle: Vehicle): keyof FuelPrices {
  if (vehicle.fueltype === 'Electric') return 'Electric';
  const isTruck = /truck|lorry/i.test(vehicle.type ?? '');
  return vehicle.fueltype === 'Diesel' || isTruck ? 'Diesel' : 'Gasoline';
}

export const MAX_KM = 5000;
export const PRICE_HINT = 'הזן מחיר דלק תקין';

export interface TripInputs {
  vehicle: Vehicle | null;
  manual: boolean;
  manualText: string;
  routeKm: number | null; // one way, from the route provider
  routeLoading: boolean;
  roundTrip: boolean;
  fuelPrice: string;
}

/** The calculator's input checks: trip km, price, and the one hint that blocks "calculate" (vehicle first). */
export function tripInputs({ vehicle, manual, manualText, routeKm, routeLoading, roundTrip, fuelPrice }: TripInputs) {
  const manualValue = parseFloat(manualText);
  const manualError = !manualText ? null : isNaN(manualValue) ? 'המרחק חייב להיות מספר' : manualValue <= 0 ? 'המרחק חייב להיות גדול מ-0' : manualValue > MAX_KM ? `המרחק חייב להיות עד ${MAX_KM} ק״מ` : null;
  const oneWayKm = manual ? manualValue : (routeKm ?? 0);
  const kmValid = oneWayKm > 0 && oneWayKm <= MAX_KM;
  const km = kmValid ? oneWayKm * (roundTrip ? 2 : 1) : 0;
  const price = parseFloat(fuelPrice);
  const missing: { hint: string; target: 'vehicle' | 'route' } | null = !vehicle
    ? { hint: 'בחר רכב כדי לחשב', target: 'vehicle' }
    : !kmValid
      ? { hint: routeLoading && !manual ? 'מחשב מרחק…' : manual ? 'הקלד מרחק כדי לחשב' : 'בחר יעד כדי לחשב', target: 'route' }
      : !((vehicle.avgConsumption ?? 0) > 0)
        ? { hint: LEGAL_UI_STRINGS.errors.invalidConsumption, target: 'vehicle' }
        : !(price > 0 && price <= 100)
          ? { hint: PRICE_HINT, target: 'vehicle' }
          : null;
  return { manualError, km, kmValid, price, missing };
}

/** Each route's trip, through the calculator's own checks and formula; null where those inputs give no result. */
export function routeCosts(kms: number[], inputs: Pick<TripInputs, 'vehicle' | 'roundTrip' | 'fuelPrice'>, prefs: TripPrefs) {
  return kms.map((routeKm) => {
    const { km, price, missing } = tripInputs({ ...inputs, manual: false, manualText: '', routeKm, routeLoading: false });
    return missing || !inputs.vehicle ? null : computeTrip(inputs.vehicle, km, price, prefs);
  });
}

/** One line on the chosen route against the cheapest and the fastest one, from the whole-shekel prices on the screen.
 * '' when there is nothing to compare, or when one of the prices leaves a toll out. */
export function routeVerdict(minutes: number[], totals: (number | null)[], unpriced: boolean[], selected: number, cheapest: number, roundTrip = false): string {
  if (minutes.length < 2 || cheapest < 0) return '';
  const fastest = minutes.indexOf(Math.min(...minutes));
  const other = selected === cheapest ? fastest : cheapest;
  const a = totals[selected], b = totals[other];
  if (a == null || b == null || unpriced[selected] || unpriced[other]) return '';
  if (selected === other) return 'המסלול הכי משתלם: גם הכי זול וגם הכי מהיר';
  const money = Math.round(b) - Math.round(a), time = minutes[selected] - minutes[other];
  const way = roundTrip ? ' בכל כיוון' : ''; // the prices are for both ways, the times for one
  const longer = time > 0 ? `${time} דק׳ יותר${way}` : time < 0 ? `${-time} דק׳ פחות${way}` : 'אותו זמן נסיעה';
  if (selected === cheapest) return money > 0 ? `המסלול הכי משתלם: ₪${money} פחות מהמהיר, ${longer}` : '';
  return money < 0 ? `₪${-money} יותר מהמסלול הזול, ${longer}` : '';
}

/** index of the lowest totalCost, -1 when none could be priced */
export const cheapestIndex = (trips: ({ totalCost: number } | null)[]) =>
  trips.reduce((best, t, i) => (t && (best < 0 || t.totalCost < trips[best]!.totalCost) ? i : best), -1);
