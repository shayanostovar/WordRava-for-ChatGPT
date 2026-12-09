import {McpServer as ModernServer,createMcpHandler,type McpHttpHandler,type McpRequestContext,type ServerEventBus,type ServerEvent,type ListToolsResult} from '@modelcontextprotocol/server';
import {toNodeHandler} from '@modelcontextprotocol/node';
import {McpServer as LegacyServer} from '@modelcontextprotocol/sdk/server/mcp.js';
import {toJsonSchemaCompat} from '@modelcontextprotocol/sdk/server/zod-json-schema-compat.js';
import {normalizeObjectSchema} from '@modelcontextprotocol/sdk/server/zod-compat.js';
import {registerSitePickerResource} from './site-picker.js';
import {registryFor,canonicalJson,type RegistryObservation} from './tool-registry.js';

/** Preserve approved Zod 3 parsing and exact JSON schemas in the SDK 2 adapter. */
export function standardSchema(schema:any){
  const json=(pipeStrategy:'input'|'output')=>toJsonSchemaCompat(normalizeObjectSchema(schema)!,{strictUnions:true,pipeStrategy});
  return{'~standard':{version:1 as const,vendor:'wordrava-zod3',validate:async(value:unknown)=>{
    const parsed=await schema.safeParseAsync(value);
    return parsed.success?{value:parsed.data}:{issues:parsed.error.issues.map((i:any)=>({message:i.message,path:i.path}))};
  },jsonSchema:{input:()=>json('input'),output:()=>json('output')}}};
}
/** The SDK owns filtering/acks/stream framing; this bus only observes subscriptions. */
export class ObservedEventBus implements ServerEventBus {
  private listeners=new Set<(event:ServerEvent)=>void>();
  get subscribers(){return this.listeners.size;}
  publish(event:ServerEvent){for(const listener of [...this.listeners])listener(event);}
  subscribe(listener:(event:ServerEvent)=>void){this.listeners.add(listener);return()=>{this.listeners.delete(listener);};}
}
export function modernServer(source:LegacyServer,info:{name:string;version:string},instructions:string){
  const registry=registryFor(source),server=new ModernServer(info,{instructions,capabilities:{tools:{listChanged:true}}});
  registerSitePickerResource(server);
  const authorizedNames=new Set(registry.tools().map(tool=>tool.name));
  for(const entry of registry.definitions.values()){
    const h=entry.handle;if(!authorizedNames.has(entry.name))continue;
    const config:any={title:h.title,description:h.description,annotations:h.annotations,_meta:h._meta};
    if(h.inputSchema)config.inputSchema=standardSchema(h.inputSchema);
    if(h.outputSchema)config.outputSchema=standardSchema(h.outputSchema);
    server.registerTool(entry.name,config,async(...args:any[])=>{try{return await entry.callback(...args);}finally{await registry.flushChanges();}});
  }
  server.server.setRequestHandler('tools/list',async request=>JSON.parse(canonicalJson(registry.list(request.params?.cursor))) as ListToolsResult);
  const close=server.close.bind(server);server.close=async()=>{registry.close();await source.close();await close();};
  return server;
}
export type ModernFactory=(context:McpRequestContext)=>LegacyServer|Promise<LegacyServer>;
export function modernEntry(factory:ModernFactory,info:{name:string;version:string},instructions:string,observe:(event:RegistryObservation)=>void=()=>{}){
  const bus=new ObservedEventBus();let entry:McpHttpHandler;
  entry=createMcpHandler(async context=>{
    const source=await factory(context),registry=registryFor(source);registry.observe(observe);
    registry.connected(async()=>{if(bus.subscribers===0)throw Error('MCP_NOTIFICATION_UNSUPPORTED');entry.notify.toolsChanged();},context.era==='modern'?'2026-07-28':null);
    return modernServer(source,info,instructions);
  },{legacy:'reject',bus,maxRequestBodySize:262144,maxSubscriptions:16});
  return{handler:entry,node:toNodeHandler(entry,{maxRequestBodySize:262144}),bus};
}
