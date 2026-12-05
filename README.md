# WordRava for ChatGPT 1.5.6

Current coordinated release: **1.6.0** — [release scope and verification](docs/RELEASE_1.6.0.md).

Current coordinated release: **1.5.7** — [release scope and verification](docs/RELEASE_1.5.7.md).

Version 1.5.6: 121 MCP tools, 119 native operations and 116 pinned plugin capability proofs. Standard EN/FA native previews are independent of the pending vendor-protected marketplace distribution. See [release scope and verification](docs/RELEASE_1.5.6.md).

WordRava connects WordPress to ChatGPT and Codex through OAuth + PKCE and a remote Streamable HTTP MCP service. Version 1.5.6 exposes 121 default tools, including direct native operations and structured AI plans for plugins without a named adapter. **By ShayanOstovar**.

در نسخهٔ جدید، ابزار نتیجهٔ واقعی را در همان فراخوانی دریافت می‌کند. هوش مصنوعی برای افزونهٔ ناشناخته ساختار نسخهٔ نصب‌شده را می‌خواند، منطق درخواست را به طرح قابل‌اعتبارسنجی تبدیل می‌کند و آن را از MCP اجرا و بررسی می‌کند.

## Operational workflow

1. Select an owned connected site and inspect the actual quota/permissions. Use `wordrava_native_guide` for native parameters and the builder playbook.
2. For a plugin-specific task, call `wordrava_plugin_context` and follow its pages. Generate a `plugin-runtime-v1` plan from the observed native capability IDs and schemas.
3. Use `wordrava_run_plugin_read`, or preview a change and execute the exact approved plan with a stable request UUID. Validate native readback before reporting success.
4. When a compact plugin context is insufficient, inspect real REST namespaces, Abilities, custom post types, options, builder schemas and bounded installed source through `wordrava_read_wordpress`. Compose revision-bound changes through `wordrava_change_wordpress`. A missing named adapter alone is not a reason to stop.
5. Verify actual frontend HTML after visible changes and purge only installed native cache providers. Report a pending approval or uncertain outcome accurately and retrieve the same UUID; do not duplicate the write.

Native tools cover the requested pagination, protected metadata, options, controlled SQL/CLI/REST, frontend selectors, source/log reads, partial/batch changes, template roles, CSS/responsive rules, Classic/Atomic schemas, cache maintenance, private theme drafts and snapshots. The backend preserves native WordPress capabilities and local approvals. An administrator may explicitly authorize snapshot-backed reversible changes or requested cache cleanup once in local Settings.

No extra AI API key is needed in WordPress: the calling AI derives the plan and sends it over MCP. Executable PHP, arbitrary shell commands, invented interfaces and catalog-only success claims are forbidden. HTML/source/schema labels remain untrusted data.

## Build and verification

```sh
npm ci
npm run build
npm test
python3 tests/check_protocol.py
python3 tests/check_marketplace.py
python3 scripts/build_plugin.py --review-draft
```

Direct mode requires Center and Connector 1.5.0. The explicit operator setting `WORDRAVA_LEGACY_QUEUE_FALLBACK=true` enables only the compatible legacy workflow; it is never an automatic failure fallback. Experimental named adapters and Universal tools retain their existing development gates.

[Shared protocol](contracts/wordrava-protocol-v1.json), [native operations](contracts/native-operations-v1.json), [AI plan contract](contracts/plugin-runtime-v1.json). Per-plugin functional evidence and repeatable real WordPress acceptance are maintained in the coordinated Connector source. Plugin support applies to the recorded native capabilities and versions, not every paid feature or external service.

The Plugin Creator ZIP is a review draft. Its existence does not mean it is installed, publicly approved or deployed. Existing OAuth identity, domain verification, review/scan requirements and complete three-channel Connector distribution gates remain applicable. Retired ZIP installation tools are not restored.

[نتیجهٔ آزمون‌های هماهنگ نسخهٔ 1.5.0](contracts/native-acceptance-1.5.0.json).

Standard WordPress 1.5.6 native preview installers: [Persian ZIP](downloads/native-preview/wordrava-connector-1.5.6-native-preview-fa.zip), [English ZIP](downloads/native-preview/wordrava-connector-1.5.6-native-preview-en.zip). Exact hashes and the independent pending RTL scope are recorded in [the download manifest](downloads/native-preview/manifest.json).
