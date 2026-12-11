import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,sign} from 'node:crypto';
import {diagnoseCompatibility,refreshGuidance,verifyHostInventory} from '../src/compatibility.ts';
import {canonicalJson,catalogHash} from '../src/tool-registry.ts';
const owner='12b186dd-0c1a-4a63-b354-ecc4c7647161';
const tools=['wordrava_capabilities','wordrava_read_post_meta','wordrava_write_wordpress'].map(name=>({name,inputSchema:{type:'object',properties:{}}}));
const path={tools:['wordrava_read_post_meta'],minimum_connector_version:'1.5.6',minimum_center_version:'1.5.6',minimum_mcp_version:'1.5.6',oauth_scopes:['content:read'],local_permissions:['allow_advanced_reads'],native_operations:['operation_read'],mode:'read',description:'Actual metadata path'};
const manifest={version:'1',capabilities:[{id:'post_metadata',label:'Post metadata',risk:'protected_read',plugin_dependency:null,execution_paths:[path]}]};
const base={owner,tools,manifest,capability:'post_metadata',serverVersion:'1.6.9',centerVersion:'1.6.9',connectorVersion:'1.5.7',recommendedVersion:'1.6.9',siteSelected:true,scopes:['sites:read','content:read'],registryMatches:true};
const {publicKey,privateKey}=generateKeyPairSync('ed25519');const keys={fixture:{public_key_pem:publicKey.export({format:'pem',type:'spki'}),claims:['inventory','workspace_policy','marketplace_review']}};
function attested(extra={}){const now=Math.floor(Date.now()/1000),p={audience:'wordrava-mcp',owner_id:owner,issued_at:now,expires_at:now+120,tool_names:['wordrava_capabilities'],...extra};const bytes=Buffer.from(canonicalJson(p));return{source:'signed_inventory',attestation:{issuer:'fixture',payload:bytes.toString('base64url'),signature:sign(null,bytes,privateKey).toString('base64url')}};}
test('identical product versions with a reported legacy tool snapshot yield suspected refresh, no mutation or quota',()=>{
 const r=diagnoseCompatibility({...base,clientEvidence:{source:'host_inventory',tool_names:['wordrava_capabilities']}});assert.equal(r.error_code,'MCP_TOOL_REFRESH_SUSPECTED');assert.equal(r.diagnosis_confidence,'suspected');assert.equal(r.confirmed_missing_tools,null);assert.equal(r.operation_executed,false);assert.equal(r.quota_charged,false);assert.equal(r.client_catalog_hash,null);
 const unknown=diagnoseCompatibility(base);assert.equal(unknown.ok,true);assert.equal(unknown.client_catalog_status,'unknown');assert.equal(unknown.requires_user_action,false);assert.notEqual(unknown.compatibility_status,'fully_synchronized');
});
test('only signed, current and owner-bound host evidence can confirm missing tools or approval state',()=>{
 let r=diagnoseCompatibility({...base,clientEvidence:attested(),hostKeys:keys});assert.equal(r.error_code,'MCP_TOOL_REFRESH_REQUIRED');assert.deepEqual(r.confirmed_missing_tools,['wordrava_read_post_meta']);
 assert.equal(verifyHostInventory(attested({owner_id:'foreign'}),owner,keys),null);assert.equal(verifyHostInventory(attested({expires_at:1}),owner,keys),null);
 r=diagnoseCompatibility({...base,clientEvidence:attested({tool_names:tools.map(t=>t.name),disabled_tools:['wordrava_read_post_meta']}),hostKeys:keys});assert.equal(r.error_code,'TOOL_DISABLED_BY_ADMIN');
 r=diagnoseCompatibility({...base,clientEvidence:{source:'user_report',tool_names:[],marketplace_pending_tools:['wordrava_read_post_meta']}});assert.notEqual(r.error_code,'TOOL_MARKETPLACE_REVIEW_PENDING');
});
test('compatible older implementations and approved existing alternatives never force unnecessary updates',()=>{
 let r=diagnoseCompatibility({...base,connectorVersion:'1.5.6',serverVersion:'1.5.7',centerVersion:'1.5.7'});assert.equal(r.ok,true);assert.equal(r.requires_user_action,false);
 const fallback={...path,tools:['wordrava_write_wordpress'],minimum_connector_version:'1.5.0',minimum_center_version:'1.5.0',minimum_mcp_version:'1.5.0'};
 r=diagnoseCompatibility({...base,manifest:{...manifest,capabilities:[{...manifest.capabilities[0],execution_paths:[path,fallback]}]},clientEvidence:attested({tool_names:['wordrava_write_wordpress']}),hostKeys:keys});assert.equal(r.ok,true);assert.deepEqual(r.required_tools,['wordrava_write_wordpress']);
 r=diagnoseCompatibility({...base,clientEvidence:attested({tool_names:tools.map(t=>t.name),catalog_hash:'a'.repeat(64)}),hostKeys:keys});assert.equal(r.ok,true,'an unrelated full-catalog hash difference is not a compatibility failure');
});
test('scope, local WordPress grants, server drift and unsupported capabilities are distinct diagnoses',()=>{
 for(const [changes,code]of [[{scopes:['sites:read']},'OAUTH_SCOPE_REQUIRED'],[{localPermissions:{allow_advanced_reads:false}},'WORDPRESS_PERMISSION_REQUIRED'],[{registryMatches:false},'MCP_SERVER_UPDATE_REQUIRED'],[{siteBlocked:true},'SITE_BLOCKED'],[{capability:'not_implemented'},'CAPABILITY_NOT_SUPPORTED'],[{connectorVersion:'1.5.0'},'CONNECTOR_UPDATE_REQUIRED']])assert.equal(diagnoseCompatibility({...base,...changes}).error_code,code);
 const r=diagnoseCompatibility({...base,connectorVersion:null});assert.equal(r.diagnosis_confidence,'unknown');assert.equal(r.error_code,'COMPATIBILITY_CHECK_FAILED');
});
test('uncertain writes require original-receipt reconciliation regardless of tool refresh',()=>{
 const r=diagnoseCompatibility({...base,priorOutcome:'unknown',priorRequestId:'a-request',clientEvidence:{tool_names:[]}});assert.equal(r.error_code,'OPERATION_OUTCOME_UNKNOWN');assert.equal(r.operation_executed,null);assert.equal(r.outcome_unknown,true);assert.equal(r.quota_charged,null);assert.equal(r.retryable,false);assert.equal(r.next_action,'reconcile_original_request');
});
test('English Persian German guidance uses explicit uncertainty and never promises remote ChatGPT control',()=>{
 for(const locale of ['en','fa','de']){const r=refreshGuidance(locale);assert.ok(r.title.length>10);assert.equal(r.steps.length,7);assert.ok(r.limits.length>50);assert.notEqual(r.title,refreshGuidance(locale,true).title);}
 assert.equal(catalogHash(tools).length,64);
});
