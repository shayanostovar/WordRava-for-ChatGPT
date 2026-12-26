# WordRava 2.0 development candidate

The MCP tool surface remains registered. Requests carry the exact operation
and stable identifier. The Center and WordPress connector enforce the
stored native WordPress authorization and the site's current grant.
A missing/revoked native grant returns `native_wordpress_connection_required`:
the user authorizes their WordPress identity once in the plugin dashboard.
Do not retry via legacy queue or request a new operation UUID.

On an autonomous site, do not request a second chat confirmation for an
already clearly authorized ordinary operation. Native WordPress capability
checks and explicit local scopes still apply. Custom CSS/JS/PHP belongs in
the native WordPress/WPCode editor; `custom_code_requires_wpcode` and
`custom_code_requires_native_editor` mean that the live site did not change. Never claim a draft is activated
or an uncertain direct result succeeded.

This branch is not production-ready until the coordinated migration and
independent infrastructure assessment are complete.

When a legacy job is retired during migration, preserve the original UUID and
inspect its actual result or WordPress state. Never automatically submit a
replacement mutation. The direct protocol integration tests cover this case;
the registered 194-tool catalog is unchanged.
