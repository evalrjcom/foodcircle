# FoodCircle MVP
Different tastes. Same table.

Mobile-first local-only PWA: editable food passports, circles, fixed or flexible gatherings, venue policy, individual meal plans, takeout map searches, voting, scheduling, calendar export and JSON backup. Menu text is supplied by the host; matches are keyword suggestions, not allergy or dietary verification. No account system, server, live menu API, or real-time multi-device sync. Voting and RSVP are entered on one device. Outside food requires explicit permission. Never publish personal profiles to this repository.

## Run
Serve the directory using python3 -m http.server 8000 and open localhost:8000. GitHub Pages: Settings > Pages > Source > GitHub Actions. Private repository Pages eligibility depends on account plan; the workflow cannot change visibility or subscription.

## Next
Add authenticated backend with consent-based profile sharing, invitations and per-member access, real menu provider integration, availability polling and live synchronization. Verify on iOS and Android.
