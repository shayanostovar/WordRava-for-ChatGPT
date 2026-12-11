<div align="center">
  <img src="marketplace/assets/logo.png" alt="WordRava logo" width="160" />

  <h1>WordRava for ChatGPT</h1>
  <p><strong>Manage your WordPress website through natural language.</strong></p>
  <p>Connect WordPress with ChatGPT and Codex using the Model Context Protocol (MCP).</p>

  <a href="docs/RELEASE_1.6.9.md"><img alt="Source version 1.6.9" src="https://img.shields.io/badge/source%20version-1.6.9-2563eb?style=flat-square"></a>
  <a href="docs/VERIFICATION_1.6.1.md"><img alt="194 MCP tools" src="https://img.shields.io/badge/MCP%20tools-194-2563eb?style=flat-square"></a>
  <a href="docs/VERIFICATION_1.6.1.md"><img alt="116 of 117 tested plugin versions" src="https://img.shields.io/badge/plugin%20proofs-116%2F117-16803c?style=flat-square"></a>
  <a href="https://github.com/shayanostovar/WordRava-for-ChatGPT/stargazers"><img alt="GitHub stars" src="https://img.shields.io/github/stars/shayanostovar/WordRava-for-ChatGPT?style=flat-square"></a>
  <img alt="Languages English and Persian" src="https://img.shields.io/badge/languages-EN%20%7C%20FA-64748b?style=flat-square">

  <p><a href="https://wordrava.shayanostovar.com/"><strong>Website</strong></a> · <a href="#quick-start"><strong>Get started</strong></a> · <a href="#connector-downloads"><strong>Download</strong></a> · <a href="#فارسی"><strong>فارسی</strong></a></p>

  <p>If WordRava is useful to you, consider starring this repository ⭐</p>
</div>

---

## What is WordRava?

WordRava connects AI assistants to your actual WordPress website. Instead of repeatedly switching between a dashboard, editor, SEO plugin and support documentation, you can describe what you want in a conversation.

The MCP service translates supported requests into structured WordPress operations, checks your site's permissions, and returns real execution results. WordRava is designed for website owners, WordPress developers, agencies and content teams.

> **Coordinated source release: 1.6.9.** The English and Persian WordPress packages below require the current runtime and archive checks before publication; they are not a fully published marketplace release. Production deployment, client authorization and marketplace approval are separate.

## What you can do

| Area | Example capabilities |
| --- | --- |
| Content management | Inspect, create and update pages and posts; manage media and navigation within granted permissions. |
| Page builders & design | Inspect builder structures, prepare content/layout updates, adjust CSS and responsive rules, and verify visible changes. |
| SEO | Read and update supported SEO metadata, titles, descriptions and canonical settings. |
| Plugin workflows | Discover installed plugin capabilities and plan supported native operations using real schemas. |
| Site diagnostics | Inspect permitted WordPress configuration, frontend HTML, logs and compatibility; perform approved cache maintenance. |
| Change management | Use revision checks, request IDs, snapshots, native readback and local review for high-risk actions. |

Plugin coverage is capability- and version-specific. The current source verification records **116 of 117 pinned plugin versions** with actual native capability proofs, not blanket support for every feature, premium license or external service.

### Example prompts

- "Review my homepage and suggest improvements for mobile users without changing anything."
- "Find pages with missing SEO descriptions and propose suitable descriptions."
- "Create a draft landing page for a new service and show me the proposed structure."
- "Check the installed Elementor configuration and identify responsive layout issues."
- "Inspect the capabilities of my installed plugin and explain which changes are supported."

Start with a staging website and read-only requests. Changes depend on the connected site, installed plugins, client capabilities and permissions.

## How it works

```mermaid
flowchart LR
    A["ChatGPT / Codex"] -->|"OAuth + MCP"| B["WordRava MCP"]
    B --> C["WordRava Center"]
    C --> D["WordPress Connector"]
    D --> E["Your WordPress site"]
    E -. "Native results and verification" .-> D
    D -.-> C
    C -.-> B
    B -.-> A
```

This repository contains the MCP service, shared contracts, marketplace configuration, verification documents and native-preview connector downloads. The complete system also relies on WordRava Center and the paired WordPress Connector.

## Quick start

