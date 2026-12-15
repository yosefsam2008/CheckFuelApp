// Road 6 toll for a driving route, priced on the phone from the route's own polyline: asking Google for toll prices
// (travelAdvisory.tollInfo) bills every route request above the Essentials tier.
// A section counts as driven when the route passes within HIT_M of most of its probes (4 is enough, about 2 km of road 6):
// a road crossing road 6, or a short merge onto it (Modiin to Tel Aviv via Daniel), passes only one to three.
// Probes are points on road 6 about 550 m apart, none within 500 m of an interchange, on the stretches OpenStreetMap
// tags toll=yes (© OpenStreetMap contributors, ODbL).
// shortcut: road 6 north and the Carmel tunnels are named on the result, not priced (OTHER_TOLLS); add prices if asked.
import { decodePolyline } from './route';

// south to north: Sorek-Nesharim, Nesharim-Ben Shemen (Daniel inside, billed as one), Ben Shemen-Nahshonim, Nahshonim-Kesem,
// Kesem-Horshim, Horshim-Eyal, Eyal-Nitzanei Oz, Nitzanei Oz-Baka, Baka-Iron, then Iron-Ein Tut ("קטע 18", priced apart).
// South of Sorek road 6 is free.
export const SECTIONS: [number, number][][] = [
  [[31.80494,34.83182], [31.80992,34.83553], [31.81496,34.84117], [31.82011,34.84408], [31.82502,34.85012], [31.83001,34.85427], [31.83495,34.85761], [31.84012,34.86141], [31.84488,34.86494], [31.85006,34.86878], [31.85510,34.87188], [31.86000,34.87269], [31.86510,34.87383], [31.87006,34.87441], [31.87499,34.87624], [31.87993,34.87805], [31.88499,34.88007], [31.89007,34.88178], [31.89498,34.88262], [31.90003,34.88484], [31.90498,34.88880]],
  [[31.91496,34.90400], [31.91995,34.92097], [31.92502,34.92607], [31.92997,34.92747], [31.93488,34.92819], [31.94588,34.93056], [31.95004,34.93120], [31.95497,34.93408]],
  [[31.96505,34.94909], [31.97011,34.95812], [31.97503,34.96088], [31.97991,34.96160], [31.98484,34.96223], [31.99986,34.96628], [32.00497,34.96656], [32.01005,34.96685], [32.01506,34.96704], [32.02003,34.96649], [32.02506,34.96312], [32.03002,34.95827], [32.03500,34.95358], [32.04011,34.94969], [32.04508,34.94630], [32.04997,34.94300], [32.05489,34.93994], [32.06000,34.93788]],
  [[32.07496,34.93351], [32.08009,34.93291], [32.08512,34.93353], [32.08984,34.93412], [32.09486,34.93439], [32.09997,34.93497], [32.10495,34.93579], [32.11017,34.93598]],
  [[32.12496,34.94513], [32.13002,34.94998]],
  [[32.14497,34.96192], [32.14999,34.96270], [32.15489,34.96241], [32.15992,34.96174], [32.16505,34.96059], [32.16991,34.95970], [32.17500,34.95897], [32.18001,34.95795], [32.18516,34.95740], [32.19005,34.95657], [32.19505,34.95605], [32.19997,34.95762], [32.20502,34.96076]],
  [[32.21506,34.96895], [32.22011,34.97279], [32.22516,34.97567], [32.23009,34.97804], [32.23498,34.98030], [32.24003,34.98237], [32.24487,34.98452], [32.25003,34.98655], [32.25488,34.98800], [32.25987,34.99015], [32.26512,34.99271], [32.27004,34.99484], [32.27503,34.99670], [32.28005,34.99915], [32.28502,35.00275], [32.28997,35.00660], [32.29501,35.00936], [32.30005,35.01115], [32.30502,35.01186], [32.31008,35.01224]],
  [[32.32488,35.01179], [32.32997,35.01055], [32.33500,35.00882], [32.34004,35.00828], [32.34500,35.00969], [32.35003,35.01222], [32.35512,35.01440], [32.36002,35.01567], [32.36487,35.01506], [32.36996,35.01470], [32.37501,35.01490], [32.37988,35.01698], [32.38507,35.01936], [32.39000,35.01981], [32.39491,35.01996], [32.39997,35.02023], [32.40501,35.02042]],
  [[32.42002,35.02087], [32.42495,35.02087], [32.42991,35.02284], [32.43500,35.02743], [32.44005,35.03264], [32.44508,35.03567], [32.45004,35.03646], [32.45507,35.03683], [32.46003,35.03597], [32.46504,35.03508], [32.47013,35.03578], [32.47498,35.03739]],
  [[32.48506,35.03242], [32.49004,35.02811], [32.49493,35.02636], [32.50013,35.02658], [32.50490,35.02684], [32.50996,35.02736], [32.51491,35.02693], [32.52000,35.02678], [32.52482,35.02669], [32.53005,35.02668], [32.53502,35.02708], [32.53999,35.02924], [32.54486,35.03129], [32.55008,35.03129], [32.55488,35.03222], [32.55992,35.03659], [32.56500,35.04102], [32.57008,35.04283], [32.57501,35.04412], [32.58001,35.04577], [32.58495,35.04728], [32.58996,35.04727], [32.59507,35.04554], [32.59986,35.04438], [32.60497,35.04520], [32.61003,35.04813]],
];

