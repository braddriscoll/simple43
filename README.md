# simple43

A simple 43 folders app: a tickler file with **31 day folders** and **12 month folders**, built as a
progressive web app using only HTML, CSS and JavaScript. No dependencies and no build step.

## Features

- **Today view.** The app opens on today's day folder. On the 1st of a month it also shows that
  month's folder.
- **Short months.** On the last day of a month with fewer than 31 days, it also shows the day folders
  that month skips (for example, days 29–31 on February 28), so no note is missed.
- **Folders view.** A grid of all 43 folders, showing how many notes each one holds. Tap a folder to
  open it.
- **Notes.** Add a note with Enter (Shift+Enter adds a new line). Tap a note's text to edit it. Clear
  the text to delete it, or use Delete. Use **Move to…** to file it in another folder.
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
  "days":   { "1": [ { "id": "…", "text": "…", "created": 0, "updated": 0 } ], "…": [], "31": [] },
  "months": { "1": [], "…": [], "12": [] }
}
```
