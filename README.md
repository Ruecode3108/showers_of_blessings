# Showers of Blessings

A small, private web app for writing about the blessings you received through
the year. For each month you can write a blessing, add a short phrase or word
that highlights it, and add pictures. When you release them, your blessings
fall as raindrops in a shower and land in a little garden — and you can turn
the showers into a downloadable video.

**Private by design:** by default everything stays on your device — no
server, no account, no tracking. Blessings autosave in the browser's
on-device storage (IndexedDB, with a text-only mirror in localStorage) as
you type, and the page reopens exactly where you left off. Two optional
backups are there if you want them: a portable backup file you keep, and a
cloud copy in *your own* Google Sheet (see below) — nothing leaves your
device unless you connect one.

## Features

- **Write month by month** — January to December, one drop at a time. Skip a
  month, jump around with the dots, or go back to edit.
- **A word that shines** — add a short phrase or single word per month; it
  appears in script lettering on the falling drop, in the garden viewer, and
  in the video.
- **Pictures** — up to three per month, automatically shrunk so they save
  small. Tap a thumbnail to remove it.
- **The showers** — release all your blessings and watch them fall into the
  garden. Tap any drop afterwards to read, edit, or clear that month.
- **Create a video** — renders the showers onto a canvas and records it
  (about a minute, silent) so you can download it, save it to your device,
  or share it. Your name, if entered, becomes the video title.
- **Share** — share the page link with friends using your device's share
  sheet, or copy the link.
