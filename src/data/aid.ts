import { t } from '../core/lang';
export type ItemKind = 'basket' | 'rice' | 'oil' | 'cans' | 'flour' | 'pot' | 'bread' | 'veg' | 'milk' | 'gift' | 'water' | 'blanket' | 'school' | 'cement' | 'glass' | 'oven' | 'swing' | 'slide' | 'turf' | 'sapling' | 'balls' | 'rubble' | 'grill' | 'fridge' | 'books' | 'desks' | 'medbox' | 'trays' | 'press' | 'timber' | 'saw' | 'boat' | 'goal' | 'tank' | 'pump' | 'canopy' | 'crates' | 'pots' | 'pipes' | 'fountain' | 'bench' | 'hoop' | 'paint' | 'speaker' | 'screen' | 'cake' | 'aquarium' | 'pigeons' | 'sofa' | 'clock' | 'melon' | 'hives' | 'balloons' | 'sheep' | 'kite';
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
  basket: item(t('سلة جاهزة', 'Ready basket'), 18, t('متوازنة، بتزبط وين ما كان', 'Balanced, fits anywhere')),
  rice: item(t('شوال رز', 'Rice sack'), 50, t('ثقيل وطويل، خلّيه تحت', 'Heavy and long, keep it low'), { len: 2, wet: 0.6 }),
  oil: item(t('كرتونة زيت', 'Oil carton'), 16, t('هشّة، ما تحط فوقها ثقيل', 'Fragile, nothing heavy on top'), { ...soft, wet: 0.1 }),
  cans: item(t('كرتونة معلبات', 'Tins carton'), 30, t('ثقيلة، قدّام أحسن', 'Heavy, better at the front')),
  flour: item(t('كيس طحين', 'Flour sack'), 50, t('ثقيل، والميّ بتخرّبه', 'Heavy, and water ruins it'), { len: 2, wet: 2.4 }),
  pot: item(t('حافظة وجبات', 'Meal carrier'), 24, t('بتبرد مع الوقت، وبتندلق باللفّة', 'Cools with time and spills on bends'), { lean: 2.4, bump: 0.9, wet: 0.1 }),
  bread: item(t('صندوق خبز', 'Bread crate'), 6, t('خفيف وهش، ما تحط فوقه إشي', 'Light and fragile, nothing on top'), { ...soft, crush: 8, bump: 0.72, wet: 2 }),
  veg: item(t('صندوق خضار', 'Vegetable crate'), 20, t('اللي فوق بيطير مع الحفر', 'The top ones fly off over potholes'), { bump: 1.25, lean: 1.2 }),
  milk: item(t('كرتونة حليب', 'Milk carton'), 14, t('قليل وغالي، وكل علبة إلها صاحبها', 'Few and precious, each tin has an owner'), { ...soft, bump: 0.8, wet: 1 }),
  gift: item(t('طرد العيد', 'Eid parcel'), 20, t('فيه حلو ولعب، خلّيه مرتّب', 'Sweets and toys, keep it neat'), { bump: 0.9, wet: 0.8 }),
  blanket: item(t('رزمة حرامات', 'Blanket bundle'), 16, t('خفيفة، بس إذا تبلّلت ما بتدفّي', 'Light, but no use once wet'), { bump: 0.35, lean: 0.8, wet: 2 }),
  school: item(t('كرتونة قرطاسية', 'School supplies'), 15, t('دفاتر وأقلام، وعدوّها الميّ', 'Books and pencils, and water is the enemy'), { bump: 0.8, lean: 1, wet: 1.8 }),
  // مواد «نعمّرها»
  cement: item(t('كيس إسمنت', 'Cement bag'), 50, t('ثقيل، مكانه تحت', 'Heavy, belongs at the bottom'), { len: 2, wet: 2.2, bump: 0.3 }),
  glass: item(t('شباك جاهز', 'Window unit'), 16, t('إزاز! ولا إشي فوقه، وشوي شوي عالحفر', 'Glass! Nothing on top, and easy on the potholes'), { ...soft, len: 2, crush: 10, bump: 1.8, lean: 1.3, wet: 0 }),
  oven: item(t('فرن المخبز', 'Bakery oven'), 150, t('أثقل إشي معنا، خلّيه قدّام وبالنص', 'The heaviest thing we have: front and centre'), { len: 2, bump: 0.5, lean: 0.9, wet: 0.3 }),
  swing: item(t('أرجوحة مفكوكة', 'Swing in pieces'), 45, t('مواسير طويلة، بتاخد ثلاث خانات', 'Long pipes, three squares'), { len: 3, bump: 0.3, wet: 0 }),
  slide: item(t('سحسيلة', 'Slide'), 28, t('طويلة وخفيفة، والثقيل بيطعجها', 'Long and light, heavy things bend it'), { len: 3, fragile: true, crush: 25, bump: 0.7, wet: 0 }),
  turf: item(t('رول نجيلة', 'Turf roll'), 26, t('طري، بيصلح فراش للباقي', 'Soft, makes a good bed for the rest'), { len: 2, bump: 0.15, lean: 0.4, wet: 0.1 }),
  sapling: item(t('شتلة زيتون', 'Olive sapling'), 8, t('فوق الكل، وبتزعل من اللفّات', 'On top of everything, and she hates sharp bends'), { ...soft, crush: 5, bump: 1.2, lean: 2, wet: 0 }),
  balls: item(t('شبكة طابات', 'Net of balls'), 4, t('خفيفة وبتنطّ لحالها', 'Light, and bouncy all by itself'), { bump: 0.4, lean: 0.6, wet: 0 }),
  grill: item(t('شوّاية سمك', 'Fish grill'), 85, t('حديد ثقيل، مكانها قدّام', 'Heavy iron, keep it at the front'), { len: 2, bump: 0.3, wet: 0.1 }),
  fridge: item(t('ثلاجة', 'Fridge'), 75, t('نايمة على ظهرها، وما بتحب الخبط', 'Lying on its back, and hates knocks'), { len: 2, bump: 0.8, wet: 0.2 }),
  books: item(t('كرتونة كتب', 'Box of books'), 24, t('ثقيلة على حجمها، والميّ عدوّها', 'Heavy for its size, and water is the enemy'), { bump: 0.3, wet: 2 }),
  desks: item(t('مقاعد مدرسة', 'School desks'), 32, t('خشب وحديد، بتستحمل', 'Wood and steel, they can take it'), { len: 2, bump: 0.4, wet: 0.4 }),
  medbox: item(t('صندوق عيادة', 'Clinic box'), 14, t('أدوات دقيقة، حطّه فوق', 'Delicate tools, keep it on top'), { ...soft, crush: 18, bump: 1, wet: 0.8 }),
  trays: item(t('صواني كنافة', 'Kunafa trays'), 18, t('نحاس لمّاع، بيرنّ مع كل لفّة', 'Shiny copper that rings on every bend'), { bump: 0.5, lean: 1.3, wet: 0 }),
  press: item(t('معصرة زيت', 'Olive press'), 210, t('أثقل من الفرن! قدّام وبالنص', 'Heavier than an oven! Front and centre'), { len: 2, bump: 0.3, lean: 0.9, wet: 0.2 }),
  timber: item(t('ربطة خشب', 'Timber bundle'), 55, t('طويلة، بتاخد ثلاث خانات', 'Long, takes three squares'), { len: 3, bump: 0.2, wet: 0.6 }),
  saw: item(t('منشار طاولة', 'Table saw'), 95, t('ثقيل وموزون، خلّيه تحت', 'Heavy and finely set, keep it low'), { len: 2, bump: 0.7, wet: 0.6 }),
  boat: item(t('حسكة صيد', 'Fishing skiff'), 70, t('طويلة ومقوّسة، ما بيقعد فوقها ثقيل', 'Long and curved, nothing heavy on top'), { len: 3, fragile: true, crush: 30, bump: 0.5, lean: 0.8, wet: 0 }),
  goal: item(t('مرمى مفكوك', 'Goal in pieces'), 38, t('عارضتين وشبكة', 'Posts, bar and net'), { len: 3, bump: 0.2, wet: 0 }),
  tank: item(t('خزان ميّ فاضي', 'Empty water tank'), 26, t('كبير وخفيف، الهوا بيهزّه', 'Big and light, it rocks in the wind'), { len: 2, bump: 0.4, lean: 1.2, wet: 0 }),
  pump: item(t('مضخّة وفلاتر', 'Pump and filters'), 90, t('قلب المحطة، لا تخبطها', 'The heart of the station, do not knock it'), { len: 2, bump: 0.9, wet: 0.5 }),
  canopy: item(t('شوادر ومواسير', 'Canopies and poles'), 42, t('طويلة وطريّة، فراش للباقي', 'Long and soft, a bed for the rest'), { len: 3, bump: 0.15, wet: 0.1 }),
  crates: item(t('صناديق بسطة', 'Stall crates'), 12, t('خشب فاضي، خفيف', 'Empty wood, light'), { bump: 0.5, wet: 0.2 }),
  pots: item(t('صينية أشتال', 'Tray of seedlings'), 7, t('صغار وطريّين، فوق الكل', 'Small and tender, on top of everything'), { ...soft, crush: 6, bump: 0.9, lean: 1.3, wet: 0 }),
  pipes: item(t('مواسير ريّ', 'Irrigation pipes'), 30, t('طويلة وخفيفة', 'Long and light'), { len: 3, bump: 0.1, wet: 0 }),
  fountain: item(t('نافورة حجر', 'Stone fountain'), 140, t('حجر منحوت، قدّام وبالنص', 'Carved stone, front and centre'), { len: 2, bump: 0.6, lean: 0.9, wet: 0 }),
  bench: item(t('مقعد خشب', 'Wooden bench'), 24, t('بيتصفّف فوق بعضه', 'They stack'), { len: 2, bump: 0.3, wet: 0.3 }),
  hoop: item(t('عمود سلّة', 'Basketball post'), 60, t('حديد طويل وثقيل', 'Long heavy steel'), { len: 3, bump: 0.3, wet: 0 }),
  paint: item(t('دهان أرضيات', 'Court paint'), 20, t('إذا مال، المقطورة بتصير لوحة', 'If it tips, the trailer becomes a painting'), { bump: 0.5, lean: 1.5, wet: 0 }),
  speaker: item(t('سمّاعة عرس', 'Wedding speaker'), 28, t('صوتها عالي وقلبها رقيق', 'Loud voice, tender heart'), { ...soft, crush: 30, bump: 0.9, lean: 1, wet: 1.4 }),
  screen: item(t('شاشة سينما', 'Cinema screen'), 22, t('قماش مشدود، لا إشي فوقها', 'Stretched cloth, nothing on top'), { ...soft, len: 3, crush: 8, bump: 0.8, lean: 0.9, wet: 0.8 }),
  cake: item(t('كعكة عرس', 'Wedding cake'), 14, t('ثلاث طوابق كريما. اللفّة عدوّتها', 'Three storeys of cream. Bends are the enemy'), { ...soft, bump: 1.5, lean: 4, wet: 1 }),
  aquarium: item(t('حوض سمك', 'Fish tank'), 95, t('ميّته بتتحرّك، والسمك بيدوخ', 'The water moves and the fish get dizzy'), { ...soft, len: 2, bump: 1.3, lean: 3, wet: 0 }),
  pigeons: item(t('قفص حمام', 'Pigeon cage'), 9, t('الزمور بيجنّنه', 'The horn drives them wild'), { bump: 1, lean: 1.4, wet: 0.4 }),
  sofa: item(t('كنبة ستّي', 'Grandma\'s sofa'), 65, t('أكبر من المقطورة تقريبًا', 'Nearly bigger than the trailer'), { len: 3, bump: 1, lean: 2.2, wet: 1.6 }),
  clock: item(t('ساعة سيدي', 'Grandpa\'s clock'), 40, t('كل حفرة بتدقّ الساعة', 'It chimes at every pothole'), { ...soft, len: 3, bump: 2, lean: 1, wet: 0.6 }),
  melon: item(t('بطيخة', 'Watermelon'), 12, t('مدوّرة، وبتحب تهرب', 'Round, and keen to escape'), { bump: 1.1, lean: 2.6, wet: 0 }),
  hives: item(t('خليّة نحل', 'Beehive'), 26, t('النحل نايم. خلّيه نايم', 'The bees are asleep. Keep it that way'), { bump: 2, lean: 1, wet: 0.3 }),
  balloons: item(t('ربطة بلالين', 'Bunch of balloons'), 1, t('إذا أسرعت، بتطير', 'Go too fast and they fly away'), { bump: 0.3, lean: 0.5, wet: 0 }),
  sheep: item(t('خروف', 'Sheep'), 48, t('بيغيّر مكانه وقت ما بدّه', 'Changes seats whenever he likes'), { len: 2, bump: 0.8, lean: 1.5, wet: 0.2 }),
  kite: item(t('طيارة ورق عملاقة', 'Giant kite'), 6, t('عرضها أكبر من المركبة، والهوا بيناديها', 'Wider than the truck, and the wind is calling'), { len: 3, bump: 0.3, lean: 0.8, wet: 1 }),
  rubble: item(t('نقلة ركام', 'Scoop of rubble'), 80, t('ثقيلة، والعالي منها بيوقع باللفّات', 'Heavy, and the high ones fall off in bends'), { bump: 0.35, lean: 1.1, wet: 0 }),
  water: item(t('ميّ شرب', 'Drinking water'), 60, t('بتتحرّك جوّا الخزان', 'Moves inside the tank'), { bump: 0.25, lean: 0.9, wet: 0 }),
};

