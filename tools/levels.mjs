// مواصفات خطوط اللعبة: نوع المعونة والوقت والتحدي وطول الرحلة. المواقع يختارها plan.mjs، والنصوص في strings.ar.ts.
const DRY = { aid: 'dry', trailer: 'open', cargo: { basket: 7, rice: 4, oil: 3, cans: 3 } };
const FLOUR = { aid: 'flour', trailer: 'tarp', cargo: { flour: 9 } };
const HOT = { aid: 'hot', trailer: 'insulated', cargo: { pot: 10 } };
const BREAD = { aid: 'bread', trailer: 'open', cargo: { bread: 16 } };
const VEG = { aid: 'veg', trailer: 'cage', cargo: { veg: 15 } };
const WATER = { aid: 'water', trailer: 'tank', cargo: { water: 10 } };
const MILK = { aid: 'milk', trailer: 'open', cargo: { milk: 12 } };
const GIFT = { aid: 'gift', trailer: 'open', cargo: { gift: 13 } };
const WINTER = { aid: 'winter', trailer: 'tarp', cargo: { blanket: 15 } };
const SCHOOL = { aid: 'school', trailer: 'open', cargo: { school: 14 } };
const quick = { quick: true, stops: 1 };

export const LINES = {
  shati: { landmark: { type: 'boats', radius: 17, coast: true }, coastDepot: 260, speakers: ['bahri', 'umSaeed'], seed: 3, levels: [
    { id: 'shati-1', timeOfDay: 'dawn', ...DRY, families: 12, stops: 2, coast: 420, trip: [620, 950], potholes: 18, traffic: 3, crossings: 5, seed: 201 },
    { id: 'shati-2', timeOfDay: 'noon', ...MILK, families: 12, stops: 2, trip: [700, 1050], potholes: 26, puddles: 5, traffic: 5, crossings: 6, seed: 203 },
    { id: 'shati-3', timeOfDay: 'sunset', ...VEG, families: 13, stops: 2, coast: 420, trip: [760, 1150], potholes: 30, traffic: 5, crossings: 6, seed: 211 } ] },
  nasr: { landmark: { type: 'clock', radius: 13 }, speakers: ['zaki', 'umSaeed'], seed: 5, levels: [
    { id: 'nasr-1', timeOfDay: 'dawn', ...BREAD, families: 12, stops: 2, trip: [650, 950], potholes: 16, traffic: 7, crossings: 4, seed: 301 },
    { id: 'nasr-2', timeOfDay: 'noon', ...DRY, families: 14, stops: 2, trip: [750, 1150], potholes: 18, traffic: 11, crossings: 7, seed: 307 },
    { id: 'nasr-3', timeOfDay: 'sunset', ...HOT, families: 13, stops: 2, trip: [750, 1100], potholes: 18, traffic: 10, crossings: 6, seed: 311 },
    { id: 'quick-bread', key: 'quick.bread', timeOfDay: 'dawn', ...BREAD, ...quick, families: 5, trip: [280, 450], potholes: 12, traffic: 6, crossings: 2, seed: 313 } ] },
  shujaiya: { landmark: { type: 'minaret', radius: 13 }, speakers: ['abuNabil', 'warda'], seed: 7, levels: [
    { id: 'shujaiya-1', timeOfDay: 'noon', ...FLOUR, families: 12, stops: 2, trip: [700, 1050], potholes: 26, puddles: 7, traffic: 4, crossings: 4, seed: 401 },
    { id: 'shujaiya-2', timeOfDay: 'morning', ...DRY, families: 13, stops: 2, trip: [600, 950], closed: true, potholes: 30, traffic: 4, crossings: 4, seed: 409 },
    { id: 'shujaiya-3', timeOfDay: 'sunset', ...FLOUR, families: 13, stops: 2, trip: [600, 1000], closed: true, potholes: 30, puddles: 9, traffic: 5, crossings: 5, seed: 419 },
    { id: 'quick-flour', key: 'quick.flour', timeOfDay: 'noon', ...FLOUR, cargo: { flour: 8 }, ...quick, families: 5, trip: [300, 480], potholes: 10, puddles: 12, traffic: 3, crossings: 2, seed: 421 } ] },
  jabalia: { landmark: { type: 'watertower', radius: 12 }, speakers: ['umSaeed', 'zaki'], seed: 11, levels: [
    { id: 'jabalia-1', timeOfDay: 'morning', ...WATER, families: 12, stops: 2, trip: [650, 1000], potholes: 34, traffic: 4, crossings: 4, seed: 503 },
    { id: 'jabalia-2', timeOfDay: 'noon', ...MILK, families: 12, stops: 2, trip: [650, 1000], potholes: 44, puddles: 6, traffic: 4, crossings: 5, seed: 509 },
    { id: 'jabalia-3', timeOfDay: 'overcast', weather: 'rain', ...WATER, families: 13, stops: 2, trip: [700, 1050], potholes: 38, puddles: 14, traffic: 4, crossings: 3, seed: 521 },
    { id: 'quick-water', key: 'quick.water', timeOfDay: 'noon', ...WATER, ...quick, families: 5, trip: [280, 450], potholes: 14, traffic: 4, crossings: 2, seed: 523 } ] },
  nuseirat: { landmark: { type: 'souq', radius: 15 }, speakers: ['warda', 'abuNabil'], seed: 13, levels: [
    { id: 'nuseirat-1', timeOfDay: 'noon', ...HOT, families: 12, stops: 2, trip: [650, 1000], potholes: 18, traffic: 8, crossings: 7, seed: 601 },
    { id: 'nuseirat-2', timeOfDay: 'sunset', ...VEG, families: 13, stops: 2, trip: [700, 1050], potholes: 22, traffic: 9, crossings: 8, seed: 607 },
    { id: 'nuseirat-3', timeOfDay: 'night', ...HOT, families: 13, stops: 2, trip: [700, 1050], potholes: 18, traffic: 6, crossings: 5, seed: 613 },
    { id: 'quick-hot', key: 'quick.hot', timeOfDay: 'noon', ...HOT, cargo: { pot: 9 }, ...quick, families: 5, trip: [360, 560], potholes: 12, traffic: 7, crossings: 3, seed: 617 } ] },
  zawaida: { landmark: { type: 'greenhouses', radius: 21 }, speakers: ['dalia', 'umSaeed'], maxClass: 3, seed: 17, levels: [
    { id: 'zawaida-1', timeOfDay: 'morning', ...VEG, families: 12, stops: 2, trip: [700, 1100], potholes: 18, mud: 7, traffic: 3, crossings: 3, seed: 701 },
    { id: 'zawaida-2', timeOfDay: 'overcast', weather: 'rain', ...VEG, families: 13, stops: 2, trip: [700, 1100], potholes: 14, puddles: 8, mud: 13, traffic: 3, crossings: 2, seed: 709 },
    { id: 'zawaida-3', timeOfDay: 'sunset', ...MILK, families: 12, stops: 2, trip: [750, 1150], potholes: 22, mud: 9, traffic: 4, crossings: 3, seed: 719 },
    { id: 'quick-veg', key: 'quick.veg', timeOfDay: 'morning', ...VEG, cargo: { veg: 14 }, ...quick, families: 5, trip: [320, 520], potholes: 14, mud: 5, traffic: 3, crossings: 2, seed: 727 } ] },
  deir: { landmark: { type: 'palms', radius: 24 }, coastDepot: 650, speakers: ['bahri', 'dalia', 'warda'], seed: 19, levels: [
    { id: 'deir-1', timeOfDay: 'morning', ...DRY, families: 15, stops: 3, trip: [850, 1350], potholes: 20, traffic: 5, crossings: 5, seed: 801 },
    { id: 'deir-2', timeOfDay: 'dawn', ...BREAD, families: 15, stops: 3, trip: [850, 1350], potholes: 18, traffic: 5, crossings: 4, seed: 809 },
    { id: 'deir-3', timeOfDay: 'sunset', ...GIFT, festive: true, cargo: { gift: 14 }, families: 16, stops: 4, trip: [1000, 1650], potholes: 20, traffic: 5, crossings: 5, seed: 811 } ] },
  khan: { landmark: { type: 'castle', radius: 18 }, speakers: ['zaki', 'warda'], seed: 23, levels: [
    { id: 'khan-1', timeOfDay: 'morning', ...DRY, families: 13, stops: 2, trip: [1300, 1900], potholes: 34, traffic: 7, crossings: 7, seed: 907 },
    { id: 'khan-2', timeOfDay: 'noon', ...FLOUR, convoy: true, families: 14, stops: 2, trip: [1300, 1900], potholes: 30, puddles: 8, traffic: 6, crossings: 6, seed: 911 },
    { id: 'khan-3', timeOfDay: 'night', ...HOT, convoy: true, families: 14, stops: 2, trip: [1250, 1800], potholes: 26, traffic: 5, crossings: 4, seed: 919 } ] },
  mawasi: { landmark: { type: 'kites', radius: 20 }, maxClass: 3, speakers: ['dalia', 'bahri', 'umSaeed'], seed: 29, levels: [
    { id: 'mawasi-1', timeOfDay: 'sunset', ...WATER, families: 12, stops: 2, trip: [650, 1050], potholes: 12, traffic: 3, crossings: 3, seed: 1009 },
    { id: 'mawasi-2', timeOfDay: 'overcast', weather: 'rain', ...FLOUR, families: 13, stops: 2, trip: [650, 1050], potholes: 10, puddles: 10, mud: 8, traffic: 3, crossings: 2, seed: 1013 },
    { id: 'mawasi-3', timeOfDay: 'night', weather: 'rain', ...DRY, trailer: 'tarp', cargo: { basket: 8, rice: 3, milk: 3, bread: 3 }, convoy: true, families: 15, stops: 3, trip: [950, 1500], potholes: 12, puddles: 8, mud: 6, traffic: 3, crossings: 2, seed: 1019 } ] },
};

