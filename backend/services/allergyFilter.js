/**
 * Leaves out meals that contain something the user is allergic to.
 *
 * Recipes have no allergen data, only ingredient names in English and Turkish, so
 * each allergy is a list of words. When a word is unclear ("pastry", "tortilla",
 * "chocolate") the meal is left out: missing a meal is better than suggesting an
 * unsafe one. This is a filter on names, not a guarantee; the app must keep telling
 * people to check the ingredients.
 */

const Meal = require('../models/Meal');
const { escapeRegex, mergeWithCuisineFilter } = require('./preferenceUtils');

/** Lower case, no accents, Turkish ı as i. Commas and brackets stay as separators. */
function fold(text) {
  return String(text ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/ı/g, 'i')
    .replace(/[,;:()[\]/|&+]+/g, ' , ')
    .replace(/[^a-z0-9,]+/g, ' ')
    .trim();
}

/** One more word, but never a joining word: "rice flour or plain flour" is two things. */
const WORD = '(?!(?:and|or|with|plus|ve|veya|ile)\\b)[a-z]+';
/** "gluten free plain flour". "egg free range" is a real egg. */
const without = (names) => `(?:(?:${names}) free|non (?:${names}))(?! range)(?: ${WORD}){1,3}`;

const words = (list) => new RegExp(`\\b(?:${list.join('|')})\\b`, 'g');

/**
 * `safe` phrases are removed first, then any `unsafe` word left over is a conflict.
 * Words are matched after `fold`, so they are written without accents.
 */
