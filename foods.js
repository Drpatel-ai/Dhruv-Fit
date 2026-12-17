// Seed food database. IMPORTANT: every value is an APPROXIMATE typical figure for common home preparation,
// NOT lab-verified. Actual calories vary with recipe, oil/ghee and portion. The UI labels all of it "estimate".
// Users can add their own foods and recipes. Nothing here contains onion or garlic (all preparations assumed without).
// Fields per 100 g (or 100 ml for liquids): k=kcal, p=protein g, c=carbs g, f=fat g, fb=fibre g.
// portions: grams for each unit (g is always available).

const f = (id, cat, en, gu, aliases, [k, p, c, fat, fb], portions) => ({ id, cat, en, gu, aliases, n: { k, p, c, f: fat, fb }, portions, builtin: true });

export const FOODS = [
  // Breads and grains
  f('roti', 'grain', 'Roti / Chapati (wheat)', 'રોટલી / ચપાતી', ['rotli', 'phulka', 'chapati', 'roti'], [290, 9.5, 50, 3.5, 4.5], { piece: 40 }),
  f('thepla', 'grain', 'Methi Thepla', 'મેથીના થેપલા', ['thepla', 'methi'], [330, 9, 48, 11, 6], { piece: 45 }),
  f('bajra_rotla', 'grain', 'Bajra Rotla', 'બાજરીનો રોટલો', ['rotla', 'bhakri', 'bajra'], [235, 6.5, 44, 3.5, 4], { piece: 70 }),
  f('khakhra', 'grain', 'Khakhra (plain)', 'ખાખરા', ['khakhra'], [400, 12, 62, 11, 8], { piece: 20 }),
  f('rice', 'grain', 'Steamed rice', 'ભાત', ['bhat', 'chawal', 'rice'], [130, 2.7, 28, 0.3, 0.4], { katori: 150, cup: 160 }),
  f('khichdi', 'grain', 'Moong dal khichdi', 'ખીચડી', ['khichdi', 'khichri'], [120, 4.5, 20, 2.5, 2], { katori: 180, plate: 300 }),
  f('poha', 'grain', 'Poha', 'પૌંઆ', ['poha', 'pauva', 'pova'], [165, 3, 30, 3, 1.5], { katori: 120, plate: 180 }),
  f('upma', 'grain', 'Upma', 'ઉપમા', ['upma', 'upit'], [150, 3.5, 22, 5.5, 2], { katori: 150, plate: 220 }),
  f('idli', 'grain', 'Idli', 'ઈડલી', ['idli', 'idly'], [130, 4, 26, 0.6, 1], { piece: 40 }),
  f('dhokla', 'snack', 'Khaman Dhokla', 'ઢોકળા', ['dhokla', 'khaman'], [160, 6, 25, 4, 2], { piece: 30, plate: 150 }),
  f('handvo', 'snack', 'Handvo', 'હાંડવો', ['handvo'], [190, 7, 24, 7, 4], { piece: 60 }),
  f('chilla', 'snack', 'Moong dal chilla', 'મગની દાળના પૂડલા', ['chilla', 'pudla', 'cheela'], [175, 8, 20, 6, 3], { piece: 60 }),
  // Dal, kadhi, legumes
  f('toor_dal', 'dal', 'Dal (toor, home style)', 'દાળ (તુવેર)', ['dal', 'daal', 'toor'], [90, 5, 12, 2.5, 3], { katori: 150, cup: 200 }),
  f('moong_dal', 'dal', 'Moong dal (cooked)', 'મગની દાળ', ['moong dal'], [95, 6, 14, 1.8, 3], { katori: 150 }),
  f('kadhi', 'dal', 'Gujarati kadhi', 'ગુજરાતી કઢી', ['kadhi'], [55, 2, 6, 2.5, 0.3], { katori: 150, cup: 200 }),
  f('chana_boiled', 'dal', 'Boiled chickpeas (chana)', 'બાફેલા ચણા', ['chana', 'chickpea'], [164, 9, 27, 2.6, 7.6], { katori: 120 }),
  f('sprouts', 'dal', 'Moong sprouts (raw)', 'ફણગાવેલા મગ', ['sprouts', 'moong', 'fangavela'], [30, 3, 6, 0.2, 1.8], { katori: 100 }),
  // Dairy
  f('paneer', 'dairy', 'Paneer', 'પનીર', ['paneer'], [265, 18, 1.2, 20.8, 0], { piece: 25, katori: 100 }),
  f('curd', 'dairy', 'Curd (dahi)', 'દહીં', ['dahi', 'curd', 'yogurt'], [60, 3.1, 4.7, 3.3, 0], { katori: 120, cup: 200, tbsp: 15 }),
  f('milk', 'dairy', 'Milk (whole)', 'દૂધ', ['doodh', 'milk'], [65, 3.3, 4.8, 3.8, 0], { glass: 200, cup: 240 }),
  f('buttermilk', 'dairy', 'Buttermilk (chaas)', 'છાશ', ['chaas', 'chhas', 'buttermilk', 'mattha'], [25, 1.5, 2.5, 0.8, 0], { glass: 200, cup: 240 }),
  // Vegetables (home-style cooked, little oil)
  f('bhindi', 'veg', 'Bhindi sabzi', 'ભીંડાનું શાક', ['bhindi', 'okra'], [85, 2, 8, 5, 3], { katori: 120 }),
  f('dudhi', 'veg', 'Dudhi (bottle gourd) sabzi', 'દૂધીનું શાક', ['dudhi', 'lauki'], [45, 1.2, 6, 2, 1.5], { katori: 150 }),
  f('mixveg', 'veg', 'Mixed vegetable sabzi', 'મિક્સ શાક', ['sabzi', 'shaak', 'mix veg'], [85, 2.5, 9, 4.5, 3], { katori: 130 }),
  f('palak', 'veg', 'Palak sabzi', 'પાલકનું શાક', ['palak', 'spinach'], [70, 3, 5, 4.5, 2.5], { katori: 120 }),
  f('flower', 'veg', 'Cauliflower sabzi', 'ફ્લાવરનું શાક', ['flower', 'gobi', 'cauliflower'], [75, 2.5, 7, 4.5, 2.5], { katori: 120 }),
  f('batata', 'veg', 'Potato sabzi', 'બટાકાનું શાક', ['batata', 'aloo', 'potato'], [100, 2, 15, 4, 2], { katori: 120 }),
  f('cucumber', 'veg', 'Cucumber', 'કાકડી', ['kakdi', 'cucumber'], [15, 0.7, 3.6, 0.1, 0.5], { piece: 150, katori: 100 }),
  f('tomato', 'veg', 'Tomato', 'ટામેટા', ['tameta', 'tomato'], [18, 0.9, 3.9, 0.2, 1.2], { piece: 100 }),
  f('carrot', 'veg', 'Carrot', 'ગાજર', ['gajar', 'carrot'], [41, 0.9, 9.6, 0.2, 2.8], { piece: 70, katori: 100 }),
  // Fruit
  f('banana', 'fruit', 'Banana', 'કેળું', ['kela', 'banana'], [89, 1.1, 23, 0.3, 2.6], { piece: 100 }),
  f('apple', 'fruit', 'Apple', 'સફરજન', ['apple', 'seb'], [52, 0.3, 14, 0.2, 2.4], { piece: 150 }),
  f('papaya', 'fruit', 'Papaya', 'પપૈયું', ['papaya', 'papita'], [43, 0.5, 11, 0.3, 1.7], { katori: 150 }),
  f('guava', 'fruit', 'Guava', 'જામફળ', ['guava', 'jamphal', 'peru'], [68, 2.6, 14, 1, 5.4], { piece: 100 }),
  f('orange', 'fruit', 'Orange', 'સંતરા', ['orange', 'santra'], [47, 0.9, 12, 0.1, 2.4], { piece: 130 }),
  f('pomegranate', 'fruit', 'Pomegranate', 'દાડમ', ['dadam', 'anar', 'pomegranate'], [83, 1.7, 19, 1.2, 4], { katori: 100 }),
  f('watermelon', 'fruit', 'Watermelon', 'તરબૂચ', ['tarbuch', 'watermelon'], [30, 0.6, 7.6, 0.2, 0.4], { katori: 150 }),
  f('mango', 'fruit', 'Mango', 'કેરી', ['keri', 'aam', 'mango'], [60, 0.8, 15, 0.4, 1.6], { katori: 150, piece: 200 }),
  f('chikoo', 'fruit', 'Chikoo', 'ચીકુ', ['chikoo', 'sapota'], [83, 0.4, 20, 1.1, 5.3], { piece: 60 }),
  f('grapes', 'fruit', 'Grapes', 'દ્રાક્ષ', ['draksh', 'grapes'], [69, 0.7, 18, 0.2, 0.9], { handful: 80 }),
  // Nuts, seeds, snacks
  f('almond', 'nuts', 'Almonds', 'બદામ', ['badam', 'almond'], [579, 21, 22, 50, 12], { piece: 1.2, handful: 25 }),
  f('peanut', 'nuts', 'Peanuts', 'સિંગદાણા', ['singdana', 'peanut', 'mungfali'], [567, 26, 16, 49, 8.5], { handful: 30, tbsp: 10 }),
  f('walnut', 'nuts', 'Walnuts', 'અખરોટ', ['akhrot', 'walnut'], [654, 15, 14, 65, 6.7], { piece: 4, handful: 25 }),
  f('cashew', 'nuts', 'Cashew nuts', 'કાજુ', ['kaju', 'cashew'], [553, 18, 30, 44, 3.3], { piece: 1.5, handful: 25 }),
  f('flax', 'nuts', 'Flax seeds', 'અળસી', ['alsi', 'flax'], [534, 18, 29, 42, 27], { tbsp: 10, tsp: 3 }),
  f('chia', 'nuts', 'Chia seeds', 'ચિયા બીજ', ['chia'], [486, 17, 42, 31, 34], { tbsp: 12, tsp: 4 }),
  f('makhana', 'nuts', 'Roasted makhana', 'શેકેલા મખાના', ['makhana', 'fox nut'], [347, 9.7, 77, 0.1, 14.5], { cup: 30, handful: 20 }),
  // Fats and sweeteners
  f('ghee', 'fat', 'Ghee', 'ઘી', ['ghee'], [900, 0, 0, 100, 0], { tsp: 5, tbsp: 14 }),
  f('oil', 'fat', 'Cooking oil', 'તેલ', ['tel', 'oil'], [884, 0, 0, 100, 0], { tsp: 5, tbsp: 14 }),
  f('sugar', 'fat', 'Sugar', 'ખાંડ', ['khand', 'sugar', 'shakkar'], [400, 0, 100, 0, 0], { tsp: 4, tbsp: 12 }),
  f('jaggery', 'fat', 'Jaggery (gol)', 'ગોળ', ['gol', 'gud', 'jaggery'], [383, 0.4, 95, 0.1, 0], { tsp: 5, piece: 20 }),
  // Drinks
  f('chai_sugar', 'drink', 'Chai (milk, with sugar)', 'ચા (દૂધ-ખાંડ સાથે)', ['chai', 'cha', 'tea'], [55, 1.5, 8, 1.8, 0], { cup: 150 }),
  f('chai_nosugar', 'drink', 'Chai (milk, no sugar)', 'ચા (દૂધ સાથે, ખાંડ વગર)', ['chai', 'cha', 'tea'], [30, 1.5, 2.5, 1.8, 0], { cup: 150 })
];

