/**
 * Every query that chooses meals must leave out the unsafe ones. The database is
 * replaced with one that never finds a match, so each route walks through all
 * of its fallbacks and every query it sends can be checked.
 */
process.env.JWT_SECRET = 'a1b2c3d4'.repeat(8);

const test = require('node:test');
const assert = require('node:assert');
const express = require('express');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const Meal = require('../models/Meal');
const User = require('../models/User');
const Post = require('../models/Post');
const History = require('../models/History');
const Favorite = require('../models/Favorite');
const MealRating = require('../models/MealRating');

const id = () => new mongoose.Types.ObjectId();
const SAFE = { _id: id(), name: 'Rice bowl', ingredients: ['Rice'] };
const UNSAFE = { _id: id(), name: 'Satay', ingredients: ['Peanuts'] };

const chain = (value) => {
  const q = {
    then: (ok, fail) => Promise.resolve(value).then(ok, fail),
    exec: () => Promise.resolve(value),
  };
  for (const m of ['select', 'sort', 'limit', 'populate', 'lean']) q[m] = () => q;
  return q;
};

let user;
let queries;
let trending;
let server;
let base;

test.before(async () => {
  User.findById = () => chain(user);
  Meal.find = (query, projection) => {
    // The filter's own read of the catalogue asks for ingredients only.
    if (projection && projection.ingredients) return chain([SAFE, UNSAFE]);
    queries.push(query);
    return chain([]);
  };
  Meal.countDocuments = (query) => { queries.push(query); return chain(0); };
  History.find = () => chain([{ meal: id() }]);
  Post.find = () => chain([]);
  MealRating.find = () => chain([]);
  MealRating.aggregate = async () => [];
  Favorite.find = () => chain([]);
  Favorite.aggregate = async (pipeline) => {
    if (pipeline.some((s) => s.$limit)) trending.push(pipeline);
    return [{ _id: SAFE._id, count: 1 }];
  };
  const app = express();
  app.use(express.json());
  app.use('/recommendations', require('../routes/recommendations'));
  app.use('/meals', require('../routes/meals'));
  app.use('/feed', require('../routes/feed'));
  await new Promise((done) => { server = app.listen(0, '127.0.0.1', done); });
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(() => server.close());

async function call(path, body, preferences) {
  queries = [];
  trending = [];
  user = new User({
    name: 'Test', email: 'test@example.com', dietType: 'Vegan',
    preferences: { dislikedIngredients: ['Olives'], cookingMethods: ['Oven'], ...preferences },
  });
  const token = jwt.sign({ id: String(user._id) }, process.env.JWT_SECRET);
  const res = await fetch(base + path, {
    method: body ? 'POST' : 'GET',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, json: await res.json() };
}

/** Does the query leave out `mealId`, at the top or inside an `$and`? */
const leavesOut = (query, mealId) =>
  Boolean(query?._id?.$nin?.some((x) => String(x) === String(mealId))) ||
  Boolean(query?.$and?.some((part) => leavesOut(part, mealId)));

const survey = { mood: 'comfort', mealType: 'Lunch', budgetTier: 'low', portion: 'light', timeFeeling: 'quick' };
const ROUTES = [
  ['recommendation', '/recommendations', null, 404, 7],
  ['home list', '/meals/personalized', null, 200, 1],
  ['five questions', '/meals/survey', survey, 200, 6],
  ["what's in my kitchen", '/meals/pantry', { ingredients: ['rice'] }, 200, 1],
  ['feed', '/feed', null, 200, 2],
];

for (const [name, path, body, status, atLeast] of ROUTES) {
  for (const preferredCuisines of [[], ['Thai']]) {
    const label = preferredCuisines.length ? 'with a favourite cuisine' : 'any cuisine';
    test(`${name}, ${label}: every query leaves out the unsafe meal`, async () => {
      const res = await call(path, body, { allergies: ['Nuts'], preferredCuisines });
      assert.strictEqual(res.status, status, JSON.stringify(res.json));
      assert.ok(queries.length >= atLeast, `only ${queries.length} queries`);
      for (const q of queries) {
        assert.ok(leavesOut(q, UNSAFE._id), `unsafe meal allowed by ${JSON.stringify(q)}`);
        assert.ok(!leavesOut(q, SAFE._id), 'safe meal left out');
      }
    });
  }
  test(`${name}: nothing is left out without an allergy`, async () => {
    await call(path, body, { allergies: [] });
    assert.ok(queries.length >= atLeast);
    assert.ok(queries.every((q) => !leavesOut(q, UNSAFE._id)));
  });
}

test('recommendation: says what to change when the favourite cuisines leave nothing', async () => {
  const prefs = { allergies: ['Nuts'], preferredCuisines: ['Thai'] };
  assert.match((await call('/recommendations', null, prefs)).json.message, /adding more cuisines/);
  assert.match((await call('/recommendations?lang=tr', null, prefs)).json.message, /mutfak/);
});

test('feed: unsafe meals do not use up the places in the trending list', async () => {
  await call('/feed', null, { allergies: ['Nuts'] });
  const match = trending[0][0].$match;
  assert.ok(match.meal.$nin.some((x) => String(x) === String(UNSAFE._id)));
});

test('home list: no meal of the favourite cuisine, so it looks at the others, still safely', async () => {
  await call('/meals/personalized', null, { allergies: ['Nuts'], preferredCuisines: ['Thai'] });
  assert.strictEqual(queries.length, 2);
  assert.ok(!JSON.stringify(queries[1]).includes('cuisine'));
});
