import {createHash} from 'node:crypto';
import {McpServer, type RegisteredTool} from '@modelcontextprotocol/sdk/server/mcp.js';
import {ListToolsRequestSchema, McpError, ErrorCode, type Tool} from '@modelcontextprotocol/sdk/types.js';
import {toJsonSchemaCompat} from '@modelcontextprotocol/sdk/server/zod-json-schema-compat.js';
import {normalizeObjectSchema} from '@modelcontextprotocol/sdk/server/zod-compat.js';

/** Hash only executable SDK definitions; product versions and observations are separate. */
export function canonicalJson(value: unknown): string {
  function visit(v: any, depth: number): any {
    if(depth>64)throw Error('catalog_depth_limit');
    if(v===null||typeof v==='string'||typeof v==='boolean')return v;
    if(typeof v==='number'){if(!Number.isFinite(v))throw Error('invalid_catalog_number');return v;}
    if(Array.isArray(v))return v.map(x=>visit(x,depth+1));
    if(v&&typeof v==='object'){
      const out:Record<string,unknown>=Object.create(null);
      for(const key of Object.keys(v).sort())if(v[key]!==undefined)out[key]=visit(v[key],depth+1);
      return out;
    }
    throw Error('invalid_catalog_value');
  }
  return JSON.stringify(visit(value,0));
}
export const sha256=(value:string)=>createHash('sha256').update(value,'utf8').digest('hex');
export function catalogHash(tools:readonly Tool[]):string {
  const sorted=[...tools].sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0);
  if(new Set(sorted.map(t=>t.name)).size!==sorted.length)throw Error('duplicate_catalog_tool');
  return sha256(canonicalJson(sorted));
}
export function catalogDiff(before:readonly Tool[],after:readonly Tool[]){
  const old=new Map(before.map(t=>[t.name,t])),next=new Map(after.map(t=>[t.name,t]));
  return {
    added:[...next.keys()].filter(n=>!old.has(n)).sort(),
    removed:[...old.keys()].filter(n=>!next.has(n)).sort(),
    modified:[...next.keys()].filter(n=>old.has(n)&&canonicalJson(old.get(n))!==canonicalJson(next.get(n))).sort(),
    deprecated:after.filter(t=>t._meta?.['wordrava/deprecated']===true).map(t=>t.name).sort(),
  };
}
export type RegistryObservation={kind:string;catalog_hash:string;tool_count:number;scope_hash:string;protocol_revision:string|null;delivery_evidence:string;client_rediscovery_confirmed:false};
export type Definition={name:string;handle:RegisteredTool;callback:any;config:any};
function schemaJson(schema:any,pipeStrategy:'input'|'output'){
  const object=normalizeObjectSchema(schema);
  return object?toJsonSchemaCompat(object,{strictUnions:true,pipeStrategy}):undefined;
}
function authorized(meta:any,scope:string){
  const schemes=meta?.securitySchemes;
  if(!Array.isArray(schemes)||!schemes.length)return true;
  const granted=new Set(scope.split(' '));
  return schemes.some((s:any)=>s.type==='noauth'||s.type==='oauth2'&&(s.scopes??[]).every((x:string)=>granted.has(x)));
}
export class ToolRegistry {
  readonly definitions=new Map<string,Definition>();
  readonly scopeHash:string;
  private initialHash:string|null=null;
  private lastNotified:string|null=null;
  private timer:ReturnType<typeof setTimeout>|undefined;
  private ready=false;
  private sending=false;
  private retryMs=1000;
  private protocol:string|null=null;
  private notify:()=>Promise<void>=async()=>{};
  private onObserve:(value:RegistryObservation)=>void=()=>{};
  constructor(readonly scope:string){this.scopeHash=sha256(canonicalJson([...new Set(scope.split(' '))].sort()));}
  observe(callback:(value:RegistryObservation)=>void){this.onObserve=callback;}
  record(kind:string,evidence:string){const tools=this.tools();this.onObserve({kind,catalog_hash:catalogHash(tools),tool_count:tools.length,scope_hash:this.scopeHash,protocol_revision:this.protocol,delivery_evidence:evidence,client_rediscovery_confirmed:false});}
  tools():Tool[]{
    const tools:Tool[]=[];
    for(const entry of this.definitions.values()){
      const h=entry.handle;if(!h.enabled||!authorized(h._meta,this.scope))continue;
      const tool:Tool={name:entry.name,title:h.title,description:h.description,inputSchema:(schemaJson(h.inputSchema,'input')??{type:'object',properties:{}})as Tool['inputSchema'],annotations:h.annotations,execution:h.execution,_meta:h._meta};
      const output=schemaJson(h.outputSchema,'output');if(output)tool.outputSchema=output as Tool['outputSchema'];
      tools.push(tool);
    }
    return tools.sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0);
  }
  snapshot(){const tools=this.tools(),hash=catalogHash(tools);return{format:'wordrava-tool-registry/1',tool_catalog_version:'sha256:'+hash,tool_catalog_hash:hash,tool_count:tools.length,tools};}
  list(cursor?:string,pageSize=200){
    const snapshot=this.snapshot();let offset=0;
    if(cursor){try{const p=JSON.parse(Buffer.from(cursor,'base64url').toString('utf8'));if(p.hash!==snapshot.tool_catalog_hash||p.scope!==this.scopeHash||!Number.isInteger(p.offset)||p.offset<0||p.offset>=snapshot.tool_count)throw Error();offset=p.offset;}catch{throw new McpError(ErrorCode.InvalidParams,'TOOL_SCHEMA_MISMATCH: restart tools/list without the stale or invalid cursor.');}}
    const end=Math.min(offset+pageSize,snapshot.tool_count);
    const nextCursor=end<snapshot.tool_count?Buffer.from(JSON.stringify({hash:snapshot.tool_catalog_hash,scope:this.scopeHash,offset:end})).toString('base64url'):undefined;
    this.record('tools_list_served','server_response_only_not_host_tool_visibility');
    return{tools:snapshot.tools.slice(offset,end),...(nextCursor?{nextCursor}:{}),_meta:{'wordrava/tool_catalog_hash':snapshot.tool_catalog_hash,'wordrava/tool_catalog_version':snapshot.tool_catalog_version,'wordrava/tool_count':snapshot.tool_count}};
  }
  connected(notify:()=>Promise<void>,protocol:string|null){this.ready=true;this.notify=notify;this.protocol=protocol;this.initialHash=this.snapshot().tool_catalog_hash;this.lastNotified=this.initialHash;}
  changed(){
    if(this.timer)return;
    this.timer=setTimeout(()=>{this.timer=undefined;void this.flushChanges();},0);this.timer.unref?.();
  }
  async flushChanges(){
    if(this.timer){clearTimeout(this.timer);this.timer=undefined;}
    if(!this.ready||this.sending)return;
    const hash=this.snapshot().tool_catalog_hash;if(hash===this.lastNotified)return;
    this.sending=true;this.record('notification_attempt','attempted');
    try{await this.notify();this.lastNotified=hash;this.retryMs=1000;this.record('notification_sent','transport_accepted_not_client_refresh_confirmation');}
    catch{this.record('notification_unavailable','transport_cannot_confirm_delivery');this.retryMs=Math.min(this.retryMs*2,30000);}
    finally{this.sending=false;}
    if(this.ready&&this.snapshot().tool_catalog_hash!==this.lastNotified&&!this.timer){this.timer=setTimeout(()=>{this.timer=undefined;void this.flushChanges();},this.retryMs);this.timer.unref?.();}
  }
  close(){if(this.timer)clearTimeout(this.timer);this.ready=false;}
}
const registries=new WeakMap<McpServer,ToolRegistry>();
export function registryFor(server:McpServer){const r=registries.get(server);if(!r)throw Error('registry_not_instrumented');return r;}
/** Only public SDK methods and the public RegisteredTool handles are used. */
export function catalogServer(info:ConstructorParameters<typeof McpServer>[0],options:ConstructorParameters<typeof McpServer>[1],scope:string):McpServer {
  const native=new McpServer(info,options),registry=new ToolRegistry(scope);
  native.sendToolListChanged=()=>registry.changed();
  const server=new Proxy(native,{get(target,key){
    if(key!=='registerTool')return Reflect.get(target,key,target);
    return(name:string,config:any,callback:any)=>{
      const handle=target.registerTool(name,config,callback),entry:Definition={name,handle,callback,config};registry.definitions.set(name,entry);
      const update=handle.update.bind(handle);handle.update=((changes:any)=>{const previous=entry.name;update(changes);if(changes.name===null){registry.definitions.delete(previous);}else if(changes.name){registry.definitions.delete(previous);entry.name=changes.name;registry.definitions.set(entry.name,entry);}if(changes.callback)entry.callback=changes.callback;registry.changed();})as typeof handle.update;
      const remove=handle.remove.bind(handle);handle.remove=()=>{remove();registry.definitions.delete(entry.name);registry.changed();};
      return handle;
    };
  }});
  registries.set(server,registry);registries.set(native,registry);return server;
}
export function installCatalogList(server:McpServer,pageSize=200){
  const registry=registryFor(server);
  server.server.setRequestHandler(ListToolsRequestSchema,async request=>registry.list(request.params?.cursor,pageSize));
  return registry;
}
