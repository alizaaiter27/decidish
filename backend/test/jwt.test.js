const test = require('node:test');
const assert = require('node:assert');
const jwt = require('jsonwebtoken');
const { readJwtSecret } = require('../config/jwt');

const GOOD = 'a1b2c3d4'.repeat(8);

test('rejects missing, short and sample secrets', () => {
  for (const JWT_SECRET of [
    undefined,
    '',
    'short',
    'your-secret-key',
    'your-super-secret-jwt-key-change-this-in-production',
    'replace-with-a-long-random-secret-value',
    '<random-secret-see-backend/env.example>',
  ]) {
    assert.throws(() => readJwtSecret({ JWT_SECRET }), /JWT_SECRET/);
  }
});

test('accepts a long random secret', () => {
  assert.strictEqual(readJwtSecret({ JWT_SECRET: GOOD }), GOOD);
});

test('protect rejects a token signed with the old public fallback', async () => {
  process.env.JWT_SECRET = GOOD;
  const { protect } = require('../middleware/auth');
  const forged = jwt.sign({ id: '507f1f77bcf86cd799439011' }, 'your-secret-key');
  let status;
  let nextCalled = false;
  const res = { status(c) { status = c; return this; }, json() { return this; } };
  await protect({ headers: { authorization: `Bearer ${forged}` } }, res, () => { nextCalled = true; });
  assert.strictEqual(status, 401);
  assert.strictEqual(nextCalled, false);
});