const ALLERGENS = {
  // The app has one "Nuts" choice, so it covers peanuts and tree nuts. Coconut is not one.
  nuts: {
    safe: [
      without('nuts?'), 'water chestnuts?', 'chestnut mushrooms?',
      '(?:kucuk )?hindistan ceviz\\w*', 'muskat ceviz\\w*', 'kestane (?:mantar|kabag)\\w*',
    ],
    unsafe: [
      'nuts?', '(?:pea|wal|ground|chest)nuts?', 'haz[el]+nuts?', 'nutty', 'almonds?', 'cashews?', 'pecans?',
      'pistachios?', 'macadamias?', 'filberts?', 'pralines?', 'nougat\\w*', 'marzipan', 'frangipane',
      'nutella', 'gianduja', '(?:vegetable|plant|vegan) mill?k', 'amaretto', 'amaretti', 'satay', 'pesto', 'dukkah', 'baklava', 'turkish delight',
      'christmas pudding', 'massaman', 'romesco', 'granola', 'muesli',
      'ceviz\\w*', 'findi[kg]\\w*', 'fisti[kg]\\w*', 'badem\\w*', 'kestane\\w*', 'kaju\\w*', 'lokum\\w*',
    ],
  },
  dairy: {
    safe: [
      without('dairy|milk'),
      `coconut (?:${WORD} )?(?:milk|cream|yogh?urt|butter)`,
      '(?:almond|soya?|oat|rice|cashew|hazelnut|hemp|pea|nut|vegetable) mill?k',
      '(?:almond|peanut|cashew|hazelnut|nut|seed|cocoa|cacao|apple|palm|shea) butter',
      '(?:soya?|oat|cashew) (?:cream|yogh?urt)',
      `(?:vegan|plant based) (?:${WORD} )?(?:milk|cream|butter|yogh?urt|cheese|chocolate|mozzarella|parmesan|feta)`,
      'butter ?beans?', 'butter lettuce', 'cream of tartar',
      'hindistan ceviz\\w* (?:sut|krema|yag)\\w*', '(?:badem|soya|yulaf|pirinc|findik) sut\\w*', 'sutsuz',
    ],
    unsafe: [
      'dairy', 'mill?k', 'milky', 'buttermilk', 'milkshake', 'butter', 'buttery', 'buttercream', 'butterscotch',
      'ghee', 'cream', 'creamy', 'creme', 'crema', 'cheese\\w*', 'fromage', 'queso', 'curds?', 'custard',
      'yog\\w*rt', 'whey', 'casein\\w*', 'lactose', 'leche', 'lassi', 'malai', 'paneer', 'quark', 'kefir', 'skyr',
      'labneh?', 'lebneh', 'tzatziki', 'raita', 'bechamel', 'alfredo', 'chocolate', 'toffee', 'fudge', 'caramels?',
      'nutella', 'ganache', 'mars bar', 'brioche', 'croissants?', 'shortbread', '(?:puff|shortcrust) pastry',
      'naan', 'pesto', 'parmesan', 'parmigian\\w+', 'pecorino', 'mozz?arell?a', 'feta', 'ricotta', 'mascarpone',
      'cheddar', 'gouda', 'gruyere', 'emment\\w+', 'brie', 'camembert', 'stilton', 'halloumi', 'provolone',
      'manchego', 'roquefort', 'gorgonzola', 'monterey', 'bryndza', 'vasterbottensost', 'tequenos?',
      'sut\\w*', 'tereyag\\w*', 'peynir\\w*', 'krem\\w*', 'kasar\\w*', 'kaymak\\w*', 'lor', 'ayran', 'hellim',
      'dondurma\\w*', 'cikolata\\w*', 'besamel\\w*', 'muhallebi',
    ],
  },
  gluten: {
    safe: [
      without('gluten'), '(?:vanilla|mung) bean paste', 'gingerbread spice',
      '(?:rice|corn|maize|almond|coconut|chick ?pea|gram|potato|tapioca|cassava|buckwheat|quinoa|sorghum|millet|teff|masa|lentil|soya?|banana) flour',
      '(?:rice|glass|cellophane|kelp|konjac|shirataki)(?: stick)? (?:noodles?|vermicelli|pasta)',
      'vermicelli rice noodles?', '(?:corn|maize) tortillas?', 'corn ?bread', 'rice cakes?', 'tamari(?: soy sauce)?',
      '(?:pirinc|misir|nohut|badem|karabugday|patates|mercimek|soya|kestane|hindistan cevizi) unu\\w*',
    ],
    unsafe: [
      'gluten', 'flour', 'farine', 'wheat', 'wholewheat', 'barley', 'rye', 'oats?', 'oatmeal', 'porridge', 'granola',
      'muesli', 'cereal', 'mixed grain', 'rice krispies', 'semolina', 'spelt', 'farro', 'freekeh', 'kamut', 'durum',
      'seitan', 'malt\\w*', 'bul[gh]ur', 'bulgar', 'couscous',
      '(?!breadfruit)\\w*bread\\w*', 'croutons?', 'baguettes?', 'ciabatta', 'focaccia', 'brioche', 'buns?', 'rolls',
      'roll wrappers', 'bagels?', 'muffins?', 'toast', 'pitt?as?', 'naan', 'roti', 'chapatis?', 'tortillas?', 'wraps?',
      'pizza', 'pasta', 'spaghetti', 'macaroni', 'penne', 'rigatoni', 'farfalle', 'fettuc+ine', 'tagliatelle',
      'linguine', 'lasagn[ae]', 'pappardelle', 'paccheri', 'vermicelli', 'fideos?', 'orzo', 'ravioli', 'tortellini',
      'gnocchi', 'cannelloni', 'fusilli', 'bucatini', 'ziti', 'sevai\\w*', 'noodles?', 'udon', 'ramen', 'soba', 'lo mein',
      'pastry', 'filo', 'phyllo', 'knafeh', 'baklava', 'pie crust', 'dough', 'croissants?', 'crackers?', 'biscuits?',
      'digestives?', 'graham', 'cookies?', 'cakes?', '\\w+cakes?', 'wafers?', 'waffles?', 'crepes?', 'pretzels?', 'oreos?',
      'christmas pudding', 'mars bar', 'panko', 'batter(?:ed)?', 'tempura', 'wontons?', 'gyoza', 'dumplings?', 'falafels?',
      'beer', 'stout', 'ale', 'lager', 'shaoxing', 'soya? sauce', 'teriyaki', 'hoisin', 'oyster sauce', 'worcestershire',
      'doubanjiang', 'gochujang', 'bean paste', 'miso', 'gravy', 'suet', 'black pudding', 'haggis', '\\w*sausages?',
      'un', 'unu', 'unlu', 'bugday\\w*', 'ekme[kg]\\w*', 'makarna\\w*', 'spagetti', 'irmi[kg]\\w*', 'arpa', 'cavdar\\w*',
      'yulaf\\w*', 'yufka\\w*', 'eriste\\w*', 'sehriye\\w*', 'galeta', 'kuskus', 'bore[kg]\\w*', 'pide\\w*', 'lavas\\w*',
      'simit', 'biskuvi\\w*', 'kek', 'hamur\\w*', 'kadayif\\w*', 'tarhana', 'manti', 'bira\\w*', 'soya sosu',
    ],
  },
  shellfish: {
    safe: [without('shellfish'), 'oyster mushrooms?', 'istiridye mantar\\w*'],
    unsafe: [
      'shellfish', 'seafood', 'prawns?', 'shrimps?', 'crabs?', 'crabmeat', 'lobsters?', 'cra[yw]fish', 'langoustines?',
      'scampi', 'krill', 'mussels?', 'clams?', 'cockles?', 'oysters?', 'scallops?', 'squids?', 'calamari', 'octopus',
      'cuttlefish', 'conchs?', 'whelks?', 'abalone', 'snails?', 'escargots?', 'surimi', 'belacan', 'xo sauce', 'kimchi',
      '(?:thai|red|green|yellow|panang|massaman) curry paste', 'thai chilli jam', 'paella mix',
      'karides\\w*', 'midye\\w*', 'kalamar\\w*', 'istiridye\\w*', 'ahtapot\\w*', 'yenge[c]\\w*', 'istakoz\\w*',
      'kerevit\\w*', 'deniz (?:urun|mahsul|tarag)\\w*',
    ],
  },
  eggs: {
    safe: [
      without('eggs?'), 'egg ?plants?', `(?:flax|chia|vegan) (?:${WORD} )?(?:eggs?|mayo\\w*)`, 'yumurtasiz \\w+',
      '(?:rice|vegan) cakes?',
    ],
    unsafe: [
      'eggs?', 'eggnog', 'yolks?', 'albumen', 'meringues?', 'pavlova', 'macarons?', 'mayo', 'mayonnaise', 'a[i]oli',
      'hollandaise', 'bearnaise', 'tartare? sauce', 'caesar', 'custard', 'lemon curd', 'ice cream', 'marshmallows?',
      'nougat\\w*', 'tagliatelle', 'fettuc+ine', 'pappardelle', 'wontons?', 'brioche', 'challah', 'ladyfingers?',
      'savoiardi', 'sponge', 'cakes?', '\\w+cakes?', 'muffins?', 'waffles?', 'cookies?', 'crepes?', 'quiches?', 'frittatas?',
      'omelett?es?', 'carbonara', 'tiramisu', 'choux', 'profiteroles?', 'christmas pudding',
      'yumurta\\w*', 'mayonez\\w*', 'beze', 'omlet\\w*', 'menemen',
    ],
  },
  soy: {
    safe: [without('soya?'), '(?:vanilla|mung) bean paste'],
    unsafe: [
      'soy\\w*', '(?:vegetable|plant|vegan) mill?k', 'vegan (?:butter|cheese|cream|yogh?urt)', 'tofu', 'tempeh', 'edamame', 'miso', 'tamari', 'shoyu', 'natto', 'okara', 'bean curd', 'tvp',
      'textured vegetable protein', 'hoisin', 'teriyaki', 'ponzu', 'gochujang', 'doenjang', 'doubanjiang',
      'bean paste', 'fermented black beans?', 'black bean sauce', 'kecap', 'oyster sauce', 'worcestershire', 'chocolate',
      'cikolata\\w*',
    ],
  },
  fish: {
    safe: [without('fish')],
    unsafe: [
      '(?!(?:shell|cray|craw|cuttle)fish)\\w*fish\\w*', 'seafood', 'salmon', 'lox', 'gravlax', 'tuna', 'cod', 'haddock',
      'mackerel', 'sardines?', 'pilchards?', 'anchov\\w+', 'herrings?', 'kippers?', 'sprats?', 'whitebait', 'trout',
      'bass', 'hake', 'halibut', 'snapper', 'barramundi', 'tilapia', 'basa', 'sole', 'plaice', 'pollock', 'turbot',
      'perch', 'bream', 'branzino', 'grouper', 'carp', 'eels?', 'skate', 'mahi', 'caviar', 'roe', 'bacalhau', 'bacalao',
      'bonito', 'dashi', 'katsuobushi', 'surimi', 'prahok', 'nam pla', 'nuoc mam', 'worcestershire', 'caesar',
      'tapenade', 'puttanesca', 'kimchi', 'thai (?:red|green|yellow) curry paste',
      'bali[kg]\\w*', 'alabali[kg]\\w*', 'somon\\w*', 'hamsi\\w*', 'levre[kg]\\w*', 'cipura\\w*', 'morina\\w*',
      'uskumru\\w*', 'sardalya\\w*', 'ancuez\\w*', 'mezgit\\w*', 'palamut\\w*', 'lufer\\w*', 'havyar\\w*',
      'deniz (?:urun|mahsul)\\w*',
    ],
  },
};

