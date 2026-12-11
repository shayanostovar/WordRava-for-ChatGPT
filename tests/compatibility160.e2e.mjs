import {randomUUID} from 'node:crypto';
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn,execFileSync} from 'node:child_process';
import {once} from 'node:events';
import {readFileSync,writeFileSync,mkdtempSync,existsSync,unlinkSync,rmSync,realpathSync} from 'node:fs';
import {resolve,join,dirname,basename} from 'node:path';
import {tmpdir} from 'node:os';
import https from 'node:https';
import {setTimeout as delay} from 'node:timers/promises';
import {Client as LegacyClient} from '@modelcontextprotocol/sdk/client/index.js';
import {StreamableHTTPClientTransport as LegacyTransport} from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import {Client as ModernClient,StreamableHTTPClientTransport as ModernTransport} from '@modelcontextprotocol/client';

test('real frozen 40-tool client → current registry → signed native WordPress metadata snapshot/readback/frontend',{timeout:120000},async t=>{
 const root=resolve(process.cwd(),'../..'),readyPath=join(root,'.cache/160-compatibility-fixture.json'),temp=mkdtempSync(join(tmpdir(),'wordrava-compatibility160-'));
 if(existsSync(readyPath))unlinkSync(readyPath);
 const host=spawn(join(root,'.tools/dotnet/dotnet.exe'),[join(root,'release-1.6.0/WordRavaCenter/tests/WordRavaCenter.RuntimeTests/bin/Release/net10.0/WordRavaCenter.RuntimeTests.dll'),'--serve-compatibility'],{cwd:root,env:{...process.env,WORDRAVA_WORKSPACE_ROOT:root,ConnectionStrings__Database:'Host=127.0.0.1;Port=5437;Database=wordrava_source_ci;Username=wordrava_test;Password=local-test-only',DOTNET_CLI_HOME:join(root,'.cache/dotnet'),NUGET_PACKAGES:join(root,'.cache/nuget')},windowsHide:true,stdio:['ignore','pipe','pipe']});
 let hostLog='';host.stdout.on('data',d=>hostLog+=d);host.stderr.on('data',d=>hostLog+=d);
 let fixture,proxy,worker,client,modern;
 t.after(async()=>{
  await modern?.close().catch(()=>{});await client?.close().catch(()=>{});worker?.kill();
  if(fixture)await fetch(fixture.bridge+'/_fixture/stop',{headers:{'X-Fixture-Key':fixture.fixture_key}}).catch(()=>{});
  await Promise.race([once(host,'exit').catch(()=>{}),delay(3000)]);if(host.exitCode===null)host.kill();
  if(proxy){proxy.closeAllConnections();await new Promise(r=>proxy.close(r));}
  const actual=realpathSync(temp);assert.equal(dirname(actual),realpathSync(tmpdir()));assert.match(basename(actual),/^wordrava-compatibility160-/);rmSync(actual,{recursive:true,force:true});
 });
 for(let i=0;i<200&&!existsSync(readyPath)&&host.exitCode===null;i++)await delay(100);
 assert.ok(existsSync(readyPath),'Center fixture startup: '+hostLog.slice(-2500));fixture=JSON.parse(readFileSync(readyPath));
 const key=join(temp,'key.pem'),cert=join(temp,'cert.pem');execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=localhost','-addext','subjectAltName=DNS:localhost,IP:127.0.0.1','-keyout',key,'-out',cert],{stdio:'pipe'});
 proxy=https.createServer({key:readFileSync(key),cert:readFileSync(cert)},async(req,res)=>{try{const chunks=[];for await(const c of req)chunks.push(c);const response=await fetch(fixture.bridge+req.url,{method:req.method,headers:{...(req.headers.authorization?{Authorization:req.headers.authorization}:{}),...(req.headers['idempotency-key']?{'Idempotency-Key':req.headers['idempotency-key']}:{}),...(req.headers['if-none-match']?{'If-None-Match':req.headers['if-none-match']}:{}),'Content-Type':'application/json'},...(chunks.length?{body:Buffer.concat(chunks)}:{})});res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));}catch{res.writeHead(502);res.end();}});await new Promise(r=>proxy.listen(0,'127.0.0.1',r));
 const port=19670;worker=spawn(process.execPath,['--import','tsx','src/server.ts'],{cwd:process.cwd(),env:{...process.env,PORT:String(port),WORDRAVA_CENTER_URL:'https://localhost:'+proxy.address().port,NODE_EXTRA_CA_CERTS:cert},windowsHide:true,stdio:['ignore','pipe','pipe']});let workerLog='';worker.stdout.on('data',d=>workerLog+=d);worker.stderr.on('data',d=>workerLog+=d);
 for(let i=0;i<100;i++){try{const r=await fetch('http://127.0.0.1:'+port+'/health');if(r.ok)break;}catch{}await delay(100);}
 const endpoint=new URL('http://127.0.0.1:'+port+'/mcp');
 const state=()=>fetch(fixture.bridge+'/_fixture/state',{headers:{'X-Fixture-Key':fixture.fixture_key}}).then(r=>r.json());
 async function bridge(path,token=fixture.token,method='GET',body){const r=await fetch(fixture.bridge+path,{method,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});return{status:r.status,body:await r.json().catch(()=>null),headers:r.headers};}
 let catalog;for(let i=0;i<80;i++){catalog=await(await fetch(endpoint+'?catalog=1')).json();if(catalog.registry_matches!==null)break;await delay(100);}assert.equal(catalog.tool_count,194);assert.equal(catalog.registry_matches,true,'Replica consumed the shared database catalog: '+workerLog.slice(-1000));
 client=new LegacyClient({name:'WordRava frozen compatibility acceptance',version:'40-tool-cache'});let currentToken=fixture.token;const transport=new LegacyTransport(endpoint,{fetch:async(url,init)=>{const headers=new Headers(init?.headers);headers.set('Authorization','Bearer '+currentToken);return fetch(url,{...init,headers});}});await client.connect(transport);
 const excluded=new Set(['wordrava_read_post_meta','wordrava_change_wordpress','wordrava_read_wordpress','wordrava_native_write','wordrava_native_read','wordrava_capabilities']);const frozen=['wordrava_capabilities',...catalog.tools.filter(x=>!excluded.has(x.name)).slice(0,39).map(x=>x.name)];assert.equal(new Set(frozen).size,40);
 const before=await state();
 const diagnosis=await client.callTool({name:'wordrava_capabilities',arguments:{site_id:fixture.site_id,capability:'post_metadata',mode:'write',locale:'fa',client_evidence:{source:'host_inventory',tool_names:frozen}}});
 assert.equal(diagnosis.isError,undefined,JSON.stringify(diagnosis));const diagnostic=diagnosis.structuredContent.compatibility;assert.equal(diagnostic.error_code,'MCP_TOOL_REFRESH_SUSPECTED');assert.equal(diagnostic.diagnosis_confidence,'suspected');assert.equal(diagnostic.confirmed_missing_tools,null);assert.equal(diagnostic.operation_executed,false);assert.equal(diagnostic.quota_charged,false);assert.deepEqual(await state(),before,'Compatibility must not contact WordPress, create receipts or reserve quota');
 const all=[];let cursor;do{const page=await client.listTools(cursor?{cursor}:{});all.push(...page.tools);cursor=page.nextCursor;}while(cursor);assert.equal(all.length,194);assert.ok(all.some(x=>x.name==='wordrava_read_post_meta'));assert.equal(transport.sessionId?.length,36);
 async function native(operation,parameters,write=false,request_id){const result=await client.callTool({name:write?'wordrava_change_wordpress':'wordrava_read_wordpress',arguments:{site_id:fixture.site_id,operation,parameters,...(write?{user_confirmed:true,request_id}:{})}});assert.notEqual(result.isError,true,JSON.stringify(result));const receipt=result.structuredContent;assert.equal(receipt.status,'direct_succeeded',JSON.stringify(receipt));const envelope=JSON.parse(receipt.result);assert.equal(envelope.ok,true,JSON.stringify(envelope));return{receipt,result:envelope.result};}
 const id=fixture.wordpress.post_id;
 const read=await native('post_meta',{id,keys:['job_title','unrelated_sentinel']});
 writeFileSync(join(root,'.cache/160-meta-read.json'),JSON.stringify(read.result,null,2));
 const fields=read.result.metadata;assert.ok(fields,'Metadata shape: '+JSON.stringify(read.result));
 const job=Array.isArray(fields)?fields.find(x=>(x.key??x.meta_key)==='job_title'):fields.job_title;assert.equal(job.value,'Support engineer');
 const preview=await native('patch_preview',{operation:'patch_meta',parameters:{id,key:'job_title',expected_revision:job.revision,value:'Senior support engineer'}});
 const request_id=randomUUID();const changed=await native('patch_meta',{id,key:'job_title',expected_revision:job.revision,value:'Senior support engineer'},true,request_id);
 assert.ok(changed.result.snapshot_id,'A real native backup is required: '+JSON.stringify(changed.result));
 const after=await native('post_meta',{id,keys:['job_title','unrelated_sentinel']});const afterFields=after.result.metadata;
 const get=(name)=>Array.isArray(afterFields)?afterFields.find(x=>(x.key??x.meta_key)===name):afterFields[name];assert.equal(get('job_title').value,'Senior support engineer');assert.equal(get('unrelated_sentinel').value,fixture.wordpress.unrelated_sentinel);
 const frontend=await(await fetch('http://127.0.0.1:9670'+fixture.wordpress.frontend_path)).text();assert.match(frontend,/<p class="job-title">Senior support engineer<\/p>/);assert.ok(frontend.includes('Unrelated original content preserved.'));
 const hits=(await state()).native_http_requests;await native('patch_meta',{id,key:'job_title',expected_revision:job.revision,value:'Senior support engineer'},true,request_id);assert.equal((await state()).native_http_requests,hits,'Same UUID returns the existing Center receipt without replaying WordPress');
 const afterState=await state();assert.equal(afterState.oauth_preserved,true);assert.equal(afterState.pairing_binding_preserved,true);
 const context=await bridge('/api/v1/compatibility/context?site_id='+fixture.site_id,fixture.foreign_token);assert.ok([401,403,404].includes(context.status));
 const admin=await bridge('/api/v1/admin/mcp-registry',fixture.token);assert.equal(admin.status,403,'OAuth cannot gain registry administrator controls');const authorizedAdmin=await bridge('/api/v1/admin/mcp-registry',fixture.admin_token);assert.equal(authorizedAdmin.status,200);assert.equal(authorizedAdmin.body.expected.tool_catalog_hash,catalog.tool_catalog_hash);
 modern=new ModernClient({name:'WordRava modern deployment acceptance',version:'1.6.0'},{versionNegotiation:{mode:'auto'}});await modern.connect(new ModernTransport(endpoint,{requestInit:{headers:{Authorization:'Bearer '+fixture.readonly_token}}}));assert.equal(modern.getProtocolEra(),'modern');const modernTools=await modern.listTools();assert.ok(modernTools.tools.length>40);assert.ok(!modernTools.tools.some(x=>x.name==='wordrava_change_wordpress'));const oldInput=await modern.callTool({name:'wordrava_capabilities',arguments:{}});assert.equal(oldInput.structuredContent.mcp_protocol_revision,'2026-07-28');assert.equal(oldInput.structuredContent.client_catalog_status,'unknown');const sub=await modern.listen({toolsListChanged:true});assert.equal(sub.honoredFilter.toolsListChanged,true);await sub.close();
 const control=path=>fetch(fixture.bridge+path,{headers:{'X-Fixture-Key':fixture.fixture_key}});
 assert.equal((await control('/_fixture/observe')).status,200,'Center signs and consumes actual MCP telemetry');
 const observed=await state();assert.equal(observed.successful_changes_after_guidance,1,'Confirmed native write after guidance is counted without claiming ChatGPT refresh');assert.ok(observed.registry_events>0,'Signed observations are persisted in PostgreSQL: '+JSON.stringify(observed));await control('/_fixture/observe');assert.equal((await state()).registry_events,observed.registry_events,'Replica cursor and event IDs prevent duplicate ingestion');
 assert.equal((await fetch(new URL('/internal/registry/observations',endpoint))).status,401,'Internal telemetry is not public or OAuth-authorized');
 const sessionBefore=transport.sessionId;await control('/_fixture/rotate');currentToken=fixture.rotated_token;
 const refreshed=await client.callTool({name:'wordrava_capabilities',arguments:{}});assert.notEqual(refreshed.isError,true,JSON.stringify(refreshed));assert.equal(transport.sessionId,sessionBefore,'Access-token renewal preserves the same authorized MCP session');
 for(const locale of ['en','fa','de']){const doc=await fetch(fixture.bridge+'/api/v1/compatibility/help/'+locale);assert.equal(doc.status,200);assert.ok((await doc.text()).includes('lang="'+locale+'"'));}
 const report={ok:true,observed_at_utc:new Date().toISOString(),scope:'Actual MCP legacy/2026 transports → actual Center HTTP/PostgreSQL → cryptographically signed WordPress REST → actual native metadata revision/snapshot and frontend. Only site hostname mapping is fixture-specific.',frozen_client_tool_count:40,server_tool_count:all.length,catalog_hash:catalog.tool_catalog_hash,diagnosis:diagnostic.error_code,diagnosis_confidence:diagnostic.diagnosis_confidence,compatibility_no_execution_no_quota:true,post_id:id,original_request_id:request_id,snapshot_id:changed.result.snapshot_id,readback_verified:true,unrelated_fields_preserved:true,frontend_verified:true,same_request_not_replayed:true,oauth_preserved:afterState.oauth_preserved,pairing_preserved:afterState.pairing_binding_preserved,modern_protocol:'2026-07-28',modern_scope_filtered:true,admin_isolation:true,signed_telemetry_ingestion:true,verified_success_after_guidance:true,telemetry_deduplicated:true,access_token_renewal_preserved_session:true,localized_guidance_pages:['en','fa','de']};writeFileSync(join(root,'release-1.6.0/acceptance/compatibility160-real-e2e.json'),JSON.stringify(report,null,2)+'\n');
});
