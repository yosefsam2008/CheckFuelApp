export interface TripRecord {
  id: string;
  date: string;
  timestamp: number;
  distance: number;
  vehicleName: string;
  vehicleModel: string;
  fuelType: string;
  totalCost: number;
  fuelConsumed: number; // kWh for electric, liters for fuel
  costPerKm: number;
  // Consumption rate:
  // - For Electric vehicles: kWh/km (kilowatt-hours per kilometer)
  // - For Gasoline/Diesel: km/L (kilometers per liter)
  consumption: number;
  energyType: "fuel" | "electricity";
  // place labels of a routed trip; missing on manual-distance and older trips
  from?: string;
  to?: string;
  /** road 6 part of totalCost (both ways on a round trip); missing = none or an older trip */
  toll?: number;
  /** ₪-per-km part of totalCost; missing = none or an older trip */
  extra?: number;
  /** the trip bill shared with the passengers (lib/bill.ts); paid = last known count of "שילמתי" */
  bill?: TripBill;
}

export interface TripBill {
  id: string;
  url: string;
  payers: number; // passengers who owe the driver (people - 1)
  perPerson: number;
  paid?: number;
  /** names the passengers typed next to "שילמתי", last known */
  names?: string[];
  /** proves to the server this phone made the bill, so a re-share can replace it; never shared */
  key?: string;
}