/** فصل «أيام صعبة»: مهمات على مخازن الخطوط ومعالمها كما هي. npm run plan -- jabalia hard */
export const HARD = {
  jabalia: [{ id: 'hard-water', key: 'hard.water', timeOfDay: 'dawn', ...WATER, families: 15, stops: 3, trip: [800, 1300], potholes: 34, traffic: 4, crossings: 4, seed: 541 }],
  nasr: [{ id: 'hard-signal', key: 'hard.signal', timeOfDay: 'morning', ...BREAD, signal: true, families: 12, stops: 2, trip: [700, 1150], potholes: 18, traffic: 7, crossings: 5, seed: 331 }],
  nuseirat: [{ id: 'hard-fuel', key: 'hard.fuel', timeOfDay: 'sunset', ...HOT, fuel: true, families: 12, stops: 2, trip: [750, 1150], potholes: 20, traffic: 5, crossings: 5, seed: 631 }],
  deir: [{ id: 'hard-move', key: 'hard.move', timeOfDay: 'noon', ...DRY, moving: true, families: 13, stops: 2, trip: [900, 1400], potholes: 22, parTime: 330, traffic: 7, crossings: 5, seed: 823 }],
  khan: [{ id: 'hard-school', key: 'hard.school', timeOfDay: 'morning', ...SCHOOL, families: 12, stops: 2, trip: [1100, 1700], potholes: 30, puddles: 6, parTime: 350, traffic: 4, crossings: 6, seed: 929 }],
  mawasi: [{ id: 'hard-flood', key: 'hard.flood', timeOfDay: 'night', weather: 'rain', ...WINTER, families: 13, stops: 2, trip: [700, 1100], potholes: 10, puddles: 20, mud: 8, traffic: 2, crossings: 2, seed: 1031 }],
};
