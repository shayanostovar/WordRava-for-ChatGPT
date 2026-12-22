# OAuth discovery hotfix (1.7.0)

## Symptom
A WordPress-approved Editor can list/read a site in a remote MCP client, but receives only the read-only catalog (122 of the 194 tools in the 1.7.0 registry).

## Cause and fix
The MCP HTTP authentication challenge advertised only `sites:read content:read` although protected-resource metadata advertised all three scopes. A client deriving its OAuth request from that challenge could never discover write tools. Initial discovery now advertises the same supported scopes as metadata. An explicit write-scope escalation also includes the read scope needed for previews and revision verification.

## Security and reauthorization
No existing token is expanded, no tool is added to a read-only token, and no Center or WordPress role, site opt-in, approval, or native capability enforcement is changed. OAuth authorization still requires explicit consent; a viewer remains unable to write, even with a write-capable session. ChatGPT's published package base scopes are unchanged.

After the MCP image is deployed, disconnect and reconnect the affected AI provider's connector through the normal authorized OAuth flow and explicitly review the requested scopes. Keep the existing approved site membership if the same identity is retained; follow the WordPress-first connection/approval flow if the provider creates a new identity. Confirm the new session includes `content:write` and lists the draft/write tools before attempting a user-approved draft. If the client requests read-only again, report the actual requested/granted scopes; do not bypass site access or retry a pending write.
