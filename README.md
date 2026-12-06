# simple43

A simple 43 folders app: a tickler file with **31 day folders** and **12 month folders**, built as a
progressive web app using only HTML, CSS and JavaScript. No dependencies and no build step.

## Features

- **Today view.** The app opens on the notes due today: today's day folder, plus that month's folder
  on the 1st.
- **Short months.** On the last day of a month with fewer than 31 days, it also shows the day folders
  that month skips (for example, days 29–31 on February 28), so no note is missed.
- **Due dates.** Each note is due the next time its folder comes up after it was filed. A note added
  to Day 3 on the 10th is due on the 3rd of next month; a note in the March folder is due on March 1.
  Folder views show each note's due date.
- **Add for a date.** At the bottom of the Today view, type a note, pick a date and tap **Add**. Dates
  before the same day next month go in that day's folder, due that day. Later dates go in that
  month's folder, which comes up on the 1st; the note remembers its date and offers a one-tap
  **Move to (date)** button that files it in the right day folder.
- **Missed notes.** Notes whose due date passed without being dealt with appear in a **Missed** card at
  the top of the Today view until you handle them.
- **Done and snooze.** Due notes have **Done**, **Tomorrow**, **+1 week** and **+1 month** buttons.
  Done removes a note; the snooze buttons re-file it in the right day folder.
- **Repeating notes.** Tick **Repeat monthly** (or **Repeat yearly** for month folders), under the ⋯
  button, for notes like "pay rent". Done then keeps the note for next time instead of removing it.
- **Undo.** Done, snooze, move and delete all show a brief **Undo** button.
- **Folders view.** A grid of all 43 folders, showing how many notes each one holds. Tap a folder to
  open it.
- **Notes.** Add a note with Enter (Shift+Enter adds a new line). Tap a note's text to edit it. Clear
  the text to delete it. Use **Move to…** to file it in another folder.
- **App icon badge.** The home-screen icon shows how many notes are due today. The badge only
  updates while the app is open, so it can show yesterday's count until you next open the app. On
  iPhone, the installed app asks once to allow notifications, which iOS needs before it shows
  badges.
- **Backup and restore.** In the Folders view, **Save backup** saves all notes as a `.json` file (on
  iPhone, through the share sheet: choose **Save to Files**). **Restore from backup** loads a backup
  file and replaces the notes in the app, after asking first. The app also asks the browser to keep
  its storage from being cleared automatically.
- **Storage.** Notes are kept in the browser's `localStorage` under the key `simple43.v1`, so they
  stay on the device.
- **Offline and installable.** A service worker caches the app, and the web manifest lets you add it
  to your home screen.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Page layout and templates |
| `styles.css` | Styles, with light and dark themes |
| `app.js` | Storage, rendering and hash routing (`#/today`, `#/folders`, `#/day/N`, `#/month/N`) |
| `sw.js` | Service worker that caches the app shell for offline use |
| `manifest.webmanifest` | PWA manifest |
| `icons/` | App icons |
| `splash/` | Plain iPhone launch screens in the app's light and dark background colours |

## Running locally

Service workers need `http://localhost` or HTTPS, so serve the folder rather than opening the file
directly:

```sh
python3 -m http.server 8000
# then open http://localhost:8000
```

To install it on a phone, host the folder on any static HTTPS host, such as GitHub Pages, open it in
the phone's browser and choose **Add to Home Screen**.

## Updating

When you change any cached file, bump `CACHE_VERSION` in `sw.js` so installed copies pick up the
new version.

## Data format

```json
{
  "days":   { "1": [ { "id": "…", "text": "…", "created": 0, "updated": 0,
                       "after": "2026-12-05", "repeat": false, "target": null } ], "…": [], "31": [] },
  "months": { "1": [], "…": [], "12": [] }
}
```

A note is due on the first date on or after `after` that its folder comes up. Notes saved before
due dates existed get `after` set to the day they were created. `target` is the exact date of a note
added for a date that was filed in a month folder.
