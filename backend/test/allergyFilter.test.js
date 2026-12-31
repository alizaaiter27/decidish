const test = require('node:test');
const assert = require('node:assert');
const { conflictingAllergies, mealIsSafe } = require('../services/allergyFilter');

const hits = (allergy, ingredient) =>
  !mealIsSafe({ name: 'Test meal', ingredients: [ingredient] }, [allergy]);

/** Ingredient names as they appear in the imported recipes, plus Turkish copies. */
const CASES = {
  Nuts: {
    contains: ['Peanuts', 'Peanut Butter', 'Cashew Nuts', 'Cashews', 'Flaked Almonds', 'Almond Milk',
      'Walnuts', 'Pecan Nuts', 'Hazlenuts', 'Shelled Hazelnuts', 'Unsalted Pistachio', 'Pine Nuts',
      'Chestnuts', 'Marzipan', 'Nutella', 'Nougatine', 'Ground Nut Oil', '50g/2oz almonds, chopped',
      'ceviz', 'fındık', 'yer fıstığı', 'badem sütü', 'ANTEP FISTIĞI', 'çam fıstığı'],
    free: ['Nutmeg', 'Ground Nutmeg', 'Coconut Milk', 'Desiccated Coconut', 'Butternut Squash',
      'Water Chestnut', 'Chestnut Mushroom', 'muskat cevizi', 'hindistan cevizi', 'Rice'],
  },
  Dairy: {
    contains: ['Milk', 'Semi-skimmed Milk', 'Butter', 'Unsalted Butter', 'Double Cream', 'Creme Fraiche',
      'Crème Fraîche', 'Parmigiano-reggiano', 'Gruyère', 'Paneer', 'Ghee', 'Greek Yogurt', 'Natural Yoghurt',
      'Cheese Curds', 'Buttermilk', 'Sweetened Condensed Milk', 'Ice Cream', 'Milk Chocolate', 'Custard',
      'Dulce de leche', 'Caramel', 'Queso Fresco', 'lactose-free milk', 'süt', 'tereyağı', 'beyaz peynir',
      'peyniri', 'yoğurt', 'YOĞURT', 'krema', 'kaşar'],
    free: ['Coconut Milk', 'Unsweetened Coconut Milk', 'Coconut Cream', 'Almond Milk', 'Soya Milk',
      'Peanut Butter', 'Butter Beans', 'Butternut Squash', 'Vegan Butter', 'Cream Of Tartar',
      'dairy-free yogurt', 'Caramelized Sugar Sauce', 'hindistan cevizi sütü', 'Olive Oil'],
  },
  Gluten: {
    contains: ['Plain Flour', 'Flour', 'All purpose flour', 'Whole Wheat', 'Bread', 'Breadcrumbs', 'Spaghetti',
      'Lasagne Sheets', 'Farfalle', 'Couscous', 'Bulgur Wheat', 'Semolina', 'Rye Bread', 'Rolled Oats',
      'Filo Pastry', 'Phyllo Dough', 'Egg Noodles', 'Udon Noodles', 'Flour Tortilla', 'Naan Bread', 'Soy Sauce',
      'Malt Vinegar', 'Stout', 'Beer', 'Pretzels', 'Freekeh', 'Baguette', 'un', 'buğday unu', 'ekmek',
      'makarna', 'bulgur', 'irmik', 'arpa şehriye'],
    free: ['Corn Flour', 'Cornstarch', 'Rice Flour', 'Almond Flour', 'Chickpea Flour', 'Buckwheat',
      'Buckwheat Flour', 'Rice Noodles', 'Rice Vermicelli', 'Vermicelli Rice Noodles', 'Corn Tortillas',
      'Glutinous Rice', 'Vanilla Bean Paste', 'gluten-free plain flour', 'Breadfruit', 'pirinç unu', 'karabuğday', 'Rice'],
  },
  Shellfish: {
    contains: ['Prawns', 'Raw tiger prawns', 'Shrimp', 'Dried Shrimp', 'Shrimp Paste', 'Mussels', 'Clams',
      'Oysters', 'Oyster Sauce', 'Baby Squid', 'Lobster', 'Crab Meay', 'crabmeat', 'Conchs',
      'Frozen Seafood mix', 'Scallops', 'Thai Red Curry Paste', 'karides', 'midye', 'kalamar'],
    free: ['Oyster Mushrooms', 'Scallions', 'Salmon', 'Cod', 'Shallots', 'Crusty Bread'],
  },
  Eggs: {
    contains: ['Egg', 'Eggs', 'Egg White', 'Egg Yolks', 'Free-range Eggs, Beaten', 'Free-range Egg, Beaten',
      'Egg Wash', 'Egg Noodles', 'Meringue Nests', 'Mayonnaise', 'Smoky Aïoli', 'yumurta', 'YUMURTA SARISI',
      'mayonez'],
    free: ['Egg Plants', 'Eggplant', 'Flax Eggs', 'Aubergine', 'egg-free mayonnaise', 'patlıcan', 'Rice'],
  },
  Soy: {
    contains: ['Soy Sauce', 'Dark Soy Sauce', 'Soya Milk', 'Soya Bean', 'Tofu', 'Silken Tofu', 'Tempeh',
      'Doubanjiang', 'Hoisin Sauce', 'Gochujang', 'Fermented Black Beans', 'edamame', 'miso paste', 'soya sosu'],
    free: ['Black Beans', 'Mung Beans', 'Fish Sauce', 'Kidney Beans', 'Sour Cream'],
  },
  Fish: {
    contains: ['Salmon', 'Tuna', 'Cod', 'Haddock', 'Anchovy Fillet', 'Sardines', 'Pilchards', 'Monkfish',
      'White Fish Fillets', 'Fish Sauce', 'Fish Stock', 'Worcestershire Sauce', 'Sea Bass', 'Red Snapper',
      'barramundi', 'Prahok', 'Seafood stock', 'somon', 'ton balığı', 'hamsi', 'balık'],
    free: ['Shellfish', 'Prawns', 'Avocado', 'Basil', 'Crayfish', 'Codlins'],
  },
};

