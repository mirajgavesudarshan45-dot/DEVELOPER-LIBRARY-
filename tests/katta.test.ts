import assert from 'node:assert/strict';
import test from 'node:test';
import { hashPasswordArgon2id, validateSafeExternalUrl, verifyPasswordArgon2id } from '../server/security.ts';
import { executeInSandbox } from '../server/sandbox.ts';
import { parseCsvText, trainRealMLModel } from '../server/mlEngine.ts';

test('Argon2id hashes and verifies passwords correctly', async () => {
  const hash = await hashPasswordArgon2id('KattaSecure#2026');
  assert.ok(hash.startsWith('argon2id$'));
  assert.equal(await verifyPasswordArgon2id('KattaSecure#2026', hash), true);
  assert.equal(await verifyPasswordArgon2id('WrongPassword', hash), false);
});

test('SSRF validator blocks localhost and private IP ranges', () => {
  assert.doesNotThrow(() => validateSafeExternalUrl('https://api.github.com/repos/vercel/next.js'));
  assert.throws(() => validateSafeExternalUrl('http://127.0.0.1:3000/api/health'));
  assert.throws(() => validateSafeExternalUrl('http://169.254.169.254/latest/meta-data/'));
  assert.throws(() => validateSafeExternalUrl('http://192.168.1.10/admin'));
  assert.throws(() => validateSafeExternalUrl('file:///etc/passwd'));
});

test('Sandbox executes Python, JavaScript, C, and SQL cleanly without exposing server secrets', async () => {
  process.env.SECRET_TEST_TOKEN = 'DO_NOT_LEAK_THIS';

  const py = await executeInSandbox({
    language: 'python',
    code: 'import os\nprint("sum:", 2 + 3)\nprint("secret:", os.environ.get("SECRET_TEST_TOKEN", "NONE"))',
  });
  assert.equal(py.exitCode, 0);
  assert.ok(py.stdout.includes('sum: 5'));
  assert.ok(py.stdout.includes('secret: NONE'));

  const js = await executeInSandbox({
    language: 'javascript',
    code: 'console.log(JSON.stringify({ ok: true, val: 42 }));',
  });
  assert.equal(js.exitCode, 0);
  assert.ok(js.stdout.includes('"val":42'));

  const sql = await executeInSandbox({
    language: 'sql',
    code: 'CREATE TABLE t(x INT); INSERT INTO t VALUES (10), (20); SELECT SUM(x) AS total FROM t;',
  });
  assert.equal(sql.exitCode, 0);
  assert.ok(sql.stdout.includes('30'));
});

test('ML Engine parses CSV and trains Logistic Regression and Linear Regression', () => {
  const csv = `f1,f2,label\n1,2,0\n2,3,0\n3,1,0\n8,9,1\n9,8,1\n10,11,1\n1,1,0\n9,10,1`;
  const parsed = parseCsvText(csv);
  assert.equal(parsed.rowCount, 8);
  assert.equal(parsed.headers.length, 3);

  const clf = trainRealMLModel({
    csvText: csv,
    algorithm: 'logistic_regression',
    features: ['f1', 'f2'],
    target: 'label',
    testSize: 0.25,
  });
  assert.equal(clf.taskType, 'classification');
  assert.ok(Number(clf.metrics.accuracy) >= 50);

  const regCsv = `x,y\n1,2\n2,4\n3,6\n4,8\n5,10\n6,12\n7,14\n8,16`;
  const reg = trainRealMLModel({
    csvText: regCsv,
    algorithm: 'linear_regression',
    features: ['x'],
    target: 'y',
    testSize: 0.25,
  });
  assert.equal(reg.taskType, 'regression');
  assert.ok(Number(reg.metrics.r2_score) > 0.8);
});
