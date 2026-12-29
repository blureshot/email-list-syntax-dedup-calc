/* email-list-syntax-dedup-calc: clean an email list locally.
 * Syntax check (practical RFC 5321 / 5322 subset), duplicate removal after
 * trimming and lowercasing, role address flags (info@, admin@, support@ ...),
 * common domain typo hints (gmial.com -> gmail.com) and a clean CSV export.
 * It does not contact any mail server: syntax only, no SMTP, no DNS.
 * MIT License. No dependencies, no network, works in Node and in the browser.
 */
(function (root) {
  'use strict';

  var ROLES = ['abuse', 'accounts', 'admin', 'administrator', 'billing', 'careers', 'contact', 'enquiries', 'feedback',
    'hello', 'help', 'helpdesk', 'hostmaster', 'hr', 'info', 'inquiries', 'jobs', 'legal', 'mail', 'marketing',
    'media', 'no-reply', 'noreply', 'office', 'orders', 'postmaster', 'press', 'privacy', 'root', 'sales',
    'security', 'service', 'support', 'team', 'webmaster'];

  var TYPOS = {
    'gmial.com': 'gmail.com', 'gmai.com': 'gmail.com', 'gamil.com': 'gmail.com', 'gmal.com': 'gmail.com',
    'gnail.com': 'gmail.com', 'gmaill.com': 'gmail.com', 'gmail.co': 'gmail.com', 'gmail.con': 'gmail.com',
    'gmail.cm': 'gmail.com', 'gmail.om': 'gmail.com', 'gmail.cmo': 'gmail.com', 'gmali.com': 'gmail.com',
    'hotmial.com': 'hotmail.com', 'hotmal.com': 'hotmail.com', 'hotmai.com': 'hotmail.com', 'hotmil.com': 'hotmail.com',
    'hotmail.co': 'hotmail.com', 'hotmail.con': 'hotmail.com', 'hotamil.com': 'hotmail.com',
    'yaho.com': 'yahoo.com', 'yahooo.com': 'yahoo.com', 'yahoo.con': 'yahoo.com', 'yhoo.com': 'yahoo.com',
    'outlok.com': 'outlook.com', 'outllok.com': 'outlook.com', 'outlook.co': 'outlook.com', 'outlook.con': 'outlook.com',
    'iclod.com': 'icloud.com', 'icloud.co': 'icloud.com', 'icoud.com': 'icloud.com',
    'aol.co': 'aol.com', 'aol.con': 'aol.com', 'protonmail.co': 'protonmail.com', 'live.co': 'live.com',
  };
  var KNOWN = ['gmail.com', 'googlemail.com', 'yahoo.com', 'hotmail.com', 'outlook.com', 'live.com', 'msn.com',
    'icloud.com', 'me.com', 'aol.com', 'protonmail.com', 'proton.me', 'gmx.com', 'gmx.de', 'web.de', 'mail.com',
    'yandex.ru', 'mail.ru', 'zoho.com', 'comcast.net', 'verizon.net', 'att.net'];

  // Damerau-Levenshtein distance, stops early once it is above max.
  function distance(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    var d = [], i, j;
    for (i = 0; i <= a.length; i++) { d[i] = [i]; }
    for (j = 0; j <= b.length; j++) d[0][j] = j;
    for (i = 1; i <= a.length; i++) {
      for (j = 1; j <= b.length; j++) {
        var c = a[i - 1] === b[j - 1] ? 0 : 1;
        d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
    return d[a.length][b.length];
  }

  function suggestDomain(domain) {
    domain = String(domain || '').toLowerCase();
    if (TYPOS[domain]) return TYPOS[domain];
    if (KNOWN.indexOf(domain) !== -1) return null;
    var best = null;
    for (var i = 0; i < KNOWN.length; i++) {
      if (distance(domain, KNOWN[i], 1) === 1) { best = KNOWN[i]; break; }
    }
    return best;
  }

  // "Jane Doe <Jane@Example.com>", mailto:, quotes, spaces -> "jane@example.com"
  function normalize(raw) {
    var s = String(raw == null ? '' : raw).replace(/[\u00a0\u200b\ufeff]/g, ' ').trim();
    var m = /<([^<>]*)>\s*$/.exec(s);
    if (m) s = m[1];
    s = s.replace(/^mailto:/i, '').replace(/^["']+|["']+$/g, '').replace(/[.,;]+$/, '').trim();
    return s.toLowerCase();
  }

  function checkSyntax(email) {
    var e = String(email || '');
    if (!e) return 'empty';
    if (/\s/.test(e)) return 'contains spaces';
    var at = e.lastIndexOf('@');
    if (at === -1) return 'no @';
    if (e.indexOf('@') !== at) return 'more than one @';
    var local = e.slice(0, at), domain = e.slice(at + 1);
    if (!local) return 'nothing before @';
    if (!domain) return 'nothing after @';
    if (e.length > 254) return 'longer than 254 characters';
    if (local.length > 64) return 'part before @ longer than 64 characters';
    if (/^"/.test(local)) return 'quoted local part (valid in RFC 5322, rejected by most senders)';
    if (!/^[a-z0-9!#$%&'*+\/=?^_`{|}~.-]+$/i.test(local)) return 'invalid character before @';
    if (local[0] === '.' || local[local.length - 1] === '.' || local.indexOf('..') !== -1) return 'misplaced dot before @';
    if (/^\[.*\]$/.test(domain)) return 'IP address literal instead of a domain';
    var labels = domain.split('.');
    if (labels.length < 2) return 'domain has no dot';
    for (var i = 0; i < labels.length; i++) {
      var l = labels[i];
      if (!l) return 'empty part in domain';
      if (l.length > 63) return 'domain label longer than 63 characters';
      if (!/^[a-z0-9-]+$/i.test(l)) return 'invalid character in domain';
      if (l[0] === '-' || l[l.length - 1] === '-') return 'domain label starts or ends with a hyphen';
    }
    var tld = labels[labels.length - 1];
    if (!/^(?:[a-z]{2,63}|xn--[a-z0-9-]{1,59})$/i.test(tld)) return 'invalid top-level domain';
    return null;
  }

  function isRole(email) {
    var local = String(email).split('@')[0].toLowerCase().replace(/\+.*$/, '');
    return ROLES.indexOf(local) !== -1;
  }

  function parseCsvLine(line, delim) {
    var out = [], cur = '', q = false;
    for (var i = 0; i < line.length; i++) {
      var c = line[i];
      if (q) {
        if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c;
      } else if (c === '"') q = true;
      else if (c === delim) { out.push(cur); cur = ''; } else cur += c;
    }
    out.push(cur);
    return out;
  }

  // Returns [{line, value}] from a plain list, a pasted block or a CSV with an email column.
  function extract(text, opts) {
    opts = opts || {};
    var lines = String(text || '').replace(/^\ufeff/, '').split(/\r\n|\n|\r/);
    var first = lines.find(function (l) { return l.trim(); }) || '';
    var delim = [',', ';', '\t'].filter(function (d) { return first.indexOf(d) !== -1; })
      .sort(function (a, b) { return first.split(b).length - first.split(a).length; })[0];
    var col = -1, header = null;
    if (delim) {
      var cells = parseCsvLine(first, delim).map(function (c) { return c.trim().toLowerCase(); });
      var want = opts.column ? String(opts.column).toLowerCase() : null;
      col = want ? cells.indexOf(want) : cells.findIndex(function (c) { return /^(e-?mail|email address|e-mail address|mail)$/.test(c); });
      if (want && col === -1 && /^\d+$/.test(want)) col = +want - 1;
      if (col === -1 && cells.length > 1) {
        // no header: treat as CSV only when every line has the same number of cells and one column holds the addresses
        var nonEmpty = lines.filter(function (l) { return l.trim(); });
        var same = nonEmpty.every(function (l) { return parseCsvLine(l, delim).length === cells.length; });
        var atCol = cells.findIndex(function (c) { return c.indexOf('@') !== -1; });
        var otherHasAt = cells.some(function (c, k) { return k !== atCol && c.indexOf('@') !== -1; });
        if (same && atCol !== -1 && !otherHasAt) col = atCol;
      }
      if (col !== -1 && cells[col] && cells[col].indexOf('@') === -1) header = first;
    }
    var out = [];
    var started = false;
    lines.forEach(function (l, i) {
      if (!l.trim()) return;
      if (header !== null && !started && l === header) { started = true; return; }
      if (delim && col !== -1) {
        out.push({ line: i + 1, value: parseCsvLine(l, delim)[col] || '' });
      } else {
        // free text: one or more addresses per line separated by comma, semicolon or spaces
        var parts = /<[^>]*>/.test(l) ? l.split(/[,;](?![^<]*>)/) : l.split(/[,;\s]+/);
        parts.forEach(function (p) { if (p.trim()) out.push({ line: i + 1, value: p }); });
      }
    });
    return { rows: out, column: col, header: header !== null, delimiter: delim || null };
  }

  function clean(text, opts) {
    opts = opts || {};
    var ex = extract(text, opts);
    var seen = {}, rows = [];
    var stats = { total: 0, valid: 0, invalid: 0, duplicates: 0, role: 0, typos: 0, kept: 0 };
    ex.rows.forEach(function (r) {
      stats.total++;
      var email = normalize(r.value);
      var row = { line: r.line, input: r.value.trim(), email: email, status: 'valid', reason: '', role: false, suggestion: null };
      var err = checkSyntax(email);
      if (err) { row.status = 'invalid'; row.reason = err; stats.invalid++; rows.push(row); return; }
      var domain = email.split('@')[1];
      var sug = suggestDomain(domain);
      if (sug) {
        row.suggestion = email.split('@')[0] + '@' + sug; stats.typos++;
        if (opts.fixTypos) { row.reason = 'typo fixed: ' + domain + ' -> ' + sug; row.email = email = row.suggestion; }
        else row.reason = 'possible typo, did you mean ' + sug + '?';
      }
      row.role = isRole(email);
      if (row.role) stats.role++;
      if (seen[email]) { row.status = 'duplicate'; row.reason = 'duplicate of line ' + seen[email]; stats.duplicates++; rows.push(row); return; }
      seen[email] = r.line;
      stats.valid++;
      row.keep = !(opts.dropRole && row.role) && !(opts.dropTypos && row.suggestion && !opts.fixTypos);
      if (row.keep) stats.kept++;
      rows.push(row);
    });
    return { rows: rows, stats: stats, source: { column: ex.column, header: ex.header, delimiter: ex.delimiter } };
  }

  function csvCell(v, guard) {
    var s = String(v == null ? '' : v);
    if (guard && /^[=+\-@\t\r]/.test(s)) s = "'" + s; // keep spreadsheet apps from running a formula
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  function toCsv(result, opts) {
    opts = opts || {};
    if (opts.report) {
      var lines = ['line,input,email,status,role,suggestion,reason'];
      result.rows.forEach(function (r) {
        lines.push([r.line, r.input, r.email, r.status, r.role ? 'yes' : 'no', r.suggestion || '', r.reason].map(function (v) { return csvCell(v, true); }).join(','));
      });
      return lines.join('\n') + '\n';
    }
    var out = ['email'];
    result.rows.forEach(function (r) { if (r.status === 'valid' && r.keep) out.push(csvCell(r.email)); });
    return out.join('\n') + '\n';
  }

  var api = { ROLES: ROLES, TYPOS: TYPOS, KNOWN: KNOWN, normalize: normalize, checkSyntax: checkSyntax, isRole: isRole,
    suggestDomain: suggestDomain, distance: distance, extract: extract, clean: clean, toCsv: toCsv, parseCsvLine: parseCsvLine };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.EmailDedup = api;
})(this);
