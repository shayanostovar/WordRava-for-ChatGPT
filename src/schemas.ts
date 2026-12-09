import { z } from 'zod/v3';

// Successful structured results are explicit. Error results use isError and a
// separate JSON-text { ok:false, error:{code,message,...} } envelope and never raw traces.
export const queuedJobSchema = z.object({
  approval_url:z.string().url().nullable().optional(),
  approval_reason:z.string().max(100).nullable().optional(),
  operation: z.enum(['queued','completed','approval_required','in_progress','outcome_unknown']), job_id: z.string().uuid().optional(), operation_id:z.string().uuid().optional(),status: z.string(), execution_mode:z.enum(['direct','outbound_polling']).optional(),
  poll_after_seconds: z.number().nonnegative().optional(), reused: z.boolean().optional(),
  next_step: z.string(),
  requires_local_human_approval: z.boolean().optional(),
  result: z.string().nullable().optional(), automatic_wake_available:z.boolean().optional(), last_worker_poll_utc:z.string().nullable().optional(),
});
export const jobStatusSchema = z.object({
  job_id: z.string().uuid(), kind: z.string(), status: z.string(),
  result: z.string().nullable(), execution_mode: z.enum(['direct','outbound_polling']),
  approval_url:z.string().url().nullable().optional(),approval_reason:z.string().nullable().optional(),
  pending_seconds: z.number().nonnegative().nullable(), next_action: z.string().nullable(),
  automatic_wake_available:z.boolean().optional(), last_worker_poll_utc:z.string().nullable().optional(),
});
export const siteSchema = z.object({
  id: z.string().uuid(), url: z.string(), name: z.string(),
  wordPressVersion: z.string().nullable(), connectorVersion: z.string().nullable(),
  isBlocked: z.boolean(),
});
export const updateAdviceSchema = z.object({component:z.string(),installed_version:z.string(),latest_version:z.string(),update_available:z.boolean(),download_page_url:z.string().url(),site_id:z.string().uuid().optional()});
export const sitesSchema = z.object({ items: z.array(siteSchema), language:z.enum(['en','fa']).optional(), selection_required:z.boolean().optional(), selection_question:z.string().optional(), quota_policy:z.literal('shared_account').optional(),update_notifications:z.array(updateAdviceSchema).optional() });
export const quotaSchema = z.object({
  site_id: z.string().uuid(), site_name: z.string(), site_url: z.string(),
  plan: z.string(), plan_source: z.string(), used: z.number(), reserved: z.number(),
  failed: z.number(), effective_used: z.number(), limit: z.number(), remaining: z.number(),
  resets_at_utc: z.string(), measured_at_utc: z.string(), timezone: z.literal('UTC'),
  quota_policy: z.literal('shared_account'), accounting: z.string(),
});
export const accountUsageSchema = z.object({
  sites: z.array(quotaSchema), site_count: z.number(), used: z.number(), reserved: z.number(),
  failed: z.number(), effective_used: z.number(), remaining: z.number(), limit: z.number(),
  resets_at_utc: z.string(), measured_at_utc: z.string(), timezone: z.literal('UTC'),
  quota_policy: z.literal('shared_account'), note: z.string(),
});
export const capabilitySchema = z.object({
  center_version: z.string(), protocol_version: z.string(),
  quota_source: z.string(), site_blocking: z.boolean(), user_blocking: z.boolean(),
  remote_write_enabled: z.boolean(),
  native_builder_enabled: z.boolean().optional(), connector_async_operations: z.boolean(),
  universal_discovery_enabled: z.boolean(),
  plugin_runtime_enabled:z.boolean().optional(),plugin_runtime_schema_version:z.string().optional(),minimum_plugin_runtime_connector_version:z.string().optional(),
  connector_execution_mode: z.string(), immediate_execution_supported: z.boolean(),
  automatic_worker_wake_enabled:z.boolean().optional(), minimum_wake_connector_version:z.string().optional(), detailed_metadata_discovery:z.boolean().optional(),
  public_oauth_enabled: z.boolean(), quick_pairing_enabled: z.boolean(), passwordless_oauth_enabled: z.boolean(),
  mcp_version: z.string(), mcp_protocol_version: z.string(),
  mcp_protocol_revision:z.string().nullable().optional(),tool_catalog_version:z.string().optional(),tool_catalog_hash:z.string().optional(),tool_count:z.number().int().optional(),capability_manifest_version:z.string().optional(),
  compatibility:z.record(z.unknown()).optional(),client_tool_catalog_status:z.string().optional(),dynamic_tool_discovery:z.record(z.unknown()).optional(),notification_support:z.record(z.unknown()).optional(),capability_map:z.array(z.record(z.unknown())).optional(),
  replica_id:z.string().optional(),local_catalog_hash:z.string().optional(),desired_catalog_hash:z.string().nullable().optional(),shared_registry_observed_at_utc:z.string().nullable().optional(),registry_matches:z.boolean().nullable().optional(),client_catalog_status:z.string().optional(),legacy_universal_development_enabled:z.boolean().optional(),
});
const catalogEntry = z.object({
  kind: z.string(), scope: z.string(), requires_confirmation: z.boolean(),
  requires_local_human_approval: z.boolean().optional(),
  needs_revision: z.boolean().optional(), needs_expected_state: z.boolean().optional(),
  wordpress_opt_in: z.string().optional(),
});
export const catalogSchema = z.object({
  version: z.string(), site_id: z.string().uuid(),
  read: z.array(catalogEntry), write: z.array(catalogEntry), workflow: z.string(),
});
export const pairingStatusSchema = z.object({
  status: z.string(), site_id: z.string().uuid().nullable().optional(), next_step: z.string().optional(),
});
export const stagingSchema = z.object({
  source_url: z.string().url(), sha256: z.string().regex(/^[a-f0-9]{64}$/),
  size_bytes: z.number().int().positive(), file_name: z.string(), package_type: z.enum(['plugin', 'theme']),
  expires_at_utc: z.string(), expires_in: z.number().int().positive(), next_step: z.string(),
});
export const connectionHelpSchema = z.object({
  download_url: z.string().url(), documentation_url: z.string().url(), steps: z.array(z.string()),
});
