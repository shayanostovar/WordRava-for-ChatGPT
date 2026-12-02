import {McpServer} from '@modelcontextprotocol/sdk/server/mcp.js';
import {randomUUID} from 'node:crypto';
type Policy={can:(scope:string)=>boolean;denied:(scope:string)=>any;failure:(error:unknown,input:Record<string,unknown>)=>any};
/** Preserve SDK schema inference while guarding every newly registered tool. */
export function guardAdvancedTools(server:McpServer,policy:Policy):McpServer {
 return new Proxy(server,{get(target,property,receiver){
  if(property!=='registerTool')return Reflect.get(target,property,receiver);
  return (name:string,config:any,callback:any)=>Reflect.apply(target.registerTool,target,[name,config,async(input:Record<string,unknown>,...extra:unknown[])=>{
   const scopes=config._meta?.securitySchemes?.find((scheme:any)=>scheme.type==='oauth2')?.scopes??[];
   for(const scope of scopes)if(!policy.can(scope))return policy.denied(scope);
   if(config.inputSchema?.request_id&&!input.request_id)input={...input,request_id:randomUUID()};
   try{return await callback(input,...extra);}catch(error){return policy.failure(error,input);}
  }]);
 }});
}
