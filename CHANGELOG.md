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
