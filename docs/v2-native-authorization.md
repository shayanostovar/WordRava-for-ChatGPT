# WordRava 2.0.0 — native authorization and autonomous management

## Reference architecture

The public Vibe AI (WPVibe) plugin version 1.25.2 from WordPress.org was inspected.
WordRava uses its own implementation of native Application Password authorization,
a signed Center envelope, a standing browser-only administrator consent and an
audit trail. Approval mode affects frequency, not capabilities. Existing native
identity bindings, revocation, site isolation, idempotent receipts and host
file-edit locks are retained.

The native owner who explicitly grants theme development can use the private
theme workspace to edit PHP, CSS, JS, JSON, HTML and text; the source checker
enforces relative paths, an extension allowlist, protected source restrictions,
size limits, PHP parse checks and revalidation of the actual changed bytes.
Preview is short-lived and permission/revision-bound; publish uses existing
backup, revision conflict detection, frontend verification and rollback.
Native Additional CSS uses WordPress core's custom CSS API and previous snapshots.
WPCode source saves use the installed plugin's model and remain disabled; no
remote activation. No arbitrary shell, plugin file writes or untrusted ZIP
installation is introduced. Native WordPress capabilities and local grants
still apply, including to editors and viewers.

Enable the native connection from the authenticated WordPress administrator
browser with its existing nonce. Select Autonomous management and confirm the
standing authorization once, and grant the required advanced capabilities.
Do not change approval scope automatically during upgrade.

Center enables native credential enrollment when
`WORDRAVA_NATIVE_AUTH_KEY_DIRECTORY` points to an explicitly provisioned,
restricted persistent Data Protection key ring (or explicitly enable via
`WORDRAVA_NATIVE_AUTH_ENABLED=true` with that directory). An explicit false
disables enrollment. Migrate any existing key ring; do not rotate it casually.

## Release boundary

Source version 2.0.0 does not establish WordPress.org approval. The review
letter explicitly requests removal of arbitrary custom source saving and an
independent infrastructure security assessment for remote administration.
WPVibe's listing does not waive those requirements for WordRava. The new
source workflows require reviewer acceptance. Runtime end-to-end verification
and the fresh protected RTL Marketplace artifact are still necessary for a
complete release; standard EN/FA source installers are for owner testing.
