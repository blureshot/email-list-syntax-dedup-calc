'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const bin = path.join(__dirname, '..', 'bin', 'email-dedup.js');
const csv = path.join(__dirname, '..', 'examples', 'contacts.csv');
const run = (args, input) => spawnSync(process.execPath, [bin, ...args], { input: input || '' });

test('cli summary goes to stderr, clean CSV to stdout', () => {
  const r = run([csv]);
  assert.strictEqual(r.status, 0);
  assert.match(r.stderr.toString(), /^checked 10, valid 6, invalid 3, duplicates 1, role 2, possible typos 2, kept 6/);
  assert.strictEqual(r.stdout.toString().split('\n')[0], 'email');
});

test('cli --out and --report write files', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ed-'));
  const r = run([csv, '--drop-role', '--fix-typos', '--out', path.join(dir, 'c.csv'), '--report', path.join(dir, 'r.csv')]);
  assert.strictEqual(r.status, 0);
  const clean = fs.readFileSync(path.join(dir, 'c.csv'), 'utf8');
  assert.ok(clean.includes('bob@gmail.com'));
  assert.ok(!clean.includes('info@'));
  assert.strictEqual(fs.readFileSync(path.join(dir, 'r.csv'), 'utf8').trim().split('\n').length, 11);
});

test('cli reads stdin with -', () => {
  const r = run(['-', '--json'], 'a@example.com\nA@example.com\n');
  assert.strictEqual(JSON.parse(r.stdout.toString()).stats.duplicates, 1);
});

test('cli exits 1 on empty input', () => {
  assert.strictEqual(run(['-'], '').status, 1);
});
