/* Simple 43 — a 43 folders tickler file.
 * 31 day folders + 12 month folders, stored in localStorage.
 * No dependencies.
 */
(function () {
  'use strict';

  var STORAGE_KEY = 'simple43.v1';
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'];

  var view = document.getElementById('view');
  var folderTemplate = document.getElementById('folder-template');
  var noteTemplate = document.getElementById('note-template');

  /* ---------- Storage ---------- */

  // Shape: { days: { "1": [note, ...], ... "31": [...] },
  //          months: { "1": [...], ... "12": [...] } }
  // note:  { id, text, created, updated }
  function emptyData() {
    var data = { days: {}, months: {} };
    for (var d = 1; d <= 31; d++) data.days[d] = [];
    for (var m = 1; m <= 12; m++) data.months[m] = [];
    return data;
  }

  // Builds clean data from anything that looks like saved notes, keeping
  // only well-formed notes. Used for localStorage and for imported backups.
  function normalize(saved) {
    var data = emptyData();
    if (!saved || typeof saved !== 'object') return data;
    ['days', 'months'].forEach(function (kind) {
      var src = saved[kind] || {};
      Object.keys(data[kind]).forEach(function (n) {
        if (!Array.isArray(src[n])) return;
        data[kind][n] = src[n].filter(function (note) {
          return note && typeof note.text === 'string';
        }).map(function (note) {
          return {
            id: typeof note.id === 'string' && note.id ? note.id : makeId(),
            text: note.text,
            created: Number(note.created) || 0,
            updated: Number(note.updated) || 0
          };
        });
      });
    });
    return data;
  }

  function load() {
    try {
      return normalize(JSON.parse(localStorage.getItem(STORAGE_KEY)));
    } catch (e) {
      console.warn('Could not read saved notes', e);
      return emptyData();
    }
  }

  function countNotes(d) {
    var total = 0;
    ['days', 'months'].forEach(function (kind) {
      Object.keys(d[kind]).forEach(function (n) { total += d[kind][n].length; });
    });
    return total;
  }

  var data = load();

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (e) {
      alert('Could not save notes: ' + e.message);
    }
    updateBadge();
  }

  function makeId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  /* ---------- Folder helpers ---------- */

  // A folder reference is { kind: 'days' | 'months', n: Number }.
  function folderNotes(ref) {
    return data[ref.kind][ref.n];
  }

  function folderLabel(ref) {
    return ref.kind === 'days' ? 'Day ' + ref.n : MONTHS[ref.n - 1];
  }

  function folderHref(ref) {
    return '#/' + (ref.kind === 'days' ? 'day' : 'month') + '/' + ref.n;
  }

  function daysInMonth(year, monthIndex) {
    return new Date(year, monthIndex + 1, 0).getDate();
  }

  function addNote(ref, text) {
    var now = Date.now();
    folderNotes(ref).push({ id: makeId(), text: text, created: now, updated: now });
    save();
  }

  function updateNote(ref, id, text) {
    var note = folderNotes(ref).find(function (n) { return n.id === id; });
    if (!note) return;
    note.text = text;
    note.updated = Date.now();
    save();
  }

  function removeNote(ref, id) {
    var notes = folderNotes(ref);
    var i = notes.findIndex(function (n) { return n.id === id; });
    if (i === -1) return null;
    var removed = notes.splice(i, 1)[0];
    save();
    return removed;
  }

  function moveNote(from, to, id) {
    var note = removeNote(from, id);
    if (!note) return;
    note.updated = Date.now();
    folderNotes(to).push(note);
    save();
  }

  /* ---------- Rendering ---------- */

  function buildMoveSelect(select, current) {
    var placeholder = new Option('Move to…', '');
    placeholder.disabled = true;
    placeholder.selected = true;
    select.add(placeholder);

    var days = document.createElement('optgroup');
    days.label = 'Days';
    for (var d = 1; d <= 31; d++) {
      var dayOpt = new Option('Day ' + d, 'days:' + d);
      if (current.kind === 'days' && current.n === d) dayOpt.disabled = true;
      days.appendChild(dayOpt);
    }
    var months = document.createElement('optgroup');
    months.label = 'Months';
    for (var m = 1; m <= 12; m++) {
      var monthOpt = new Option(MONTHS[m - 1], 'months:' + m);
      if (current.kind === 'months' && current.n === m) monthOpt.disabled = true;
      months.appendChild(monthOpt);
    }
    select.appendChild(days);
    select.appendChild(months);
  }

  function renderNote(ref, note, rerender) {
    var li = noteTemplate.content.firstElementChild.cloneNode(true);
    var textEl = li.querySelector('.note-text');
    var select = li.querySelector('select');
    var del = li.querySelector('.delete');

    textEl.textContent = note.text;

    textEl.addEventListener('input', function () {
      updateNote(ref, note.id, textEl.innerText);
    });
    textEl.addEventListener('blur', function () {
      // Clearing a note's text deletes it.
      if (!textEl.innerText.trim()) {
        removeNote(ref, note.id);
        rerender();
      }
    });

    buildMoveSelect(select, ref);
    select.addEventListener('change', function () {
      var parts = select.value.split(':');
      moveNote(ref, { kind: parts[0], n: Number(parts[1]) }, note.id);
      rerender();
    });

    del.addEventListener('click', function () {
      if (confirm('Delete this note?')) {
        removeNote(ref, note.id);
        rerender();
      }
    });

    return li;
  }

  function renderFolder(ref, title, rerender) {
    var section = folderTemplate.content.firstElementChild.cloneNode(true);
    var notes = folderNotes(ref);
    var list = section.querySelector('.notes');
    var form = section.querySelector('.add-note');
    var textarea = form.querySelector('textarea');
    var formId = 'new-' + ref.kind + '-' + ref.n;

    section.querySelector('.folder-title').textContent = title || folderLabel(ref);
    section.querySelector('.folder-count').textContent =
      notes.length === 1 ? '1 note' : notes.length + ' notes';

    textarea.id = formId;
    form.querySelector('label').htmlFor = formId;

    notes.forEach(function (note) {
      list.appendChild(renderNote(ref, note, rerender));
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var text = textarea.value.trim();
      if (!text) return;
      addNote(ref, text);
      rerender({ focus: formId });
    });

    // Enter adds the note; Shift+Enter inserts a new line.
    textarea.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        form.requestSubmit();
      }
    });

    return section;
  }

  function heading(text, sub) {
    var h = document.createElement('h2');
    h.className = 'date-heading';
    h.textContent = text;
    if (sub) {
      var small = document.createElement('small');
      small.textContent = sub;
      h.prepend(small);
    }
    return h;
  }

  function rerenderToday(opts) {
    show(renderToday, opts);
  }

  // The folders that are "due" today, with their titles for the Today view.
  function todayFolders(now) {
    var day = now.getDate();
    var month = now.getMonth() + 1;
    var lastDay = daysInMonth(now.getFullYear(), now.getMonth());
    var folders = [];

    // On the first of the month, open that month's folder too.
    if (day === 1) {
      folders.push({ ref: { kind: 'months', n: month }, title: MONTHS[month - 1] + ' (month folder)' });
    }

    folders.push({ ref: { kind: 'days', n: day }, title: 'Day ' + day });

    // On the last day of a short month, also show the day folders
    // this month never reaches (e.g. 29–31 in February) so nothing is missed.
    if (day === lastDay) {
      for (var d = lastDay + 1; d <= 31; d++) {
        folders.push({ ref: { kind: 'days', n: d }, title: 'Day ' + d + ' (no such day this month)' });
      }
    }

    return folders;
  }

  function renderToday() {
    var now = new Date();
    var frag = document.createDocumentFragment();

    frag.appendChild(heading(
      now.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }),
      'Today'
    ));

    var prompt = renderBadgePrompt();
    if (prompt) frag.appendChild(prompt);

    todayFolders(now).forEach(function (f) {
      frag.appendChild(renderFolder(f.ref, f.title, rerenderToday));
    });

    return frag;
  }

  function gridLink(ref, label, isCurrent) {
    var a = document.createElement('a');
    a.href = folderHref(ref);
    a.textContent = label;
    if (isCurrent) a.className = 'current';
    var count = folderNotes(ref).length;
    a.setAttribute('aria-label', folderLabel(ref) + ', ' + count + (count === 1 ? ' note' : ' notes'));
    if (count) {
      var badge = document.createElement('span');
      badge.className = 'badge';
      badge.textContent = count;
      badge.setAttribute('aria-hidden', 'true');
      a.appendChild(badge);
    }
    return a;
  }

  function renderFolders() {
    var now = new Date();
    var frag = document.createDocumentFragment();

    var daySection = document.createElement('section');
    daySection.className = 'grid-section';
    daySection.innerHTML = '<h2>Days</h2>';
    var dayGrid = document.createElement('div');
    dayGrid.className = 'grid days';
    for (var d = 1; d <= 31; d++) {
      dayGrid.appendChild(gridLink({ kind: 'days', n: d }, String(d), d === now.getDate()));
    }
    daySection.appendChild(dayGrid);

    var monthSection = document.createElement('section');
    monthSection.className = 'grid-section';
    monthSection.innerHTML = '<h2>Months</h2>';
    var monthGrid = document.createElement('div');
    monthGrid.className = 'grid months';
    for (var m = 1; m <= 12; m++) {
      monthGrid.appendChild(gridLink({ kind: 'months', n: m },
        MONTHS[m - 1].slice(0, 3), m === now.getMonth() + 1));
    }
    monthSection.appendChild(monthGrid);

    frag.appendChild(daySection);
    frag.appendChild(monthSection);
    frag.appendChild(renderBackup());
    return frag;
  }

  function renderSingleFolder(ref) {
    var frag = document.createDocumentFragment();
    var back = document.createElement('a');
    back.href = '#/folders';
    back.className = 'back';
    back.textContent = '‹ All folders';
    frag.appendChild(back);
    frag.appendChild(renderFolder(ref, null, function (opts) {
      show(function () { return renderSingleFolder(ref); }, opts);
    }));
    return frag;
  }

  /* ---------- Backup and restore ---------- */

  var LAST_BACKUP_KEY = 'simple43.lastBackup';
  var BACKUP_FORMAT = 'simple43-backup';

  function formatDate(ms) {
    return new Date(ms).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
  }

  function backupFile() {
    var now = new Date();
    var stamp = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') +
      '-' + String(now.getDate()).padStart(2, '0');
    var json = JSON.stringify({
      format: BACKUP_FORMAT,
      version: 1,
      exported: now.toISOString(),
      data: data
    }, null, 2);
    return new File([json], 'simple43-backup-' + stamp + '.json', { type: 'application/json' });
  }

  function downloadFile(file) {
    var url = URL.createObjectURL(file);
    var a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function exportBackup() {
    var file = backupFile();
    var done = function () {
      localStorage.setItem(LAST_BACKUP_KEY, String(Date.now()));
      route();
    };
    // On phones, the share sheet is the reliable way to save a file
    // (e.g. "Save to Files" on iPhone). Elsewhere, download it.
    var touch = window.matchMedia('(pointer: coarse)').matches;
    if (touch && navigator.canShare && navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file], title: 'Simple 43 backup' }).then(done, function (err) {
        if (err && err.name !== 'AbortError') {
          downloadFile(file);
          done();
        }
      });
    } else {
      downloadFile(file);
      done();
    }
  }

  function importBackup(file) {
    var reader = new FileReader();
    reader.onload = function () {
      var parsed;
      try {
        parsed = JSON.parse(reader.result);
      } catch (e) {
        alert('That file isn\u2019t a Simple 43 backup.');
        return;
      }
      // Accept a backup file, or a bare copy of the saved data.
      var raw = parsed && parsed.format === BACKUP_FORMAT ? parsed.data : parsed;
      if (!raw || typeof raw !== 'object' || (!raw.days && !raw.months)) {
        alert('That file isn\u2019t a Simple 43 backup.');
        return;
      }
      var incoming = normalize(raw);
      var count = countNotes(incoming);
      var when = parsed.exported ? ' from ' + formatDate(Date.parse(parsed.exported)) : '';
      var current = countNotes(data);
      var message = 'Restore ' + count + (count === 1 ? ' note' : ' notes') + when + '?' +
        (current ? '\n\nThis replaces the ' + current + (current === 1 ? ' note' : ' notes') +
          ' in the app now.' : '');
      if (!confirm(message)) return;
      data = incoming;
      save();
      route();
      alert('Backup restored.');
    };
    reader.onerror = function () {
      alert('Could not read that file.');
    };
    reader.readAsText(file);
  }

  function renderBackup() {
    var section = document.createElement('section');
    section.className = 'grid-section backup';

    var h = document.createElement('h2');
    h.textContent = 'Backup';
    section.appendChild(h);

    var card = document.createElement('div');
    card.className = 'backup-card';

    var status = document.createElement('p');
    var last = Number(localStorage.getItem(LAST_BACKUP_KEY));
    var total = countNotes(data);
    status.textContent = total + (total === 1 ? ' note' : ' notes') + ' saved on this device. ' +
      (last ? 'Last backup: ' + formatDate(last) + '.' : 'Not backed up yet.');
    card.appendChild(status);

    var hint = document.createElement('p');
    hint.className = 'hint';
    hint.textContent = 'Notes live only in this app. Save a backup to Files or iCloud Drive now and then, ' +
      'so you can restore them on a new phone or after deleting the app.';
    card.appendChild(hint);

    var actions = document.createElement('div');
    actions.className = 'backup-actions';

    var exportBtn = document.createElement('button');
    exportBtn.type = 'button';
    exportBtn.className = 'primary';
    exportBtn.textContent = 'Save backup';
    exportBtn.addEventListener('click', exportBackup);

    var input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json,.json';
    input.hidden = true;
    input.addEventListener('change', function () {
      if (input.files && input.files[0]) importBackup(input.files[0]);
      input.value = '';
    });

    var importBtn = document.createElement('button');
    importBtn.type = 'button';
    importBtn.textContent = 'Restore from backup';
    importBtn.addEventListener('click', function () { input.click(); });

    actions.appendChild(importBtn);
    actions.appendChild(exportBtn);
    card.appendChild(actions);
    card.appendChild(input);
    section.appendChild(card);
    return section;
  }

  // Ask the browser not to clear the app's storage when space runs low.
  if (navigator.storage && navigator.storage.persist) {
    navigator.storage.persisted().then(function (persisted) {
      if (!persisted) return navigator.storage.persist();
    }).catch(function () { /* not supported */ });
  }

  /* ---------- App icon badge ---------- */

  // Shows today's note count on the home-screen icon. The badge only
  // changes while the app is running, so it can be stale until the app is
  // next opened. On iOS, badges also need notification permission.
  var BADGE_PROMPT_KEY = 'simple43.badgePromptDismissed';

  function todayNoteCount() {
    return todayFolders(new Date()).reduce(function (sum, f) {
      return sum + folderNotes(f.ref).length;
    }, 0);
  }

  function updateBadge() {
    if (!('setAppBadge' in navigator)) return;
    var count = todayNoteCount();
    var result = count ? navigator.setAppBadge(count) : navigator.clearAppBadge();
    if (result && result.catch) result.catch(function () { /* not allowed yet */ });
  }

  function isInstalled() {
    return window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  }

  function badgeNeedsPermission() {
    return 'setAppBadge' in navigator &&
      'Notification' in window &&
      Notification.permission === 'default' &&
      isInstalled() &&
      localStorage.getItem(BADGE_PROMPT_KEY) !== '1';
  }

  function renderBadgePrompt() {
    if (!badgeNeedsPermission()) return null;
    var box = document.createElement('div');
    box.className = 'badge-prompt';

    var text = document.createElement('p');
    text.textContent = 'Show the number of today\u2019s notes on the app icon?';

    var actions = document.createElement('div');
    actions.className = 'badge-prompt-actions';

    var later = document.createElement('button');
    later.type = 'button';
    later.textContent = 'Not now';
    later.addEventListener('click', function () {
      localStorage.setItem(BADGE_PROMPT_KEY, '1');
      box.remove();
    });

    var allow = document.createElement('button');
    allow.type = 'button';
    allow.className = 'primary';
    allow.textContent = 'Turn on';
    allow.addEventListener('click', function () {
      Notification.requestPermission().then(function () {
        box.remove();
        updateBadge();
      });
    });

    actions.appendChild(later);
    actions.appendChild(allow);
    box.appendChild(text);
    box.appendChild(actions);
    return box;
  }

  /* ---------- Router ---------- */

  function parseRoute() {
    var hash = location.hash.replace(/^#\/?/, '');
    var parts = hash.split('/');
    var n = Number(parts[1]);
    if (parts[0] === 'folders') return { name: 'folders' };
    if (parts[0] === 'day' && n >= 1 && n <= 31) return { name: 'folder', ref: { kind: 'days', n: n } };
    if (parts[0] === 'month' && n >= 1 && n <= 12) return { name: 'folder', ref: { kind: 'months', n: n } };
    return { name: 'today' };
  }

  function show(build, opts) {
    var scrollY = window.scrollY;
    view.replaceChildren(build());
    if (opts && opts.focus) {
      var el = document.getElementById(opts.focus);
      if (el) el.focus();
      window.scrollTo(0, scrollY);
    }
  }

  function route(opts) {
    var r = parseRoute();
    var active = r.name === 'today' ? 'today' : 'folders';
    document.querySelectorAll('[data-nav]').forEach(function (a) {
      if (a.dataset.nav === active) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });

    if (r.name === 'today') {
      show(renderToday, opts);
    } else if (r.name === 'folders') {
      show(renderFolders, opts);
    } else {
      show(function () { return renderSingleFolder(r.ref); }, opts);
    }
    updateBadge();
  }

  window.addEventListener('hashchange', function () {
    route();
    view.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  });

  // The day may have changed while the app sat in the background.
  var lastRenderedDate = new Date().toDateString();
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState !== 'visible') {
      updateBadge();
      return;
    }
    var today = new Date().toDateString();
    if (today !== lastRenderedDate) {
      lastRenderedDate = today;
      route();
    }
  });

  // Keep multiple open tabs in sync.
  window.addEventListener('storage', function (e) {
    if (e.key === STORAGE_KEY) {
      data = load();
      route();
    }
  });

  route();

  /* ---------- Service worker ---------- */

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function (err) {
        console.warn('Service worker registration failed', err);
      });
    });
  }
})();
