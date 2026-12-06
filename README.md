# FoodCircle 0.2.0
Mobile-first, local-only PWA. GitHub Pages builds and self-hosts pinned sql.js WASM assets. SQLite relational tables persist as a database image in IndexedDB with atomic revision checks. Existing valid localStorage snapshots migrate once; the old snapshot remains as recovery backup. JSON and SQLite imports/exports are local and contain private data. No shared backend, authentication, live menus, or AI service.

## Local setup
Install Node.js and run npm install --no-save --ignore-scripts sql.js@1.13.0. Create vendor/ and copy node_modules/sql.js/dist/sql-wasm.js and sql-wasm.wasm into it. Run python3 -m http.server 8000 and open localhost:8000. Run node --test model.test.mjs storage.test.mjs sqlite.test.mjs.

## Scope
Structured menu syntax: Dish | cuisine or ingredients | price. Unknown ingredients are not verified. Outside food requires venue permission. Local scheduling, polls, repeat events, preference ranking and potluck duplicate alerts are available. Browser storage is not encrypted, and can be cleared. Keep backups. The MVP rewrites the database image per save and runs SQLite on the main thread; worker-based incremental SQL is future work. Legacy calendar times are floating. External services and cross-device collaboration are deferred.

## 0.3.0
Local concierge (rules, not an LLM), food rescue, taste scales, reviews, fairness ranking, food roulette, bucket lists, food memories, food court/progressive formats, multi-slot availability, fixed-offset scheduling, equal expense split, read-only database table viewer, worker-based SQLite. No live routing, automatic availability, image recognition or cloud accounts. Times without explicit offsets are floating. For browser compatibility test the deployed app; classic worker dynamically imports the database module.

## 0.3.3 startup recovery
Safari and iOS use the same SQLite IndexedDB database through a main-thread adapter. Other browsers try a worker and fall back on startup failure. Open `?db=main&v=033` to force compatibility mode and bypass older navigation cache entries. Do not clear site data to update the app. CI exercises Chromium, forced worker failure, and WebKit. Real iOS testing remains necessary.

## 0.3.4
The official sql.js 1.14.0 runtime is committed in vendor/; both branch and custom Pages deployments now include it. No npm installation is needed to serve the app locally. Use `?db=main&v=034` for cache-busting compatibility startup. Menu text formatting accepts copied or phone-scanned text with explicit dollar prices; review all entries and ingredients. This is not in-app OCR.

## 0.3.6 compatibility build
The primary browser entry is a committed, reproducible classic-script bundle. Run `node build-bundle.mjs` after editing modules. Main-thread SQLite is the default; `?db=worker` enables experimental background processing. Open `launch-036.html?db=main` for a fresh entry. The recovery page exports raw data without SQLite. CI checks the committed bundle against source. No database reset is required. Physical iPhone verification remains outstanding.

## 0.3.7
Portable share files copy selected passports, circles or gatherings. They are not sync or authenticated invitations. Import creates fresh IDs and uses a $25 editable budget placeholder; preferences and dietary details need consent. Gathering permissions must be reconfirmed. Pickup planner uses user-entered minutes; map search opens externally. Existing v0.3.6 entry URL remains an alias.
