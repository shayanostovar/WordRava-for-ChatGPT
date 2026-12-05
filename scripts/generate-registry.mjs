import {SUPPORTED_PROTOCOL_VERSIONS} from '@modelcontextprotocol/sdk/types.js';
import {writeFileSync,mkdirSync,readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
process.env.WORDRAVA_REGISTRY_BUILD='true';
process.env.WORDRAVA_CENTER_URL??='https://wordrava.shayanostovar.com';
const {createServer,productVersion}=await import('../src/server.ts');
const {registryFor,catalogHash,canonicalJson}=await import('../src/tool-registry.ts');
const {Client}=await import('@modelcontextprotocol/sdk/client/index.js');
const {InMemoryTransport}=await import('@modelcontextprotocol/sdk/inMemory.js');
const server=createServer('',{owner_id:'00000000-0000-4000-8000-000000000000',scope:'sites:read content:read content:write',token_type:'oauth'});
const client=new Client({name:'WordRava build registry',version:productVersion});
const[a,b]=InMemoryTransport.createLinkedPair();
try{
 await server.connect(b);await client.connect(a);let cursor;const tools=[];
 do{const page=await client.listTools(cursor?{cursor}:{});tools.push(...page.tools);cursor=page.nextCursor;}while(cursor);
 const snapshot=registryFor(server).snapshot();if(catalogHash(tools)!==snapshot.tool_catalog_hash)throw Error('Actual SDK catalog differs from executable registry');
 const doc={...snapshot,server_version:productVersion,recommended_version:productVersion,capability_manifest_version:'wordrava-capabilities/1',published_at_utc:null,source:'complete_actual_sdk_tools_list',protocol_revisions:[...new Set([...SUPPORTED_PROTOCOL_VERSIONS,'2026-07-28'])].sort()};
 const target=new URL('../contracts/mcp-tool-registry-v1.json',import.meta.url),bytes=JSON.stringify(doc,null,2)+'\n';
 if(process.argv.includes('--check')){if(canonicalJson(JSON.parse(readFileSync(target,'utf8')))!==canonicalJson(doc))throw Error('Generated registry is stale');}
 else writeFileSync(target,bytes);
 console.log(JSON.stringify({version:productVersion,tool_count:tools.length,tool_catalog_hash:doc.tool_catalog_hash,verified_actual_sdk:true}));
}finally{await client.close();await server.close();}
