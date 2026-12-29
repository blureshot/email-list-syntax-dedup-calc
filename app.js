(function () {
  'use strict';
  var E = window.EmailDedup, $ = function (id) { return document.getElementById(id); };
  function dataUrl(csv) { return 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv); }
  function run() {
    var r = E.clean($('in').value, { column: $('col').value.trim() || undefined, fixTypos: $('fix').checked, dropRole: $('role').checked, dropTypos: $('droptypo').checked });
    var s = r.stats, dl = $('stats');
    dl.textContent = '';
    [['Checked', s.total], ['Valid unique', s.valid], ['Invalid', s.invalid], ['Duplicates', s.duplicates], ['Role addresses', s.role], ['Possible typos', s.typos], ['In clean CSV', s.kept]].forEach(function (kv) {
      var dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = kv[0]; dd.textContent = kv[1]; dl.appendChild(dt); dl.appendChild(dd);
    });
    $('src').textContent = r.source.column !== -1 ? 'Read column ' + (r.source.column + 1) + (r.source.header ? ' (header row skipped)' : '') + '.' : 'Read as a plain list.';
    var csv = E.toCsv(r);
    $('out').value = csv;
    $('dl').href = dataUrl(csv);
    $('dlr').href = dataUrl(E.toCsv(r, { report: true }));
    var tb = document.querySelector('#tbl tbody'); tb.textContent = '';
    r.rows.forEach(function (x) {
      if (x.status === 'valid' && !x.role && !x.suggestion) return;
      var tr = document.createElement('tr');
      [x.line, x.input, x.status + (x.role ? ', role' : ''), x.reason || (x.role ? 'role address' : '')].forEach(function (t, i) {
        var td = document.createElement('td'); td.textContent = t;
        if (i === 2) td.className = x.status === 'invalid' ? 'bad' : 'warn';
        tr.appendChild(td);
      });
      tb.appendChild(tr);
    });
  }
  ['in', 'col'].forEach(function (id) { $(id).addEventListener('input', run); });
  ['fix', 'role', 'droptypo'].forEach(function (id) { $(id).addEventListener('change', run); });
  run();
})();
