# FoodCircle development

- Continue from the latest default branch. Keep the classic browser bundle and GitHub Pages deployment under a repository subpath working.
- Keep SQLite, IndexedDB names and existing record shapes compatible. Preserve legacy storage and use revision checks for every replacement. Test import against data created before the change.
- Edit source modules and regenerate the classic artifact with `node build-bundle.mjs`. Keep dependency versions, Pages staging, and the service worker cache manifest in step. Exercise both worker and main-thread storage.
- Keep all required features local. Document the data sent by explicitly opened external links and store only the fields required by a feature.
- Check the roadmap, run the CI unit and browser commands, and wait for GitHub Actions on the exact pull request head before merging. Report physical iPhone results separately from Playwright WebKit.
- Exercise guest invitation and reply exchange in separate browser contexts. Test backup merges with conflicting IDs, and keep per-gathering toolkit fields compatible with existing SQLite snapshots.
