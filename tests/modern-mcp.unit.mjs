import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {z} from 'zod/v3';
import {Client,StreamableHTTPClientTransport} from '@modelcontextprotocol/client';
import {modernEntry} from '../src/modern-mcp.ts';
import {catalogServer,registryFor} from '../src/tool-registry.ts';

test('real 2026-07-28 SDK discovery, executable Zod3 schemas and opt-in list-change subscriptions',{timeout:15000},async t=>{
 let added=false,notifications=0;const observations=[];
 const info={name:'wordrava-modern-fixture',version:'1.0.0'};
 const config={inputSchema:{id:z.number().int().positive()},outputSchema:z.object({id:z.number().int(),verified:z.boolean()}),annotations:{readOnlyHint:true},_meta:{securitySchemes:[{type:'oauth2',scopes:['content:read']}]}};
 const entry=modernEntry(()=>{
  const s=catalogServer(info,{},'content:read');
  s.registerTool('native_read',config,async({id})=>({content:[{type:'text',text:'real handler'}],structuredContent:{id,verified:true}}));
  const register=()=>s.registerTool('new_read',config,async({id})=>({content:[],structuredContent:{id,verified:true}}));
  if(added)register();
  s.registerTool('change_fixture',{inputSchema:{}},async()=>{if(!added){added=true;register();}return{content:[{type:'text',text:'fixture catalog changed'}]};});
  return s;
 },info,'Fixture instructions',e=>observations.push(e));
 const server=http.createServer((req,res)=>{void entry.node(req,res);});await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const client=new Client(info,{versionNegotiation:{mode:'auto'}});const transport=new StreamableHTTPClientTransport(new URL('http://127.0.0.1:'+server.address().port+'/mcp'));
 t.after(async()=>{await client.close();await entry.handler.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));});
 await client.connect(transport);assert.equal(client.getProtocolEra(),'modern');assert.equal(client.getServerCapabilities().tools.listChanged,true);
 const resources=await client.listResources();assert.ok(resources.resources.some(r=>r.uri==='ui://wordrava/sites-1.6.5.html'));const view=await client.readResource({uri:'ui://wordrava/sites-1.6.5.html'});assert.equal(view.contents[0].mimeType,'text/html;profile=mcp-app');
 const initial=await client.listTools();assert.deepEqual(initial.tools.map(t=>t.name),['change_fixture','native_read']);
 const call=await client.callTool({name:'native_read',arguments:{id:4}});assert.equal(call.structuredContent.id,4);assert.equal(call.structuredContent.verified,true);
 const invalid=await client.callTool({name:'native_read',arguments:{id:-1}});assert.equal(invalid.isError,true);
 assert.equal(entry.bus.subscribers,0);assert.equal(observations.filter(e=>e.kind==='notification_sent').length,0);
 client.setNotificationHandler('notifications/tools/list_changed',()=>{notifications++;});const sub=await client.listen({toolsListChanged:true});assert.equal(sub.honoredFilter.toolsListChanged,true);assert.equal(entry.bus.subscribers,1);
 await client.callTool({name:'change_fixture',arguments:{}});for(let n=0;n<50&&notifications===0;n++)await new Promise(resolve=>setTimeout(resolve,10));assert.equal(notifications,1);const after=await client.listTools();assert.equal(after.tools.length,3);assert.notEqual(initial._meta['wordrava/tool_catalog_hash'],after._meta['wordrava/tool_catalog_hash']);
 await client.callTool({name:'change_fixture',arguments:{}});await new Promise(resolve=>setTimeout(resolve,30));assert.equal(notifications,1);assert.ok(observations.every(e=>e.client_rediscovery_confirmed===false));await sub.close();
});
