import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeBangladeshPhone } from '../lib/profile.ts';

test('normalizes local and Bangla mobile numbers and rejects invalid numbers', () => {
  assert.equal(normalizeBangladeshPhone('01712-345678'), '+8801712345678');
  assert.equal(normalizeBangladeshPhone('+৮৮০ ১৭১২ ৩৪৫৬৭৮'), '+8801712345678');
  assert.equal(normalizeBangladeshPhone('01212345678'), null);
  assert.equal(normalizeBangladeshPhone('+12025550123'), null);
});