/** القاعدة التي تجعل الطرد مناسبًا للبطاقة. القواعد الخاصة تسبق عدد الأفراد. */
export type Rule = 'small' | 'large' | 'infant' | 'diabetic' | 'young' | 'older' | 'pregnant' | 'elder' | 'mobility';
export interface ParcelSpec { rule: Rule; name: string; hint: string }
export type AidType = 'dry' | 'flour' | 'hot' | 'bread' | 'veg' | 'water' | 'milk' | 'gift' | 'winter' | 'school';
export interface AidSpec { name: string; effect: string; parcels: readonly [ParcelSpec, ParcelSpec, ParcelSpec, ParcelSpec] }
const p = (rule: Rule, name: string, hint: string): ParcelSpec => ({ rule, name, hint });
const FEW = t('من 1 لـ 4 أفراد', '1 to 4 people'), MANY = t('5 أفراد وفوق', '5 people or more'), BABY = t('عندهم رضيع', 'Has a baby'), SUGAR = t('عندهم مريض سكري', 'Has a diabetic');
export const AID: Record<AidType, AidSpec> = {
  dry: { name: t('سلة غذائية جافة', 'Dry food basket'), effect: t('متوازنة. الثقيل تحت، والزيت فوق.', 'Balanced. Heavy low, oil on top.'), parcels: [p('small', t('سلة صغيرة', 'Small basket'), FEW), p('large', t('سلة كبيرة', 'Large basket'), MANY), p('infant', t('سلة مع حليب', 'Basket with milk'), BABY), p('diabetic', t('سلة سكري', 'Low-sugar basket'), SUGAR)] },
  flour: { name: t('أكياس طحين', 'Flour sacks'), effect: t('ثقيلة، وبرك الميّ بتخرّبها. الشادر بيحميها.', 'Heavy, and puddles ruin it. A tarp protects it.'), parcels: [p('small', t('كيس واحد', 'One sack'), FEW), p('large', t('كيسين', 'Two sacks'), MANY), p('infant', t('كيس وسميد', 'Sack and semolina'), BABY), p('diabetic', t('طحين أسمر', 'Wholemeal flour'), SUGAR)] },
  hot: { name: t('وجبات ساخنة من التكية', 'Hot meals from the community kitchen'), effect: t('الحرارة بتنزل كل دقيقة. العزل بيحفظها.', 'Heat drops every minute. Insulation keeps it.'), parcels: [p('small', t('صينية صغيرة', 'Small tray'), FEW), p('large', t('طنجرة كبيرة', 'Large pot'), MANY), p('infant', t('شوربة ناعمة', 'Smooth soup'), BABY), p('diabetic', t('وجبة خفيفة', 'Light meal'), SUGAR)] },
  bread: { name: t('خبز طازج', 'Fresh bread'), effect: t('خفيف وسريع، بس بينهرس بسهولة.', 'Light and quick, but easily crushed.'), parcels: [p('small', t('ربطة', 'One bundle'), FEW), p('large', t('ربطتين', 'Two bundles'), MANY), p('elder', t('خبز طري', 'Soft bread'), t('عندهم كبير بالسن', 'Has an older person')), p('diabetic', t('خبز أسمر', 'Brown bread'), SUGAR)] },
  veg: { name: t('خضار وفواكه', 'Fruit and vegetables'), effect: t('اللي فوق بيطير مع الحفر. القفص بيمسكه.', 'The top ones fly off over potholes. A cage holds them.'), parcels: [p('small', t('صندوق صغير', 'Small crate'), FEW), p('large', t('صندوق كبير', 'Large crate'), MANY), p('infant', t('خضار للهرس', 'Veg for mashing'), BABY), p('diabetic', t('خضار ورقية', 'Leafy greens'), SUGAR)] },
  water: { name: t('مياه شرب', 'Drinking water'), effect: t('الخزان النص مليان بيترجرج باللفّات.', 'A half-full tank sloshes on bends.'), parcels: [p('small', t('جالون', 'One jerrycan'), FEW), p('large', t('جالونين', 'Two jerrycans'), MANY), p('infant', t('ميّ معقّمة', 'Sterile water'), BABY), p('mobility', t('توصيل للباب', 'To the door'), t('عندهم صعوبة حركة', 'Has limited mobility'))] },
  milk: { name: t('حليب أطفال ومكمّلات', 'Baby milk and supplements'), effect: t('كمية قليلة، والبطاقة هي اللي بتحكم.', 'A small amount, and the card decides.'), parcels: [p('young', t('حليب رقم 1', 'Stage 1 milk'), t('رضيع تحت 6 شهور', 'Baby under 6 months')), p('older', t('حليب رقم 2', 'Stage 2 milk'), t('رضيع 6 شهور وفوق', 'Baby 6 months or over')), p('pregnant', t('مكمّل للحامل', 'Pregnancy supplement'), t('عندهم حامل', 'Someone is pregnant')), p('elder', t('مكمّل للكبار', 'Senior supplement'), t('عندهم كبير بالسن', 'Has an older person'))] },
  winter: { name: t('حرامات وشوادر للشتا', 'Winter blankets and tarps'), effect: t('ما بتنكسر، بس المطر عدوّها. الشادر بيحميها.', 'Unbreakable, but rain is the enemy. A tarp protects them.'), parcels: [p('small', t('حرامين', 'Two blankets'), FEW), p('large', t('أربع حرامات', 'Four blankets'), MANY), p('infant', t('حرام رضيع', 'Baby blanket'), BABY), p('elder', t('فرشة سميكة', 'Thick mattress'), t('عندهم كبير بالسن', 'Has an older person'))] },
  school: { name: t('قرطاسية لخيمة المدرسة', 'Supplies for the tent school'), effect: t('دفاتر وأقلام. بدها ناشف وهداوة.', 'Books and pencils. Keep them dry and steady.'), parcels: [p('small', t('شنطة وحدة', 'One school bag'), FEW), p('large', t('شنطتين', 'Two school bags'), MANY), p('elder', t('شنطة ونضّارة قراءة', 'Bag and reading glasses'), t('عندهم كبير بالسن بيدرّسهم', 'An older person teaches them')), p('mobility', t('توصيل للباب', 'To the door'), t('عندهم صعوبة حركة', 'Has limited mobility'))] },
  gift: { name: t('طرود العيد', 'Eid parcels'), effect: t('فوانيس وزينة، والكل مستني.', 'Lanterns and decorations, and everyone is waiting.'), parcels: [p('small', t('طرد صغير', 'Small parcel'), FEW), p('large', t('طرد كبير', 'Large parcel'), MANY), p('infant', t('طرد ولعبة', 'Parcel and toy'), BABY), p('diabetic', t('حلو بلا سكر', 'Sugar-free sweets'), SUGAR)] },
};
