export type ItemKind = 'basket' | 'rice' | 'oil' | 'cans' | 'flour' | 'pot' | 'bread' | 'veg' | 'milk' | 'gift' | 'water';
export interface ItemSpec {
  name: string; kg: number; len: number; fragile: boolean; note: string;
  /** أقل وزن فوقه يهرسه (للهش فقط) */
  crush: number;
  /** حساسية الصنف: خبطة الحفر، ميلان اللفّات والفرامل، والماء */
  bump: number; lean: number; wet: number;
}
const item = (name: string, kg: number, note: string, o: Partial<ItemSpec> = {}): ItemSpec => ({ name, kg, note, len: 1, fragile: false, crush: 25, bump: 0.7, lean: 0.7, wet: 0.2, ...o });
const soft = { fragile: true, bump: 1.8, lean: 1.8 };
export const ITEMS: Record<ItemKind, ItemSpec> = {
  basket: item('سلة جاهزة', 18, 'متوازنة، بتزبط وين ما كان'),
  rice: item('شوال رز', 50, 'ثقيل وطويل، خلّيه تحت', { len: 2, wet: 0.6 }),
  oil: item('كرتونة زيت', 16, 'هشّة، ما تحط فوقها ثقيل', { ...soft, wet: 0.1 }),
  cans: item('كرتونة معلبات', 30, 'ثقيلة، قدّام أحسن'),
  flour: item('كيس طحين', 50, 'ثقيل، والميّ بتخرّبه', { len: 2, wet: 2.4 }),
  pot: item('حافظة وجبات', 24, 'بتبرد مع الوقت، وبتندلق باللفّة', { lean: 2.4, bump: 0.9, wet: 0.1 }),
  bread: item('صندوق خبز', 6, 'خفيف وهش، ما تحط فوقه إشي', { ...soft, crush: 8, bump: 0.72, wet: 2 }),
  veg: item('صندوق خضار', 20, 'اللي فوق بيطير مع الحفر', { bump: 1.25, lean: 1.2 }),
  milk: item('كرتونة حليب', 14, 'قليل وغالي، وكل علبة إلها صاحبها', { ...soft, bump: 0.8, wet: 1 }),
  gift: item('طرد العيد', 20, 'فيه حلو ولعب، خلّيه مرتّب', { bump: 0.9, wet: 0.8 }),
  water: item('ميّ شرب', 60, 'بتتحرّك جوّا الخزان', { bump: 0.25, lean: 0.9, wet: 0 }),
};

/** القاعدة التي تجعل الطرد مناسبًا للبطاقة. القواعد الخاصة تسبق عدد الأفراد. */
export type Rule = 'small' | 'large' | 'infant' | 'diabetic' | 'young' | 'older' | 'pregnant' | 'elder' | 'mobility';
export interface ParcelSpec { rule: Rule; name: string; hint: string }
export type AidType = 'dry' | 'flour' | 'hot' | 'bread' | 'veg' | 'water' | 'milk' | 'gift';
export interface AidSpec { name: string; effect: string; parcels: readonly [ParcelSpec, ParcelSpec, ParcelSpec, ParcelSpec] }
const p = (rule: Rule, name: string, hint: string): ParcelSpec => ({ rule, name, hint });
const FEW = 'من 1 لـ 4 أفراد', MANY = '5 أفراد وفوق', BABY = 'عندهم رضيع', SUGAR = 'عندهم مريض سكري';
export const AID: Record<AidType, AidSpec> = {
  dry: { name: 'سلة غذائية جافة', effect: 'متوازنة. الثقيل تحت، والزيت فوق.', parcels: [p('small', 'سلة صغيرة', FEW), p('large', 'سلة كبيرة', MANY), p('infant', 'سلة مع حليب', BABY), p('diabetic', 'سلة سكري', SUGAR)] },
  flour: { name: 'أكياس طحين', effect: 'ثقيلة، وبرك الميّ بتخرّبها. الشادر بيحميها.', parcels: [p('small', 'كيس واحد', FEW), p('large', 'كيسين', MANY), p('infant', 'كيس وسميد', BABY), p('diabetic', 'طحين أسمر', SUGAR)] },
  hot: { name: 'وجبات ساخنة من التكية', effect: 'الحرارة بتنزل كل دقيقة. العزل بيحفظها.', parcels: [p('small', 'صينية صغيرة', FEW), p('large', 'طنجرة كبيرة', MANY), p('infant', 'شوربة ناعمة', BABY), p('diabetic', 'وجبة خفيفة', SUGAR)] },
  bread: { name: 'خبز طازج', effect: 'خفيف وسريع، بس بينهرس بسهولة.', parcels: [p('small', 'ربطة', FEW), p('large', 'ربطتين', MANY), p('elder', 'خبز طري', 'عندهم كبير بالسن'), p('diabetic', 'خبز أسمر', SUGAR)] },
  veg: { name: 'خضار وفواكه', effect: 'اللي فوق بيطير مع الحفر. القفص بيمسكه.', parcels: [p('small', 'صندوق صغير', FEW), p('large', 'صندوق كبير', MANY), p('infant', 'خضار للهرس', BABY), p('diabetic', 'خضار ورقية', SUGAR)] },
  water: { name: 'مياه شرب', effect: 'الخزان النص مليان بيترجرج باللفّات.', parcels: [p('small', 'جالون', FEW), p('large', 'جالونين', MANY), p('infant', 'ميّ معقّمة', BABY), p('mobility', 'توصيل للباب', 'عندهم صعوبة حركة')] },
  milk: { name: 'حليب أطفال ومكمّلات', effect: 'كمية قليلة، والبطاقة هي اللي بتحكم.', parcels: [p('young', 'حليب رقم 1', 'رضيع تحت 6 شهور'), p('older', 'حليب رقم 2', 'رضيع 6 شهور وفوق'), p('pregnant', 'مكمّل للحامل', 'عندهم حامل'), p('elder', 'مكمّل للكبار', 'عندهم كبير بالسن')] },
  gift: { name: 'طرود العيد', effect: 'فوانيس وزينة، والكل مستني.', parcels: [p('small', 'طرد صغير', FEW), p('large', 'طرد كبير', MANY), p('infant', 'طرد ولعبة', BABY), p('diabetic', 'حلو بلا سكر', SUGAR)] },
};
