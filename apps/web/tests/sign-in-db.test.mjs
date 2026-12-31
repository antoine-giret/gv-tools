// The rules of the sign-in codes, run against a database that is wiped first:
// TEST_DATABASE_URL=postgres://localhost:5432/geovelo_tools_test
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { after, beforeEach, test } from 'node:test';

const url = process.env.TEST_DATABASE_URL;
const options = { skip: !url && 'TEST_DATABASE_URL is not set' };

let db;
let pool;

if (url) {
  assert.match(url, /test$/, 'The name of a database that can be wiped ends with test');
  process.env.DATABASE_URL = url;
  // The app imports its files without their extension
  registerHooks({
    resolve: (specifier, context, next) =>
      next(
        context.parentURL?.includes('/app/utils/') && /^\.\/[^.]+$/.test(specifier)
          ? `${specifier}.ts`
          : specifier,
        context,
      ),
  });
  db = await import('../app/utils/db.ts');
  await db.ready();
  pool = globalThis.pgPool;
}

after(() => pool?.end());

beforeEach(async () => {
  if (url) await pool.query('TRUNCATE users, sign_in_codes CASCADE');
});

const email = 'a@site.fr';
const wrong = (code) => (code === '000000' ? '111111' : '000000');
const age = (interval) =>
  pool.query(`UPDATE sign_in_codes SET "createdAt" = "createdAt" - $1::interval`, [interval]);

test('a code works once, only with the token of its browser', options, async () => {
  const { code, token } = await db.createSignInCode(email, 'ip', 'Ana');
  assert.match(code, /^\d{6}$/);

  assert.deepEqual(await db.takeSignInCode('other', code), { error: 'expired' });
  const results = await Promise.all([
    db.takeSignInCode(token, code),
    db.takeSignInCode(token, code),
  ]);
  assert.equal(results.filter((result) => result.error === 'expired').length, 1);
  assert.deepEqual(
    results.find((result) => !result.error),
    { email, username: 'Ana' },
  );
});

test('a code is refused after 5 wrong attempts or 10 minutes', options, async () => {
  const first = await db.createSignInCode(email, 'ip', null);
  for (const error of ['wrong', 'wrong', 'wrong', 'wrong', 'expired'])
    assert.deepEqual(await db.takeSignInCode(first.token, wrong(first.code)), { error });
  assert.deepEqual(await db.takeSignInCode(first.token, first.code), { error: 'expired' });

  await age('2 minutes');
  const second = await db.createSignInCode(email, 'ip', null);
  await age('10 minutes');
  assert.deepEqual(await db.takeSignInCode(second.token, second.code), { error: 'expired' });
});

test('a new code cancels the previous one', options, async () => {
  const first = await db.createSignInCode(email, 'ip', null);
  await age('2 minutes');
  const second = await db.createSignInCode(email, 'ip', null);

  assert.deepEqual(await db.takeSignInCode(first.token, first.code), { error: 'expired' });
  assert.equal((await db.takeSignInCode(second.token, second.code)).email, email);
});

test('one code a minute, but a sign-up can follow a sign-in', options, async () => {
  const codes = await Promise.all([1, 2, 3].map(() => db.createSignInCode(email, 'ip', null)));
  assert.equal(codes.filter(Boolean).length, 1);

  assert.ok(await db.createSignInCode(email, 'ip', 'Ana'));
  assert.equal(await db.createSignInCode(email, 'ip', 'Ana'), null);
});

test('5 codes an hour for an email, 20 for an address', options, async () => {
  for (let i = 0; i < 5; i++) {
    assert.ok(await db.createSignInCode(email, 'ip', null));
    await age('2 minutes');
  }
  assert.equal(await db.createSignInCode(email, 'other', null), null);

  for (let i = 0; i < 15; i++) assert.ok(await db.createSignInCode(`${i}@site.fr`, 'ip', null));
  assert.equal(await db.createSignInCode('b@site.fr', 'ip', null), null);
  assert.ok(await db.createSignInCode('b@site.fr', 'other', null));

  await age('1 hour');
  assert.ok(await db.createSignInCode(email, 'ip', null));
});

test('an email that could not be sent can be asked for again', options, async () => {
  const { token } = await db.createSignInCode(email, 'ip', null);
  await db.deleteSignInCode(token);

  assert.ok(await db.createSignInCode(email, 'ip', null));
});

test('an email belongs to one user, whatever its case', options, async () => {
  const userId = await db.createUser('Ana', null, email);
  assert.equal((await db.findUserByEmail('A@Site.fr')).id, userId);
  await assert.rejects(db.createUser('Bob', null, 'A@site.fr'));

  const other = await db.createUser('Bob', null);
  await db.linkGoogle(other, { googleId: '1', email });
  assert.equal((await db.getUser(other)).email, null);
});

test('merging two users keeps the email of the signed-in one', options, async () => {
  const signedIn = await db.createUser('Ana', null, email);
  const owner = await db.createUser('Bob', null, 'b@site.fr');
  await db.mergeUserInto(signedIn, owner, email);

  assert.equal((await db.getUser(owner)).email, email);
  assert.equal(await db.findUserByEmail('b@site.fr'), undefined);
});
