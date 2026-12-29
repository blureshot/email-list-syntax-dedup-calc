# Email list cleaner: syntax check, dedup, role addresses, domain typos

[![test](https://github.com/blureshot/email-list-syntax-dedup-calc/actions/workflows/test.yml/badge.svg)](https://github.com/blureshot/email-list-syntax-dedup-calc/actions/workflows/test.yml)
[![ghcr](https://github.com/blureshot/email-list-syntax-dedup-calc/actions/workflows/ghcr.yml/badge.svg)](https://github.com/blureshot/email-list-syntax-dedup-calc/actions/workflows/ghcr.yml)
[![Open in StackBlitz](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/blureshot/email-list-syntax-dedup-calc)

**Open the page:** https://blureshot.github.io/email-list-syntax-dedup-calc/

Local cleaner for email lists before an import or a send. Browser page plus a Node CLI (`email-dedup`), MIT licensed, no dependencies. The list never leaves your machine: the page blocks all network requests with a Content Security Policy, and the CLI only reads files.

## What it does

- **Reads** a plain list (one address per line), a pasted block (`Jane <jane@example.com>, bob@example.com; ...`) or a CSV with an email column. The column is found by its header (`email`, `e-mail`, `mail`) or by being the only column with an `@`; set it with `--column` if needed. Quoted CSV cells with commas are handled.
- **Normalizes** each address: trims spaces (including non-breaking and zero-width ones), unwraps `Name <address>` and `mailto:`, lowercases.
- **Checks syntax** with a practical subset of RFC 5321 and RFC 5322: one `@`, at most 64 characters before it and 254 in total, allowed characters, no leading, trailing or double dots, domain labels of 1 to 63 letters, digits or hyphens, a real-looking top-level domain. Quoted local parts and IP literals are valid in the RFC but refused by most sending tools, so they are reported as invalid with that reason.
- **Removes duplicates** after normalization, so `Jane@Example.com` and ` jane@example.com ` count once; each duplicate points to the line it repeats.
- **Flags role addresses** such as `info@`, `admin@`, `support@`, `sales@`, `noreply@` (a `+tag` is ignored). Keep or drop them with `--drop-role`.
- **Spots domain typos** from a fixed list (`gmial.com`, `gmai.com`, `hotmial.com`, `yahoo.con` ...) and from one-edit matches against common mailbox providers (`outlool.com` -> `outlook.com`). They are hints by default; `--fix-typos` applies them before deduplication, `--drop-typos` leaves them out.
- **Exports** a clean CSV (`email` column, unique valid addresses) and an optional per-line report (`line,input,email,status,role,suggestion,reason`). Report cells that start with `=`, `+`, `-` or `@` get a leading apostrophe so spreadsheet apps do not run them as formulas.

## What it does not do

It does not connect to mail servers, look up MX records or send anything, so it cannot tell whether a mailbox exists or accepts mail. A syntactically valid address can still bounce.

## Command line

Node.js 18 or newer, nothing to install:

```
git clone https://github.com/blureshot/email-list-syntax-dedup-calc
cd email-list-syntax-dedup-calc

$ node bin/email-dedup.js examples/contacts.csv
checked 10, valid 6, invalid 3, duplicates 1, role 2, possible typos 2, kept 6
  line 4: bob@gmial.com (possible typo, did you mean gmail.com?)
  line 6: carol@@example.com (more than one @)
  line 7: dave.@example.com (misplaced dot before @)
  line 10: eve@localhost (domain has no dot)
  line 11: frank@yahoo.con (possible typo, did you mean yahoo.com?)
email
jane.doe@example.com
bob@gmial.com
info@example.org
ann.smith@example.net
support@example.net
frank@yahoo.con

$ echo 'Jane <jane@example.com>, bob@gmial.com; bob@gmail.com' | node bin/email-dedup.js - --fix-typos
checked 3, valid 2, invalid 0, duplicates 1, role 0, possible typos 1, kept 2
  line 1: bob@gmial.com (typo fixed: gmial.com -> gmail.com)
email
jane@example.com
bob@gmail.com

$ node bin/email-dedup.js examples/contacts.csv --drop-role --fix-typos --out clean.csv --report report.csv
```

The summary goes to stderr and the clean CSV to stdout, so `email-dedup list.csv > clean.csv` works. `--json` prints every row with its status.

## Docker

Public image (`node:20-alpine`, runs as a non-root user, no network needed):

```sh
docker run --rm ghcr.io/blureshot/email-list-syntax-dedup-calc --help
docker run --rm -i ghcr.io/blureshot/email-list-syntax-dedup-calc < list.csv
docker run --rm -i ghcr.io/blureshot/email-list-syntax-dedup-calc - < list.csv > clean.csv
docker run --rm -i ghcr.io/blureshot/email-list-syntax-dedup-calc - --fix-typos --drop-role < list.csv > clean.csv
```

## Library

```js
const e = require('./src/emails.js');
const r = e.clean(text, { fixTypos: true, dropRole: true });
r.stats;            // { total, valid, invalid, duplicates, role, typos, kept }
e.toCsv(r);         // clean CSV
e.checkSyntax('a..b@example.com'); // 'misplaced dot before @'
```

In the browser the same functions are on `window.EmailDedup`.

## Tests

```
node --test test/*.test.js
```

## Related

Syntax is only the first step. To check whether each mailbox actually accepts mail, [VeriBulk](https://veribulk.com/?utm_source=github&utm_campaign=email-syntax-dedup) verifies lists.

## License

MIT
