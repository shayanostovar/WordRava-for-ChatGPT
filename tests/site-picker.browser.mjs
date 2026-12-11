import assert from 'node:assert/strict';
import {writeFileSync,mkdirSync} from 'node:fs';
import {chromium} from '../../WordRavaCenter/browser/node_modules/playwright/index.mjs';
import {sitePickerHtml} from '../src/site-picker-bundle.ts';
const browser=await chromium.launch({executablePath:process.env.BROWSER_EXECUTABLE||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
const report={ok:false,checks:0};const check=(v,label)=>{assert.ok(v,label);report.checks++;};
const output=new URL('../../acceptance/',import.meta.url);mkdirSync(output,{recursive:true});
try{
 const page=await browser.newPage({viewport:{width:720,height:700}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.setContent('<iframe title="WordRava sites" style="width:100%;height:650px;border:0"></iframe>');
 const sites=[{id:'11111111-1111-4111-8111-111111111111',name:'سایت اول',url:'https://one.example.test',isBlocked:false},{id:'22222222-2222-4222-8222-222222222222',name:'<img src=x onerror=alert(1)>',url:'https://two.example.test/subsite',isBlocked:false},{id:'33333333-3333-4333-8333-333333333333',name:'Blocked',url:'https://blocked.example.test',isBlocked:true}];
 await page.evaluate(({html,sites})=>{
  const frame=document.querySelector('iframe');window.messages=[];window.appRequests=[];
  window.addEventListener('message',event=>{
   if(event.source!==frame.contentWindow||event.data?.jsonrpc!=='2.0')return;
   const data=event.data;window.appRequests.push(data.method);
   const reply=result=>frame.contentWindow.postMessage({jsonrpc:'2.0',id:data.id,result},'*');
   if(data.method==='ui/initialize')reply({protocolVersion:data.params.protocolVersion,hostInfo:{name:'WordRava acceptance host',version:'1.0'},hostCapabilities:{message:{text:{}}},hostContext:{theme:'light',locale:'fa-IR',displayMode:'inline'}});
   if(data.method==='ui/notifications/initialized')frame.contentWindow.postMessage({jsonrpc:'2.0',method:'ui/notifications/tool-result',params:{structuredContent:{items:sites,language:'fa'}}},'*');
   if(data.method==='ui/message'){window.messages.push(data.params);reply({});}
  });
  frame.srcdoc=html;
 },{html:sitePickerHtml,sites});
 const frame=page.frameLocator('iframe');
 await frame.locator('.site').first().waitFor();
 await frame.locator('.site').first().waitFor({state:'visible'});
 await page.waitForFunction(()=>window.appRequests.includes('ui/notifications/initialized'));
 check(await frame.locator('.site').count()===3,'every owned site has a button');
 check(await frame.locator('.site').nth(2).isDisabled(),'blocked site is visibly unavailable');
 check((await frame.locator('.site').nth(1).textContent()).includes('two.example.test/subsite'),'subdirectory sites have distinct visible addresses');
 check(await frame.locator('.site img').count()===0,'untrusted site names cannot inject HTML');
 check(await frame.locator('html').getAttribute('dir')==='rtl','Persian direction is correct');
 await frame.locator('.site').first().click();
 await page.waitForFunction(()=>window.messages.length===1);
 const messages=await page.evaluate(()=>window.messages);
 check(messages[0].role==='user'&&messages[0].content[0].text.includes(sites[0].id),'button sends the exact chosen site ID into this chat');
 check(!messages[0].content[0].text.includes(sites[1].id),'another site is never selected implicitly');
 check(await frame.locator('#status').textContent()==='سایت انتخاب شد؛ ادامه در گفتگو.','selection is confirmed after host acceptance');
 await page.screenshot({path:new URL('site-picker-fa-desktop.png',output).pathname.replace(/^\/(\w:)/,'$1'),fullPage:true});
 await page.setViewportSize({width:360,height:740});
 check(await frame.locator('body').evaluate(body=>body.scrollWidth<=body.clientWidth),'site picker fits a mobile viewport');
 await page.screenshot({path:new URL('site-picker-fa-mobile.png',output).pathname.replace(/^\/(\w:)/,'$1'),fullPage:true});
 check(errors.length===0,'actual bundled SDK has no browser runtime errors');
 report.ok=true;console.log(JSON.stringify(report));
}finally{await browser.close();writeFileSync(new URL('site-picker-browser.json',output),JSON.stringify(report,null,2)+'\n');}
