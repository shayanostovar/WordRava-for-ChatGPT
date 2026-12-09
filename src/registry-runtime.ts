import {createPublicKey,createHash,verify,randomUUID} from 'node:crypto';
import {catalogHash,type RegistryObservation} from './tool-registry.js';
import type {Tool} from '@modelcontextprotocol/sdk/types.js';

export type RegistryState={format:string;tool_catalog_hash:string;tool_catalog_version:string;tool_count:number;tools:Tool[];published_at_utc:string|null;recommended_version:string;capability_manifest_version:string;documentation_links?:Record<string,string>};
export type RuntimeEvent=RegistryObservation&{id:string;sequence:number;created_at_utc:string;replica_id:string;server_version:string;owner_id?:string;site_id?:string;request_id?:string;error_code?:string;confidence?:string;capability_id?:string};
export async function boundedJson(response:Response,limit=5_000_000){
 const reader=response.body?.getReader();if(!reader)throw Error('empty_registry_response');let bytes=0;const chunks:Uint8Array[]=[];
 try{for(;;){const item=await reader.read();if(item.done)break;bytes+=item.value.length;if(bytes>limit)throw Error('registry_response_limit');chunks.push(item.value);}}finally{reader.releaseLock();}
 return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
function allowedTools(tools:Tool[],scope:string){const grants=new Set(scope.split(' '));return tools.filter(t=>{const schemes=t._meta?.securitySchemes as any;return!Array.isArray(schemes)||!schemes.length||schemes.some((s:any)=>s.type==='noauth'||s.type==='oauth2'&&(s.scopes??[]).every((v:string)=>grants.has(v)));});}
/** Durable shared state lives in Center/PostgreSQL; replicas consume its revision via ETag. */
export class RegistryRuntime {
 readonly replicaId=randomUUID();
 private desired:RegistryState|null=null;
 private etag='';
 private events:RuntimeEvent[]=[];
 private sequence=0;
 private callbacks=new Set<(before:RegistryState|null,next:RegistryState)=>void>();
 private nonces=new Map<string,number>();
 private subscriptions=new Set<()=>void>();
 private key:{key_id:string;public_key:string;fetched:number}|null=null;
 private keyAttempt=0;
 private polling:Promise<void>|null=null;
 private timer:ReturnType<typeof setInterval>|null=null;
 lastSharedObservation:string|null=null;
 constructor(readonly center:string,readonly version:string,readonly local:()=>{tools:Tool[];tool_catalog_hash:string;tool_count:number}){}
 get sharedState(){return this.desired;}
 get matches(){return this.desired?this.desired.tool_catalog_hash===this.local().tool_catalog_hash:null;}
 state(){return{replica_id:this.replicaId,local_catalog_hash:this.local().tool_catalog_hash,desired_catalog_hash:this.desired?.tool_catalog_hash??null,shared_registry_observed_at_utc:this.lastSharedObservation,registry_matches:this.matches,client_catalog_status:'unknown'};}
 observe(event:RegistryObservation,context:Partial<Pick<RuntimeEvent,'owner_id'|'site_id'|'request_id'|'error_code'|'confidence'|'capability_id'>>={}){
  const record:RuntimeEvent={...event,...context,id:randomUUID(),sequence:++this.sequence,created_at_utc:new Date().toISOString(),replica_id:this.replicaId,server_version:this.version};
  this.events.push(record);if(this.events.length>2000)this.events.splice(0,this.events.length-2000);
  if(event.kind!=='tools_list_served')console.info(JSON.stringify({event:'wordrava_mcp_registry',kind:event.kind,catalog_hash:event.catalog_hash,tool_count:event.tool_count,protocol_revision:event.protocol_revision,delivery_evidence:event.delivery_evidence,error_code:context.error_code,confidence:context.confidence,capability_id:context.capability_id}));
 }
 onRevision(callback:(before:RegistryState|null,next:RegistryState)=>void){this.callbacks.add(callback);return()=>this.callbacks.delete(callback);}
 /** A changed write-only definition never notifies a read-only subscriber. */
 onAuthorizedRevision(scope:string,notify:(expectedHash:string)=>Promise<void>|void){
  let seen=catalogHash(allowedTools(this.desired?.tools??this.local().tools,scope)),wanted=seen;
  let closed=false,sending=false,retry=1000,timer:ReturnType<typeof setTimeout>|undefined;
  const deliver=async()=>{
   if(closed||sending||wanted===seen)return;
   sending=true;const expected=wanted;
   try{await notify(expected);seen=expected;retry=1000;}catch{retry=Math.min(retry*2,30000);}finally{sending=false;}
   if(!closed&&wanted!==seen&&!timer){timer=setTimeout(()=>{timer=undefined;void deliver();},retry);timer.unref?.();}
  };
  const off=this.onRevision((_before,next)=>{wanted=catalogHash(allowedTools(next.tools,scope));void deliver();});
  const dispose=()=>{closed=true;if(timer)clearTimeout(timer);off();this.subscriptions.delete(dispose);};
  this.subscriptions.add(dispose);return dispose;
 }
 start(){if(this.timer)return;void this.poll();this.timer=setInterval(()=>{void this.poll();},10_000);this.timer.unref?.();}
 stop(){if(this.timer)clearInterval(this.timer);this.timer=null;for(const dispose of this.subscriptions)dispose();this.callbacks.clear();}
 poll(){if(this.polling)return this.polling;this.polling=this.readShared().finally(()=>{this.polling=null;});return this.polling;}
 private async readShared(){
  try{
   const response=await fetch(this.center+'/api/v1/mcp/tool-registry',{headers:{Accept:'application/json',...(this.etag?{'If-None-Match':this.etag}:{})},redirect:'error',signal:AbortSignal.timeout(5000)});
   if(response.status===304){this.lastSharedObservation=new Date().toISOString();return;}if(!response.ok)return;
   const state=await boundedJson(response)as RegistryState;
   if(state.format!=='wordrava-tool-registry/1'||!Array.isArray(state.tools)||state.tools.length>600||state.tool_count!==state.tools.length||catalogHash(state.tools)!==state.tool_catalog_hash)throw Error('invalid_shared_registry');
   const before=this.desired;this.desired=state;this.etag=response.headers.get('etag')??'';this.lastSharedObservation=new Date().toISOString();
   if(before?.tool_catalog_hash!==state.tool_catalog_hash){for(const callback of this.callbacks)callback(before,state);if(this.matches===false)console.warn(JSON.stringify({event:'wordrava_mcp_replica_drift',replica_id:this.replicaId,local_catalog_hash:this.local().tool_catalog_hash,desired_catalog_hash:state.tool_catalog_hash,action:'drain_incompatible_replica'}));}
  }catch{ /* Absence of shared evidence is unknown, never proof that ChatGPT is stale. */ }
 }
 private async publicKey(force=false){
  const now=Date.now();if(this.key&&now-this.key.fetched<300_000&&!force)return this.key;
  if(now-this.keyAttempt<10_000)return null;this.keyAttempt=now;
  try{const response=await fetch(this.center+'/api/v1/mcp/registry/signing-key',{redirect:'error',signal:AbortSignal.timeout(4000)});if(!response.ok)return null;const p=await boundedJson(response,2000);const bytes=Buffer.from(p.public_key??'','base64');if(p.algorithm!=='Ed25519'||bytes.length!==32||!/^[a-f0-9]{64}$/.test(p.key_id))return null;
   // Key IDs use the raw public bytes, matching the existing Center signer.
   if(createHash('sha256').update(bytes).digest('hex')!==p.key_id)return null;
   this.key={key_id:p.key_id,public_key:p.public_key,fetched:now};return this.key;
  }catch{return null;}
 }
 /** Center-signed read only. No signing endpoint or shared private credential is exposed. */
 async observations(headers:Record<string,string|undefined>,afterText:string,expectedReplica:string|undefined){
  const unix=headers['x-wordrava-time']??'',nonce=headers['x-wordrava-nonce']??'',keyId=headers['x-wordrava-key-id']??'',signature=headers['x-wordrava-signature']??'';
  if(!/^\d{10}$/.test(unix)||Math.abs(Date.now()/1000-Number(unix))>60||!/^[a-f0-9]{32}$/.test(nonce)||!/^[a-f0-9]{64}$/.test(keyId)||signature.length>100||!/^(?:0|[1-9]\d{0,14})$/.test(afterText)||expectedReplica&&!/^[a-f0-9-]{36}$/.test(expectedReplica))return null;
  const now=Date.now();for(const[n,t]of this.nonces)if(t<now-60_000)this.nonces.delete(n);if(this.nonces.has(nonce)||this.nonces.size>=5000)return null;
  let key=await this.publicKey();if(key&&key.key_id!==keyId)key=await this.publicKey(true);if(!key||key.key_id!==keyId)return null;
  const message=`wordrava-mcp-registry-v1\n${unix}\n${nonce}\nGET\n/internal/registry/observations\n${afterText}\n${expectedReplica??''}`;
  const der=Buffer.concat([Buffer.from('302a300506032b6570032100','hex'),Buffer.from(key.public_key,'base64')]);
  try{if(!verify(null,Buffer.from(message),createPublicKey({key:der,format:'der',type:'spki'}),Buffer.from(signature,'base64')))return null;}catch{return null;}
  this.nonces.set(nonce,now);const after=expectedReplica===this.replicaId?Number(afterText):0,first=this.events[0]?.sequence??this.sequence+1;
  return{replica_id:this.replicaId,server_version:this.version,catalog_hash:this.local().tool_catalog_hash,events:this.events.filter(e=>e.sequence>after),next_cursor:this.sequence,lost_events_possible:after>0&&after<first-1,oldest_sequence:first,client_refresh_confirmation_available:false};
 }
}
