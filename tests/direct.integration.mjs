import { readAllTools } from './tool-pages.mjs';
function removeTestDirectory(path){const actual=realpathSync(path);const boundary=realpathSync(tmpdir());assert.equal(dirname(actual),boundary);assert.match(basename(actual),/^wordrava-/);rmSync(actual,{recursive:true,force:true});}
import assert from 'node:assert/strict';
import {spawn,execFileSync} from 'node:child_process';
import {once} from 'node:events';
import {mkdtempSync,readFileSync,rmSync,writeFileSync,mkdirSync,realpathSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname,basename} from 'node:path';
import https from 'node:https';
import http from 'node:http';
import {setTimeout as delay} from 'node:timers/promises';
import test from 'node:test';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StreamableHTTPClientTransport} from '@modelcontextprotocol/sdk/client/streamableHttp.js';
test('direct MCP results, permissions and original-UUID handoff never resubmit work',async t=>{
 const temp=mkdtempSync(join(tmpdir(),'wordrava-direct-'));const key=join(temp,'key.pem'),cert=join(temp,'cert.pem');execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=localhost','-addext','subjectAltName=DNS:localhost,IP:127.0.0.1','-keyout',key,'-out',cert],{stdio:'pipe'});
 const site='b2b8ee31-0711-4ca7-91df-28b941806abe',id='985e4ba0-b581-41c3-adfe-17af8ec7551f',requests=[],statuses=new Map();
 const center=https.createServer({key:readFileSync(key),cert:readFileSync(cert)},async(req,res)=>{
  let raw='';for await(const chunk of req)raw+=chunk;const body=raw?JSON.parse(raw):null;requests.push({path:req.url,body,id:req.headers['idempotency-key']});const reply=(data,status=200)=>{res.writeHead(status,{'content-type':'application/json'});res.end(JSON.stringify(data));};
  if(req.url==='/api/v1/oauth/session')return reply({owner_id:id,scope:req.headers.authorization==='Bearer readonly'?'sites:read content:read':'sites:read content:read content:write',token_type:'oauth'});
  if(req.url===`/api/v1/sites/${site}/execute`){
   const operation=JSON.parse(body.content).operation;if(operation==='read_post')return reply({error:'native_wordpress_connection_required'},409);if(operation==='read_options')return reply({error:'direct_connector_upgrade_required'},409);if(operation==='read_logs'){res.destroy();return;}
   const approval=operation==='theme_draft_publish',fallback=operation==='query_posts',uuid=req.headers['idempotency-key'];
   if(operation==='search_content'){statuses.set(uuid,{job_id:uuid,kind:body.kind,status:'direct_unknown',execution_mode:'outbound_polling',result:JSON.stringify({ok:false,error:'native_migration_verify_original_receipt',outcome_unknown:true}),pending_seconds:null,next_action:null});return reply({operation:'queued',operation_id:uuid,status:'pending',execution_mode:'outbound_polling',result:null,requires_local_human_approval:false,next_step:'Inspect original result.'});}
   const result=JSON.stringify({ok:true,result:{ok:true,operation,verified:true}});
   statuses.set(uuid,{job_id:uuid,kind:body.kind,status:approval?'direct_approval':fallback?'success':'direct_succeeded',execution_mode:fallback?'outbound_polling':'direct',result,pending_seconds:null,next_action:null,...(approval?{approval_url:'https://owned.example.org/wp-admin/admin.php?page=wordrava&wr_request='+uuid,approval_reason:'site_requires_every_request'}: {})});
   return reply({operation:fallback?'queued':approval?'approval_required':'completed',operation_id:uuid,status:fallback?'pending':approval?'direct_approval':'direct_succeeded',execution_mode:fallback?'outbound_polling':'direct',result:fallback?null:result,requires_local_human_approval:approval,approval_reason:approval?'site_requires_every_request':null,next_step:approval?'Approve once in WordPress.':'Inspect this result now.'});
  }
  if(req.url.startsWith(`/api/v1/sites/${site}/jobs/`)){const job=statuses.get(req.url.split('/').at(-1));return reply(job??{error:'not_found'},job?200:404);}
  return reply({error:'unexpected_queue_or_poll'},500);
 });await new Promise(r=>center.listen(0,'127.0.0.1',r));const probe=http.createServer();await new Promise(r=>probe.listen(0,'127.0.0.1',r));const port=probe.address().port;await new Promise(r=>probe.close(r));
 const child=spawn(process.execPath,['--import','tsx','src/server.ts'],{env:{...process.env,PORT:String(port),WORDRAVA_CENTER_URL:`https://127.0.0.1:${center.address().port}`,NODE_EXTRA_CA_CERTS:cert,WORDRAVA_LEGACY_QUEUE_FALLBACK:'false'},stdio:['ignore','pipe','pipe']});let log='';child.stdout.on('data',v=>log+=v);child.stderr.on('data',v=>log+=v);const clients=[];
 t.after(async()=>{for(const client of clients)await client.close();if(child.exitCode===null){child.kill('SIGTERM');await once(child,'exit');}center.closeAllConnections();await new Promise(r=>center.close(r));removeTestDirectory(temp);});
 for(let n=0;;n++){try{if((await fetch(`http://127.0.0.1:${port}/health`)).ok)break;}catch{}if(n>100||child.exitCode!==null)throw Error(log);await delay(50);}
 const connect=async token=>{const client=new Client({name:'direct-test',version:'1.5.0'});await client.connect(new StreamableHTTPClientTransport(new URL(`http://127.0.0.1:${port}/mcp`),{requestInit:{headers:{authorization:`Bearer ${token}`}}}));clients.push(client);return client;};const full=await connect('full'),read=await connect('readonly');
 assert.match(full.getInstructions()??'',/do not ask for a redundant chat confirmation/);
 mkdirSync('dist',{recursive:true});writeFileSync('dist/tool-catalog-1.6.9-direct.json',JSON.stringify((await readAllTools(full)),null,2)+'\n');
 const call=(operation,parameters={},write=false,client=full)=>client.callTool({name:write?'wordrava_change_wordpress':'wordrava_read_wordpress',arguments:{site_id:site,operation,parameters,...(write?{user_confirmed:true,request_id:id}:{})}});
 await t.test('read returns its completed result in one call without polling',async()=>{const r=await call('post_types');assert.equal(r.structuredContent.operation,'completed');assert.equal(r.structuredContent.execution_mode,'direct');assert.equal(JSON.parse(r.structuredContent.result).result.operation,'post_types');const request=requests.find(r=>r.path.endsWith('/execute'));assert.equal(request.body.kind,'native_read');assert.match(request.id,/^[a-f0-9-]{36}$/);});
 await t.test('write preserves exact parameters, confirmation and stable UUID',async()=>{const parameters={id:12,field:'post_content',expected_revision:'a'.repeat(64),find:'before',replace:'after',expected_matches:1};const r=await call('patch_post',parameters,true);assert.equal(r.structuredContent.operation_id,id);const last=requests.filter(r=>r.path.endsWith('/execute')).at(-1);assert.equal(last.id,id);assert.equal(last.body.confirmChanges,true);assert.deepEqual(JSON.parse(last.body.content),{operation:'patch_post',parameters});});
 await t.test('read-only OAuth scope rejects writes before sending an operation',async()=>{const before=requests.filter(r=>r.path.endsWith('/execute')).length;const r=await call('cache_clear',{targets:['object']},true,read);assert.equal(r.isError,true);assert.equal(JSON.parse(r.content[0].text).error.code,'insufficient_scope');assert.equal(requests.filter(r=>r.path.endsWith('/execute')).length,before);});
 await t.test('approval is an explicit state with no manual sync',async()=>{const r=await call('theme_draft_publish',{expected_revision:'a'.repeat(64)},true);assert.equal(r.structuredContent.operation,'approval_required');assert.equal(r.structuredContent.operation_id,id);assert.equal(r.structuredContent.approval_reason,'site_requires_every_request');});
 await t.test('old connector returns an actionable version requirement without a queue',async()=>{const r=await call('read_options',{names:['blogname']});assert.equal(r.isError,true);assert.equal(JSON.parse(r.content[0].text).error.code,'direct_connector_upgrade_required');});
 await t.test('revoked native grant never falls back to signed-only or queued execution',async()=>{const before=requests.length,r=await call('read_post',{id:12});assert.equal(r.isError,true);const error=JSON.parse(r.content[0].text).error;assert.equal(error.code,'native_wordpress_connection_required');assert.equal(error.no_legacy_fallback,true);assert.equal(error.requires_local_connection,true);assert.equal(requests.slice(before).filter(r=>r.path.endsWith('/execute')).length,1);assert.ok(requests.slice(before).every(r=>!r.path.includes('/jobs')));});
 await t.test('lost result preserves its UUID and never retries as another write',async()=>{const r=await call('read_logs');assert.equal(r.isError,true);const error=JSON.parse(r.content[0].text).error;assert.equal(error.code,'direct_result_unavailable');assert.equal(error.do_not_retry_with_new_id,true);assert.match(error.request_id,/^[a-f0-9-]{36}$/);});
 await t.test('no jobs or status calls were used',()=>assert.ok(requests.every(r=>!r.path.includes('/jobs'))));
 await t.test('direct terminal status is returned once with its real mode',async()=>{
  const uuid=requests.find(r=>r.path.endsWith('/execute')).id,before=requests.filter(r=>r.path.includes('/jobs/')).length;
  const r=await full.callTool({name:'wordrava_operation_status',arguments:{site_id:site,job_id:uuid}});assert.equal(r.structuredContent.execution_mode,'direct');assert.equal(r.structuredContent.status,'direct_succeeded');assert.equal(requests.filter(r=>r.path.includes('/jobs/')).length,before+1);
 });
 await t.test('Center handoff is observed using the same UUID without another submission',async()=>{
  const before=requests.filter(r=>r.path.endsWith('/execute')).length,r=await call('query_posts');assert.equal(r.structuredContent.operation,'completed');assert.equal(r.structuredContent.execution_mode,'outbound_polling');assert.equal(r.structuredContent.status,'success');assert.equal(JSON.parse(r.structuredContent.result).result.operation,'query_posts');
  assert.equal(requests.filter(r=>r.path.endsWith('/execute')).length,before+1);assert.equal(requests.filter(r=>r.path.includes('/jobs/')).at(-1).path,`/api/v1/sites/${site}/jobs/${r.structuredContent.operation_id}`);assert.ok(requests.every(r=>r.path!==`/api/v1/sites/${site}/jobs`));
 });
 await t.test('migration preserves unknown original UUID and never resubmits',async()=>{
  const before=requests.filter(r=>r.path.endsWith('/execute')).length,r=await call('search_content',{query:'fixture'});
  assert.equal(r.structuredContent.status,'direct_unknown');assert.equal(r.structuredContent.operation,'outcome_unknown');
  const uuid=r.structuredContent.operation_id,prev=requests.filter(r=>r.path.includes('/jobs/')).length;
  const status=await full.callTool({name:'wordrava_operation_status',arguments:{site_id:site,job_id:uuid}});
  assert.equal(status.structuredContent.status,'direct_unknown');assert.match(status.structuredContent.next_action,/do not replay automatically/);
  assert.equal(requests.filter(r=>r.path.includes('/jobs/')).length,prev+1);
  assert.equal(requests.filter(r=>r.path.endsWith('/execute')).length,before+1);
 });
 await t.test('direct approval status retains a usable review link without a polling loop',async()=>{
  const before=requests.filter(r=>r.path.includes('/jobs/')).length,r=await full.callTool({name:'wordrava_operation_status',arguments:{site_id:site,job_id:id}});assert.equal(r.structuredContent.status,'direct_approval');assert.match(r.structuredContent.approval_url,/wr_request=/);assert.equal(r.structuredContent.approval_reason,'site_requires_every_request');assert.equal(requests.filter(r=>r.path.includes('/jobs/')).length,before+1);
 });
});
