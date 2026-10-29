import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hashPassword, verifyPassword } from '../server/auth.js';
import { checkPassword } from '../server/users.js';
import { isSafeEnvValue } from '../server/envfile.js';
import { zoneKey } from '../server/map.js';

test('hashPassword: верный пароль проходит, неверный нет', () => {
  const stored = hashPassword('correct horse battery');
  assert.equal(verifyPassword('correct horse battery', stored), true);
  assert.equal(verifyPassword('wrong password here', stored), false);
});

test('hashPassword: одинаковый пароль даёт разные хеши (соль)', () => {
  assert.notEqual(hashPassword('same password 123'), hashPassword('same password 123'));
});

test('checkPassword: короче 10 символов отклоняется', () => {
  assert.throws(() => checkPassword('short'));
  assert.equal(checkPassword('long enough password'), 'long enough password');
});

test('isSafeEnvValue: кавычки и переводы строк запрещены', () => {
  assert.equal(isSafeEnvValue('plain-value_123'), true);
  assert.equal(isSafeEnvValue('has"quote'), false);
  assert.equal(isSafeEnvValue("has'quote"), false);
  assert.equal(isSafeEnvValue('line\nbreak'), false);
  assert.equal(isSafeEnvValue(' padded '), false);
});

test('zoneKey: соседние точки в одной зоне 64 м дают один ключ', () => {
  assert.equal(zoneKey(0, 0), zoneKey(10, -10));
  assert.notEqual(zoneKey(0, 0), zoneKey(200, 0));
  assert.equal(zoneKey(-40, 0), '-1,0');
});
