import type { ItemKind } from '../data/aid';
import type { LineId } from '../data/lines';
import type { LevelData } from '../world/world';
import SPOTS from './streets.json';

/** شكل المبنى: كل شارع يختار من نفس القطع، فيطلع مبنى لا يشبه غيره. */
export interface HouseStyle {
  /** لون الحيط والقاطع والمعدن */ wall: number; trim: number; metal: number;
  /** الطابق الثاني: راجع لورا، أو على حد الواجهة، أو برج على طرف */ upper: 'back' | 'full' | 'tower';
  /** مدخل المحل: مظلة مقلّمة، أو أقواس، أو عريشة دالية */ porch: 'stripe' | 'arch' | 'vine';
  goods: 'bread' | 'fish' | 'books' | 'class' | 'clinic' | 'sweets' | 'press' | 'cafe' | 'wood' | 'library';
  roof: 'chimney' | 'tanks' | 'solar' | 'dome';
}
export type PlotKind = 'play' | 'boats' | 'garden' | 'pitch' | 'water' | 'market' | 'nursery' | 'court' | 'stage' | 'cinema';
/** طبع الحمولة الغريبة: ما الذي يزعلها غير الحفر. */
export type Quirk = 'sway' | 'slosh' | 'horn' | 'wind' | 'restless' | 'roll' | 'bees' | 'chime' | 'bulky';
type Cargo = Partial<Record<ItemKind, number>>;
export interface Line {
  time: LevelData['timeOfDay']; seed: number; traffic: number; crossings: number; potholes: number; puddles: number; mud: number;
  house: { cargo: Cargo; style: HouseStyle }; plot: { cargo: Cargo; kind: PlotKind }; odd: { cargo: Cargo; item: ItemKind; quirk: Quirk };
}
/** كل مبنى يحتاج أربعة شبابيك، وكل ساحة ثلاث شتلات: هي التي يظهر عليها أثر السواقة. */
const W = { cement: 4, glass: 4 } as const, T = { sapling: 3 } as const;
const L: Record<LineId, Line> = {
  rimal: { time: 'morning', seed: 311, traffic: 4, crossings: 3, potholes: 10, puddles: 3, mud: 0,
    house: { cargo: { oven: 1, ...W }, style: { wall: 0xe9dcc0, trim: 0xb7afa1, metal: 0x31556e, upper: 'back', porch: 'stripe', goods: 'bread', roof: 'chimney' } },
    plot: { cargo: { swing: 1, slide: 1, turf: 4, balls: 1, ...T }, kind: 'play' }, odd: { cargo: { cake: 1 }, item: 'cake', quirk: 'sway' } },
  shati: { time: 'dawn', seed: 1205, traffic: 3, crossings: 3, potholes: 9, puddles: 2, mud: 0,
    house: { cargo: { grill: 1, fridge: 1, ...W, cement: 3 }, style: { wall: 0xdfe7e4, trim: 0x9fb0b2, metal: 0x1f6f8c, upper: 'full', porch: 'vine', goods: 'fish', roof: 'tanks' } },
    plot: { cargo: { boat: 2, timber: 2, ...T }, kind: 'boats' }, odd: { cargo: { aquarium: 1 }, item: 'aquarium', quirk: 'slosh' } },
  nasr: { time: 'noon', seed: 1306, traffic: 6, crossings: 3, potholes: 10, puddles: 0, mud: 0,
    house: { cargo: { books: 8, ...W }, style: { wall: 0xe8cfa6, trim: 0x8f5a3c, metal: 0x3a4a3d, upper: 'tower', porch: 'arch', goods: 'books', roof: 'dome' } },
    plot: { cargo: { fountain: 1, bench: 3, pots: 4, ...T }, kind: 'garden' }, odd: { cargo: { pigeons: 4 }, item: 'pigeons', quirk: 'horn' } },
  shujaiya: { time: 'morning', seed: 1407, traffic: 4, crossings: 3, potholes: 13, puddles: 3, mud: 0,
    house: { cargo: { desks: 5, ...W }, style: { wall: 0xd9d2c0, trim: 0x3f6f86, metal: 0x2f5d74, upper: 'full', porch: 'arch', goods: 'class', roof: 'solar' } },
    plot: { cargo: { goal: 2, turf: 5, balls: 1, ...T }, kind: 'pitch' }, odd: { cargo: { sofa: 1 }, item: 'sofa', quirk: 'bulky' } },
  jabalia: { time: 'noon', seed: 1508, traffic: 4, crossings: 3, potholes: 15, puddles: 2, mud: 0,
    house: { cargo: { medbox: 6, fridge: 1, ...W }, style: { wall: 0xf0ede3, trim: 0x2f8a74, metal: 0x2f8a74, upper: 'back', porch: 'arch', goods: 'clinic', roof: 'solar' } },
    plot: { cargo: { tank: 3, pump: 1, ...T }, kind: 'water' }, odd: { cargo: { clock: 1 }, item: 'clock', quirk: 'chime' } },
  nuseirat: { time: 'sunset', seed: 1609, traffic: 5, crossings: 4, potholes: 10, puddles: 0, mud: 0,
    house: { cargo: { oven: 1, trays: 5, ...W, cement: 3 }, style: { wall: 0xf0c9a0, trim: 0xa8432f, metal: 0x7a3a2a, upper: 'tower', porch: 'stripe', goods: 'sweets', roof: 'chimney' } },
    plot: { cargo: { canopy: 3, crates: 6, ...T }, kind: 'market' }, odd: { cargo: { melon: 9 }, item: 'melon', quirk: 'roll' } },
  zawaida: { time: 'morning', seed: 1710, traffic: 3, crossings: 2, potholes: 8, puddles: 2, mud: 5,
    house: { cargo: { press: 1, ...W }, style: { wall: 0xd8c49a, trim: 0x7d6a48, metal: 0x4f6b3a, upper: 'back', porch: 'vine', goods: 'press', roof: 'tanks' } },
    plot: { cargo: { pots: 9, pipes: 2, ...T }, kind: 'nursery' }, odd: { cargo: { hives: 5 }, item: 'hives', quirk: 'bees' } },
  deir: { time: 'sunset', seed: 1811, traffic: 4, crossings: 3, potholes: 9, puddles: 0, mud: 0,
    house: { cargo: { fridge: 1, bench: 3, ...W }, style: { wall: 0xe6efe9, trim: 0x2b6f9e, metal: 0x2b6f9e, upper: 'tower', porch: 'vine', goods: 'cafe', roof: 'dome' } },
    plot: { cargo: { hoop: 2, paint: 4, balls: 1, ...T }, kind: 'court' }, odd: { cargo: { balloons: 6 }, item: 'balloons', quirk: 'wind' } },
  khan: { time: 'morning', seed: 1912, traffic: 5, crossings: 4, potholes: 13, puddles: 2, mud: 0,
    house: { cargo: { timber: 3, saw: 1, ...W, cement: 3 }, style: { wall: 0xcfb48c, trim: 0x8a6238, metal: 0x5a4630, upper: 'full', porch: 'stripe', goods: 'wood', roof: 'solar' } },
    plot: { cargo: { timber: 3, speaker: 4, ...T }, kind: 'stage' }, odd: { cargo: { sheep: 2 }, item: 'sheep', quirk: 'restless' } },
  mawasi: { time: 'sunset', seed: 2013, traffic: 3, crossings: 2, potholes: 8, puddles: 0, mud: 0,
    house: { cargo: { books: 6, desks: 3, ...W, cement: 3 }, style: { wall: 0xf3e3bf, trim: 0xc97b3d, metal: 0x2f6b6a, upper: 'back', porch: 'stripe', goods: 'library', roof: 'solar' } },
    plot: { cargo: { screen: 1, speaker: 2, bench: 4, ...T }, kind: 'cinema' }, odd: { cargo: { kite: 1 }, item: 'kite', quirk: 'wind' } },
};
export const STREETS = L;
const AT = SPOTS as unknown as Record<LineId, { landmark: LevelData['landmark']; depot: number[]; stops: number[][] }>;
/** مرحلة الشارع من بياناته. */
export function streetLevel(line: LineId, names: string[], evening: boolean): LevelData {
  const S = L[line], at = AT[line];
  return { id: `hara-${line}`, line, map: line, timeOfDay: evening ? 'night' : S.time, aid: 'dry', families: 0, parTime: 200, seed: S.seed, vehicle: 'pickup', trailer: 'open', cargo: {}, depot: [...at.depot], landmark: at.landmark,
    lots: [{ d: 13, r: 16 }, { d: 13, r: 17 }, { d: 12, r: 14 }], stops: at.stops.map((p, i) => ({ at: p, families: 0, name: names[i]!, sign: '' })),
    potholes: S.potholes, traffic: S.traffic, crossings: S.crossings, puddles: S.puddles, quick: false, festive: false, weather: 'clear', mud: S.mud, convoy: false, closed: [] } as unknown as LevelData;
}
