/**
 * Simple side-on drawings (facing right) for the presentation:
 *  - ute: our white dual-cab ute (Isuzu D-Max)
 *  - suv: Lauren's parents' white 7-seat wagon (Isuzu MU-X)
 *  - van: a caravan
 *  - ferry: a passenger ferry (for Rottnest), not any particular operator's boat
 * Plain shapes only, no badges or logos.
 */
export type Rig = 'ute-van' | 'suv-van' | 'ute' | 'suv' | 'van' | 'ferry';

const STROKE = '#2b2622';
const GLASS = '#9fc4d6';
const WHITE = '#ffffff';

const wheel = (cx: number) =>
  `<circle cx="${cx}" cy="35" r="5.2" fill="#222"/><circle cx="${cx}" cy="35" r="2" fill="#bbb"/>`;

// Caravan occupying x 2..58.
const VAN = `
  <rect x="2" y="5" width="56" height="28" rx="5" fill="${WHITE}" stroke="${STROKE}" stroke-width="1.5"/>
  <rect x="2.8" y="24" width="54.4" height="3" fill="#2f6f8f"/>
  <rect x="8" y="10" width="15" height="8" rx="1.5" fill="${GLASS}" stroke="${STROKE}" stroke-width="0.8"/>
  <rect x="34" y="10" width="9" height="20" rx="1" fill="#f1ece4" stroke="${STROKE}" stroke-width="0.8"/>
  <rect x="47" y="10" width="7" height="6" rx="1" fill="${GLASS}" stroke="${STROKE}" stroke-width="0.8"/>
  ${wheel(28)}`;
const DRAWBAR = `<path d="M58 30 L67 32" stroke="${STROKE}" stroke-width="2.2" stroke-linecap="round"/>`;

// Dual-cab ute occupying x 66..120: tray at the back, four-door cab, bonnet.
const UTE = `
  <path d="M66 21 H86 V33 H66 Z" fill="${WHITE}" stroke="${STROKE}" stroke-width="1.5" stroke-linejoin="round"/>
  <path d="M86 33 V11 Q86.5 8.5 89.5 8.5 H104 L111 18 L117.5 19.5 Q120 20.3 120 23.5 V33 Z" fill="${WHITE}" stroke="${STROKE}" stroke-width="1.5" stroke-linejoin="round"/>
  <path d="M89 11.5 H96.5 V18 H89 Z M98 11.5 H103 L107.5 18 H98 Z" fill="${GLASS}"/>
  <rect x="116" y="22" width="3.5" height="2.4" rx="0.8" fill="#f2c94c"/>
  ${wheel(75)}${wheel(110)}`;

// Seven-seat wagon occupying x 66..120: long roof to the back.
const SUV = `
  <path d="M66 33 V12 Q66.5 8.5 70.5 8.5 H102 L110 18 L117.5 19.5 Q120 20.3 120 23.5 V33 Z" fill="${WHITE}" stroke="${STROKE}" stroke-width="1.5" stroke-linejoin="round"/>
  <path d="M69.5 11.5 H80 V18 H69.5 Z M81.5 11.5 H92 V18 H81.5 Z M93.5 11.5 H101 L106 18 H93.5 Z" fill="${GLASS}"/>
  <rect x="116" y="22" width="3.5" height="2.4" rx="0.8" fill="#f2c94c"/>
  ${wheel(76)}${wheel(110)}`;

// Passenger ferry occupying x 2..70, bow to the right.
const FERRY = `
  <path d="M2 27 H70 L63 36 H8 Z" fill="#2f6f8f" stroke="${STROKE}" stroke-width="1.5" stroke-linejoin="round"/>
  <path d="M10 27 V17 Q10 15 12 15 H52 L58 27 Z" fill="${WHITE}" stroke="${STROKE}" stroke-width="1.5" stroke-linejoin="round"/>
  <path d="M18 9 H40 V15 H18 Z" fill="${WHITE}" stroke="${STROKE}" stroke-width="1.2"/>
  <path d="M14 18.5 H22 V23 H14 Z M25 18.5 H33 V23 H25 Z M36 18.5 H44 V23 H36 Z M47 18.5 H51.5 L54 23 H47 Z" fill="${GLASS}"/>
  <path d="M0 39 Q6 36 12 39 T24 39 T36 39 T48 39 T60 39 T72 39" fill="none" stroke="#6fa8c4" stroke-width="1.4"/>`;

const VIEW: Record<Rig, { box: [number, number]; body: string; label: string }> = {
  'ute-van': { box: [0, 122], body: VAN + DRAWBAR + UTE, label: 'Our white D-Max towing our caravan' },
  'suv-van': { box: [0, 122], body: VAN + DRAWBAR + SUV, label: 'Lauren’s parents’ white MU-X towing their caravan' },
  ute: { box: [64, 58], body: UTE, label: 'Our white D-Max' },
  suv: { box: [64, 58], body: SUV, label: 'Lauren’s parents’ white MU-X' },
  van: { box: [0, 60], body: VAN, label: 'Caravan, parked' },
  ferry: { box: [0, 72], body: FERRY, label: 'Passenger ferry' },
};

/** Width in screen pixels for a rig at the given scale (1 = viewBox units × 0.8). */
export function rigWidth(rig: Rig, scale = 1): number {
  return Math.round(VIEW[rig].box[1] * 0.8 * scale);
}
export const RIG_HEIGHT = 44 * 0.8;

export function rigSvg(rig: Rig, flip: boolean, scale = 1): string {
  const v = VIEW[rig];
  const w = rigWidth(rig, scale);
  const h = Math.round(RIG_HEIGHT * scale);
  const flipAttr = flip ? ` transform="translate(${v.box[0] * 2 + v.box[1]} 0) scale(-1 1)"` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${v.box[0]} 0 ${v.box[1]} 44" role="img" aria-label="${v.label}"><title>${v.label}</title><g${flipAttr}>${v.body}</g></svg>`;
}

export function rigLabel(rig: Rig): string {
  return VIEW[rig].label;
}
