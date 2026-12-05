# WordRava 1.6.0 verification

All results below were executed against the current release source in isolated fixtures. Counts describe separate suites and must not be added as unique features.

| Check | Result |
| --- | --- |
| MCP production and development modes | 69 tests passed in each mode; all tools/list pages consumed |
| Actual SDK registry | 194 default tools; complete schema digest verified |
| Frozen 40-tool client to native metadata/frontend | Passed on real Center HTTP/PostgreSQL and WordPress; legacy and 2026 protocols |
| OAuth renewal, scope/tenant boundaries, telemetry | Passed; same session, signed ingestion, deduplication and successful-write correlation |
| Center runtime integration | 46 checks passed, including completed-download accounting and original receipt continuation |
| Center download/signing/worker/plugin/advanced suites | All five suites passed |
| WordPress approval policy | 37 native checks passed, including prior rejection, revocation, strict review and high-risk cases |
| In-page approval UI | 21 DOM checks; 14 exact-batch checks; eight real Chrome language/theme/width cases |
| Native unknown-plugin/HireZoot path | 25 checks passed |
| Legacy Elementor and editorial | 17 and 79 checks passed |
| Popular plugin capability matrix | 116 of 117 pinned versions have actual native proof; Akismet external-key-dependent proof unverified |
| Package validation and lifecycle | Real libzip negative cases and actual WordPress install/upgrade/backup/rollback/activation tests passed |
| Browser worker | 18 checks passed with actual Chrome/Lighthouse, DOM/CSS, axe and image comparison |
| Production web | Build, nine UI/session/localization tests and built localized/SEO checks passed |
| Deployment recovery | Actual health function rejects wrong version/hash/drift; PostgreSQL rollback preserves later administrator generation |
| EN/FA installers | Actual fresh WordPress Plugin_Upgrader and activation; locale, defaults and native reads verified |

Pinned plugin evidence is one permitted native capability proof per version, not a promise that every premium, payment or external-account action is supported. Server list responses and list-change notifications do not prove host-visible refresh. Source publication and protected marketplace acceptance are separate.
