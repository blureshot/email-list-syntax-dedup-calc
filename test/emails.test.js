'use strict';
const test = require('node:test');
const assert = require('node:assert');
const e = require('../src/emails.js');

test('normalize trims, lowercases and unwraps display names', () => {
  assert.strictEqual(e.normalize('  Jane.Doe@Example.COM '), 'jane.doe@example.com');
  assert.strictEqual(e.normalize('"Jane Doe" <Jane@Example.com>'), 'jane@example.com');
  assert.strictEqual(e.normalize('mailto:bob@example.com;'), 'bob@example.com');
  assert.strictEqual(e.normalize('\u00a0ann@example.net\u200b'), 'ann@example.net');
});

test('checkSyntax accepts normal addresses', () => {
  ['a@example.com', 'first.last+tag@sub.example.co.uk', "o'brien@example.ie", 'x@xn--80ak6aa92e.com'].forEach((a) => assert.strictEqual(e.checkSyntax(a), null, a));
});

test('checkSyntax rejects broken addresses with a reason', () => {
  const bad = { 'a@@b.com': /more than one @/, 'ab.com': /no @/, '@b.com': /nothing before/, 'a@': /nothing after/,
    '.a@b.com': /dot/, 'a..b@c.com': /dot/, 'a@b': /no dot/, 'a@-b.com': /hyphen/, 'a@b.c': /top-level/, 'a b@c.com': /spaces/, 'a@[192.0.2.1]': /IP address/ };
  Object.keys(bad).forEach((a) => assert.match(e.checkSyntax(a), bad[a], a));
});

test('checkSyntax enforces RFC length limits', () => {
  assert.match(e.checkSyntax('a'.repeat(65) + '@example.com'), /64/);
  assert.match(e.checkSyntax('a@' + 'b'.repeat(64) + '.com'), /63/);
  assert.match(e.checkSyntax('a@' + Array(60).fill('abcd').join('.') + '.com'), /254/);
});

test('role addresses are flagged, plus tags ignored', () => {
  assert.ok(e.isRole('info@example.com'));
  assert.ok(e.isRole('Support+eu@example.com'));
  assert.ok(e.isRole('no-reply@example.com'));
  assert.ok(!e.isRole('jane@example.com'));
});

test('domain typos: fixed list and one-edit matches', () => {
  assert.strictEqual(e.suggestDomain('gmial.com'), 'gmail.com');
  assert.strictEqual(e.suggestDomain('gmai.com'), 'gmail.com');
  assert.strictEqual(e.suggestDomain('hotmial.com'), 'hotmail.com');
  assert.strictEqual(e.suggestDomain('outlool.com'), 'outlook.com');
  assert.strictEqual(e.suggestDomain('gmail.com'), null);
  assert.strictEqual(e.suggestDomain('example.com'), null);
});

test('clean removes duplicates after normalization', () => {
  const r = e.clean('Jane@Example.com\n jane@example.com \nJANE@EXAMPLE.COM\nbob@example.com\n');
  assert.strictEqual(r.stats.total, 4);
  assert.strictEqual(r.stats.duplicates, 2);
  assert.strictEqual(r.stats.kept, 2);
  assert.match(r.rows[1].reason, /duplicate of line 1/);
});

test('clean reads the email column of a CSV with quoted cells', () => {
  const r = e.clean('name,Email,company\n"Smith, Ann",ann@example.net,"A, B"\nBob,bob@example.com,\n');
  assert.strictEqual(r.source.header, true);
  assert.deepStrictEqual(r.rows.map((x) => x.email), ['ann@example.net', 'bob@example.com']);
});

test('clean reads pasted blocks with several addresses per line', () => {
  const r = e.clean('Jane <jane@example.com>, bob@example.com; carol@example.org\n');
  assert.strictEqual(r.stats.valid, 3);
});

test('fixTypos merges typo duplicates, dropRole leaves role addresses out', () => {
  const r = e.clean('bob@gmail.com\nbob@gmial.com\ninfo@example.com\n', { fixTypos: true, dropRole: true });
  assert.strictEqual(r.stats.duplicates, 1);
  assert.strictEqual(r.stats.kept, 1);
  assert.strictEqual(e.toCsv(r), 'email\nbob@gmail.com\n');
});

test('toCsv report lists every line and guards spreadsheet formulas', () => {
  const r = e.clean('=cmd@example.com\nok@example.com\nbroken@\n');
  const csv = e.toCsv(r, { report: true }).split('\n');
  assert.strictEqual(csv[0], 'line,input,email,status,role,suggestion,reason');
  assert.strictEqual(csv.length, 5);
  assert.match(csv[1], /^1,'=cmd@example\.com,'=cmd@example\.com,valid/);
  assert.match(csv[3], /,invalid,no,,nothing after @$/);
});

test('distance counts a swap as one edit', () => {
  assert.strictEqual(e.distance('gmial', 'gmail', 2), 1);
  assert.strictEqual(e.distance('abc', 'xyz', 3), 3);
  assert.strictEqual(e.distance('a', 'abcd', 1), 2);
});
