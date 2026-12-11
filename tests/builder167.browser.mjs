import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {chromium} from '../../WordRavaCenter/browser/node_modules/playwright/index.mjs';
const html=readFileSync(process.env.WORDRAVA_BUILDER167_HTML,'utf8');
const browser=await chromium.launch({executablePath:process.env.BROWSER_EXECUTABLE||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
const result={ok:false,checks:0,source:'Real Elementor native frontend HTML, not a hand-built fixture'};
try{
 const page=await browser.newPage();await page.route('**/*',route=>route.abort());
 for(const [width,expected]of [[1200,'rgb(255, 255, 255)'],[600,'rgb(200, 20, 20)']]){
  await page.setViewportSize({width,height:800});await page.setContent(html,{waitUntil:'domcontentloaded'});
  const node=page.locator('.wr167-computed > h2');assert.equal(await node.count(),1);result.checks++;
  assert.equal(await node.evaluate(el=>getComputedStyle(el).color),expected);result.checks++;
  assert.equal(await node.evaluate(el=>getComputedStyle(el.parentElement).backgroundColor),'rgb(0, 0, 0)');result.checks++;
  const contrast=await node.evaluate(el=>{const values=getComputedStyle(el).color.match(/\d+/g).slice(0,3).map(Number).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4;});const lum=.2126*values[0]+.7152*values[1]+.0722*values[2];return(lum+.05)/.05;});
  assert.ok(Number.isFinite(contrast)&&contrast>=1);result.checks++;result[width]={color:expected,contrast_against_black:contrast};
 }
 result.ok=true;writeFileSync(process.env.WORDRAVA_BUILDER167_BROWSER_REPORT,JSON.stringify(result,null,2));console.log(JSON.stringify(result));
}finally{await browser.close();}
