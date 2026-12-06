# Local-first MVP roadmap

| Workflow | Status | Acceptance criteria |
| --- | --- | --- |
| Browser storage and backups | Implemented | SQLite WASM round-trips relational data. IndexedDB rejects stale saves and restores. Existing database names and versions remain compatible. |
| Menu import | Implemented | A supported English menu image is recognized locally. The host can edit the result before saving. Ambiguous prices and unknown ingredients remain for review. |
| Passport QR | Implemented | A consented profile opens as a preview from a QR code or link. Restrictions are opt-in. Import adds a new copy. |
| Portable social sharing | Implemented | Selectively export profiles, circles and gatherings. Native sharing uses the OS where supported and downloads elsewhere. Imports add new IDs. |
| Restaurant discovery | Implemented for the local MVP | Search saved venues and cuisines, review recorded scores and optionally open an external map search. Live listings, menus and opening hours are outside the local MVP. |
| Advanced scheduling | Implemented for the local MVP | Gather multiple responses per person, apply a dated slot, retain explicit offsets, detect overlapping attendees, repeat events and export calendar files. Automatic timezone/DST lookup and multi-user polling remain deferred. |
| BYOF coordination | Implemented | Track individual food decisions, respect venue permissions and calculate pickup/delivery deadlines and shared costs from entered numbers. |
| Food intelligence and concierge | Implemented for the local MVP | Rank text matches and recorded ratings, respect budget and explicit exclusions, suggest next steps and transfer a draft into the gathering form. Users verify dietary suitability with the provider. |
| SQLite performance | Implemented | Reuse prepared statements, batch relationship reads and avoid decoding the just-written database on every save. Full-image IndexedDB commits remain. |
| Other database engines | Prepared | Store factory validates the shared snapshot contract. SQLite main-thread and worker stores use it. External engines and synchronization remain deferred. |
| Hardware verification | Unverified | Exercise first launch, upgrade with existing data, offline return, camera photo import, QR scanning and native sharing on a physical iPhone. |

GitHub Actions runs unit and SQLite tests, Chromium with and without the worker, the forced fallback, and WebKit against a staged Pages site. A passing WebKit run covers the browser engine. The physical-device checklist still applies.
