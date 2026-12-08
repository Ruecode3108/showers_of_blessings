# Showers of Blessings

A small, private web app for writing about the blessings you received through
the year. For each month you can write a blessing, add a short phrase or word
that highlights it, and add pictures. When you release them, your blessings
fall as raindrops in a shower and land in a little garden — and you can turn
the showers into a downloadable video.

**Private by design:** everything stays on your device — no server, no
account, no tracking. Blessings autosave in the browser's on-device
storage (IndexedDB, with a text-only mirror in localStorage) as you type,
and the page reopens exactly where you left off.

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

## How it works

1. Tap **Enter the Clouds**, read the instructions, and tick the box.
2. For each month: write your blessing and/or add a highlighted word and
   pictures, then tap **Release Into The Rain** (the last month says
   **Release The Showers**). Everything autosaves as you type — you can
   close the page at any point and return later to continue from the same
   month.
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
  mirror; photos are resized in the browser before saving.
- Video export uses Canvas + `MediaRecorder` (best in Chrome or Safari).
- Note: saving needs a normal browser window — in private/incognito mode
  blessings may not persist after closing the page.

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
- Clearing browser data permanently erases saved blessings and pictures —
  there is no cloud backup, by design.
- **Start over** erases the on-device copy and the text mirror.
- The app asks you to confirm you've read the instructions before writing;
  this is handled by the checkbox on the intro card.
