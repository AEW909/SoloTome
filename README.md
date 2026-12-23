# Solo Tome

[Open Solo Tome](https://solo-tome.vercel.app) and create an email and password account. Import a PDF on one device, wait for **Synced**, then use the same login elsewhere. Use **Refresh** to check for updates immediately. When a second device has saved a newer library, choosing a version replaces the entire library. There is no automatic merge.

## Reading on a tablet

**Home** shows the current playthrough, character, level and page. Under **Adventures**, open a book’s **Playthroughs** list to continue or start another run without uploading the PDF again. Give repeat runs an optional name to tell them apart.

Use **Characters** to build reusable characters and edit their starting inventory. Playing creates a separate copy. Replacing a sheet, spending resources or adding notes in a playthrough leaves every other run untouched. Previous saves become playthroughs automatically, with a separate library character for each existing configured save.

From **Playthroughs**, choose **Complete** to keep progress in that run, update its original character or save a new one. Inventory transfer is optional. Items marked as quest items start unchecked. Completed runs retain their journals and can be reopened.

Scroll normally within a page. At the bottom, start a fresh upward swipe to advance. At the top, swipe down to return to the previous numbered page. Use Back to retrace a story link. Swipe sideways to switch between the adventure and an attached character sheet. While zoomed in, use the toolbar buttons so swipes can pan the page.

Pinch on the PDF for fine zoom control. Lift your fingers near full page or page width to snap into place. The + and − buttons stop at both sizes as you zoom through them. If the whole page already fits at page width, these stops coincide.

On iPad, Expand reader hides the top toolbar so a downward swipe stays in the PDF. Tap the inward arrows beside Dice to restore the toolbar. To hide Safari's own controls, add Solo Tome to the Home Screen as a web app and launch it from there.

Open Dice to roll a d20. Tap another die to select it, then tap it again to add more of that type. For example, tap d6 three times for 3d6. Tap Roll or the large die to roll. The modifier applies once to the total. With a single d20 selected, Advantage keeps the higher of two rolls and Disadvantage keeps the lower. Reset returns to one d20 with no modifier.

Tap the bookmark icon to review the title, category and notes before saving. Tap outside a tray, swipe it right, or use its fixed close button to return to the PDF.

## Characters and rests

Attach a D&D Beyond PDF when adding an adventure or from **Character → Edit**. Use **Read attached sheet** to import from a sheet you already added. The browser reads named PDF fields locally. Review the highlighted values and choose **Save**. Check unlisted spell levels manually. Image-only PDFs can be attached and filled in by hand.

Skills show their underlying ability modifier and the total used for the roll. Editing an ability score adjusts related skill and saving throw totals by the change in that modifier. You can still edit the totals directly. Replacing an existing sheet preserves current HP and spent slots up to the new limits.

In **Inventory**, choose **Short rest** for items that recover on either rest, or **Long rest** for items that only recover after a long rest. Use **Refill** for manual or custom triggers. The rest preview lets you leave individual recoveries unchecked. For short rests, enter any HP regained from hit dice.

## Development

Run `npm ci` and `npm run dev` for the device-only prototype. It uses the local Adventures folder and does not connect to the production account. Production builds use the hosted API. Never put books in public or dist. The browser caches imported PDFs in IndexedDB by account and file ID. On shared devices, clear site data after signing out to remove local copies.

## Deployment

Vercel serves the Vite build and api/tome.js. The API forwards session cookies to Neon Auth and the library function. Neon injects database and bucket credentials into the function.

For a separate deployment, use your own Neon project with Auth, backend/schema.sql, a private books bucket and backend/index.mjs deployed as a Neon function. Update the endpoints in api/tome.js and trust your own public origin in Neon Auth. Supply your own PDFs locally. No adventure or character documents are distributed here.

## Tests

Run `npm test` for the importer and recovery tests using synthetic data.

`node test-speed.mjs` exercises a repeated hyperlink and Back on the sample adventure at 820 × 1180 and 2× pixel density. It measures the time until the new page and its links are present, including the animation frame used to check them. This is a local navigation benchmark, not a measure of network speed or physical iPad performance. Set WEBKIT_PATH for WebKit.

`node check.mjs` exercises the local prototype. `node test-live.mjs` runs against production, creates a disposable example.com user and uploads a generated PDF. Clean up the test object's private key, library row and auth user after each run. Use Playwright Chromium and WebKit or supply CHROME_PATH and WEBKIT_PATH.

