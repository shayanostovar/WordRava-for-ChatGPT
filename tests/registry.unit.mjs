import test from 'node:test';
import assert from 'node:assert/strict';
import {z} from 'zod/v3';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {McpServer} from '@modelcontextprotocol/sdk/server/mcp.js';
import {InMemoryTransport} from '@modelcontextprotocol/sdk/inMemory.js';
import {catalogServer,registryFor,installCatalogList,canonicalJson,catalogHash,catalogDiff} from '../src/tool-registry.ts';

const info={name:'registry-test',version:'1.0.0'},read={securitySchemes:[{type:'oauth2',scopes:['content:read']}]},write={securitySchemes:[{type:'oauth2',scopes:['content:write']}]};
const definition={description:'Actual read definition',inputSchema:{id:z.number().int().positive()},outputSchema:z.object({ok:z.boolean()}),annotations:{readOnlyHint:true,idempotentHint:true},_meta:read};
async function connect(server){const c=new Client(info),[a,b]=InMemoryTransport.createLinkedPair();await server.connect(b);await c.connect(a);return c;}
test('canonical hashing is independent of property and tool order and covers every security/schema member',()=>{
 const a={name:'a',description:'Original',inputSchema:{type:'object',properties:{x:{type:'integer'}}},outputSchema:{type:'object'},annotations:{readOnlyHint:true},_meta:{securitySchemes:[{type:'oauth2',scopes:['content:read']}]}};
 const b={name:'b',inputSchema:{type:'object',properties:{}}};const base=catalogHash([a,b]);assert.equal(base,catalogHash([b,JSON.parse(canonicalJson(a))]));
 for(const path of ['description','inputSchema','outputSchema','annotations','_meta']){const c=structuredClone(a);c[path]=path==='description'?'Changed':{changed:true};assert.notEqual(base,catalogHash([c,b]),path);}
 assert.throws(()=>catalogHash([a,a]),/duplicate/);assert.throws(()=>canonicalJson({x:NaN}),/number/);
 const diff=catalogDiff([a,b],[{...a,description:'Changed'},{name:'c',inputSchema:{type:'object'},_meta:{'wordrava/deprecated':true}}]);assert.deepEqual(diff,{added:['c'],removed:['b'],modified:['a'],deprecated:['c']});
});
test('public SDK registration handles produce exactly the actual SDK wire catalog',async()=>{
 const native=new McpServer(info);native.registerTool('actual',definition,async()=>({content:[],structuredContent:{ok:true}}));const client=await connect(native);
 const observed=(await client.listTools()).tools;const s=catalogServer(info,{},'content:read content:write');s.registerTool('actual',definition,async()=>({content:[],structuredContent:{ok:true}}));assert.equal(catalogHash(observed),registryFor(s).snapshot().tool_catalog_hash);await client.close();await native.close();await s.close();
});
test('complete SDK tools/list pagination is bound to the exact authorized catalog and mutable public handles',async()=>{
 const s=catalogServer(info,{},'content:read');const r=registryFor(s);let handle;
 for(let i=0;i<137;i++)handle=s.registerTool('read_'+String(i).padStart(3,'0'),definition,async()=>({content:[],structuredContent:{ok:true}}));
 s.registerTool('restricted_write',{...definition,_meta:write},async()=>({content:[],structuredContent:{ok:true}}));installCatalogList(s,17);const client=await connect(s);let cursor,names=[];do{const page=await client.listTools(cursor?{cursor}:{});names.push(...page.tools.map(t=>t.name));cursor=page.nextCursor;}while(cursor);assert.equal(names.length,137);assert.equal(new Set(names).size,137);assert.ok(!names.includes('restricted_write'));
 const page=await client.listTools();handle.disable();assert.equal(r.tools().length,136);await assert.rejects(client.listTools({cursor:page.nextCursor}),/TOOL_SCHEMA_MISMATCH/);handle.enable();handle.update({description:'Real schema change'});assert.notEqual(r.snapshot().tool_catalog_hash,page._meta['wordrava/tool_catalog_hash']);handle.remove();assert.equal(r.tools().length,136);await client.close();await s.close();
});
test('automatic registration notifications are deduplicated and never claim client refresh confirmation',async()=>{
 const s=catalogServer(info,{},'content:read');s.registerTool('a',definition,async()=>({content:[],structuredContent:{ok:true}}));const r=registryFor(s),events=[];let sent=0;r.observe(e=>events.push(e));r.connected(async()=>{sent++;},'2025-11-25');
 for(let i=0;i<4;i++)s.registerTool('added_'+i,definition,async()=>({content:[],structuredContent:{ok:true}}));s.sendToolListChanged();await new Promise(resolve=>setTimeout(resolve,30));assert.equal(sent,1);s.sendToolListChanged();await new Promise(resolve=>setTimeout(resolve,30));assert.equal(sent,1);assert.ok(events.every(e=>e.client_rediscovery_confirmed===false));assert.equal(events.filter(e=>e.kind==='notification_attempt').length,1);r.close();await s.close();
});
 test('failed notification delivery retries the same revision without inventing a client refresh',async()=>{
 const s=catalogServer(info,{},'content:read');s.registerTool('original',definition,async()=>({content:[],structuredContent:{ok:true}}));const r=registryFor(s);let attempts=0;const observations=[];
 r.observe(e=>observations.push(e));r.connected(async()=>{if(++attempts===1)throw Error('temporarily no SSE stream');},'2025-11-25');
 s.registerTool('new_read',definition,async()=>({content:[],structuredContent:{ok:true}}));
 await new Promise(resolve=>setTimeout(resolve,2300));
 assert.equal(attempts,2);assert.equal(observations.filter(e=>e.kind==='notification_sent').length,1);assert.ok(observations.every(e=>e.client_rediscovery_confirmed===false));
 await r.flushChanges();assert.equal(attempts,2);r.close();await s.close();
});