// kvish6.co.il/Taarif.aspx, up to 4 tonnes, registered video customer ("מנוי וידאו"), trips from 1.10.2026, VAT included.
// shortcut: the operator updates prices every April and October; refresh these then.
export const ROAD6 = { upTo3: 20.02, four: 25.13, fivePlus: 30.24, s18Add: 7.92, s18Only: 12.61 };
const HIT_M = 60; // routes on road 6 pass its probes at 0-50 m; road 443 next to it near Daniel, at 70-150 m
const M_PER_DEG = 111_320;

/** metres from p to the segment a-b ([lat, lng] points; a local flat projection is exact enough at this scale) */
function distM(p: [number, number], a: [number, number], b: [number, number]) {
  const k = Math.cos((p[0] * Math.PI) / 180) * M_PER_DEG;
  const ax = (a[1] - p[1]) * k, ay = (a[0] - p[0]) * M_PER_DEG;
  const dx = (b[1] - a[1]) * k, dy = (b[0] - a[0]) * M_PER_DEG;
  const len = dx * dx + dy * dy;
  const t = len ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len)) : 0;
  return Math.hypot(ax + t * dx, ay + t * dy);
}

const PAD = 0.002; // ~200 m in degrees: segments farther than this from a probe are skipped without the exact distance
function near(p: [number, number], pts: [number, number][]) {
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[i + 1] ?? a;
    if (Math.min(a[0], b[0]) - p[0] > PAD || p[0] - Math.max(a[0], b[0]) > PAD) continue;
    if (Math.min(a[1], b[1]) - p[1] > PAD || p[1] - Math.max(a[1], b[1]) > PAD) continue;
    if (distM(p, a, b) <= HIT_M) return true;
  }
  return false;
}

const drives = (probes: [number, number][], pts: [number, number][]) => probes.filter((p) => near(p, pts)).length >= Math.min(4, Math.ceil(probes.length * 0.6));

/** which of the 10 sections the route drives */
export const road6Sections = (pts: [number, number][]) => SECTIONS.map((probes) => drives(probes, pts));

// Toll stretches the total leaves out, so the result screen says so. Same source and rule as SECTIONS.
// shortcut: the fast lane on road 1 runs beside the free lanes, too close to tell apart from the route alone.
export const OTHER_TOLLS: { name: string; probes: [number, number][] }[] = [
  // west tunnel, then east; entering by the interchange between them drives only one
  { name: 'מנהרות הכרמל', probes: [[32.79227, 34.97623], [32.79198, 34.97984], [32.79168, 34.98344], [32.79139, 34.98705], [32.79109, 34.99065], [32.79080, 34.99426], [32.79052, 34.99790]] },
  { name: 'מנהרות הכרמל', probes: [[32.78997, 35.01243], [32.78918, 35.01595], [32.78840, 35.01943], [32.78822, 35.02318]] },
  // Yokneam, then HaMovil to Somech; the road between them is free
  { name: 'כביש 6 צפון', probes: [[32.65989, 35.10227], [32.66452, 35.10230], [32.66914, 35.10128], [32.67346, 35.10316]] },
  { name: 'כביש 6 צפון', probes: [[32.73041, 35.10386], [32.73465, 35.10580], [32.73901, 35.10758], [32.74362, 35.10847], [32.74818, 35.10911], [32.75263, 35.11077], [32.75611, 35.11435], [32.75952, 35.11804], [32.76386, 35.11974], [32.76848, 35.12026], [32.77256, 35.12295], [32.77545, 35.12728]] },
];

/** names of the toll roads on the route that the price does not include */
export function unpricedTolls(polyline: string): string[] {
  if (!polyline) return [];
  try {
    const pts = decodePolyline(polyline);
    return [...new Set(OTHER_TOLLS.filter((t) => drives(t.probes, pts)).map((t) => t.name))];
  } catch {
    return []; // a malformed polyline must not break the result
  }
}

/** the price for one trip over those sections: the central part by section count, section 18 on top */
export function road6Price(driven: boolean[]) {
  const central = driven.slice(0, 9).filter(Boolean).length;
  const s18 = !!driven[9];
  if (!central) return s18 ? ROAD6.s18Only : 0;
  return (central <= 3 ? ROAD6.upTo3 : central === 4 ? ROAD6.four : ROAD6.fivePlus) + (s18 ? ROAD6.s18Add : 0);
}

/** one-way road 6 toll for a route's encoded polyline; 0 off road 6 or without a polyline */
export function road6Toll(polyline: string) {
  if (!polyline) return 0;
  try {
    return road6Price(road6Sections(decodePolyline(polyline)));
  } catch {
    return 0; // a malformed polyline must not break pricing
  }
}
