# WordRava 2.0.2 — standard EN/FA and MCP

Security and compatibility release of the self-distributed connector, Center and MCP.

- A second copy of the connector can no longer activate or cause a fatal error. Upgrades keep the existing connection and settings.
- Table names are bound through WordPress placeholders in search and controlled SQL reads. SQL functions that reveal the database account are rejected.
- Controlled SQL reads can no longer reach tables that were not granted, and they follow the personal data setting. Search results and page counts no longer reveal hidden values.
- Request input is validated before use, and private previews are tied to the current owner permissions.
- The 194 MCP tools, their input schemas and the protocol version are unchanged from 2.0.0.

The RTL Market edition is not part of this release. WordPress.org and OpenAI Marketplace have not approved this release.
