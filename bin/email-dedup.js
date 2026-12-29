#!/usr/bin/env node
'use strict';
const fs = require('fs');
const e = require('../src/emails.js');
const HELP = `email-dedup: clean an email list locally (syntax, duplicates, role addresses, domain typos)

Usage:
  email-dedup list.csv [--column email] [--out clean.csv]
  cat list.txt | email-dedup - --report report.csv

Input: one address per line, a pasted block ("Jane <jane@example.com>, bob@example.com"),
or a CSV with an "email" column (detected, or set with --column name or number).

Options:
  --drop-role      leave role addresses (info@, admin@, support@ ...) out of the clean list
  --fix-typos      replace common domain typos (gmial.com -> gmail.com) before deduplication
  --drop-typos     leave addresses with a suspected domain typo out of the clean list
  --out FILE       write the clean CSV to FILE (default: stdout after the summary)
  --report FILE    write a per-line CSV report (status, role, suggestion, reason)
  --json           print JSON

Syntax only: the tool never contacts a mail server and does not check that a mailbox exists.`;

function opt(argv, n) { const i = argv.indexOf('--' + n); return i !== -1 ? argv[i + 1] : undefined; }
function main(argv) {
  if (argv.includes('--help') || argv.includes('-h')) { console.log(HELP); return 0; }
  const valued = ['--column', '--out', '--report'];
  const file = argv.find((a, i) => (a === '-' || !a.startsWith('--')) && !valued.includes(argv[i - 1]));
  let text;
  try {
    if (file && file !== '-') text = fs.readFileSync(file, 'utf8');
    else if (file === '-' || !process.stdin.isTTY) text = fs.readFileSync(0, 'utf8');
    else text = '';
  } catch (err) { console.error('Cannot read input: ' + err.message); return 1; }
  if (!text.trim()) { console.log(HELP); return 1; }
  const r = e.clean(text, { column: opt(argv, 'column'), dropRole: argv.includes('--drop-role'), fixTypos: argv.includes('--fix-typos'), dropTypos: argv.includes('--drop-typos') });
  if (argv.includes('--json')) { console.log(JSON.stringify(r, null, 2)); return 0; }
  const s = r.stats;
  const out = opt(argv, 'out'), rep = opt(argv, 'report');
  const log = out ? console.log : console.error;
  log(`checked ${s.total}, valid ${s.valid}, invalid ${s.invalid}, duplicates ${s.duplicates}, role ${s.role}, possible typos ${s.typos}, kept ${s.kept}`);
  r.rows.filter((x) => x.status === 'invalid' || x.suggestion).slice(0, 20).forEach((x) => log(`  line ${x.line}: ${x.input} (${x.reason})`));
  if (rep) fs.writeFileSync(rep, e.toCsv(r, { report: true }));
  if (out) fs.writeFileSync(out, e.toCsv(r)); else process.stdout.write(e.toCsv(r));
  return 0;
}
process.exitCode = main(process.argv.slice(2));