for (const a of Object.values(ALLERGENS)) {
  a.safe = words(a.safe);
  a.unsafe = words(a.unsafe);
}

/** Kitchen language in the cooking steps that sounds like an ingredient. */
const KITCHEN_WORDS = words([
  '(?:walnut|egg|hazelnut|almond) sized?', 'size of an? (?:walnut|egg|hazelnut|almond)', 'nut ?crackers?', 'nut brown',
  'butter knife', 'fish slice', 'fishmongers?', 'ice cream (?:scoop|maker|machine)', 'custard cups?', 'custard like',
  '(?:muffin|cake|bread|loaf) (?:tins?|trays?|pans?|racks?|cases?)', 'cookie (?:sheets?|scoop|cutters?)', 'like a cake',
  `consistency of (?:${WORD} ){0,2}(?:milk|cream|batter|oatmeal|custard|porridge)`, 'digestive tracts?',
  'wrap', 'toast (?:the|them|it|for|until|in|over|on)', 'and toast', 'creamy', 'un (?:blanched|dyed)',
]);

/** Other ways of writing the same allergy (the list in the app, older data, Turkish). */
const ALIASES = {
  nuts: ['nut', 'nuts', 'tree nut', 'tree nuts', 'peanut', 'peanuts', 'kuruyemis', 'findik', 'fistik', 'yer fistigi'],
  dairy: ['dairy', 'milk', 'lactose', 'sut', 'sut urunleri'],
  gluten: ['gluten', 'wheat', 'celiac', 'coeliac', 'bugday'],
  shellfish: ['shellfish', 'crustaceans', 'molluscs', 'seafood', 'kabuklu deniz urunleri', 'deniz urunleri'],
  eggs: ['egg', 'eggs', 'yumurta'],
  soy: ['soy', 'soya', 'soybean', 'soybeans'],
  fish: ['fish', 'balik', 'seafood', 'deniz urunleri'],
};

