# 0.3.12

- Redesigned the dashboard, desktop navigation, mobile dock, and form styles.
- Added a keyboard skip link and kept navigation context on detail pages.
- Kept the dashboard image with the offline application assets.

# 0.3.11

- Preview reschedules with availability, overlap and pickup impacts, then share selected changes.
- Record venue ingredient and cross-contact answers with dates and review flags.
- Validate exports before restoring them and measure local saves with temporary benchmark data.

# 0.3.10

- Publish edits after the database save succeeds and offer a separate draft export if a tab loses a revision race.
- Reject malformed SQLite relationships and validate backup fields without coercing imported objects.
- Check overlaps by progressive dinner stop and attendee. Keep pickup and calendar export within supported date boundaries.
- Normalize menu preference text, reuse ranking weights, and format pasted prices in one pass per line.
- Cancel OCR on editor exit and fall back to downloads when Web Share rejects a capability check.

# 0.3.9

- Added guest-specific invitation and reply files with explicit host review.
- Added reusable venue notes, volunteer host rotation, portable shortlists, menu comparison and day-of summaries.
- Added progressive dinner stops and calendar export, repeat gathering resets and a potluck shopping checklist.
- Added a menu photo preview beside recognized text and conflict-aware backup merging.

# 0.3.8

- Added local English OCR for menu photos and QR links for individual Food Passports.
- Added native share-file support, venue history search and explicit map search links.
- Added scheduling directly from dated poll choices and overnight pickup and dispatch timelines.
- Reused SQLite insert statements, batched relationship reads and retained revision checks on restores.
- Added the store adapter contract and staged Pages browser checks on pull requests.
- Documented hardware verification for physical iPhones in the roadmap.

# 0.3.7

- Add consent-aware portable passport, circle and gathering files with non-destructive import and fresh IDs.
- Exclude private histories and budgets; reconfirm outside-food permission on import.
- Add pickup/order deadline calculator, midnight rollover and nearby food map searches.
- Keep the previously working launch URL and classic bundle; add exchange and browser tests.

# 0.3.6

- Replace primary module graph with a checked, self-contained classic browser bundle; keep modular source.
- Default to main-thread SQLite; retain opt-in worker and fallback, with bounded startup.
- Avoid creating a new snapshot if legacy storage cannot be read; block edits when storage is unavailable.
- Add UUID compatibility, explicit destructive recovery confirmation and safer downloads.
- Unify availability display, sort upcoming plans by actual timestamps, validate integer duration and export calendar duration.
- Test committed bundle integrity and worker/compatibility startup independently.

# 0.3.5

- Prevent a blank shell with static startup status, module error handling and watchdog.
- Version all transitive module dependencies and introduce a fresh start.html URL.
- Replace top-level await with explicit asynchronous application startup.
- Add independent read-only raw SQLite and legacy JSON recovery page.
- Add failed-module browser test and test compatibility startup via new route.

# 0.3.4

- Commit paired official SQLite WASM and JS runtime assets so branch and custom Pages deployment cannot omit them.
- Version runtime URLs, bypass older cached binaries and verify blob hashes in CI.
- Run SQLite tests against the exact shipped runtime.
- Add conservative pasted-menu text price formatting and regression/browser coverage.

# 0.3.3

- Restore SQLite startup on Safari/iOS with main-thread compatibility mode and worker-startup fallback.
- Preserve existing IndexedDB data and refuse to treat failed reads as an empty database.
- Replace blocking startup alerts with recovery banner and display database mode/version.
- Version entry module and cache; provide explicit cache-busting recovery URL.
- Exercise Chromium, simulated worker failure, and WebKit in browser CI.

# 0.3.2

- Pin browser CI to Ubuntu 24.04 to restore Playwright compatibility.
- Learn dish preferences from historical ratings; apply explicit taste tags to ranking without overriding known restrictions or budgets.
- Add consent-based text Food Passport sharing and history view.
- Align decimal expense validation and allow fractional meal budgets.
- Exclude known allergy keywords from raw cuisine match counts; refresh offline cache.

# 0.3.1

- Add hypothetical compatibility lab and directions links.
- Validate new optional fields, prune stale availability, reset offsets on repeated events.
- Clear cached table previews after writes/imports; avoid treating diagnostics failures as save failures.
- Exclude known allergy keywords from fairness weighting and roulette.
- Gate Pages deployment on a mobile-width Chromium end-to-end smoke test.

# 0.3.0

- Add local food concierge, taste profile, rescue and fairness ranking.
- Add reviews, discovery, roulette, challenges, bucket lists, and memories.
- Add food court/progressive formats, expenses, multi-slot availability, fixed-offset scheduling and conflict detection.
- Add database table viewer and move SQLite into a worker.
- Refresh mobile UI and dark mode; add regression coverage and protect concurrent imports.

# 0.2.0

- SQLite WASM with relational tables, foreign keys, indexes and schema version.
- IndexedDB atomic revision checks and legacy data migration.
- SQLite backup/restore and integrity diagnostics.
- Structured menus, budget filtering, preference ranking, food mood, potluck duplicate detection and timeline.
- Repeat gatherings and regression tests.
- Pinned WASM dependency bundled into Pages artifact.

# 0.1.2 audit

- Introduce a local snapshot storage adapter as a migration seam; SQLite is not yet connected.
- Detect stale cross-tab writes on a best-effort basis and preserve existing data on failed import.
- Validate all snapshots before persistence, deduplicate selected members, reject stale edit routes, prune old votes.
- Fix same-day event ordering, calendar CR escaping and UTF-8 line folding.
- Update offline cache and deployment asset list; add seven regression cases.

Limitations: localStorage comparison is not atomic, calendar times remain floating, SQLite and real-device testing are pending.

# 0.1.1 audit

- Validate saved and imported data, nested responses and references.
- Preserve damaged storage and allow explicit recovery.
- Start empty, with optional sample friends.
- Validate dates, budgets, gathering locations, polls and outside-food policy.
- Fix duplicate form IDs, local dates, stale votes and tablet navigation.
- Cache the new module for offline use.
- Separate regression tests from Pages deployment; Pages must be enabled by an administrator.

Known limitations: local-only collaboration, keyword menu matching, floating calendar times, no browser integration tests, unencrypted browser data. Food suitability is unverified.
