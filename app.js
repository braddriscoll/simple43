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

  /* ---------- Dates ---------- */

  function pad(n) { return String(n).padStart(2, '0'); }

  // Local calendar dates are stored as 'YYYY-MM-DD' keys.
  function dateKey(d) {
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  function fromKey(key) {
    var p = key.split('-');
    return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
  }

  function today() {
    var now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }

  function addDays(d, n) {
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  }

  function sameDay(a, b) {
    return a.getTime() === b.getTime();
  }

  function daysInMonth(year, monthIndex) {
    return new Date(year, monthIndex + 1, 0).getDate();
  }

  function formatDue(d) {
    var opts = { weekday: 'short', month: 'short', day: 'numeric' };
    if (d.getFullYear() !== today().getFullYear()) opts.year = 'numeric';
    return d.toLocaleDateString(undefined, opts);
  }

  /* ---------- Storage ---------- */

  // Shape: { days: { "1": [note, ...], ... "31": [...] },
  //          months: { "1": [...], ... "12": [...] } }
  // note:  { id, text, created, updated, after, repeat }
  //   after:  'YYYY-MM-DD'. The note is due on its folder's first date on
  //           or after this day (see dueDate).
  //   repeat: when true, Done keeps the note for next month (day folders)
  //           or next year (month folders) instead of removing it.
  //   target: optional 'YYYY-MM-DD'. Set on a note added for a date too far
  //           ahead for a day folder: it waits in that month's folder and
  //           offers to move to its day when the month comes up.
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
          var created = Number(note.created) || 0;
          var after = typeof note.after === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(note.after)
            ? note.after
            // Notes from before due dates existed: due from the day they were made.
            : dateKey(created ? new Date(created) : today());
          return {
            id: typeof note.id === 'string' && note.id ? note.id : makeId(),
            text: note.text,
            created: created,
            updated: Number(note.updated) || 0,
            after: after,
            repeat: note.repeat === true,
            target: typeof note.target === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(note.target)
              ? note.target : null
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

  /* ---------- Folders and due dates ---------- */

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

  function allFolders() {
    var refs = [];
    for (var m = 1; m <= 12; m++) refs.push({ kind: 'months', n: m });
    for (var d = 1; d <= 31; d++) refs.push({ kind: 'days', n: d });
    return refs;
  }

  // The first date on or after note.after that this folder comes up.
  // Day folder n comes up on day n of each month, or on the last day of a
  // month that has no day n. Month folder n comes up on the 1st of month n.
  function dueDate(ref, note) {
    var a = fromKey(note.after);
    var y = a.getFullYear();
    if (ref.kind === 'days') {
      var m = a.getMonth();
      var thisMonth = new Date(y, m, Math.min(ref.n, daysInMonth(y, m)));
      if (thisMonth >= a) return thisMonth;
      return new Date(y, m + 1, Math.min(ref.n, daysInMonth(y, m + 1)));
    }
    var first = new Date(y, ref.n - 1, 1);
    return first >= a ? first : new Date(y + 1, ref.n - 1, 1);
  }

  function findNote(ref, id) {
    return folderNotes(ref).find(function (n) { return n.id === id; });
  }

  function addNote(ref, text, after, target) {
    var now = Date.now();
    folderNotes(ref).push({
      id: makeId(), text: text, created: now, updated: now,
      after: dateKey(after || today()), repeat: false,
      target: target ? dateKey(target) : null
    });
    save();
  }

  // Where a note for date `d` belongs. Dates before the same day next month
  // go in their day folder, due that day. Later dates go in their month's
  // folder, which comes up on the 1st, and remember the exact date.
  function filingFor(d) {
    var t = today();
    var y = t.getFullYear(), m = t.getMonth() + 1;
    var limit = new Date(y, m, Math.min(t.getDate(), daysInMonth(y, m)));
    if (d < limit) {
      return { ref: { kind: 'days', n: d.getDate() }, after: d, target: null };
    }
    return {
      ref: { kind: 'months', n: d.getMonth() + 1 },
      after: new Date(d.getFullYear(), d.getMonth(), 1),
      target: d
    };
  }

  function updateNote(ref, id, text) {
    var note = findNote(ref, id);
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

  // Files a note in another folder, due when that folder next comes up
  // on or after `after` (default today).
  function moveNote(from, to, id, after) {
    var note = removeNote(from, id);
    if (!note) return null;
    note.after = dateKey(after || today());
    note.target = null;
    note.updated = Date.now();
    folderNotes(to).push(note);
    save();
    return note;
  }

  // Notes due on or before a date, across every folder, oldest first.
  function notesDue(test) {
    var items = [];
    allFolders().forEach(function (ref) {
      folderNotes(ref).forEach(function (note) {
        var due = dueDate(ref, note);
        if (test(due)) items.push({ ref: ref, note: note, due: due });
      });
    });
    return items.sort(function (a, b) { return a.due - b.due; });
  }

  /* ---------- Undo toast ---------- */

  var toast = document.createElement('div');
  toast.className = 'toast';
  toast.setAttribute('role', 'status');
  toast.hidden = true;
  document.body.appendChild(toast);
  var toastTimer = null;

  // Shows a message with an Undo button that puts back `snapshot`
  // (the saved data from just before the change).
  function showToast(message, snapshot) {
    clearTimeout(toastTimer);
    toast.replaceChildren();
    var text = document.createElement('span');
    text.textContent = message;
    toast.appendChild(text);
    if (snapshot) {
      var undo = document.createElement('button');
      undo.type = 'button';
      undo.textContent = 'Undo';
      undo.addEventListener('click', function () {
        data = normalize(JSON.parse(snapshot));
        save();
        route();
        hideToast();
      });
      toast.appendChild(undo);
    }
    toast.hidden = false;
    toastTimer = setTimeout(hideToast, 6000);
  }

  function hideToast() {
    clearTimeout(toastTimer);
    toast.hidden = true;
  }

  function snapshot() {
    return JSON.stringify(data);
  }

  /* ---------- Note actions ---------- */

  function markDone(ref, note) {
    var before = snapshot();
    if (note.repeat) {
      // Done for this time: due again when the folder next comes up.
      note.after = dateKey(addDays(today(), 1));
      note.updated = Date.now();
      save();
      showToast('Done. Next: ' + formatDue(dueDate(ref, note)), before);
    } else {
      removeNote(ref, note.id);
      showToast('Done', before);
    }
    route();
  }

  // Re-files a note so it comes up on `target` (a date after today).
  function snoozeTo(ref, note, target) {
    var before = snapshot();
    moveNote(ref, { kind: 'days', n: target.getDate() }, note.id, target);
    showToast('Moved to ' + formatDue(target), before);
    route();
  }

  function snoozeTarget(kind) {
    var t = today();
    if (kind === 'month') {
      var y = t.getFullYear(), m = t.getMonth() + 1;
      return new Date(y, m, Math.min(t.getDate(), daysInMonth(y, m)));
    }
    return addDays(t, Number(kind));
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

  // mode: 'today' (due today), 'missed' (overdue) or 'folder' (folder view).
  function renderNote(ref, note, mode) {
    var li = noteTemplate.content.firstElementChild.cloneNode(true);
    var meta = li.querySelector('.note-meta');
    var textEl = li.querySelector('.note-text');
    var primary = li.querySelector('.primary-actions');
    var more = li.querySelector('.more-actions');
    var moreBtn = li.querySelector('.more');
    var repeatBox = li.querySelector('.repeat input');
    var select = li.querySelector('select');
    var del = li.querySelector('.delete');
    var due = dueDate(ref, note);
    var t = today();
    var isDue = due <= t;
    var period = ref.kind === 'days' ? 'monthly' : 'yearly';

    // Meta line: where the note is from and when it is due.
    var parts = [];
    if (mode === 'missed') parts.push(folderLabel(ref) + ' · was due ' + formatDue(due));
    if (mode === 'folder') {
      parts.push(sameDay(due, t) ? 'Due today'
        : due < t ? 'Overdue · was due ' + formatDue(due)
        : 'Due ' + formatDue(due));
    }
    if (note.target) parts.push('For ' + formatDue(fromKey(note.target)));
    if (note.repeat) parts.push('Repeats ' + period);
    meta.textContent = parts.join(' · ');
    meta.hidden = !parts.length;
    if (mode === 'missed' || (mode === 'folder' && due < t)) meta.classList.add('overdue');

    textEl.textContent = note.text;

    // Editing. Clearing a note's text deletes it (with Undo).
    var beforeEdit = null;
    textEl.addEventListener('focus', function () { beforeEdit = snapshot(); });
    textEl.addEventListener('input', function () {
      updateNote(ref, note.id, textEl.innerText);
    });
    textEl.addEventListener('blur', function () {
      if (!textEl.innerText.trim()) {
        removeNote(ref, note.id);
        showToast('Note deleted', beforeEdit);
        route();
      }
    });

    // Primary actions appear for notes that are due: Done, and for
    // one-off notes, quick snoozes.
    if (isDue) {
      var doneBtn = li.querySelector('.done');
      doneBtn.addEventListener('click', function () { markDone(ref, note); });
      // A note waiting in a month folder for a set date: one tap files it
      // in that day's folder, in place of the snooze buttons.
      if (note.target) {
        var target = fromKey(note.target);
        var fileBtn = document.createElement('button');
        fileBtn.type = 'button';
        fileBtn.className = 'file-for';
        fileBtn.textContent = 'Move to ' + target.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
        fileBtn.addEventListener('click', function () {
          var before = snapshot();
          moveNote(ref, { kind: 'days', n: target.getDate() }, note.id, target);
          showToast('Moved to Day ' + target.getDate() + ', due ' + formatDue(target), before);
          route();
        });
        doneBtn.after(fileBtn);
      }
      li.querySelectorAll('[data-snooze]').forEach(function (btn) {
        if (note.repeat || note.target) {
          btn.remove();
          return;
        }
        btn.addEventListener('click', function () {
          snoozeTo(ref, note, snoozeTarget(btn.dataset.snooze));
        });
      });
    } else {
      primary.remove();
    }

    // Secondary actions: always shown in folder view, behind "More" elsewhere.
    if (mode === 'folder' || !isDue) {
      if (moreBtn) moreBtn.remove();
      more.hidden = false;
    } else {
      li.classList.add('has-more');
      moreBtn.addEventListener('click', function () {
        more.hidden = !more.hidden;
        moreBtn.setAttribute('aria-expanded', String(!more.hidden));
      });
    }

    li.querySelector('.repeat span').textContent = 'Repeat ' + period;
    repeatBox.checked = note.repeat;
    repeatBox.addEventListener('change', function () {
      var current = findNote(ref, note.id);
      if (!current) return;
      current.repeat = repeatBox.checked;
      current.updated = Date.now();
      save();
      route();
    });

    buildMoveSelect(select, ref);
    select.addEventListener('change', function () {
      var parts = select.value.split(':');
      var to = { kind: parts[0], n: Number(parts[1]) };
      var before = snapshot();
      var moved = moveNote(ref, to, note.id);
      if (moved) showToast('Moved to ' + folderLabel(to) + ', due ' + formatDue(dueDate(to, moved)), before);
      route();
    });

    del.addEventListener('click', function () {
      var before = snapshot();
      removeNote(ref, note.id);
      showToast('Note deleted', before);
      route();
    });

    return li;
  }

  // A folder card. `notes` is the list to show (defaults to every note in
  // the folder); `mode` is passed to renderNote.
  function renderFolder(ref, title, notes, mode, emptyText) {
    var section = folderTemplate.content.firstElementChild.cloneNode(true);
    var list = section.querySelector('.notes');
    var form = section.querySelector('.add-note');
    var textarea = form.querySelector('textarea');
    var formId = 'new-' + ref.kind + '-' + ref.n;

    section.querySelector('.folder-title').textContent = title || folderLabel(ref);
    section.querySelector('.folder-count').textContent =
      notes.length === 1 ? '1 note' : notes.length + ' notes';
    list.dataset.empty = emptyText || 'No notes in this folder.';

    textarea.id = formId;
    form.querySelector('label').htmlFor = formId;

    notes.forEach(function (note) {
      list.appendChild(renderNote(ref, note, mode));
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var text = textarea.value.trim();
      if (!text) return;
      addNote(ref, text);
      route({ focus: formId });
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

  function renderMissed(items) {
    var section = document.createElement('section');
    section.className = 'folder missed';
    var header = document.createElement('header');
    header.className = 'folder-header';
    var h = document.createElement('h2');
    h.className = 'folder-title';
    h.textContent = 'Missed';
    var count = document.createElement('span');
    count.className = 'folder-count';
    count.textContent = items.length === 1 ? '1 note' : items.length + ' notes';
    header.appendChild(h);
    header.appendChild(count);
    section.appendChild(header);

    var list = document.createElement('ul');
    list.className = 'notes';
    items.forEach(function (item) {
      list.appendChild(renderNote(item.ref, item.note, 'missed'));
    });
    section.appendChild(list);
    return section;
  }

  // "Add for a date": pick a date and the note is filed in the right folder.
  function renderScheduler() {
    var section = document.createElement('section');
    section.className = 'folder schedule';
    section.innerHTML =
      '<header class="folder-header"><h2 class="folder-title">Add for a date</h2></header>' +
      '<form class="schedule-form">' +
      '  <label class="visually-hidden" for="schedule-text">Note</label>' +
      '  <textarea id="schedule-text" name="text" rows="2" placeholder="Add a note for another day\u2026"></textarea>' +
      '  <div class="schedule-row">' +
      '    <label for="schedule-date">Date</label>' +
      '    <input type="date" id="schedule-date" name="date" required>' +
      '    <button type="submit" class="primary">Add</button>' +
      '  </div>' +
      '  <p class="hint schedule-hint" aria-live="polite"></p>' +
      '</form>';

    var form = section.querySelector('form');
    var textarea = section.querySelector('textarea');
    var dateInput = section.querySelector('input[type=date]');
    var hint = section.querySelector('.schedule-hint');
    var t = today();
    dateInput.min = dateKey(t);
    dateInput.value = dateKey(addDays(t, 1));

    function describe(d) {
      var f = filingFor(d);
      if (f.ref.kind === 'days') {
        return sameDay(d, t)
          ? 'Goes in today\u2019s folder.'
          : 'Goes in Day ' + d.getDate() + ', due ' + formatDue(d) + '.';
      }
      return 'Goes in the ' + MONTHS[d.getMonth()] + ' folder, which comes up ' +
        formatDue(f.after) + '. It will remind you it\u2019s for ' + formatDue(d) + '.';
    }

    function selectedDate() {
      return /^\d{4}-\d{2}-\d{2}$/.test(dateInput.value) ? fromKey(dateInput.value) : null;
    }

    function updateHint() {
      var d = selectedDate();
      hint.textContent = d && d >= t ? describe(d) : 'Pick today or a later date.';
    }
    dateInput.addEventListener('input', updateHint);
    dateInput.addEventListener('change', updateHint);
    updateHint();

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var text = textarea.value.trim();
      var d = selectedDate();
      if (!text) { textarea.focus(); return; }
      if (!d || d < t) { dateInput.focus(); return; }
      var f = filingFor(d);
      var before = snapshot();
      addNote(f.ref, text, f.after, f.target);
      showToast(sameDay(d, t) ? 'Added to today'
        : f.ref.kind === 'days'
        ? 'Added to Day ' + d.getDate() + ' for ' + formatDue(d)
        : 'Added to ' + MONTHS[d.getMonth()] + ' for ' + formatDue(d), before);
      route();
    });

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

  // The folders that come up today, with their titles for the Today view.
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
    var t = today();
    var frag = document.createDocumentFragment();

    frag.appendChild(heading(
      t.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }),
      'Today'
    ));

    var prompt = renderBadgePrompt();
    if (prompt) frag.appendChild(prompt);

    // Notes whose day passed without being dealt with.
    var missed = notesDue(function (due) { return due < t; });
    if (missed.length) frag.appendChild(renderMissed(missed));

    todayFolders(t).forEach(function (f) {
      var dueToday = folderNotes(f.ref).filter(function (note) {
        return sameDay(dueDate(f.ref, note), t);
      });
      frag.appendChild(renderFolder(f.ref, f.title, dueToday, 'today', 'Nothing due today.'));
    });

    frag.appendChild(renderScheduler());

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
    // Soonest due first.
    var notes = folderNotes(ref).slice().sort(function (a, b) {
      return dueDate(ref, a) - dueDate(ref, b);
    });
    frag.appendChild(renderFolder(ref, null, notes, 'folder'));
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

  // Notes due today plus any missed ones.
  function todayNoteCount() {
    var t = today();
    return notesDue(function (due) { return due <= t; }).length;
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

  /* ---------- Fixed header ---------- */

  var header = document.querySelector('.app-header');

  // Reserve room under the header for its actual height.
  function syncHeaderHeight() {
    document.documentElement.style.setProperty('--header-h', header.offsetHeight + 'px');
  }
  syncHeaderHeight();
  if ('ResizeObserver' in window) new ResizeObserver(syncHeaderHeight).observe(header);
  else window.addEventListener('resize', syncHeaderHeight);

  // When the iPhone keyboard is open, iOS slides the page up, taking fixed
  // elements with it. Keep the header pinned to the visible part of the screen.
  if (window.visualViewport) {
    var vv = window.visualViewport;
    var pinHeader = function () {
      var offset = Math.abs(vv.scale - 1) < 0.01 ? Math.max(0, vv.offsetTop) : 0;
      header.style.transform = offset ? 'translateY(' + offset + 'px)' : '';
    };
    vv.addEventListener('resize', pinHeader);
    vv.addEventListener('scroll', pinHeader);
  }

  /* ---------- Service worker ---------- */

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function (err) {
        console.warn('Service worker registration failed', err);
      });
    });
  }
})();