for (const [allergy, { contains, free }] of Object.entries(CASES)) {
  test(`${allergy}: leaves out ingredients that contain it`, () => {
    assert.deepStrictEqual(contains.filter((i) => !hits(allergy, i)), []);
  });
  test(`${allergy}: keeps similar names that do not contain it`, () => {
    assert.deepStrictEqual(free.filter((i) => hits(allergy, i)), []);
  });
}

test('looks in the names, the amounts and the Turkish copy, not only in `ingredients`', () => {
  const base = { name: 'Rice bowl', ingredients: ['Rice'] };
  assert.ok(mealIsSafe(base, ['Eggs']));
  for (const extra of [
    { name: 'Egg fried rice' },
    { ingredientLines: ['1 cup rice', '2 eggs'] },
    { localeTr: { name: 'Yumurtalı pilav' } },
    { localeTr: { ingredients: ['pirinç', 'yumurta'] } },
    { localeTr: { ingredientLines: ['2 adet yumurta'] } },
  ]) {
    assert.ok(!mealIsSafe({ ...base, ...extra }, ['Eggs']), JSON.stringify(extra));
  }
});

test('finds an ingredient that is only mentioned in the cooking steps', () => {
  const soup = (description, allergy) =>
    mealIsSafe({ name: 'Soup', ingredients: ['Water'], description }, [allergy]);
  assert.ok(!soup('Next add 1 egg, slightly beaten.', 'Eggs'));
  assert.ok(!soup('Halve the buns. Add 1 TBSP butter.', 'Dairy'));
  assert.ok(!soup('Season to taste with soy sauce.', 'Soy'));
  assert.ok(!mealIsSafe({ name: 'Soup', ingredients: ['Water'], localeTr: { description: 'Bir yumurta kırın.' } }, ['Eggs']));
});

test('kitchen words in the steps are not ingredients', () => {
  const steps = `Roll into walnut-sized balls. Turn with a fish slice and a butter knife. Use an ice cream
    scoop, a muffin tray, a cake tin and two cookie sheets. Wrap in cling film or plastic wrap. Toast the cumin
    until creamy, to the consistency of pancake batter. Ask the fishmonger.`;
  const meal = { name: 'Soup', ingredients: ['Water'], description: steps };
  assert.deepStrictEqual(conflictingAllergies(meal, Object.keys(CASES)), []);
});

test('a safe ingredient does not hide an unsafe one in the same line', () => {
  assert.ok(hits('Dairy', 'coconut milk and butter'));
  assert.ok(hits('Dairy', 'coconut milk, milk'));
  assert.ok(hits('Gluten', 'rice flour or plain flour'));
  assert.ok(hits('Gluten', 'gluten-free oats, wheat flour'));
});

test('a meal without an ingredient list is not safe for someone with an allergy', () => {
  assert.ok(!mealIsSafe({ name: 'Mystery', ingredients: [] }, ['Nuts']));
  assert.ok(!mealIsSafe({ name: 'Mystery', ingredients: [' '] }, ['Nuts']));
  assert.ok(mealIsSafe({ name: 'Mystery', ingredients: [] }, []));
});

test('several allergies, letter case and spaces', () => {
  const meal = { name: 'Toast', ingredients: ['Bread', 'Butter', 'Honey'] };
  assert.deepStrictEqual(conflictingAllergies(meal, [' dairy ', 'GLUTEN', 'Fish']), [' dairy ', 'GLUTEN']);
  assert.ok(mealIsSafe(meal, []));
  assert.ok(mealIsSafe(meal, undefined));
  assert.ok(mealIsSafe(meal, ['', '  ', null]));
});

test('an allergy that is not in the list is searched for by its own name', () => {
  assert.ok(hits('Sesame', 'Sesame Seed Oil'));
  assert.ok(hits('Strawberries', 'strawberry jam'));
  assert.ok(hits('Milk', 'Double Cream'));
  assert.ok(hits('Süt', 'Butter'));
  assert.ok(!hits('Sesame', 'Olive Oil'));
  assert.ok(!hits('C++ (test', 'Olive Oil'));
});
