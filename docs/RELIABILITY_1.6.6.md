# WordRava 1.6.6 reliability verification

The 1.6.6 correction addresses three measured defects: HTTP redirects were parsed as JSON before classification; Center constructed a REST address instead of consuming the authenticated WordPress address; and concurrent PostgreSQL serializable transactions could fail during admission or after a native operation had already completed.

Center now validates authenticated native REST advertisements against the current site binding, HTTPS origin, installation directory and fixed WordRava route. Both the standard plain route and WordPress's native index.php front controller are supported, along with a custom REST prefix. Public DNS pinning, certificate validation, no-proxy/no-cookie transport and disabled redirects remain enforced. Cross-origin language-domain redirects do not grant trust to another host.

Redirect status and sanitized Location, X-Redirect-By and Content-Type are reported before JSON parsing. Query values, credentials, signatures, tokens and exception text are excluded. Results are owned-site receipts; transport details expire after 30 days while original request identity and outcome remain. Dashboard diagnostics expire after five minutes.

A signed fixed-purpose probe checks the native authenticated route without executing a business operation or reserving quota. It checks the current site, key binding, administrator, read grant, fresh signature and a replay-protected nonce. The existing WordPress administrator connection test shows the support reference and expandable details. MCP uses the existing wordrava_capabilities tool with capability connection_diagnostics and an explicit site_id.

Ambiguous reads can enter the outbound worker with the exact original UUID, body, digest, delegation expiry and shared native receipt. The persisted state and execution_mode change together. Unknown writes remain receipt-only reconciliation unless non-dispatch is proven. Database serialization retries are bounded and apply only to admission or result persistence; they never repeat the WordPress network operation. Account-wide quota reservations and once-only success accounting are preserved.

The published MCP catalog remains exactly 194 tools, hash ec8a2824d323d397f4cd67b323ccd4ee452be5b973328f65402e4321d6727a1b, identical to 1.6.5. Failed list-change notifications retain the pending revision and retry while connected, with bounded backoff and close cleanup. Notification delivery is never recorded as proof that ChatGPT refreshed. Compatible backend changes work through existing tools. A brand-new named tool still depends on host Dynamic tools and workspace policy; the server cannot force those controls or bypass an administrator decision.

Measured local verification:

| Check | Result and scope |
|---|---|
| Full MCP suites | 76 passing tests in normal mode and 76 in development mode |
| Two physical WordPress installations | 31 passing checks through real WordPress/MariaDB, Center HTTP/PostgreSQL and MCP SDK |
| End-to-end cases | Root/custom REST prefix; subdirectory/plain index.php route; parallel cross-site and same-site reads; native reversible draft writes; original-UUID replay; pending read recovery while another site is used; signed-only synthetic 302; real worker delivery; native commit followed by a lost response; receipt reconciliation; foreign owner/site/key denial; signed diagnostic probes without quota use |
| Cached tool contract | One tools/list call, exact 1.6.5 catalog hash, then calls to the 1.6.6 backend and both installations; no new pairing |
| URL/retention policy | 31 assertions for origin, subdirectory, native front controller, query, binding, freshness, redirects and trace expiry |
| Center suites | Runtime 57; direct recovery 73; account/quota 21; downloads 152 offline and 238 including HTTP integration; worker 55 and production integration; plugin-runtime 12; advanced 78 |
| WordPress regression | Signed diagnostics 9; direct 19; native worker recovery 28; menu policy 14; update notice 7; approval policy 37; review UI 30 |
| Plugin capability matrix | 116 verified native capability proofs from 117 pinned plugin attempts; Akismet not verified. These are capability proofs, not full premium/external-service certification |
| Packaging | EN and FA each passed 29 install/upgrade checks, preserving original connection and grants; older archives retained |
| Browser | Site picker 10 and localized release form 14 checks |

The fixtures use WordPress 7.1.5, PHP 8.3.37 and MariaDB 11.8.10. The deliberately injected signed-only redirect carries a fixture header; it is not evidence that a customer's redirect originated in Polylang. Unsigned 401 JSON responses do not prove signed reachability. The reported customer's signed path could not be verified because that site is outside the connected owner account and redirect logs were unavailable.

Polylang Pro/ACF Pro customer configurations, production language-domain aliases, WP Multisite, WordPress 7.2, cPanel/Apache/LiteSpeed and external CDN/WAF combinations have not been independently certified by these local tests. Cross-origin endpoint reports remain fail-closed. RTL Market remains blocked pending exact-version vendor protection and licensed runtime acceptance; the standard Persian installer is not a protected marketplace build.

Rollback preserves the database, site IDs, keys, OAuth grants and receipts. Reconcile uncertain original requests before considering another write. Use the retained 1.6.5 EN/FA archives and the prior Center/MCP immutable release images through the established deployment workflow; do not delete data, force-push Main, reset pairing, or replay unknown writes with new UUIDs. Version 1.6.6 reuses the existing advertisement and receipt schema and adds no destructive migration.
