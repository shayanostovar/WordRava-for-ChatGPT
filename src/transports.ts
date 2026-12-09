import {hydrateDynamicReads} from './discovery.js';
import type {Express,Request,Response} from 'express';
import type {McpServer} from '@modelcontextprotocol/sdk/server/mcp.js';
import {StreamableHTTPServerTransport} from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import {isInitializeRequest,SUPPORTED_PROTOCOL_VERSIONS,LATEST_PROTOCOL_VERSION} from '@modelcontextprotocol/sdk/types.js';
import {isLegacyRequest} from '@modelcontextprotocol/server';
import {toWebRequest} from '@modelcontextprotocol/node';
import {randomUUID,createHash} from 'node:crypto';
import {registryFor} from './tool-registry.js';
import {modernEntry} from './modern-mcp.js';
import type {RegistryRuntime} from './registry-runtime.js';

export type OAuthSession={owner_id:string;scope:string;token_type:'oauth';session_id?:string;client_id?:string};
type Factory=(token:string,session:OAuthSession,protocol?:string|null)=>McpServer|Promise<McpServer>;
type Legacy={server:McpServer;transport:StreamableHTTPServerTransport;binding:string;last:number;dispose:()=>Promise<void>};
/** OAuth validation precedes every transport request, including SSE and DELETE. */
export function mountTransports(app:Express,options:{create:Factory;rotate?:(server:McpServer,token:string)=>void;validate:(token:string)=>Promise<OAuthSession>;challenge:(res:Response,status?:number,error?:string)=>unknown;runtime:RegistryRuntime;version:string;instructions:string;catalog:()=>unknown}){
 const {runtime}=options,sessions=new Map<string,Legacy>(),modern=new Map<string,{entry:ReturnType<typeof modernEntry>;last:number;unsubscribe:()=>void;authorization:{token:string;session:OAuthSession}}>();
 const binding=(token:string,s:OAuthSession)=>createHash('sha256').update(s.owner_id+'|'+s.scope+'|'+(s.session_id??token)+'|'+(s.client_id??'')).digest('hex');
 async function authenticated(req:Request,res:Response){
  const token=/^Bearer ([A-Za-z0-9_.-]+)$/.exec(req.header('authorization')??'')?.[1];
  if(!token){options.challenge(res);return null;}
  try{return{token,session:await options.validate(token)};}catch(e){options.challenge(res,(e as any)?.status===403?403:401,(e as any)?.status===403?'insufficient_scope':'invalid_token');return null;}
 }
 function drift(res:Response){if(runtime.matches!==false)return false;res.status(503).json({error:'mcp_replica_catalog_drift',code:'MCP_SERVER_UPDATE_REQUIRED',operation_executed:false,quota_charged:false,retryable:true,client_refresh_confirmed:false});return true;}
 async function dispatch(req:Request,res:Response){
  if(req.method==='GET'&&req.query.catalog==='1'){
   res.setHeader('Cache-Control','no-store');res.json({...options.catalog() as object,...runtime.state()});return;
  }
  const auth=await authenticated(req,res);if(!auth)return;
  if(drift(res))return;
  const key=binding(auth.token,auth.session);
  try{
   if(!await isLegacyRequest(await toWebRequest(req,req.body))){
    let m=modern.get(key);
    if(!m){
     if(modern.size>=200){res.status(503).json({error:'transport_capacity_retry_later'});return;}
     const authorization={...auth};
     const entry=modernEntry(()=>options.create(authorization.token,authorization.session,'2026-07-28'),{name:'WordRava',version:options.version},options.instructions,event=>runtime.observe(event,{owner_id:auth.session.owner_id}));
     const unsubscribe=runtime.onAuthorizedRevision(auth.session.scope,()=>{
      runtime.observe({tool_count:runtime.sharedState!.tool_count,kind:'notification_attempt',catalog_hash:runtime.sharedState!.tool_catalog_hash,scope_hash:key,protocol_revision:'2026-07-28',delivery_evidence:entry.bus.subscribers?'subscribed_transport_attempt':'no_subscription',client_rediscovery_confirmed:false});
      if(!entry.bus.subscribers)throw Error('MCP_NOTIFICATION_NO_SUBSCRIBER');
      entry.handler.notify.toolsChanged();
     });
     m={entry,last:Date.now(),unsubscribe,authorization};modern.set(key,m);
    }
    m.last=Date.now();
    Object.assign(m.authorization,auth);
    (req as any).auth={token:auth.token,clientId:auth.session.owner_id,scopes:auth.session.scope.split(' ')};
    await m.entry.node(req,res,req.body);return;
   }
   const sessionId=req.header('mcp-session-id');
   if(sessionId){
    const stored=sessions.get(sessionId);
    if(!stored||stored.binding!==key){res.status(404).json({error:'mcp_session_not_found',oauth_authorization_preserved:true});return;}
    stored.last=Date.now();options.rotate?.(stored.server,auth.token);if(req.method==='POST')await hydrateDynamicReads(stored.server);await stored.transport.handleRequest(req,res,req.body);
    if(req.method==='DELETE')await stored.dispose();return;
   }
   if(req.method!=='POST'){res.status(405).json({error:'initialize_mcp_session_first',oauth_authorization_preserved:true});return;}
   if(!req.body?.jsonrpc){res.status(400).json({error:'invalid_mcp_request'});return;}
   const initialize=isInitializeRequest(req.body);
   if(initialize&&sessions.size>=200){res.status(503).json({error:'transport_capacity_retry_later'});return;}
   const requested=req.body?.params?.protocolVersion;
   const protocol=initialize?(SUPPORTED_PROTOCOL_VERSIONS.includes(requested)?requested:LATEST_PROTOCOL_VERSION):req.header('mcp-protocol-version')??null;
   const server=await options.create(auth.token,auth.session,protocol),registry=registryFor(server);
   registry.observe(event=>runtime.observe(event,{owner_id:auth.session.owner_id}));
   let id:string|undefined,disposed=false;
   const unsubscribe=runtime.onAuthorizedRevision(auth.session.scope,async()=>{
    // A drained replica may announce the shared change, but cannot execute stale definitions.
    registry.record('notification_attempt','shared_authorized_catalog_changed');
    try{await server.server.sendToolListChanged();registry.record('notification_sent','transport_accepted_not_host_tool_visibility');}catch(error){registry.record('notification_unavailable','no_active_transport');throw error;}
   });
   const transport=new StreamableHTTPServerTransport({sessionIdGenerator:initialize?()=>randomUUID():undefined,onsessioninitialized:value=>{id=value;sessions.set(value,{server,transport,binding:key,last:Date.now(),dispose});}});
   async function dispose(){if(disposed)return;disposed=true;unsubscribe();if(id)sessions.delete(id);registry.close();await transport.close();await server.close();}
   server.server.oninitialized=()=>registry.connected(()=>server.server.sendToolListChanged(),protocol);
   await server.connect(transport);
   if(!initialize){registry.connected(async()=>{throw Error('MCP_NOTIFICATION_UNSUPPORTED');},protocol);res.once('close',()=>{void dispose();});}
   await transport.handleRequest(req,res,req.body);
  }catch{if(!res.headersSent)res.status(500).json({error:'mcp_request_failed'});}
 }
 app.post('/mcp',dispatch);app.get('/mcp',dispatch);app.delete('/mcp',dispatch);
 const timer=setInterval(()=>{
  const cutoff=Date.now()-30*60_000;
  for(const entry of sessions.values())if(entry.last<cutoff)void entry.dispose();
  for(const[key,value]of modern)if(value.last<cutoff&&value.entry.bus.subscribers===0){value.unsubscribe();void value.entry.handler.close();modern.delete(key);}
 },60_000);timer.unref();
 return async()=>{clearInterval(timer);for(const s of sessions.values())await s.dispose();for(const m of modern.values()){m.unsubscribe();await m.entry.handler.close();}runtime.stop();};
}
