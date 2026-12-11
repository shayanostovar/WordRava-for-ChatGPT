import assert from 'node:assert/strict';
import https from 'node:https';
import http from 'node:http';
import {readFileSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {InMemoryTransport} from '@modelcontextprotocol/sdk/inMemory.js';
const config=JSON.parse(readFileSync(process.env.WORDRAVA_FIXTURE_CONFIG,'utf8'));
const folder=dirname(process.env.WORDRAVA_FIXTURE_CONFIG);
const proxy=https.createServer({key:readFileSync(join(folder,'key.pem')),cert:readFileSync(join(folder,'cert.pem'))},(req,res)=>{
 const upstream=http.request('http://127.0.0.1:9830'+req.url,{method:req.method,headers:req.headers},reply=>{res.writeHead(reply.statusCode,reply.headers);reply.pipe(res);});
 upstream.on('error',()=>{res.writeHead(502);res.end('{}');});req.pipe(upstream);
});
await new Promise(resolve=>proxy.listen(9840,'127.0.0.1',resolve));
process.env.WORDRAVA_CENTER_URL='https://127.0.0.1:9840';process.env.WORDRAVA_REGISTRY_BUILD='true';
const {createServer}=await import('../src/server.ts');const {catalogHash}=await import('../src/tool-registry.ts');
const server=createServer(process.env.WORDRAVA_FIXTURE_TOKEN,{owner_id:process.env.WORDRAVA_FIXTURE_OWNER,scope:'sites:read content:read content:write',token_type:'oauth'});
const client=new Client({name:'Cached WordRava 1.6.5 inventory',version:'1.6.5'});const[a,b]=InMemoryTransport.createLinkedPair();
try{
 await server.connect(b);await client.connect(a);
 // One discovery only. This exact contract hash was published in 1.6.5.
 const cached=(await client.listTools()).tools;
 assert.equal(cached.length,194);assert.equal(catalogHash(cached),'ec8a2824d323d397f4cd67b323ccd4ee452be5b973328f65402e4321d6727a1b');
 const reads=await Promise.all(config.map(f=>client.callTool({name:'wordrava_site_overview',arguments:{site_id:f.site_id}})));
 for(const read of reads)assert.notEqual(read.isError,true,JSON.stringify(read));
 const compatible=await client.callTool({name:'wordrava_capabilities',arguments:{site_id:config[1].site_id,mode:'read'}});
 assert.notEqual(compatible.isError,true);assert.equal(compatible.structuredContent.compatibility.synchronization.manual_refresh_for_unchanged_contract,false);
 assert.equal(compatible.structuredContent.compatibility.synchronization.pairing_preserved,true);
 if(process.env.WORDRAVA_MEMBER_TOKEN){
  const memberServer=createServer(process.env.WORDRAVA_MEMBER_TOKEN,{owner_id:process.env.WORDRAVA_MEMBER_ID,scope:'sites:read content:read content:write',token_type:'oauth'}),memberClient=new Client({name:'Independent Claude colleague',version:'1.6.9'});const [ma,mb]=InMemoryTransport.createLinkedPair();try{await memberServer.connect(mb);await memberClient.connect(ma);const sites=await memberClient.callTool({name:'wordrava_list_sites',arguments:{language:'fa'}});assert.notEqual(sites.isError,true);assert.equal(sites.structuredContent.items.length,1);assert.equal(sites._meta.site_access[0].role,'editor');const sharedRead=await memberClient.callTool({name:'wordrava_site_overview',arguments:{site_id:config[0].site_id}});assert.notEqual(sharedRead.isError,true,JSON.stringify(sharedRead));const denied=await memberClient.callTool({name:'wordrava_site_overview',arguments:{site_id:config[1].site_id}});assert.equal(denied.isError,true);}finally{await memberClient.close();await memberServer.close();}
 }
 console.log(JSON.stringify({ok:true,sites:2,tools_list_calls:1,cached_version:'1.6.5',server_version:'1.6.9',new_site_pairings:0}));
}finally{await client.close();await server.close();await new Promise(resolve=>proxy.close(resolve));}