- **Your name** — optional; used in the video title ("Rue's Showers of
  Blessing for 2026").
- **Autosave & resume** — every keystroke saves automatically (the note
  under the writer shows "Saved on this device · time"). Close the page and
  come back and you continue at the same month — no splash, no
  instructions, no starting again.
- **Backup file** — "Back up & continue later" downloads one JSON file with
  everything (words, highlighted phrases, pictures) to
  restore on any device, no setup needed.
- **Optional Google Sheet cloud backup** — connect your own Sheet once
  (free Apps Script, instructions in the app and below) and your words back
  up automatically, like a form's responses. Open the page anywhere with
  the same link/code and pick up where you left off; the newest copy wins.

## How it works

1. Tap **Enter the Clouds**, read the instructions, and tick the box.
2. For each month: write your blessing and/or add a highlighted word and
   pictures, then tap **Release Into The Rain** (the last month says
   **Release The Showers**). Everything autosaves as you type — you can
   close the page at any point and return later to continue from the same
   month. **Back up & continue later** (under the writer) adds an optional
   Google Sheet cloud copy and a downloadable backup file.
3. On the last month, **Release The Showers** starts the finale straight
   away.
4. Watch your blessings fall. Tap any drop in the garden to read or edit it.
5. Use **Replay the showers**, **Create a video**, or **Share with friends**
   from the end screen.

To erase everything on the device, use **Start over** at the bottom (tap
twice to confirm), or clear your browser data.

## Tech

- Plain HTML, CSS, and JavaScript — no build step, no dependencies.
- Self-hosted fonts (Great Vibes, Cormorant Garamond, Jost — all open
  licence, from Google Fonts).
- Saving via IndexedDB (photos included) plus a text-only localStorage
  mirror; photos are resized in the browser before saving. Optional cloud
  backup syncs words to a Google Sheet via an Apps Script Web app — the
  newest saved copy (by timestamp) wins, and local pictures are never
  overwritten by a cloud restore.
- Video export uses Canvas + `MediaRecorder` (best in Chrome or Safari).
- Note: saving needs a normal browser window — in private/incognito mode
  blessings may not persist after closing the page.

## Optional cloud backup (your own Google Sheet)

To keep a copy like a Google Form's responses — so you can continue on
another device or browser — connect a free Google Sheet:

1. Create a Google Sheet and open **Extensions → Apps Script**.
2. Replace the starter code with the script below and save. It creates a
   `showers-backups` tab and stores one row per sync code.
3. **Deploy → New deployment → Web app**: “Execute as: Me”, “Who has
   access: Anyone”, then **Deploy** (approve the permissions for your own
   script) and copy the Web app URL (it ends in `/exec`).
4. In the app, open **Back up & continue later**, paste the URL, set your
   private sync code, and tap **Save connection**. The same link/code can
   also be shared as `?sync=<URL>&code=<CODE>` — opening it connects that
   device automatically.

```js
// Showers of Blessings backup — paste into Apps Script
function sheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName('showers-backups') || ss.insertSheet('showers-backups');
  if (sh.getLastRow() === 0) sh.appendRow(['code', 'updatedAt', 'json']);
  return sh;
}
function doPost(e) {
  var d = JSON.parse(e.postData.contents), sh = sheet_(), rows = sh.getDataRange().getValues();
  var payload = JSON.stringify(d.payload || {});
  for (var r = 1; r < rows.length; r++) {
    if (String(rows[r][0]) === String(d.code)) { sh.getRange(r + 1, 2, 1, 2).setValues([[d.updatedAt, payload]]); return json_({ ok: true }); }
  }
  sh.appendRow([d.code, d.updatedAt, payload]);
  return json_({ ok: true });
}
function doGet(e) {
  var code = (e.parameter || {}).code || '', sh = sheet_(), rows = sh.getDataRange().getValues();
  for (var r = rows.length - 1; r >= 1; r--) {
    if (String(rows[r][0]) === String(code)) return json_({ ok: true, updatedAt: rows[r][1], payload: JSON.parse(rows[r][2] || '{}') });
  }
  return json_({ ok: false });
}
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
```

Notes: the Sheet copy holds your **words** (blessing text, highlighted
phrase, name, month) — deliberately small enough for one
Sheet cell. **Pictures** live in the on-device copy and in the backup
file. Keep the sync code private: anyone with both the Web app URL and the
code can read that backup row. If you ever edit the deployed script, create
a new deployment version (Deploy → Manage deployments → edit) so the URL
keeps working.

## Files

```
index.html    Page structure and dialogs
style.css     All styling, including the self-hosted @font-face rules
script.js     App logic: writer, showers, garden, video export, sharing

fonts/        Self-hosted .woff2 font files
README.md     This file
```

## Run locally

Just open `index.html` in a browser, or serve the folder with any static
server, for example:

```

Serving over HTTP is closer to the hosted experience (saving to IndexedDB
behaves the same), so it's the recommended way to preview changes.

## Deploy

It's a fully static site — upload the folder contents to any static host
(Netlify, GitHub Pages, Cloudflare Pages, Vercel, a shared-hosting folder,
etc.) with `index.html` at the root and the `fonts/` folder alongside it.

- File names are lowercase and paths are relative, so it works on
  case-sensitive (Linux) hosting as-is.
- **HTTPS is recommended** (most hosts provide it free): on-device saving,
  video recording, and sharing work best in a secure context.
- No environment variables, server code, or build command are needed.

## Customising

- **Colours:** the twelve month colours are the `COLORS` array at the top
  of `script.js`.
- **Video length:** `VID.LENGTH` / `VID.EXTRA` near the video section of
  `script.js` control the target video length (default about a minute).

## Notes

- Video creation needs a browser with `MediaRecorder` and canvas capture
  (Chrome, Edge, Safari). Keep the page open while the video renders.
- Clearing browser data permanently erases the copy on that device. If you
  connected a Google Sheet or downloaded a backup file, that copy survives
  and can be restored; otherwise there is no other backup, by design.
- **Start over** erases the on-device copy, the text mirror, and the saved
  cloud connection on that device (a cloud copy already in your Sheet is
  untouched — delete its row, or use a new sync code, to remove it too).
- The app asks you to confirm you've read the instructions before writing;
  this is handled by the checkbox on the intro card.
