# FoodCircle 0.3.12

FoodCircle helps a group share a gathering when people want different meals. It is a mobile-first, local-first PWA served by GitHub Pages. SQLite WASM stores relational snapshots in IndexedDB. A valid legacy localStorage snapshot migrates once and remains available for recovery. Backups contain private data.

## Use FoodCircle

- Open Friends to edit passports, show a scannable QR code or export a profile or circle. Gatherings also export as share files. Open the QR link or select a file under Share with friends, review its contents and import a new copy. Favorites and names are shared by default. Confirm consent before adding restrictions. Imported profiles start with an editable $25 budget. Anyone with a passport link can read its fields.
- In a gathering, select an English menu photo or paste menu text. OCR reads the image on your device. Assets are served by FoodCircle and cached after use where available. Review the result and enter structured rows as `Dish | ingredients or tags | price`. Confirm allergies and cross-contact with the provider.
- Under Discover, search your gathering history for venues and cuisines. The optional maps link sends your search query to Google Maps. The local concierge uses saved preferences, meal ratings and rules to suggest a plan.
- Add alternative slots in `YYYY-MM-DD HH:MM` format, collect availability and choose a slot to schedule. Legacy free-text poll labels remain usable. Set an explicit offset for a gathering in another time zone. An event without an offset uses floating local time for calendar export.
- Confirm venue rules for pickup, delivery or outside dishes. Enter preparation and travel estimates to see a per-person timeline. Data includes JSON and SQLite backup tools, an integrity check and a read-only table viewer.

Use `launch-042.html?db=main` for compatibility startup. Main-thread storage remains the default, including in Safari. `?db=worker` enables background processing with the same database. Open `recovery.html` to download saved bytes if SQLite startup fails. Keep backups before restoring data.

## Gathering toolkit

Open a gathering and choose **Gathering toolkit**. Record venue confirmations and accessibility, plan progressive dinner stops with attendance by stop, share a day-of summary, or maintain a potluck shopping checklist. Friends can opt in to host rotation under their Food Passport.

Send a guest-specific invitation from the toolkit. On their device, the guest opens it under **Share with friends → Guest reply cards**, fills in availability and a meal choice, and shares the reply file back. The host previews the response and applies it explicitly. Reply files can be edited outside FoodCircle, so check the sender before applying. A changed date, venue, or unavailable choice requires review or a fresh invitation.

Use **Compare saved menus** to see recorded prices and preference matches. Share a shortlist as a separate file, then import and review its suggestions in another gathering. The menu photo stays in the current editor alongside the OCR text and is discarded when you leave.

Under **Data → Merge a backup**, preview new records, duplicates and conflicts from JSON or SQLite. Conflicts keep the local record unless selected. Repeating a gathering keeps its venue and menu, shifts progressive stops to the new dates, and resets meal decisions, poll options, confirmed permissions and checklist progress.

## Planning previews and diagnostics

Use **Preview a reschedule** to review changes to availability, progressive stops, recorded overlaps and pickup deadlines. The preview moves entered arrivals and stops by the same local time interval. A different venue requires renewed outside-food confirmation. In **What changed card**, choose whether to include the changed time and venue, optionally select one recipient’s pickup deadline, and enter updated pickup instructions.

In **Ingredient verification history**, record the dish, question, date, venue contact and answer. Entries are scoped to the venue and appear across repeat gatherings. FoodCircle flags answers at least 90 days old for review. Ask the venue to verify ingredients and cross-contact before ordering. Gathering share files exclude verification history and personal pickup updates.

**Data → Check a backup** reopens a JSON or SQLite export and reports its record counts without importing it. **Data → Save speed benchmark** measures five saves after a warm-up using a temporary IndexedDB database and 100, 350 or 800 synthetic gatherings. Download the timing report to compare the same fixture across devices. For an older iPhone, keep Safari foregrounded and repeat each fixture on the same device and iOS version. Use the results to compare SQLite encoding time with IndexedDB commit time before changing persistence.

## Run locally

Serve the repository with `python3 -m http.server 8000`. Runtime dependencies are vendored. After source module changes, run `node build-bundle.mjs` and verify the committed output with `node build-bundle.mjs --check`.

Run the unit and SQLite suite:

```sh
node --test model.test.mjs storage.test.mjs sqlite.test.mjs features.test.mjs db-client.test.mjs menu-import.test.mjs exchange.test.mjs local-tools.test.mjs toolkit.test.mjs planning.test.mjs
```

Install the test browsers and exercise the Pages staging path:

```sh
npm install --no-save --ignore-scripts playwright@1.51.1
npx playwright install --with-deps chromium webkit
bash stage-pages.sh _staging/foodcircle
python3 -m http.server 8000 --directory _staging
```

In a second terminal:

```sh
export BASE_URL=http://127.0.0.1:8000/foodcircle/
node browser.test.mjs
FORCE_WORKER=1 node browser.test.mjs
FORCE_WORKER_FAILURE=1 node browser.test.mjs
BROWSER=webkit node browser.test.mjs
node boot.test.mjs
node toolkit.browser.mjs
BROWSER=webkit node toolkit.browser.mjs
node planning.browser.mjs
BROWSER=webkit node planning.browser.mjs
```

## Persistence adapters

The entry point opens a store through `openStoreAdapter(factory)`. Adapters implement `load`, `save`, `raw`, `importBytes`, `browse` and `diagnostics`. `load` returns a validated snapshot or null for an empty store. `save` commits the full snapshot atomically against the loaded revision and may return byte and integrity metadata. Raw backups and imported SQLite images use the existing versioned schema. Any future backend adapter must document data ownership and migration. Both shipped adapters use IndexedDB and require no account.

See [ROADMAP.md](ROADMAP.md) for scope and verification status.

Dashboard food photograph from [Unsplash](https://images.unsplash.com/photo-1547592180-85f173990554), served locally for offline use.
