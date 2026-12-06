# FoodCircle 0.3.8

FoodCircle helps a group share a gathering when people want different meals. It is a mobile-first, local-first PWA served by GitHub Pages. SQLite WASM stores relational snapshots in IndexedDB. A valid legacy localStorage snapshot migrates once and remains available for recovery. Backups contain private data.

## Use FoodCircle

- Open Friends to edit passports, show a scannable QR code or export a profile or circle. Gatherings also export as share files. Open the QR link or select a file under Share with friends, review its contents and import a new copy. Favorites and names are shared by default. Confirm consent before adding restrictions. Imported profiles start with an editable $25 budget. Anyone with a passport link can read its fields.
- In a gathering, select an English menu photo or paste menu text. OCR reads the image on your device. Assets are served by FoodCircle and cached after use where available. Review the result and enter structured rows as `Dish | ingredients or tags | price`. Confirm allergies and cross-contact with the provider.
- Under Discover, search your gathering history for venues and cuisines. The optional maps link sends your search query to Google Maps. The local concierge uses saved preferences, meal ratings and rules to suggest a plan.
- Add alternative slots in `YYYY-MM-DD HH:MM` format, collect availability and choose a slot to schedule. Legacy free-text poll labels remain usable. Set an explicit offset for a gathering in another time zone. An event without an offset uses floating local time for calendar export.
- Confirm venue rules for pickup, delivery or outside dishes. Enter preparation and travel estimates to see a per-person timeline. Data includes JSON and SQLite backup tools, an integrity check and a read-only table viewer.

Use `launch-038.html?db=main` for compatibility startup. Main-thread storage remains the default, including in Safari. `?db=worker` enables background processing with the same database. Open `recovery.html` to download saved bytes if SQLite startup fails. Keep backups before restoring data.

## Run locally

Serve the repository with `python3 -m http.server 8000`. Runtime dependencies are vendored. After source module changes, run `node build-bundle.mjs` and verify the committed output with `node build-bundle.mjs --check`.

Run the unit and SQLite suite:

```sh
node --test model.test.mjs storage.test.mjs sqlite.test.mjs features.test.mjs db-client.test.mjs menu-import.test.mjs exchange.test.mjs local-tools.test.mjs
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
```

## Persistence adapters

The entry point opens a store through `openStoreAdapter(factory)`. Adapters implement `load`, `save`, `raw`, `importBytes`, `browse` and `diagnostics`. `load` returns a validated snapshot or null for an empty store. `save` commits the full snapshot atomically against the loaded revision and may return byte and integrity metadata. Raw backups and imported SQLite images use the existing versioned schema. Any future backend adapter must document data ownership and migration. Both shipped adapters use IndexedDB and require no account.

See [ROADMAP.md](ROADMAP.md) for scope and verification status.