/** An allergy we have no list for is searched for by its own name. */
function byName(name) {
  const stem = escapeRegex(name)
    .replace(/ies$/, '(?:y|ies)')
    .replace(/(ch|sh|x|ss|o)es$/, '$1')
    .replace(/([^s])s$/, '$1');
  return { safe: null, unsafe: new RegExp(`\\b${stem}`, 'g') };
}

function rulesFor(allergy) {
  const name = fold(allergy);
  if (!/[a-z]/.test(name)) return [];
  const known = Object.keys(ALIASES).filter((k) => ALIASES[k].includes(name));
  return known.length ? known.map((k) => ALLERGENS[k]) : [byName(name)];
}

const conflicts = (text, { safe, unsafe }) =>
  (safe ? text.replace(safe, ' , ') : text).search(unsafe) !== -1;

function textsOf(meal) {
  const tr = meal.localeTr || {};
  const lists = [meal.ingredients, meal.ingredientLines, tr.ingredients, tr.ingredientLines];
  const listed = lists.flatMap((l) => l || []).map(fold).filter(Boolean);
  // Some recipes only mention an ingredient in the steps ("next add 1 egg").
  const steps = [meal.description, tr.description].map((d) => fold(d).replace(KITCHEN_WORDS, ' , '));
  return { listed, all: [...listed, fold(meal.name), fold(tr.name), ...steps] };
}

/** The user's allergies this meal conflicts with. No ingredient list: all of them, nothing can be checked. */
function conflictingAllergies(meal, allergies) {
  const checks = (allergies || [])
    .map((allergy) => ({ allergy, rules: rulesFor(allergy) }))
    .filter((c) => c.rules.length);
  if (checks.length === 0) return [];
  const { listed, all } = textsOf(meal);
  return checks
    .filter(({ rules }) => listed.length === 0 || rules.some((r) => all.some((t) => conflicts(t, r))))
    .map((c) => c.allergy);
}

const mealIsSafe = (meal, allergies) => conflictingAllergies(meal, allergies).length === 0;

/** Ids of the meals this user must not be offered. */
async function findUnsafeMealIds(allergies) {
  if (!(allergies || []).some((a) => rulesFor(a).length)) return [];
  const meals = await Meal.find(
    {},
    {
      name: 1, description: 1, ingredients: 1, ingredientLines: 1,
      'localeTr.name': 1, 'localeTr.description': 1, 'localeTr.ingredients': 1, 'localeTr.ingredientLines': 1,
    }
  ).lean();
  return meals.filter((m) => !mealIsSafe(m, allergies)).map((m) => m._id);
}

/**
 * Returns a function that adds the allergy filter to a Mongo query. Use it on every
 * query that chooses meals for the user, the last fallback included.
 */
async function buildAllergyGuard(allergies) {
  const ids = await findUnsafeMealIds(allergies);
  const filter = ids.length > 0 ? { _id: { $nin: ids } } : null;
  const guard = (query) => mergeWithCuisineFilter(query, filter);
  guard.unsafeIds = ids;
  return guard;
}

module.exports = { conflictingAllergies, mealIsSafe, findUnsafeMealIds, buildAllergyGuard };