export const UNIT_ORDER = ['g', 'katori', 'cup', 'glass', 'piece', 'plate', 'handful', 'tbsp', 'tsp'];

// Looks like onion/garlic in English, Hindi/Gujarati transliteration, Gujarati or Devanagari script.
const BANNED = /(onion|garlic|\bpya+[zj]\b|\bkanda\b|lehsun|lahsun|\blasan\b|\blasun\b|scallion|spring onion|ડુંગળી|લસણ|कांदा|प्याज|लहसुन)/i;
export const mentionsOnionGarlic = (text) => BANNED.test(text || '');

export function gramsFor(food, unit, qty) {
  if (unit === 'g') return qty;
  const per = (food.portions || {})[unit];
  return per ? per * qty : NaN;
}

export function nutrientsFor(food, grams) {
  const k = grams / 100;
  return { k: food.n.k * k, p: food.n.p * k, c: food.n.c * k, f: food.n.f * k, fb: food.n.fb * k };
}

export const sumN = (list) => list.reduce((a, x) => ({ k: a.k + x.k, p: a.p + x.p, c: a.c + x.c, f: a.f + x.f, fb: a.fb + x.fb }), { k: 0, p: 0, c: 0, f: 0, fb: 0 });

export function foodName(food, lang) {
  return lang === 'gu' && food.gu ? food.gu : food.en;
}

export function searchFoods(query, all) {
  const q = (query || '').trim().toLowerCase();
  if (!q) return all.filter((x) => !x.flagged);
  const score = (food) => {
    const hay = [food.en.toLowerCase(), (food.gu || '').toLowerCase(), ...(food.aliases || []).map((a) => a.toLowerCase())];
    if (hay.some((h) => h === q)) return 0;
    if (hay.some((h) => h.startsWith(q))) return 1;
    if (hay.some((h) => h.split(/[\s/()]+/).some((w) => w.startsWith(q)))) return 2;
    if (hay.some((h) => h.includes(q))) return 3;
    return 9;
  };
  return all.map((x) => [score(x), x]).filter(([s]) => s < 9).sort((a, b) => a[0] - b[0]).map(([, x]) => x);
}
