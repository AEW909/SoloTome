# Solo Tome

[Open Solo Tome](https://solo-tome.vercel.app) and create an email and password account. Import a PDF on one device, wait for **Synced**, then use the same login elsewhere. Use **Refresh** to check for updates immediately. When a second device has saved a newer library, choosing a version replaces the entire library. There is no automatic merge.

## Reading on a tablet

Scroll normally within a page. At the bottom, start a fresh upward swipe to advance. At the top, swipe down to return to the previous numbered page. Use Back to retrace a story link. Swipe sideways to switch between the adventure and an attached character sheet. While zoomed in, use the toolbar buttons so swipes can pan the page.

Tap the bookmark icon to review the title, category and notes before saving. Tap outside a tray, swipe it right, or use its fixed close button to return to the PDF.

## Development

Run `npm ci` and `npm run dev` for the device-only prototype. It uses the local Adventures folder and does not connect to the production account. Production builds use the hosted API. Never put books in public or dist. The browser caches imported PDFs in IndexedDB by account and file ID. On shared devices, clear site data after signing out to remove local copies.

## Deployment

Vercel serves the Vite build and api/tome.js. The API forwards session cookies to Neon Auth and the library function. Neon injects database and bucket credentials into the function.

For a separate deployment, use your own Neon project with Auth, backend/schema.sql, a private books bucket and backend/index.mjs deployed as a Neon function. Update the endpoints in api/tome.js and trust your own public origin in Neon Auth. Supply your own PDFs locally. No adventure or character documents are distributed here.

## Tests

`node test-speed.mjs` exercises a repeated hyperlink and Back on the sample adventure at 820 × 1180 and 2× pixel density. It measures the time until the new page and its links are present, including the animation frame used to check them. This is a local navigation benchmark, not a measure of network speed or physical iPad performance. Set WEBKIT_PATH for WebKit.

`node check.mjs` exercises the local prototype. `node test-live.mjs` runs against production, creates a disposable example.com user and uploads a generated PDF. Clean up the test object's private key, library row and auth user after each run. Use Playwright Chromium and WebKit or supply CHROME_PATH and WEBKIT_PATH.

