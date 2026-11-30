# Website analytics — draft integration and release gate

Status: DRAFT; not production authorized. Baseline fc9a7662736c99a4788116f169017d04323d1c38.
Scope: website only. No Ripley One or NFL pipeline modifications.

## Configuration and privacy
- GTM-N9RXBXD4, GA4 G-NVNLQSLN2W. Load GTM only after an explicit first-party preference is allowed; no noscript iframe.
- Advertising consent denied. Custom data layer messages contain only a fixed event name. Never map DOM text, form fields, player names, email contents, or lookup values to tags.
- The draft conservatively skips URLs with query strings or unrecognized fragments and non-production hostnames. This limits campaign attribution, hash navigation measurements and preview testing. Resolve with a reviewed URL/referrer sanitization and preview strategy before release. The guard alone cannot prevent automatic tag collection after navigation within a document.
- Google Analytics redaction is defense in depth, not a privacy guarantee. Before publishing GTM, review actual container tags, turn off automatic outbound click tracking and history-based page views until payloads are verified, disable advertising features and user-provided data, and configure safe page_location/page_referrer handling. Validate actual outbound network payloads, including referrers and consent withdrawal. Do not use advertising tags.
- Review privacy notice, applicable consent requirements, consent preference visibility/accessibility and analytics-cookie removal on withdrawal before production. Current footer preference and reload behavior are a draft, not a compliance certification.
- Internal traffic filter stays Testing until confirmed; pending GTM workspace changes remain unpublished.
- Never deploy source repository wholesale; preserve existing production package and exclude development files. Weekly pipeline reads a Google Drive ZIP according to README; coordinate an updated canonical package and verify future weekly runs preserve analytics assets and markup.

## Event contract
Each event is a fixed string, with no user-defined payload:
engines_explore_click, insight_engine_click, consolidation_analyzer_click, results_dashboard_click, methodology_click, contact_click, contact_email_initiated, process_example_click, forecast_example_click, forecast_explanation_click, engine_lookup_started, engine_lookup_completed, engine_lookup_no_match, engine_lookup_multiple_matches.
Lookup events describe explicit form submissions only; automatic selection preview is not counted. Completed means one matching player rendered, not an engine/provider execution. Contact email initiated means handoff attempted, not message sent. GTM needs a reviewed GA4 event tag and allowlisted Custom Event trigger mapping these names to the Analytics destination. No Ripley-specific click added: no Ripley link found on reviewed pages.

## Validation required before owner merge/deploy
1. Independently inspect PR diff and confirm only website files changed.
2. Run syntax checks for changed JavaScript and inline scripts; verify every relative analytics asset reference resolves.
3. Preview without publishing: no Google analytics/GTM requests before opt-in or after decline; accept and verify one container, one page view, fixed event payloads. Test reload and consent withdrawal, cookies/storage blocked, keyboard/mobile UI, invalid URL/referrer and tag failure. Verify no personal data in requests.
4. Exercise all listed click paths; submit valid, invalid and ambiguous player searches; verify attempt and exactly one corresponding outcome; verify existing rendering, form and tabs unchanged. Test contact form without sending actual email.
5. Confirm GTM trigger, analytics destination, consent state, internal traffic test, DebugView and Realtime. Confirm no duplicate tags. Verify weekly update ZIP round trip.
6. Obtain owner approval for merge, GTM publication and production upload separately as appropriate; smoke test and retain rollback ZIP.
7. Separate security follow-up: homepage fallback observed on nonexistent URL; verify sensitive files are absent from deployed package and correct 404 behavior independently. No security changes in this PR.

## Executed draft checks
- JavaScript syntax parse: assets/analytics.js, assets/predictor.js, and inline scripts on all five pages: PASS.
- Exactly one correctly relative analytics script reference on each of five pages: PASS.
- 16 mocked-DOM checks: default deny, no pre-consent event, opt-in, duplicate prevention, fixed event emission, unknown-event rejection, withdrawal persistence/reload, no post-withdrawal custom events, saved decline, allowed anchor, unknown anchor, query guard, preview host guard, known page, unknown page and unavailable storage: PASS.
- These are isolated JavaScript checks, not real-browser, GTM Preview or deployment evidence. No production validation performed.

## Owner configuration checkpoint
- Owner screenshots confirm GA4 destination, custom GA4 Event tag with Event variable and required analytics_storage consent, attached named custom-event trigger, and three pending GTM workspace additions (internal rule, trigger, tag). Full saved regex and runtime behavior not independently verified. Do not publish yet.
- Consent withdrawal hardening added first-party _ga cookie expiration attempts for visible cookies, current host/domain and path prefixes. Browser verification still required; this is not a guarantee of deletion across all hosts and paths.
- Campaign attribution remains deliberately fail-closed pending a reviewed sanitization strategy. Do not enable arbitrary query collection merely to improve reporting.

## Campaign URL allowlist update
- Fixed UTM keys and values only: utm_source (facebook, instagram, linkedin, email), utm_medium (social, email, referral), utm_campaign (site_relaunch, website_update, professional_network). Unknown keys, duplicate keys, arbitrary values, unknown fragments and non-HTTPS URLs do not start analytics. This intentionally excludes unreviewed campaign links, including platform-added tracking IDs. The loader sets no-referrer on its script request; this does not sanitize GA event referrers or other container requests.
- This supersedes the earlier blanket query-string prohibition for the listed fixed values only. Remaining privacy gate: verify actual page_location/page_referrer, automatic outbound and history events, subsequent URL changes, consent withdrawal, and outbound network payloads before publishing. No browser validation is claimed for this revision.
- Suggested release test link: https://www.cyrusforgesystems.com/?utm_source=facebook&utm_medium=social&utm_campaign=website_update . Verify attribution and compare with negative fixtures containing unexpected or duplicated parameters; use fictional data only.
