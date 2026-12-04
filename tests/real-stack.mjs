// Optional real stack acceptance, started by Center's disposable database suite.
import assert from 'node:assert/strict';
import {execFileSync,spawn} from 'node:child_process';
import {mkdtempSync,readFileSync,realpathSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname,basename} from 'node:path';
import {fileURLToPath} from 'node:url';
import https from 'node:https';
import http from 'node:http';
import net from 'node:net';
import {randomUUID} from 'node:crypto';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StreamableHTTPClientTransport} from '@modelcontextprotocol/sdk/client/streamableHttp.js';
const origin=new URL(process.env.WORDRAVA_REAL_CENTER_URL??'');
assert.equal(origin.protocol,'http:');assert.equal(origin.hostname,'127.0.0.1');
assert.equal(process.env.WORDRAVA_ISOLATED_STACK_ACCEPTANCE,'1');
const token=process.env.WORDRAVA_REAL_TOKEN,site=process.env.WORDRAVA_REAL_SITE_ID;
assert.ok(token&&site);
const root=fileURLToPath(new URL('../',import.meta.url));
const temp=mkdtempSync(join(tmpdir(),'wordrava-real-stack-'));
const key=join(temp,'key.pem'),cert=join(temp,'cert.pem');
execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=localhost','-addext','subjectAltName=DNS:localhost,IP:127.0.0.1','-keyout',key,'-out',cert],{stdio:'pipe'});
const bridge=https.createServer({key:readFileSync(key),cert:readFileSync(cert)},(req,res)=>{
 const target=new URL(req.url,origin);assert.equal(target.origin,origin.origin);
 const upstream=http.request(target,{method:req.method,headers:{...req.headers,host:origin.host}},reply=>{res.writeHead(reply.statusCode,reply.headers);reply.pipe(res);});
 upstream.on('error',()=>{res.writeHead(502);res.end();});req.pipe(upstream);
});
await new Promise(resolve=>bridge.listen(0,'127.0.0.1',resolve));
const reserve=net.createServer();await new Promise(resolve=>reserve.listen(0,'127.0.0.1',resolve));const port=reserve.address().port;await new Promise(resolve=>reserve.close(resolve));
const child=spawn(process.execPath,['--import','tsx','src/server.ts'],{cwd:root,env:{...process.env,PORT:String(port),NODE_EXTRA_CA_CERTS:cert,WORDRAVA_CENTER_URL:`https://127.0.0.1:${bridge.address().port}`,WORDRAVA_UNIVERSAL_DISCOVERY_ENABLED:'false',WORDRAVA_PLUGIN_ADAPTERS_DEV:'false',WORDRAVA_LEGACY_QUEUE_FALLBACK:'false',NODE_ENV:'test'},stdio:['ignore','pipe','pipe']});
let stderr='';child.stderr.on('data',data=>{stderr+=data.toString();});child.stdout.resume();
const client=new Client({name:'WordRava real stack acceptance',version:'1.5.6'});
try{
 let ready=false;for(let i=0;i<100;i++){try{ready=(await fetch(`http://127.0.0.1:${port}/health`)).ok;}catch{}if(ready)break;await new Promise(resolve=>setTimeout(resolve,100));}assert.ok(ready,stderr.slice(-500));
 await client.connect(new StreamableHTTPClientTransport(new URL(`http://127.0.0.1:${port}/mcp`),{requestInit:{headers:{authorization:`Bearer ${token}`}}}));
 const catalog=await client.listTools();assert.equal(catalog.tools.length,78);
 const request_id=randomUUID();const args={site_id:site,path:'/',device:'mobile',screenshot:'viewport',selector:'body',sections:['elements','layout','timing'],max_chars:1000,request_id};
 const response=await client.callTool({name:'wordrava_inspect_frontend',arguments:args},undefined,{timeout:120000});assert.ok(!response.isError,JSON.stringify(response.content));
 const report=response.structuredContent;assert.equal(report.status,'completed',JSON.stringify(report));assert.equal(report.result.engine,'chromium');assert.equal(report.result.javascript_executed,true);assert.ok(report.result.dom.elements.length);
 const artifact=report.result.artifacts.find(a=>a.mime==='image/png');assert.ok(artifact);
 const png=await client.callTool({name:'wordrava_frontend_artifact',arguments:{site_id:site,artifact_id:artifact.id}});assert.ok(!png.isError,JSON.stringify(png.content));const image=png.content.find(c=>c.type==='image');assert.ok(image);assert.ok(Buffer.from(image.data,'base64').length>10000);assert.equal(Buffer.from(image.data,'base64').subarray(1,4).toString(),'PNG');
 const reused=await client.callTool({name:'wordrava_inspect_frontend',arguments:args});assert.equal(reused.structuredContent.report_id,report.report_id);assert.equal(reused.structuredContent.reused,true);
 console.log(JSON.stringify({ok:true,version:'1.5.6',scope:'Real MCP → HTTPS bridge → Center/Kestrel/PostgreSQL → private worker → Chromium → public WordPress frontend; PNG returned through MCP; same UUID reused.',tools:catalog.tools.length,real_png_bytes:Buffer.from(image.data,'base64').length}));
}finally{
 await client.close().catch(()=>{});child.kill();bridge.closeAllConnections();await new Promise(resolve=>bridge.close(resolve));
 const resolved=realpathSync(temp);assert.equal(dirname(resolved),realpathSync(tmpdir()));assert.ok(basename(resolved).startsWith('wordrava-real-stack-'));rmSync(resolved,{recursive:true});
}