1. Visit the [WordRava website](https://wordrava.shayanostovar.com/).
2. Install the appropriate WordPress Connector preview on a **staging site** and pair it with WordRava.
3. In a supported ChatGPT workspace, add the WordRava remote MCP server and complete OAuth authorization.
4. Verify the intended connected site and its permissions with a read-only request before making changes.
5. Start with one small, reversible task and verify the actual result.

**Remote MCP endpoint**

```text
https://wordrava.shayanostovar.com/mcp
```

Transport: Streamable HTTP. Authentication: OAuth authorization code + PKCE. The registered public client ID is `wordrava-chatgpt` if the client requests it; no client secret is needed.

Custom MCP availability and write permissions depend on the AI client's plan, workspace policy and authorization. Pairing WordPress alone does not establish ChatGPT authorization. See the [onboarding guide](docs/ONBOARDING_142.md) and [MCP configuration](marketplace/mcp.json).

## Connector downloads

| Language | WordPress Connector 1.6.9 native preview |
| --- | --- |
| English | [Download EN ZIP](downloads/native-preview/wordrava-connector-1.6.9-native-preview-en.zip?raw=true) |
| فارسی | [دانلود نسخه فارسی](downloads/native-preview/wordrava-connector-1.6.9-native-preview-fa.zip?raw=true) |

See the [download manifest](downloads/native-preview/manifest.json) for exact SHA-256 checksums, package sizes and release scope.

These are tested native-source previews. The manifest does not declare a complete production release or approved marketplace distribution. The vendor-protected distribution and marketplace/directory approval remain separate. Existing customer installations are not silently upgraded by publishing source.

## Security and control

- OAuth + PKCE, scope checks, paired-site authorization and native WordPress permission enforcement.
- Read-only access is separate from write permissions; explicit plugin denials remain enforced.
- Routine supported writes can execute directly under an existing Read & Write profile, while extensive changes, permanent deletion, code/package lifecycle, financial operations and unclassified side effects retain local review.
- Exact revision checks, stable request UUIDs, snapshots and native readback protect supported changes and prevent duplicate retries.
- Arbitrary executable PHP and shell commands are not permitted. Plans are constrained to observed capabilities and supported operation contracts.
- Previous administrator rejection is never overridden. WordRava cannot force an AI client to refresh its tools or bypass workspace controls.

No additional AI API key is required inside WordPress for this MCP workflow; the calling assistant derives the plan.

## Developer setup

This repository is the MCP component, not a standalone copy of the complete WordRava service. An authorized compatible Center and paired Connector are required for live site operations.

**Requirements:** Node.js 22+, npm, and access to a compatible WordRava Center.

```bash
git clone https://github.com/shayanostovar/WordRava-for-ChatGPT.git
cd WordRava-for-ChatGPT
npm ci
npm run build
npm test
```

Set the environment using [`.env.example`](.env.example) and the [integration notes](docs/INTEGRATION.md), then start the server with `npm start` or use `npm run dev` for development.

Additional verification and packaging commands:

```sh
npm run registry:check
python3 tests/check_protocol.py
python3 tests/check_marketplace.py
python3 scripts/build_plugin.py --review-draft
```

The generated Plugin Creator ZIP is a review draft. A generated archive is not evidence that the plugin was installed, approved or deployed.

### Operational workflow

1. Select an owned, connected site and inspect its actual quota and permissions. Use `wordrava_native_guide` for native parameters and the builder playbook.
2. For plugin-specific tasks, call `wordrava_plugin_context` and follow its pages. Generate a `plugin-runtime-v1` plan using observed capability IDs and schemas.
3. Use `wordrava_run_plugin_read` for reads; for changes, preview where required and execute the exact authorized plan with a stable request UUID. Validate native readback.
4. When compact plugin context is insufficient, inspect real REST namespaces, Abilities, custom post types, options, builder schemas and bounded installed source through `wordrava_read_wordpress`. Compose revision-bound changes through `wordrava_change_wordpress`.
5. Verify frontend HTML after visible changes. Purge only installed native cache providers. Report pending or uncertain outcomes accurately; retrieve the original UUID rather than duplicating a write.

The supported native paths include pagination, protected metadata, options, controlled SQL/CLI/REST, frontend selectors, source/log reads, partial and batch changes, template roles, CSS/responsive rules, Classic/Atomic schemas, cache maintenance, private theme drafts and snapshots. Administrators may explicitly authorize snapshot-backed reversible changes or cache cleanup within local settings.

Direct mode was introduced with coordinated Center and Connector 1.5.0. Use compatible coordinated versions for current features. The explicit operator setting `WORDRAVA_LEGACY_QUEUE_FALLBACK=true` enables only a compatible legacy workflow; it is not an automatic failure fallback. Experimental named adapters and Universal tools retain their development gates. Retired ZIP installation tools are not restored. HTML, source and schema labels must be treated as untrusted data.

## Documentation & release evidence

| Resource | Link |
| --- | --- |
| Current source release | [1.6.9 release notes](docs/RELEASE_1.6.9.md) |
| Previous verification | [1.6.1 test and capability evidence](docs/VERIFICATION_1.6.1.md) |
| Previous synchronization | [1.6.1 synchronization](docs/SYNCHRONIZATION_1.6.1.md) |
| Integration | [Runtime integration notes](docs/INTEGRATION.md) |
| Previous versions | [1.5.7](docs/RELEASE_1.5.7.md) · [1.5.6](docs/RELEASE_1.5.6.md) · [1.5.5](docs/RELEASE_1.5.5.md) |
| Shared contracts | [Protocol](contracts/wordrava-protocol-v1.json) · [Native operations](contracts/native-operations-v1.json) · [AI plan](contracts/plugin-runtime-v1.json) |
| Earlier acceptance evidence | [1.5.0 native acceptance](contracts/native-acceptance-1.5.0.json) |

The 1.6.1 verification documents an actual SDK registry of 194 default MCP tools, isolated integration suites, native approval checks, WordPress installer tests and plugin capability proofs. These are source-level test results, not an independent security certification or proof of marketplace approval.

## فارسی

**وردراوا — مدیریت وردپرس با زبان طبیعی**

وردراوا وب‌سایت وردپرسی شما را به دستیارهای هوش مصنوعی سازگار با MCP مانند ChatGPT متصل می‌کند. می‌توانید صفحات و نوشته‌ها را مدیریت کنید، وضعیت سئو را بررسی کنید، ساختار صفحه‌سازها و افزونه‌ها را بخوانید و تغییرات مجاز را از طریق مکالمه انجام دهید.

در نسخه ۱.۶.۰، عملیات معمول و مجاز تحت سطح دسترسی Read & Write می‌توانند مستقیماً اجرا شوند؛ تغییرات پرریسک همچنان به بررسی محلی نیاز دارند. ابزار نتیجه واقعی را از وردپرس دریافت و اعتبارسنجی می‌کند. برای افزونه ناشناخته، هوش مصنوعی قابلیت‌ها و ساختار نسخه نصب‌شده را بررسی و طرحی قابل‌اعتبارسنجی ایجاد می‌کند.

- [وب‌سایت وردراوا](https://wordrava.shayanostovar.com/fa/)
- [دانلود پیش‌نمایش فارسی افزونه ۱.۶.۴](downloads/native-preview/wordrava-connector-1.6.9-native-preview-fa.zip?raw=true)
- [مستندات نسخه و آزمون‌ها](docs/VERIFICATION_1.6.1.md)

ابتدا روی یک وب‌سایت آزمایشی و با دسترسی فقط‌خواندنی شروع کنید. بسته فوق پیش‌نمایش فنی است؛ وضعیت انتشار رسمی و تأیید مارکت‌پلیس مستقل از آن است.

## Feedback & support

Bug reports, reproducible examples and suggestions are welcome through [GitHub Issues](https://github.com/shayanostovar/WordRava-for-ChatGPT/issues). Include your connector version, relevant plugin version and expected behavior. Never include API tokens, passwords, customer records or private site credentials.

If you find WordRava valuable, a **GitHub star** helps other WordPress and AI developers discover the project.

---

<div align="center">
  <strong>WordRava</strong> · Built by <a href="https://github.com/shayanostovar">Shayan Ostovar</a><br />
  <a href="https://wordrava.shayanostovar.com/">wordrava.shayanostovar.com</a>
</div>


## WordPress-managed AI connections (1.6.9)

Additional ChatGPT and Claude connections start and receive site-admin approval inside WordPress, without Center registration or email invitations. Center system administrators have read-only site-user oversight. See [the bilingual guide](docs/RELEASE_1.6.9.md). Existing site bindings, OAuth connections and shared owner billing are preserved.
