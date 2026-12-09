import {createPublicKey,verify,randomUUID} from 'node:crypto';
import {canonicalJson,catalogHash,sha256} from './tool-registry.js';
import type {Tool} from '@modelcontextprotocol/sdk/types.js';

export const COMPATIBILITY_CODES=[
 'MCP_TOOL_REFRESH_REQUIRED','MCP_TOOL_REFRESH_SUSPECTED','MCP_CLIENT_CATALOG_UNKNOWN','MCP_SERVER_UPDATE_REQUIRED','MCP_PROTOCOL_UNSUPPORTED','MCP_NOTIFICATION_UNSUPPORTED','TOOL_SCHEMA_MISMATCH','TOOL_NOT_EXPOSED','TOOL_PERMISSION_REQUIRED','WORKSPACE_ADMIN_APPROVAL_REQUIRED','TOOL_DISABLED_BY_ADMIN','TOOL_MARKETPLACE_REVIEW_PENDING','CONNECTOR_UPDATE_REQUIRED','CENTER_UPDATE_REQUIRED','OAUTH_SCOPE_REQUIRED','AUTHORIZATION_REQUIRED','WORDPRESS_PERMISSION_REQUIRED','CAPABILITY_NOT_SUPPORTED','SITE_BLOCKED','QUOTA_EXHAUSTED','COMPATIBILITY_CHECK_FAILED','OPERATION_OUTCOME_UNKNOWN',
]as const;
export type CompatibilityCode=typeof COMPATIBILITY_CODES[number];
export type Locale='en'|'fa'|'de';
export type ExecutionPath={tools:string[];minimum_connector_version:string|null;minimum_mcp_version:string;minimum_center_version:string;oauth_scopes:string[];local_permissions:string[];native_operations:string[];mode:'read'|'write';description:string};
export type Capability={id:string;label:string;risk:string;plugin_dependency:string|null;execution_paths:ExecutionPath[]};
export type CapabilityManifest={version:string;capability_manifest_version?:string;capabilities:Capability[]};
export type ClientEvidence={source?:'host_inventory'|'user_report'|'signed_inventory';tool_names?:string[];catalog_hash?:string;attestation?:{issuer:string;payload:string;signature:string}};
type TrustedInventory={tool_names:string[];catalog_hash?:string;tool_hashes?:Record<string,string>;disabled_tools?:string[];approval_required_tools?:string[];marketplace_pending_tools?:string[];issuer:string};
type HostKey={public_key_pem:string;claims:('inventory'|'workspace_policy'|'marketplace_review')[]};
export function verifyHostInventory(evidence:ClientEvidence|undefined,owner:string,keys:Record<string,HostKey>,now=Date.now()):TrustedInventory|null {
 const a=evidence?.attestation;if(!a||!keys[a.issuer]||a.payload.length>65000||a.signature.length>200)return null;
 try{
  const key=keys[a.issuer],publicKey=createPublicKey(key.public_key_pem);if(publicKey.asymmetricKeyType!=='ed25519')return null;
  const bytes=Buffer.from(a.payload,'base64url');if(!verify(null,bytes,publicKey,Buffer.from(a.signature,'base64url')))return null;
  const p=JSON.parse(bytes.toString('utf8'));
  if(p.audience!=='wordrava-mcp'||p.owner_id!==owner||!Number.isInteger(p.issued_at)||!Number.isInteger(p.expires_at)||p.issued_at>now/1000+15||p.issued_at<now/1000-300||p.expires_at<now/1000||p.expires_at-p.issued_at>300||!key.claims.includes('inventory'))return null;
  if(!Array.isArray(p.tool_names)||p.tool_names.length>600||!p.tool_names.every((n:unknown)=>typeof n==='string'&&/^[a-zA-Z0-9_]{1,100}$/.test(n)))return null;
  const result:TrustedInventory={issuer:a.issuer,tool_names:[...new Set<string>(p.tool_names)]};
  if(/^[a-f0-9]{64}$/.test(p.catalog_hash??''))result.catalog_hash=p.catalog_hash;
  if(p.tool_hashes&&typeof p.tool_hashes==='object')result.tool_hashes=Object.fromEntries(Object.entries(p.tool_hashes).filter((entry):entry is [string,string]=>result.tool_names.includes(entry[0])&&typeof entry[1]==='string'&&/^[a-f0-9]{64}$/.test(entry[1])));
  if(key.claims.includes('workspace_policy')){for(const field of ['disabled_tools','approval_required_tools']as const)if(Array.isArray(p[field]))result[field]=p[field].filter((n:unknown)=>typeof n==='string'&&/^[a-zA-Z0-9_]{1,100}$/.test(n)).slice(0,600);}
  if(key.claims.includes('marketplace_review')&&Array.isArray(p.marketplace_pending_tools))result.marketplace_pending_tools=p.marketplace_pending_tools.filter((n:unknown)=>typeof n==='string'&&/^[a-zA-Z0-9_]{1,100}$/.test(n)).slice(0,600);
  return result;
 }catch{return null;}
}
export function atLeast(actual:string|null|undefined,minimum:string|null){
 if(minimum===null)return true;if(!actual||!/^\d+\.\d+\.\d+(?:[-+].*)?$/.test(actual))return false;
 const a=actual.split(/[.+-]/).slice(0,3).map(Number),b=minimum.split('.').map(Number);
 for(let i=0;i<3;i++){if(a[i]>b[i])return true;if(a[i]<b[i])return false;}return true;
}
export const documentationDefaults={
 connect_chatgpt:'https://developers.openai.com/plugins/deploy/connect-chatgpt',
 workspace_admin:'https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt',
 dynamic_tools:'https://developers.openai.com/api/docs/guides/custom-mcp-server',
 marketplace_review:'https://developers.openai.com/plugins/deploy/app-review',
 mcp_protocol:'https://modelcontextprotocol.io/',
 mcp_notifications:'https://ts.sdk.modelcontextprotocol.io/v2/migration/support-2026-07-28',
};
export function localeOf(value:unknown):Locale{return value==='fa'||value==='de'?value:'en';}
export function refreshGuidance(locale:Locale,confirmed=false,outcomeUnknown=false){
 const text={
  en:{title:confirmed?'WordRava — ChatGPT tool refresh required':'WordRava — check the ChatGPT tool connection',summary:confirmed?'A trusted client inventory confirms that required tools are missing from this connection.':'WordRava exposes the requested functionality. Its visibility inside ChatGPT is not verified; refreshing is a diagnostic step if the tools are missing.',steps:['Compatible backend updates use the existing published tools automatically; keep the existing site pairing and OAuth connection.','Where ChatGPT offers Dynamic tools, enable it once and review the new-tool policy. Existing workspace decisions remain authoritative.','If a required named tool is still missing, open ChatGPT on the web and locate WordRava in Plugins or the legacy Apps management page.','Open connection details and choose Refresh if available; review any changed tool permissions.','For a managed workspace, ask its administrator to review Tool control and apply or publish permitted changes. Exact labels can vary.','Start a new conversation, select WordRava, and rediscover the tools. Confirm that the required operation is available.',outcomeUnknown?'Inspect the original request result and native state first. Never retry a write with a different request ID.':'Check any previous operation result before retrying. Reuse the original request ID for the same approved operation.'],limits:'WordRava cannot force ChatGPT to refresh or enable dynamic discovery. Workspace controls and marketplace review still apply. Reinstalling the WordPress plugin is unnecessary for a client-only catalog problem.'},
  fa:{title:confirmed?'WordRava — تازه‌سازی ابزارهای ChatGPT لازم است':'WordRava — اتصال ابزارهای ChatGPT را بررسی کنید',summary:confirmed?'فهرست معتبر سمت مشتری تأیید می‌کند که ابزارهای لازم در این اتصال موجود نیستند.':'قابلیت درخواستی روی WordRava وجود دارد؛ دسترسی ChatGPT به آن تأیید نشده است. اگر ابزار دیده نمی‌شود، تازه‌سازی یک مرحلهٔ تشخیصی است.',steps:['به‌روزرسانی‌های سازگار سرور از همان ابزارهای موجود استفاده می‌کنند؛ اتصال سایت و مجوز ChatGPT را نگه دارید.','اگر Dynamic tools در حساب یا فضای کاری شما موجود است، یک بار آن را فعال و سیاست ابزارهای جدید را بررسی کنید؛ تصمیم مدیر حفظ می‌شود.','اگر ابزار مشخصی همچنان دیده نمی‌شود، در نسخهٔ وب ChatGPT، وردروا را در Plugins یا مدیریت قدیمی Apps پیدا کنید.','جزئیات اتصال را باز کنید و در صورت وجود Refresh را بزنید؛ مجوز ابزارهای تغییرکرده را بررسی کنید.','در فضای کاری سازمانی، از مدیر بخواهید Tool control و انتشار یا اعمال تغییرات مجاز را بررسی کند. نام بخش‌ها ممکن است متفاوت باشد.','گفت‌وگوی جدیدی باز کنید، WordRava را انتخاب کنید و وجود ابزار موردنیاز را دوباره بررسی کنید.',outcomeUnknown?'ابتدا نتیجهٔ درخواست اصلی و وضعیت واقعی سایت را بررسی کنید. عملیات نوشتن را با شناسهٔ دیگری تکرار نکنید.':'پیش از تکرار، نتیجهٔ درخواست قبلی را بررسی کنید؛ برای همان عملیات تأییدشده شناسهٔ اصلی را نگه دارید.'],limits:'وردروا نمی‌تواند تازه‌سازی ChatGPT یا کشف پویا را از راه دور فعال کند. کنترل مدیر و بررسی بازار همچنان معتبر است. مشکل فهرست ابزارهای مشتری نیاز به نصب دوبارهٔ افزونهٔ وردپرس ندارد.'},
  de:{title:confirmed?'WordRava — ChatGPT-Werkzeuge müssen aktualisiert werden':'WordRava — ChatGPT-Werkzeugverbindung prüfen',summary:confirmed?'Ein vertrauenswürdiges Client-Inventar bestätigt, dass erforderliche Werkzeuge in dieser Verbindung fehlen.':'WordRava stellt die gewünschte Funktion bereit. Ihre Sichtbarkeit in ChatGPT ist nicht bestätigt; bei fehlenden Werkzeugen ist eine Aktualisierung ein Diagnoseschritt.',steps:['Kompatible Backend-Updates nutzen vorhandene Werkzeuge automatisch; Website-Kopplung und OAuth bleiben bestehen.','Aktivieren Sie Dynamic tools einmal, falls verfügbar; die Werkzeugrichtlinien des Arbeitsbereichs gelten weiterhin.','Falls ein erforderliches benanntes Werkzeug fehlt, öffnen Sie ChatGPT im Browser und suchen Sie WordRava unter Plugins oder in der bisherigen Apps-Verwaltung.','Öffnen Sie die Verbindungsdetails und wählen Sie Refresh, falls verfügbar. Prüfen Sie geänderte Werkzeugrechte.','Bitten Sie in verwalteten Arbeitsbereichen den Administrator, Tool control und erforderliche Freigaben zu prüfen. Bezeichnungen können abweichen.','Beginnen Sie einen neuen Chat, wählen Sie WordRava und prüfen Sie die erforderlichen Werkzeuge erneut.',outcomeUnknown?'Prüfen Sie zuerst das Ergebnis der ursprünglichen Anfrage und den tatsächlichen Website-Zustand. Wiederholen Sie Schreibvorgänge niemals mit einer anderen Anfrage-ID.':'Prüfen Sie vor einem erneuten Versuch das bisherige Ergebnis. Verwenden Sie für denselben genehmigten Vorgang die ursprüngliche Anfrage-ID.'],limits:'WordRava kann weder die Aktualisierung in ChatGPT noch die dynamische Erkennung erzwingen. Arbeitsbereichsregeln und Marketplace-Prüfung bleiben wirksam. Bei einem reinen Client-Katalogproblem ist keine Neuinstallation des WordPress-Plugins nötig.'},
 };return text[locale];
}
export type CompatibilityInput={
 owner:string;documentationLinks?:Record<string,string>;tools:Tool[];executionTools?:Tool[];manifest:CapabilityManifest;capability?:string;mode?:'read'|'write';locale?:Locale;clientEvidence?:ClientEvidence;hostKeys?:Record<string,HostKey>;
 serverVersion:string;centerVersion?:string;connectorVersion?:string|null;recommendedVersion:string;scopes:string[];siteSelected?:boolean;siteBlocked?:boolean;
 localPermissions?:Record<string,boolean>|null;registryMatches?:boolean|null;priorOutcome?:'unknown'|'succeeded'|'failed';priorRequestId?:string;
};
/** Versions establish minima; paths, scopes and current runtime evidence establish usability. */
export function diagnoseCompatibility(input:CompatibilityInput){
 const hash=catalogHash(input.tools),names=new Set((input.executionTools??input.tools).map(t=>t.name)),locale=input.locale??'en';
 const trusted=verifyHostInventory(input.clientEvidence,input.owner,input.hostKeys??{});
 const reported=input.clientEvidence?.tool_names?.filter(n=>/^[a-zA-Z0-9_]{1,100}$/.test(n)).slice(0,600),visible=trusted?.tool_names??reported;
 const capability=input.manifest.capabilities.find(c=>c.id===input.capability);
 const paths=capability?.execution_paths.filter(p=>!input.mode||p.mode===input.mode)??[];
 let code:CompatibilityCode|null=null,confidence:'confirmed'|'suspected'|'unknown'='unknown',status='server_compatible_client_unknown';
 const evidence:string[]=[],serverPaths=paths.filter(p=>p.tools.every(n=>names.has(n))),versionPaths=serverPaths.filter(p=>atLeast(input.serverVersion,p.minimum_mcp_version)&&(!input.centerVersion||atLeast(input.centerVersion,p.minimum_center_version))&&(!input.siteSelected||atLeast(input.connectorVersion,p.minimum_connector_version)));
 let usable=versionPaths.filter(p=>p.oauth_scopes.every(s=>input.scopes.includes(s))&&(!input.localPermissions||p.local_permissions.every(s=>input.localPermissions![s]!==false)));
 const path=usable.find(p=>!visible||p.tools.every(n=>visible.includes(n)))??usable[0]??versionPaths[0]??serverPaths[0]??paths[0];
 const required=path?.tools??[],missing=visible?required.filter(n=>!visible.includes(n)):[];
 function fail(c:CompatibilityCode,why:string,certainty:'confirmed'|'suspected'|'unknown'='confirmed'){code=c;status=c.toLowerCase();confidence=certainty;evidence.push(why);}
 if(input.priorOutcome==='unknown')fail('OPERATION_OUTCOME_UNKNOWN','A saved operation has an uncertain outcome. Reconcile its original receipt and native state before any retry.');
 else if(input.siteBlocked)fail('SITE_BLOCKED','The owned site is blocked in the authoritative Center record.');
 else if(input.registryMatches===false)fail('MCP_SERVER_UPDATE_REQUIRED','The actual replica catalog differs from the release registry. Client refresh cannot repair an outdated server replica.');
 else if(input.capability&&!capability)fail('CAPABILITY_NOT_SUPPORTED','The requested capability identifier is absent from the implementation manifest.');
 else if(capability&&!serverPaths.length)fail('TOOL_NOT_EXPOSED','No complete registered server execution path exists for the requested capability.');
 else if(capability&&!versionPaths.length){
  const p=serverPaths[0];if(p&&!atLeast(input.serverVersion,p.minimum_mcp_version))fail('MCP_SERVER_UPDATE_REQUIRED','This operation requires a newer MCP implementation.');
  else if(p&&input.centerVersion&&!atLeast(input.centerVersion,p.minimum_center_version))fail('CENTER_UPDATE_REQUIRED','The required Center execution handler is unavailable at this version.');
  else if(input.siteSelected&&!input.connectorVersion)fail('COMPATIBILITY_CHECK_FAILED','The selected Connector version has not been observed. Inspect the connection before recommending an update.','unknown');
  else fail('CONNECTOR_UPDATE_REQUIRED','No current registered path supports the selected Connector version.');
 }else if(capability&&versionPaths.length&&!usable.length){
  const scopeMissing=versionPaths.every(p=>p.oauth_scopes.some(s=>!input.scopes.includes(s)));fail(scopeMissing?'OAUTH_SCOPE_REQUIRED':'WORDPRESS_PERMISSION_REQUIRED',scopeMissing?'The current OAuth grant lacks the required scope.':'A current site-local grant explicitly denies the operation.');
 }else if(capability&&trusted&&paths.some(p=>p.tools.some(n=>trusted.disabled_tools?.includes(n))))fail('TOOL_DISABLED_BY_ADMIN','A trusted host policy attestation identifies the disabled tool.');
 else if(capability&&trusted&&paths.some(p=>p.tools.some(n=>trusted.approval_required_tools?.includes(n))))fail('WORKSPACE_ADMIN_APPROVAL_REQUIRED','A trusted host policy attestation identifies pending workspace approval.');
 else if(capability&&trusted&&required.some(n=>trusted.marketplace_pending_tools?.includes(n)))fail('TOOL_MARKETPLACE_REVIEW_PENDING','A trusted review-status attestation identifies tools still awaiting review.');
 else if(capability&&missing.length)fail(trusted?'MCP_TOOL_REFRESH_REQUIRED':'MCP_TOOL_REFRESH_SUSPECTED',trusted?'A signed, owner-bound host inventory lacks all required tools for an otherwise supported operation.':'The caller reports missing tools, but WordRava cannot independently inspect ChatGPT tool visibility.',trusted?'confirmed':'suspected');
 else if(capability&&trusted&&required.some(n=>trusted.tool_hashes?.[n]&&trusted.tool_hashes[n]!==sha256(canonicalJson(input.tools.find(t=>t.name===n)))))fail('TOOL_SCHEMA_MISMATCH','A trusted client snapshot has a different definition for a required tool.');
 else if(capability){status=trusted?'compatible':'server_compatible_client_unknown';confidence=trusted?'confirmed':'unknown';evidence.push('At least one registered execution path satisfies the known version, scope and local-grant checks. Object-specific native permissions are checked at execution.');}
 else evidence.push('The server catalog is observable. ChatGPT tool visibility and approval state are unknown unless independently attested.');
 const unknown=input.priorOutcome==='unknown',guidance=refreshGuidance(locale,code==='MCP_TOOL_REFRESH_REQUIRED',unknown);
 const refresh=code==='MCP_TOOL_REFRESH_REQUIRED'||code==='MCP_TOOL_REFRESH_SUSPECTED'||code==='TOOL_SCHEMA_MISMATCH';
 return{ok:code===null,error_code:code,error_message:code?(refresh?guidance.summary:evidence.at(-1)):null,severity:code?(String(confidence)==='suspected'?'warning':'error'):'info',compatibility_status:status,diagnosis_confidence:confidence,diagnosis_evidence:evidence,affected_capability:input.capability??null,required_tools:required,confirmed_missing_tools:trusted?missing:null,suspected_missing_tools:!trusted&&reported?missing:[],server_catalog_hash:hash,server_tool_count:input.tools.length,server_version:input.serverVersion,center_version:input.centerVersion??null,connector_version:input.connectorVersion??null,minimum_required_version:path?.minimum_connector_version??null,recommended_version:input.recommendedVersion,client_catalog_status:trusted?'attested':reported?'unverified_report':'unknown',client_catalog_hash:trusted?.catalog_hash??null,operation_executed:unknown||input.priorOutcome==='failed'?null:input.priorOutcome==='succeeded'?true:false,operation_status_scope:input.priorRequestId?'original_request':'compatibility_check_only',outcome_unknown:unknown,quota_charged:unknown?null:input.priorOutcome==='succeeded',retryable:code===null&&!input.priorOutcome,requires_user_action:!!code,requires_admin_action:['WORKSPACE_ADMIN_APPROVAL_REQUIRED','TOOL_DISABLED_BY_ADMIN','TOOL_MARKETPLACE_REVIEW_PENDING','WORDPRESS_PERMISSION_REQUIRED'].includes(code??''),next_action:unknown?'reconcile_original_request':input.priorOutcome==='failed'?'inspect_original_failed_result':refresh?'inspect_connection_and_rediscover_tools':code?'follow_verified_remediation':'use_an_authorized_execution_path',remediation_steps:refresh||unknown?guidance.steps:code?[evidence.at(-1)!]:[],update_guidance:guidance,official_documentation_links:input.documentationLinks??documentationDefaults,support_reference_id:randomUUID(),available_execution_paths:usable,plugin_dependency:capability?.plugin_dependency??null,native_permissions_verified:false,workspace_policy_status:trusted?.disabled_tools?'attested':'unknown',marketplace_review_status:trusted?.marketplace_pending_tools?'attested':'unknown'};
}
