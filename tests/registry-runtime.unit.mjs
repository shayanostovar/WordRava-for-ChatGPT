import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,sign,createHash,randomBytes} from 'node:crypto';
import {RegistryRuntime} from '../src/registry-runtime.ts';
import {catalogHash} from '../src/tool-registry.ts';
const read={name:'read',inputSchema:{type:'object',properties:{}},_meta:{securitySchemes:[{type:'oauth2',scopes:['content:read']}]}},write={...read,name:'write',_meta:{securitySchemes:[{type:'oauth2',scopes:['content:write']}]}};
function state(tools){return{format:'wordrava-tool-registry/1',tool_catalog_hash:catalogHash(tools),tool_catalog_version:'sha256:'+catalogHash(tools),tool_count:tools.length,tools,published_at_utc:null,recommended_version:'1.6.9',capability_manifest_version:'1'};}
test('replicas consume shared ETags, detect drift and notify only changed authorized catalogs',async t=>{
 const original=globalThis.fetch;t.after(()=>{globalThis.fetch=original;});let remote=state([read,write]),hits=0;
 globalThis.fetch=async(url,options)=>{assert.equal(url,'https://center.example/api/v1/mcp/tool-registry');hits++;if(options.headers['If-None-Match']==='"'+remote.tool_catalog_hash+'"')return new Response(null,{status:304});return Response.json(remote,{headers:{etag:'"'+remote.tool_catalog_hash+'"'}});};
 const local=state([read,write]),a=new RegistryRuntime('https://center.example','1.6.9',()=>local),b=new RegistryRuntime('https://center.example','1.6.9',()=>local);await Promise.all([a.poll(),b.poll()]);assert.equal(a.matches,true);assert.equal(b.matches,true);let reads=0,writes=0;a.onAuthorizedRevision('content:read',()=>reads++);b.onAuthorizedRevision('content:write',()=>writes++);
 remote=state([read,{...write,description:'Changed write contract'}]);await Promise.all([a.poll(),b.poll()]);assert.equal(a.matches,false);assert.equal(b.matches,false);assert.equal(reads,0);assert.equal(writes,1);await b.poll();assert.equal(writes,1);assert.equal(hits,5);a.stop();b.stop();
});
test('internal telemetry requires a current domain-separated Center signature and rejects replay',async t=>{
 const original=globalThis.fetch;t.after(()=>{globalThis.fetch=original;});const {publicKey,privateKey}=generateKeyPairSync('ed25519'),der=publicKey.export({format:'der',type:'spki'}),raw=der.subarray(-32),id=createHash('sha256').update(raw).digest('hex');
 globalThis.fetch=async url=>{assert.equal(url,'https://center.example/api/v1/mcp/registry/signing-key');return Response.json({algorithm:'Ed25519',key_id:id,public_key:raw.toString('base64')});};
 const local=state([read]),r=new RegistryRuntime('https://center.example','1.6.9',()=>local);r.observe({kind:'tools_list_served',catalog_hash:local.tool_catalog_hash,tool_count:1,scope_hash:'a'.repeat(64),protocol_revision:'2026-07-28',delivery_evidence:'server_response_only_not_host_tool_visibility',client_rediscovery_confirmed:false});
 const unix=String(Math.floor(Date.now()/1000)),nonce=randomBytes(16).toString('hex'),message=`wordrava-mcp-registry-v1\n${unix}\n${nonce}\nGET\n/internal/registry/observations\n0\n`,signature=sign(null,Buffer.from(message),privateKey).toString('base64'),headers={'x-wordrava-time':unix,'x-wordrava-nonce':nonce,'x-wordrava-key-id':id,'x-wordrava-signature':signature};
 assert.equal(await r.observations({},'0'),null);assert.equal(await r.observations(headers,'1'),null,'query changes invalidate the signature');const result=await r.observations(headers,'0');assert.equal(result.events.length,1);assert.equal(result.client_refresh_confirmation_available,false);assert.equal(await r.observations(headers,'0'),null,'same nonce cannot read again');assert.ok(!JSON.stringify(result).includes('private_key'));r.stop();
});
test('a backend-only release with the same tool definitions does not request rediscovery',async t=>{
 const original=globalThis.fetch;t.after(()=>{globalThis.fetch=original;});let remote=state([read,write]);
 globalThis.fetch=async()=>Response.json(remote,{headers:{etag:'"'+remote.tool_catalog_hash+'"'}});
 const local=state([read,write]),runtime=new RegistryRuntime('https://center.example','1.6.9',()=>local);await runtime.poll();let notifications=0;runtime.onAuthorizedRevision('content:read content:write',()=>notifications++);
 remote={...remote,recommended_version:'1.6.9',server_version:'1.6.9'};await runtime.poll();assert.equal(runtime.matches,true);assert.equal(notifications,0);runtime.stop();
});
test('an absent subscriber does not consume an authorized revision and closing cancels retries',async t=>{
 const original=globalThis.fetch;t.after(()=>{globalThis.fetch=original;});let remote=state([read,write]);globalThis.fetch=async()=>Response.json(remote);
 const local=state([read,write]),r=new RegistryRuntime('https://center.example','1.6.9',()=>local);await r.poll();let attempts=0,subscribed=false;
 const off=r.onAuthorizedRevision('content:read',()=>{attempts++;if(!subscribed)throw Error('no subscriber');});
 remote=state([{...read,description:'Changed read'},write]);await r.poll();assert.equal(attempts,1);subscribed=true;
 await new Promise(resolve=>setTimeout(resolve,2300));assert.equal(attempts,2);await r.poll();assert.equal(attempts,2);off();r.stop();
});
