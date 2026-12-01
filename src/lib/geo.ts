import geoData from './thailand_provinces.json';
import { PROVINCE_TH } from './constants';

const K = Math.cos((13.5 * Math.PI) / 180);
const SC = 60;

export function xy(lon: number, lat: number): [number, number] {
  return [
    Math.round((lon - 97.2) * K * SC * 10) / 10,
    Math.round((20.6 - lat) * SC * 10) / 10,
  ];
}

export const MAP_W = Math.round((105.8 - 97.2) * K * SC);
export const MAP_H = 960;

const [zx1, zy1] = xy(98.62, 15.33);
const [zx2, zy2] = xy(102.62, 12.40);
export const VIEW_ALL = `0 0 ${MAP_W} ${MAP_H}`;
export const VIEW_METRO = `${zx1} ${zy1} ${(zx2 - zx1).toFixed(1)} ${(zy2 - zy1).toFixed(1)}`;

const [bx1, by1] = xy(99.15, 15.25);
const [bx2, by2] = xy(102.55, 12.45);
export const ZOOMBOX = {
  x: bx1,
  y: by1,
  w: Number((bx2 - bx1).toFixed(1)),
  h: Number((by2 - by1).toFixed(1)),
  cx: Number(((bx1 + bx2) / 2).toFixed(1)),
  cy: Number((by2 + 17).toFixed(1)),
};

export const REGION_LABELS: Array<{ region: string; x: number; y: number }> = [
  { region: 'Northern Region', ...(() => { const [x, y] = xy(100.9, 18.75); return { x, y }; })() },
  { region: 'Central Region', ...(() => { const [x, y] = xy(98.35, 12.9); return { x, y }; })() },
  { region: 'Eastern Region', ...(() => { const [x, y] = xy(103.15, 11.55); return { x, y }; })() },
];

export const CALLOUTS: Record<string, { text: string; lx: number; ly: number }> = Object.fromEntries(
  (
    [
      ['สิงห์บุรี', 'สิงห์บุรี', 99.35, 15.12],
      ['พระนครศรีอยุธยา', 'อยุธยา', 99.35, 14.74],
      ['นนทบุรี', 'นนทบุรี', 99.35, 14.36],
      ['นครปฐม', 'นครปฐม', 99.35, 13.98],
      ['ราชบุรี', 'ราชบุรี', 99.05, 13.60],
      ['สมุทรสาคร', 'สมุทรสาคร', 99.65, 13.17],
      ['เพชรบุรี', 'เพชรบุรี', 99.15, 12.77],
      ['กรุงเทพมหานคร', 'กรุงเทพฯ', 100.30, 13.00],
      ['สมุทรปราการ', 'สมุทรปราการ', 100.62, 12.68],
      ['ลพบุรี', 'ลพบุรี', 101.75, 15.12],
      ['สระบุรี', 'สระบุรี', 101.85, 14.74],
      ['ปทุมธานี', 'ปทุมธานี', 101.75, 14.36],
      ['ปราจีนบุรี', 'ปราจีนบุรี', 102.10, 13.98],
      ['สระแก้ว', 'สระแก้ว', 102.20, 13.60],
      ['ฉะเชิงเทรา', 'ฉะเชิงเทรา', 102.00, 13.22],
      ['ชลบุรี', 'ชลบุรี', 101.95, 12.87],
      ['ระยอง', 'ระยอง', 101.90, 12.55],
    ] as const
  ).map(([th, text, lon, lat]) => {
    const [lx, ly] = xy(lon, lat);
    return [th, { text, lx, ly }];
  })
);

export const CLUSTER_PROVINCES = new Set(Object.keys(CALLOUTS));

interface GeoFeature {
  properties: { name: string };
  geometry: {
    type: 'Polygon' | 'MultiPolygon';
    coordinates: number[][][] | number[][][][];
  };
}

function areaCentroid(ring: [number, number][]): [number, number, number] {
  let a = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x1, y1] = ring[i];
    const [x2, y2] = ring[(i + 1) % ring.length];
    const f = x1 * y2 - x2 * y1;
    a += f;
    cx += (x1 + x2) * f;
    cy += (y1 + y2) * f;
  }
  if (a === 0) return [0, ring[0][0], ring[0][1]];
  return [Math.abs(a / 2), cx / (3 * a), cy / (3 * a)];
}

export interface ProvinceShape {
  enName: string;
  thName: string;
  d: string;
  cx: number;
  cy: number;
}

export const PROVINCE_SHAPES: ProvinceShape[] = (
  geoData as { features: GeoFeature[] }
).features.map((f) => {
  const enName = f.properties.name;
  const thName = PROVINCE_TH[enName] || enName;
  const polys =
    f.geometry.type === 'Polygon'
      ? [f.geometry.coordinates as number[][][]]
      : (f.geometry.coordinates as number[][][][]);
  const rings: [number, number][][] = polys.map((p) =>
    p[0].map((c) => xy(c[0], c[1]))
  );
  const d = rings
    .map((r) => 'M' + r.map(([x, y]) => `${x},${y}`).join('L') + 'Z')
    .join('');
  let best = rings[0];
  let bestArea = -1;
  for (const r of rings) {
    const [a] = areaCentroid(r);
    if (a > bestArea) {
      bestArea = a;
      best = r;
    }
  }
  const [, cx, cy] = areaCentroid(best);
  return {
    enName,
    thName,
    d,
    cx: Number(cx.toFixed(1)),
    cy: Number(cy.toFixed(1)),
  };
});

export function thaiLabelWidth(label: string): number {
  let count = 0;
  for (const ch of label) {
    const code = ch.charCodeAt(0);
    if (ch === 'ั' || (code >= 0x0e34 && code <= 0x0e3a) || (code >= 0x0e47 && code <= 0x0e4e)) {
      continue;
    }
    count++;
  }
  return Number((count * 2.55 + 7).toFixed(1));
}
