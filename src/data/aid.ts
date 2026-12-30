export type ItemKind = 'basket' | 'rice' | 'oil' | 'cans';
export interface ItemSpec { name: string; kg: number; len: number; fragile: boolean; note: string }
/** أصناف السلة الغذائية الجافة. باقي أنواع المعونات تُضاف هنا في المرحلة 3. */
export const ITEMS: Record<ItemKind, ItemSpec> = {
  basket: { name: 'سلة جاهزة', kg: 18, len: 1, fragile: false, note: 'متوازنة، بتزبط وين ما كان' },
  rice: { name: 'شوال رز', kg: 50, len: 2, fragile: false, note: 'ثقيل وطويل، خلّيه تحت' },
  oil: { name: 'كرتونة زيت', kg: 16, len: 1, fragile: true, note: 'هشّة، ما تحط فوقها ثقيل' },
  cans: { name: 'كرتونة معلبات', kg: 30, len: 1, fragile: false, note: 'ثقيلة، قدّام أحسن' },
};
export type ParcelKind = 'small' | 'large' | 'diabetic' | 'infant';
export interface ParcelSpec { name: string; hint: string }
export const PARCELS: Record<ParcelKind, ParcelSpec> = {
  small: { name: 'سلة صغيرة', hint: 'من 1 لـ 4 أفراد' },
  large: { name: 'سلة كبيرة', hint: '5 أفراد وفوق' },
  infant: { name: 'سلة مع حليب', hint: 'عندهم رضيع' },
  diabetic: { name: 'سلة سكري', hint: 'عندهم مريض سكري' },
};
