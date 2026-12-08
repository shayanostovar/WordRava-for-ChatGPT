# WordRava 1.6.4

Direct operation status now reports the actual persisted execution mode. A connection failure proven to occur before any HTTP request, or a native busy preflight before execution, can hand the original UUID to the authenticated outbound worker on Connector 1.6.3+. The exact signed body, expiry, site binding and native receipt store are shared across transports. The original OAuth authorization and permissions are rechecked. An earlier uncertain attempt is never converted into new work because a later connection fails.

After a lost response, outbound polling can reconcile a completed native receipt without running the operation again. Missing, executing and expired receipts do not permit replay. Duplicate delivery/completion cannot create another draft or charge a second successful operation. Native write exceptions after a partial commit remain uncertain rather than claiming that nothing happened.

Sanitized diagnostics include an operation reference, phase, stable error category, HTTP status where available and elapsed time. Raw responses, exception messages and credentials are not included. Direct terminal/approval status no longer spends an unnecessary polling interval in MCP.

Install the matching standard EN/FA Connector to enable the new worker path. Existing 1.6.2 direct handlers remain compatible; incompatible workers never receive a new-format delivery. Pairing, roles, exact approval digests, nonce checks and native access remain enforced. The approved purple/light interface and package language are unchanged. Standard native-source ZIPs remain separate from the pending protected RTL Market distribution.

See [update and tool-refresh guidance](UPDATES_AND_TOOL_REFRESH.md). This release changes status output metadata but keeps the 194 tool names. Server notifications and dynamic discovery are available where the host supports them; a directly connected custom ChatGPT app may need one Refresh and a new chat for the changed metadata.

The installer allowlist includes the enqueued workspace hotfix stylesheet. Packaging verifies literal runtime asset references and records a clean source commit. Earlier versioned ZIP bytes are retained.
