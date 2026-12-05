# WordRava 1.6.0 synchronization and migration

## Runtime flow

The MCP factory records public SDK registration handles. `scripts/generate-registry.mjs` lists all tools through the actual SDK, follows every cursor and checks canonical SHA-256 against the executable registry. The digest covers complete schemas, descriptions, annotations and security metadata. The default 194 tools remain one page; additional catalogs use scope- and hash-bound cursors. The same registrations execute through SDK1 legacy transport and the official SDK2 2026-07-28 adapter. Modern list-change events require opt-in subscriptions/listen.

Center's PostgreSQL desired catalog generation is the shared authority. MCP replicas consume ETags every ten seconds and drain incompatible catalogs. Center polls configured trusted replica URLs, validates each actual catalog, and ingests bounded observations with a domain-separated, expiring, replay-protected Ed25519 signature. Existing Center signing identity is reused; there is no new manually configured interservice secret. Observation retention is thirty days. Notification attempts, transport responses, subscriptions, server lists, client attestations and successful writes are separate evidence. A successful write after guidance is not proof of client refresh.

`wordrava_capabilities({})` remains compatible. Optional site, capability, mode, locale, original request UUID and client evidence provide an owned diagnostic without native execution or quota use. Client self-report is suspected evidence. Only a configured trusted Ed25519 inventory, bound to the owner and at most 300 seconds, confirms host visibility or a permitted workspace/review claim. Default ChatGPT host inventory is unknown. Official EN/FA/DE guidance is served at `/api/v1/compatibility/help/{en|fa|de}`; the system administrator can edit allowlisted documentation URLs.

## Permissions and execution

OAuth owner and content scope are checked before returning any receipt. The original owner/site/UUID receipt is reconciled before compatibility, quota and mutation. Uncertain outcomes preserve nullable execution/quota status and never invent another request UUID. Compatible authorized alternatives are preferred to requiring an update. Existing operational minima, including Connector 1.5.7 for the native discovery engine, remain unchanged. The new direct-routine policy advertises its own 1.6.0 minimum.

An existing WordPress Read & Write profile can execute supported routine confirmed changes directly under the risk-based default. No permission is silently granted. Read-only, suspended, revoked and explicitly denied requests remain blocked. Extensive changes over twenty targets/edits, destructive operations, package/code lifecycle, financial effects and unclassified operations require local review with an exact request link. Explicit per-request review remains available. Eligible, unchanged, unexpired pending routine requests resume with the same UUID and an honest policy-source audit record. Earlier administrator rejection is never overridden. Native revisions, schema binding, snapshots and readback remain enforced.

Approvals use the existing WordRava page, selected theme, responsive EN/FA cards and exact displayed batch approval. The customer Plugin capabilities & permissions table is hidden; backend plugin policies remain active. Generic unknown-plugin execution requires discovered native schemas and a verified typed plan, not arbitrary AI-generated PHP execution.

## Additive database and rollout

`RuntimeMigrations/002_mcp_registry_160.sql` is additive and immutable once applied. The runtime migration ledger and PostgreSQL advisory lock guard application. Users, pairing keys, OAuth grants, site permission epochs and previous migration files are preserved. The new tables hold catalogs, desired generation, replicas, diagnostic events, authenticated Connector advertisements and guidance URLs. Older replicas cannot overwrite a newer desired release on startup.

Publish the compatible MCP image and standard EN/FA installers, then deploy the exact Center Main SHA through its restricted helper. Back up PostgreSQL before rollout. Final readiness requires API/web/browser/MCP 1.6.0 plus the actual catalog hash/count and matching shared desired registry. The deploy helper changes no unrelated service or root proxy configuration. On failure it restores only the rollout's own registry pointer if its expected generation still matches; a later administrator choice is preserved. Database/user data is not reverted by catalog rollback. Old installer versions and migrations remain available.

## Verification and release limits

See `contracts/acceptance-1.6.0.json`, `contracts/native-plugin-evidence-1.6.0.json` and `docs/RELEASE_1.6.0.md`. The real acceptance chain uses a frozen forty-tool client, refresh diagnosis without quota/native execution, full rediscovery, native signed metadata change, snapshot, readback, unrelated-field preservation, frontend verification, same-UUID reconciliation, both protocols, token renewal, signed telemetry deduplication and localized guidance. Source publication does not force the ChatGPT host to refresh its inventory.

Standard EN/FA native-preview installers are independent of protected RTL Market distribution and public marketplace approval. Those external gates remain enforced. The pinned Desktop private-beta onboarding package remains unchanged; do not treat it as a guaranteed web installation route. No paid service is required by this release.
