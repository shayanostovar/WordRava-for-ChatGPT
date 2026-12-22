function removeTestDirectory(path){const actual=realpathSync(path);const boundary=realpathSync(tmpdir());assert.equal(dirname(actual),boundary);assert.match(basename(actual),/^wordrava-/);rmSync(actual,{recursive:true,force:true});}
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import {mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync,realpathSync} from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import { tmpdir } from 'node:os';
import {join,dirname,basename} from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import test from 'node:test';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

const siteId = 'b2b8ee31-0711-4ca7-91df-28b941806abe';
const jobId = '23ceff51-3520-4dd1-9835-b414b817a3c5';
const requestId = '985e4ba0-b581-41c3-adfe-17af8ec7551f';
const revision = '2026-11-26T12:00:00';
const digest = 'a'.repeat(64);
const source = 'https://packages.example.test/review.zip';
const quota = {
  site_id: siteId, site_name: 'Review site', site_url: 'https://example.test',
  plan_id: requestId, plan: 'Free', plan_source: 'default', used: 2, reserved: 1,
  failed: 0, effective_used: 3, limit: 120, remaining: 117,
  resets_at_utc: '2026-11-27T00:00:00Z', measured_at_utc: '2026-11-26T12:00:00Z',
  timezone: 'UTC', quota_policy: 'shared_account', accounting: 'Success counts; pending reserves.',
};

test('MCP protocol, reviewed schemas, scope boundaries and package/SEO contracts', async t => {
  const temp = mkdtempSync(join(tmpdir(), 'wordrava-mcp-test-'));
  const key = join(temp, 'key.pem'), cert = join(temp, 'cert.pem');
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1',
    '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost,IP:127.0.0.1',
    '-keyout', key, '-out', cert], { stdio: 'pipe' });
  const requests = []; let multiSites=false;
  const center = https.createServer({ key: readFileSync(key), cert: readFileSync(cert) }, async (req, res) => {
    let raw = ''; for await (const chunk of req) raw += chunk;
    const body = raw ? JSON.parse(raw) : undefined;
    requests.push({ path: req.url, method: req.method, body, idempotency: req.headers['idempotency-key'] });
    const reply = (data, status = 200) => {
      res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(data));
    };
    if (req.url === '/api/v1/oauth/session') {
      if (req.headers.authorization === 'Bearer expired') return reply({ error: 'invalid_token' }, 401);
      const scope = req.headers.authorization === 'Bearer readonly' ? 'sites:read content:read'
        : req.headers.authorization === 'Bearer sitesonly' ? 'sites:read' : 'sites:read content:read content:write';
      return reply({ owner_id: requestId, scope, token_type: 'oauth' });
    }
    if (req.url.startsWith('/api/v1/releases/check')) return reply({connector:{latest_version:'1.10.0'},mcp:{component:'mcp',installed_version:'1.6.9',latest_version:'1.10.0',update_available:true,download_page_url:'https://wordrava.shayanostovar.com/download'}});
    if (multiSites && req.url === '/api/v1/sites') return reply([{id:siteId,url:'https://first.example.test',name:'First',wordPressVersion:'7.1',connectorVersion:'1.6.4',isBlocked:false},{id:requestId,url:'https://second.example.test',name:'Second',wordPressVersion:'7.1',connectorVersion:'1.10.0',isBlocked:false}]);
    if (req.url === '/api/v1/sites') return reply([{ id: siteId, url: 'https://example.test', name: 'Review site',
      wordPressVersion: '6.8', connectorVersion: '1.2.0', isBlocked: false,
      createdAt: 'internal timestamp', ownerId: 'must-not-leak' }]);
    if (req.url === '/api/v1/me') return reply({ id: requestId, email: 'review@example.test', role: 'Admin', isActivated: true });
    if (req.url === `/api/v1/usage/${siteId}`) return reply(quota);
    if (req.url === '/api/v1/account/usage') return reply({ ...quota, sites: [quota], site_count: 1,
      owner_id: 'must-not-leak', note: 'Independent site limits.' });
    if (req.url === '/api/v1/capabilities') return reply({ center_version: '1.4.4', protocol_version: '1.0',
      quota_source: 'site_plan', site_blocking: true, user_blocking: true, remote_write_enabled: true,
      connector_async_operations: true, connector_execution_mode: 'outbound_polling',
      immediate_execution_supported: false, public_oauth_enabled: true, quick_pairing_enabled: true,
      passwordless_oauth_enabled: true, release_sha: 'internal-build-id' });
    if (req.url === `/api/v1/sites/${siteId}/packages/stage`) {
      if (body.file.file_name === 'expired.zip') return reply({ error: 'package_source_expired' }, 410);
      return reply({ package_id: 'internal-staging-id', source_url: source, sha256: digest, size_bytes: 2500,
        file_name: 'review.zip', package_type: body.package_type,
        expires_at_utc: '2026-11-26T12:30:00Z', expires_in: 1800 });
    }
    if (req.url.startsWith('/api/v1/sites/' + siteId + '/capability-catalog?')) {
      const q = new URL(req.url,'https://fixture.invalid').searchParams;
      return reply({schema_version:'1.0',site_id:siteId,category:q.get('category'),complete:true,fresh:true,
        items:[{id:digest,revision:digest,identifier:'unknown_resource',status:'supported',execution_available:true}],pagination:{page:1,per_page:20,total:1,next_page:null}});
    }
    if (req.url === `/api/v1/sites/${siteId}/jobs` && req.method === 'POST') {
      if (body.kind === 'seo_update' && JSON.parse(body.content).fields.title === 'CONFLICT') {
        return reply({ error: 'seo_revision_conflict' }, 409);
      }
      if (body.kind === 'seo_update' && JSON.parse(body.content).fields.title === 'RAW_SECRET') {
        res.writeHead(500, { 'content-type': 'text/html' });
        return res.end('<html>private stack trace and token=must-not-leak</html>');
      }
      return reply({ job_id: jobId, status: 'pending', poll_after_seconds: 10 }, 202);
    }
    if (req.url === `/api/v1/sites/${siteId}/jobs/${jobId}` && requests.findLast(r=>r.method==='POST' && r.path===`/api/v1/sites/${siteId}/jobs`)?.body?.kind==='theme_css_update')
      return reply({job_id:jobId,kind:'theme_css_update',status:'running',result:JSON.stringify({approval_required:true,expires_at_utc:'2026-11-28T10:00:00Z'}),execution_mode:'outbound_polling',pending_seconds:null,next_action:'Review exact operation in WordRava > Settings.'});
    if (req.url === `/api/v1/sites/${siteId}/jobs/${jobId}` && requests.findLast(r=>r.method==='POST' && r.path===`/api/v1/sites/${siteId}/jobs`)?.body?.kind==='woo_product_update')
      return reply({job_id:jobId,kind:'woo_product_update',status:'running',result:JSON.stringify({approval_required:true,expires_at_utc:'2026-11-28T10:00:00Z'}),execution_mode:'outbound_polling',pending_seconds:null,next_action:'Review exact operation in WordRava > Settings.'});
    if (req.url === `/api/v1/sites/${siteId}/jobs/${jobId}`) {
      const kind = requests.findLast(r=>r.method==='POST' && r.path===`/api/v1/sites/${siteId}/jobs`)?.body?.kind;
      if (kind==='cf7_form_rename') return reply({job_id:jobId,kind,status:'running',result:JSON.stringify({approval_required:true,expires_at_utc:'2026-11-28T10:00:00Z'}),execution_mode:'outbound_polling',pending_seconds:null,next_action:'Review exact operation in WordRava > Settings.'});
      if (kind==='cf7_form_list' || kind==='cf7_form_read') {
        const form={id:7,title:'Fixture',revision:digest,fields:[{name:'your-email',type:'email',required:true}]};
        return reply({job_id:jobId,kind,status:'success',result:JSON.stringify(kind==='cf7_form_list'?{ok:true,items:[{id:7,title:'Fixture'}]}:{ok:true,form}),execution_mode:'outbound_polling',pending_seconds:null,next_action:null});
      }
      if (kind==='woo_catalog_list' || kind==='woo_product_read') {
        const product={id:7,name:'Fixture',regular_price:'12.50',revision:digest};
        return reply({job_id:jobId,kind,status:'success',result:JSON.stringify(kind==='woo_catalog_list'?{ok:true,items:[product]}:{ok:true,product}),execution_mode:'outbound_polling',pending_seconds:null,next_action:null});
      }
    }
    if (req.url === `/api/v1/sites/${siteId}/jobs/${jobId}`) return reply({ job_id: jobId,
      kind: 'seo_read', status: 'succeeded', result: JSON.stringify({ provider: 'yoast', seo_revision: digest }),
      execution_mode: 'outbound_polling', pending_seconds: null, next_action: null,
      created_at: 'internal timestamp', finished_at: 'internal timestamp' });
    if (req.url === `/api/v1/sites/${siteId}/operations`) return reply({ version: '1.4.4', site_id: siteId,
      read: [{ kind: 'seo_read', scope: 'content:read', requires_confirmation: false }],
      write: [{ kind: 'seo_update', scope: 'content:write', requires_confirmation: true,
        needs_revision: true, wordpress_opt_in: 'allow_seo' }], workflow: 'Read, approve, call named tool, poll.' });
    if (req.url.startsWith('/api/v1/pairing/status/')) return reply({ status: 'pending', site_id: null });
    return reply({ error: 'not_found' }, 404);
  });
  await new Promise(resolve => center.listen(0, '127.0.0.1', resolve));
  const portProbe = http.createServer();
  await new Promise(resolve => portProbe.listen(0, '127.0.0.1', resolve));
  const port = portProbe.address().port;
  await new Promise(resolve => portProbe.close(resolve));
  const child = spawn(process.execPath, ['--import', 'tsx', 'src/server.ts'], {
    cwd: process.cwd(), env: { ...process.env, PORT: String(port),
      WORDRAVA_CENTER_URL: `https://127.0.0.1:${center.address().port}`, NODE_EXTRA_CA_CERTS: cert, WORDRAVA_LEGACY_QUEUE_FALLBACK:'true' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let childLog = ''; child.stdout.on('data', b => childLog += b); child.stderr.on('data', b => childLog += b);
  const clients = [];
  t.after(async () => {
    for (const client of clients) await client.close();
    if (child.exitCode === null) { child.kill('SIGTERM'); await once(child, 'exit'); }
    center.closeAllConnections(); await new Promise(resolve => center.close(resolve));
    removeTestDirectory(temp);
  });
  const endpoint = `http://127.0.0.1:${port}`;
  for (let attempt = 0; ; attempt++) {
    try { if ((await fetch(endpoint + '/health')).ok) break; } catch {}
    if (attempt > 100 || child.exitCode !== null) throw new Error(`MCP did not start: ${childLog}`);
    await delay(50);
  }
  const connect = async token => {
    const client = new Client({ name: 'wordrava-contract-test', version: '1.4.4' });
    await client.connect(new StreamableHTTPClientTransport(new URL(endpoint + '/mcp'), {
      requestInit: { headers: { authorization: `Bearer ${token}` } },
    }));
    clients.push(client); return client;
  };
  const full = await connect('full'), read = await connect('readonly'), sites = await connect('sitesonly');
  const tools=[];let cursor;
  do {const page=await full.listTools(cursor?{cursor}:{});tools.push(...page.tools);cursor=page.nextCursor;} while(cursor);
  const byName = Object.fromEntries(tools.map(tool => [tool.name, tool]));
  mkdirSync('dist', { recursive: true });
  writeFileSync('dist/tool-catalog-1.7.0.json', JSON.stringify(tools, null, 2) + '\n');
  const call = (name, args = {}, client = full) => client.callTool({ name, arguments: args });
  const errorOf = result => JSON.parse(result.content[0].text).error;
  const postCount = () => requests.filter(r => r.method === 'POST').length;

  await t.test('unlinked clients get an OAuth discovery challenge and matching health', async () => {
    const response = await fetch(endpoint + '/mcp', { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} }) });
    assert.equal(response.status, 401); assert.match(response.headers.get('www-authenticate'), /resource_metadata=/);
    assert.equal((await (await fetch(endpoint + '/health')).json()).version, '1.7.0');
    const metadata = await (await fetch(endpoint + '/.well-known/oauth-protected-resource')).json();
    assert.equal(metadata.resource, 'https://wordrava.shayanostovar.com/mcp');
    assert.ok(metadata.scopes_supported.includes('content:write'));
    assert.equal(response.headers.get('www-authenticate').match(/(?:^|,\s*)scope="([^"]+)"/)?.[1],
      metadata.scopes_supported.join(' '), 'initial OAuth challenge must include write consent for capable clients');
    assert.ok(metadata.resource_policy_uri.endsWith('/privacy'));
  });
  await t.test('editor-capable OAuth exposes writes while existing read-only tokens remain read-only', async () => {
    const selected = []; let nextCursor;
    do { const page = await read.listTools(nextCursor ? { cursor: nextCursor } : {}); selected.push(...page.tools); nextCursor = page.nextCursor; } while (nextCursor);
    const readScopes = new Set(['sites:read', 'content:read']);
    const expected = tools.filter(tool => tool._meta.securitySchemes.some(auth => auth.type === 'oauth2' && auth.scopes.every(scope => readScopes.has(scope))));
    assert.deepEqual(selected.map(tool => tool.name).sort(), expected.map(tool => tool.name).sort());
    for (const name of ['wordrava_create_draft', 'wordrava_update_draft', 'wordrava_publish_draft', 'wordrava_import_image']) {
      assert.ok(byName[name], `full scope should expose ${name}`);
      assert.ok(!selected.some(tool => tool.name === name), `read-only token must not list ${name}`);
    }
    const before = postCount();
    const denied = await call('wordrava_create_draft', { site_id: siteId, content_type: 'post', title: 'Regression test', content: 'No write', user_confirmed: true, request_id: requestId }, read);
    assert.equal(errorOf(denied).code, 'insufficient_scope');
    assert.match(denied._meta['mcp/www_authenticate'][0], /scope="sites:read content:read content:write"/);
    assert.equal(postCount(), before, 'a read-only token cannot submit a write to Center');
  });
  await t.test('public catalog exposes actual schemas without account data or operation calls', async () => {
    const before = requests.length;
    const response = await fetch(endpoint + '/mcp?catalog=1');
    assert.equal(response.status, 200);
    const catalog = await response.json();
    assert.equal(catalog.version, '1.7.0');
    assert.equal(catalog.metadata_only, true);
    assert.equal(catalog.authentication_required_for_execution, true);
    assert.equal(catalog.tool_count, tools.length);
    assert.deepEqual(catalog.tools.map(tool => tool.name).sort(), tools.map(tool => tool.name).sort());
    assert.equal(requests.length, before, 'catalog must not contact Center');
  });
  await t.test('all reviewed tools have explicit annotations, output schemas and OAuth metadata', () => {
    for (const tool of tools) {
      for (const hint of ['readOnlyHint', 'destructiveHint', 'openWorldHint', 'idempotentHint']) {
        assert.equal(typeof tool.annotations[hint], 'boolean', `${tool.name}: ${hint}`);
      }
      assert.equal(tool.outputSchema.type, 'object', tool.name);
      assert.ok(tool._meta.securitySchemes.some(auth => auth.type === 'oauth2'), tool.name);
      assert.ok(!JSON.stringify(tool.inputSchema).includes('pairing_code'), tool.name);
      assert.ok(!('outputSchema' in tool.inputSchema.properties), `${tool.name}: schema leaked into inputs`);
    }
    for (const removed of ['wordrava_execute_read', 'wordrava_execute_write', 'wordrava_connect_wordpress',
      'wordrava_read_rest_route', 'wordrava_run_read_ability', 'wordrava_stage_package', 'wordrava_inspect_plugin_zip', 'wordrava_inspect_theme_zip', 'wordrava_install_plugin_zip', 'wordrava_install_theme_zip']) assert.equal(byName[removed], undefined);
    for (const name of ['wordrava_get_seo', 'wordrava_list_content']) {
      assert.equal(byName[name].annotations.readOnlyHint, false, 'Queueing persists state');
    }
    for (const name of ['wordrava_update_seo',
      'wordrava_update_draft', 'wordrava_publish_draft']) assert.equal(byName[name].annotations.destructiveHint, true);
    assert.equal(byName.wordrava_my_account._meta['openai/profile'], true);
    assert.match(byName.wordrava_site_usage.description,/SAME pool/);assert.ok(!byName.wordrava_site_usage.description.includes('120 operations per site'));
  });
  await t.test('ambiguous site choice returns owned buttons, shared quota and numeric update offers',async()=>{
    multiSites=true;
    try{
      const before=requests.filter(r=>r.path.includes('/execute')||r.path.endsWith('/jobs')).length;
      const result=await call('wordrava_list_sites',{language:'fa'});
      assert.equal(result.structuredContent.items.length,2);
      assert.equal(result.structuredContent.selection_required,true);
      assert.equal(result.structuredContent.quota_policy,'shared_account');
      assert.match(result.structuredContent.selection_question,/کدام سایت/);
      assert.equal(result.structuredContent.update_notifications.filter(n=>n.component==='wordpress').length,1,'numeric version comparison');
      assert.equal(result.structuredContent.update_notifications.find(n=>n.component==='wordpress').site_id,siteId);
      assert.equal(requests.filter(r=>r.path.includes('/execute')||r.path.endsWith('/jobs')).length,before,'choice performs no charged operation');
      assert.equal(byName.wordrava_list_sites._meta.ui.resourceUri,'ui://wordrava/sites-1.6.5.html');
      const resources=await full.listResources();
      const resource=resources.resources.find(r=>r.uri==='ui://wordrava/sites-1.6.5.html');assert.ok(resource);
      const html=await full.readResource({uri:resource.uri});
      assert.equal(html.contents[0].mimeType,'text/html;profile=mcp-app');
      assert.match(html.contents[0].text,/Which site should we work on/);
      assert.ok(!html.contents[0].text.includes(siteId),'static resource never embeds owned data');
    }finally{multiSites=false;}
  });
  await t.test('account and status responses minimize internal identifiers and timestamps', async () => {
    const result = await call('wordrava_list_sites');
    assert.equal(result.structuredContent.items[0].id, siteId);
    assert.equal(result.structuredContent.items[0].ownerId, undefined);
    assert.equal(result.structuredContent.items[0].createdAt, undefined);
    const account = await call('wordrava_account_usage');
    assert.equal(account.structuredContent.owner_id, undefined);
    assert.equal(account.structuredContent.sites[0].plan_id, undefined);
    assert.equal(account.structuredContent.remaining, 117);
    assert.equal(account.structuredContent.limit, 120);
    const profile = await call('wordrava_my_account');
    assert.equal(profile.structuredContent.id, requestId); assert.equal(profile.structuredContent.role, undefined);
    const job = await call('wordrava_job_status', { site_id: siteId, job_id: jobId });
    assert.equal(job.structuredContent.status, 'succeeded'); assert.equal(job.structuredContent.created_at, undefined);
    assert.equal((await call('wordrava_capabilities')).structuredContent.release_sha, undefined);
    const help = (await call('wordrava_connection_help')).structuredContent;
    assert.ok(help.steps.length >= 5 && help.steps.some(s=>s.includes('Desktop') || s.includes('desktop')) && help.steps.some(s=>s.includes('Yes or no')));
    const helpFa = (await call('wordrava_connection_help',{language:'fa'})).structuredContent;
    assert.ok(helpFa.download_url.endsWith('/fa/download') && helpFa.steps.some(s=>s.includes('بله/خیر')) && helpFa.steps.some(s=>s.includes('MCP سفارشی')));

  });
  await t.test('read operations use content scope and known exact job contracts', async () => {
    const denied = await call('wordrava_get_seo', { site_id: siteId, content_type: 'post', item_id: 12 }, sites);
    assert.equal(errorOf(denied).code, 'insufficient_scope');
    const result = await call('wordrava_get_seo', { site_id: siteId, content_type: 'post', item_id: 12 }, read);
    assert.equal(result.structuredContent.job_id, jobId);
    assert.deepEqual(requests.findLast(r => r.method === 'POST').body,
      { kind: 'seo_read', contentType: 'post', itemId: 12, title: 'auto', content: '{}' });
    assert.equal((await call('wordrava_plan_operation', { site_id: siteId })).structuredContent.write[0].kind, 'seo_update');
  });
  await t.test('content and media pagination forward exact bounded parameters', async () => {
    const result = await call('wordrava_list_content', { site_id: siteId, content_type: 'page', page: 2, per_page: 24, language: 'en' }, read);
    assert.equal(result.structuredContent.job_id, jobId);
    let request = requests.findLast(r => r.method === 'POST');
    assert.equal(request.body.kind, 'list_content');
    assert.deepEqual(JSON.parse(request.body.content), { page: 2, per_page: 24, language: 'en' });
    await call('wordrava_list_media', { site_id: siteId, page: 2 }, read);
    request = requests.findLast(r => r.method === 'POST');
    assert.equal(request.body.kind, 'list_media');
    assert.deepEqual(JSON.parse(request.body.content), { page: 2 });
    const before = postCount();
    for (const invalid of [{ page: 0 }, { per_page: 101 }, { language: '../de' }, { page: 1.5 }]) {
      const bad = await call('wordrava_list_content', { site_id: siteId, content_type: 'page', ...invalid }, read);
      assert.equal(bad.isError, true);
    }
    assert.equal(postCount(), before);
  });
  await t.test('native appearance and Polylang tools use typed jobs, revisions and explicit scope', async () => {
    const theme={site_id:siteId,stylesheet:'child-theme'};
    const approved={expected_revision:digest,user_confirmed:true,request_id:requestId};
    const css={...theme,...approved,css:'.site { color: red; }'};
    const denied=await call('wordrava_update_custom_css',css,read);
    assert.equal(errorOf(denied).code,'insufficient_scope');
    const readResult=await call('wordrava_read_theme_appearance',{site_id:siteId},read);
    assert.equal(readResult.structuredContent.job_id,jobId);
    assert.equal(requests.findLast(r=>r.method==='POST').body.kind,'theme_read');
    const result=await call('wordrava_update_custom_css',css);
    assert.equal(result.structuredContent.job_id,jobId);
    assert.equal(result.structuredContent.requires_local_human_approval,true);
    assert.equal(result.structuredContent.status,'running');
    assert.match(result.structuredContent.next_step,/WordRava > Settings/);
    let request=requests.findLast(r=>r.method==='POST');
    assert.equal(request.idempotency,requestId);
    assert.equal(request.body.kind,'theme_css_update');
    assert.deepEqual(JSON.parse(request.body.content),{stylesheet:'child-theme',expected_revision:digest,css:css.css});
    const poly={site_id:siteId,content_type:'page',item_id:12,target_id:13,
      ...approved,expected_target_revision:digest};
    await call('wordrava_link_polylang_translations',poly);
    request=requests.findLast(r=>r.method==='POST');
    assert.equal(request.body.kind,'polylang_link');
    assert.equal(request.body.itemId,12);
    assert.deepEqual(JSON.parse(request.body.content),{target_id:13,expected_revision:digest,expected_target_revision:digest});
    const before=postCount();
    assert.equal((await call('wordrava_update_custom_css',{...css,css:'</style><script>x</script>'})).isError,true);
    assert.equal((await call('wordrava_update_custom_css',{...css,stylesheet:'../other'})).isError,true);
    assert.equal((await call('wordrava_update_theme_identity',{...theme,...approved,field:'admin_email',value:'x'})).isError,true);
    assert.equal((await call('wordrava_update_theme_part',{...theme,...approved,slug:'header',markup:'<?php echo 1; ?>'})).isError,true);
    assert.equal((await call('wordrava_link_polylang_translations',{...poly,target_id:12})).isError,true);
    assert.equal(postCount(),before);
  });
  await t.test('SEO writes preserve revisions and idempotency; malformed/unknown fields fail closed', async () => {
    const args = { site_id: siteId, content_type: 'post', item_id: 12, provider: 'yoast',
      fields: { title: 'Reviewed title', canonical: '', robots_noindex: false }, expected_modified_gmt: revision,
      expected_seo_revision: digest, user_confirmed: true, request_id: requestId };
    const before = postCount();
    const denied = await call('wordrava_update_seo', args, read);
    assert.equal(denied.isError, true); assert.match(denied._meta['mcp/www_authenticate'][0], /content:write/);
    assert.equal(postCount(), before);
    const result = await call('wordrava_update_seo', args);
    assert.equal(result.isError, undefined);
    const request = requests.findLast(r => r.method === 'POST');
    assert.equal(request.idempotency, requestId); assert.equal(request.body.expectedModifiedGmt, revision);
    assert.deepEqual(JSON.parse(request.body.content), { fields: args.fields, expected_seo_revision: digest });
    for (const fields of [{ arbitrary_meta: 'x' }, {}, { robots_noindex: 'false' },
      { canonical: 'http://example.test' }, { og_image: null }]) {
      const count = postCount(); const result = await call('wordrava_update_seo', { ...args, fields });
      assert.equal(result.isError, true); assert.equal(postCount(), count);
    }
    const conflict = await call('wordrava_update_seo', { ...args, fields: { title: 'CONFLICT' } });
    assert.equal(errorOf(conflict).code, 'seo_revision_conflict');
    assert.equal(errorOf(conflict).http_status, 409);
    const raw = await call('wordrava_update_seo', { ...args, fields: { title: 'RAW_SECRET' } });
    assert.equal(errorOf(raw).code, 'center_http_500');
    assert.ok(!JSON.stringify(raw).includes('must-not-leak'));
  });
  await t.test('submit automatically reads the existing job result, and descriptive discovery is bounded',async()=>{
    const result=await call('wordrava_discover_site',{site_id:siteId,category:'rest',page:1,per_page:10});
    assert.equal(result.structuredContent.job_id,jobId);
    assert.equal(result.structuredContent.status,'succeeded');
    assert.equal(typeof result.structuredContent.result,'string');
    const req=requests.findLast(r=>r.method==='POST');
    assert.equal(req.body.kind,'discover_capabilities');
    assert.deepEqual(JSON.parse(req.body.content),{category:'rest',page:1,per_page:10});
    const count=postCount();
    const bad=await call('wordrava_discover_site',{site_id:siteId,category:'settings',page:2});
    assert.equal(bad.isError,true);assert.equal(postCount(),count);
  });
  await t.test('universal development tools default off and enforce scoped, structured calls', async () => {
    const names=['wordrava_deep_discover','wordrava_capability_catalog','wordrava_capability_details','wordrava_list_resources'];
    const enabled=process.env.WORDRAVA_UNIVERSAL_DISCOVERY_ENABLED==='true';
    for (const name of names) assert.equal(!!byName[name],enabled,name);
    if (!enabled) return;
    const before=postCount();
    assert.equal((await call('wordrava_deep_discover',{site_id:siteId,category:'post_types',page:2},read)).isError,true);
    assert.equal((await call('wordrava_list_resources',{site_id:siteId,capability_id:'wp-json/arbitrary',capability_revision:digest},read)).isError,true);
    assert.equal((await call('wordrava_deep_discover',{site_id:siteId,category:'post_types'},sites)).isError,true);
    assert.equal(postCount(),before);
    const scan=await call('wordrava_deep_discover',{site_id:siteId,category:'post_types',page:1,per_page:10},read);
    assert.equal(scan.structuredContent.job_id,jobId);
    let request=requests.findLast(r=>r.method==='POST');
    assert.equal(request.body.kind,'capability_inventory');
    assert.deepEqual(JSON.parse(request.body.content),{category:'post_types',page:1,per_page:10});
    for (const category of ['menu_locations','sidebars','theme_features']) {
      const discovery=await call('wordrava_deep_discover',{site_id:siteId,category},read);
      assert.equal(discovery.structuredContent.job_id,jobId);
      assert.equal(JSON.parse(requests.findLast(r=>r.method==='POST').body.content).category,category);
    }
    const result=await call('wordrava_capability_catalog',{site_id:siteId,category:'post_types',search:'unknown_resource'},read);
    assert.equal(result.structuredContent.items[0].identifier,'unknown_resource');
    const catalogCount=requests.filter(r=>r.path.includes('/capability-catalog?')).length;
    assert.equal((await call('wordrava_capability_details',{site_id:siteId,category:'post_types',capability_id:digest},sites)).isError,true);
    assert.equal(requests.filter(r=>r.path.includes('/capability-catalog?')).length,catalogCount);
    const listed=await call('wordrava_list_resources',{site_id:siteId,capability_id:digest,capability_revision:digest},read);
    assert.equal(listed.structuredContent.job_id,jobId);
    request=requests.findLast(r=>r.method==='POST');
    assert.equal(request.body.kind,'capability_resource_list');
    assert.deepEqual(JSON.parse(request.body.content),{capability_id:digest,capability_revision:digest,page:1,per_page:20});
  });
  await t.test('WooCommerce named staging adapter: gated tools, typed queue and approval', async () => {
    const names=['wordrava_woo_list_products','wordrava_woo_get_product','wordrava_woo_update_product'];
    const enabled=process.env.WORDRAVA_PLUGIN_ADAPTERS_DEV==='true' && process.env.NODE_ENV==='development';
    for (const name of names) assert.equal(!!byName[name],enabled,name);
    if (!enabled) return;
    const listed=await call(names[0],{site_id:siteId,page:2,per_page:10},read);
    assert.equal(listed.structuredContent.status,'success');
    assert.equal(JSON.parse(listed.structuredContent.result).items[0].id,7);
    let req=requests.findLast(r=>r.method==='POST');
    assert.equal(req.body.kind,'woo_catalog_list');
    assert.deepEqual(JSON.parse(req.body.content),{page:2,per_page:10});
    const exact=await call(names[1],{site_id:siteId,item_id:7},read);
    assert.equal(JSON.parse(exact.structuredContent.result).product.revision,digest);
    req=requests.findLast(r=>r.method==='POST');
    assert.deepEqual(req.body,{kind:'woo_product_read',contentType:'post',itemId:7});
    const patch={site_id:siteId,item_id:7,expected_revision:digest,name:'Updated product',regular_price:'15.25',request_id:requestId,user_confirmed:true};
    const before=postCount();
    assert.equal(errorOf(await call(names[2],patch,read)).code,'insufficient_scope');
    assert.equal(errorOf(await call(names[1],{site_id:siteId,item_id:7},sites)).code,'insufficient_scope');
    for (const invalid of [{regular_price:'-1'},{regular_price:'1e2'},{regular_price:'15.1234567'},{name:'<script>x</script>'},{expected_revision:'stale'},{user_confirmed:false}])
      assert.equal((await call(names[2],{...patch,...invalid})).isError,true);
    assert.equal((await call(names[2],{...patch,name:undefined,regular_price:undefined})).isError,true);
    assert.equal((await call(names[0],{site_id:siteId,per_page:26},read)).isError,true);
    assert.equal(postCount(),before);
    const updated=await call(names[2],patch);
    assert.equal(updated.structuredContent.status,'running');
    assert.equal(updated.structuredContent.requires_local_human_approval,true);
    req=requests.findLast(r=>r.method==='POST');
    assert.equal(req.idempotency,requestId);
    assert.equal(req.body.kind,'woo_product_update');
    assert.equal(req.body.confirmChanges,true);
    assert.deepEqual(JSON.parse(req.body.content),{expected_revision:digest,name:'Updated product',regular_price:'15.25'});
  });
  await t.test('Contact Form 7 staging adapter: native metadata and exact rename contract',async()=>{
    assert.ok(byName.wordrava_cf7_list_forms,'native CF7 listing is a default production tool');
    const names=['wordrava_cf7_get_form','wordrava_cf7_rename_form'];
    const enabled=process.env.WORDRAVA_PLUGIN_ADAPTERS_DEV==='true' && process.env.NODE_ENV==='development';
    for (const name of names) assert.equal(!!byName[name],enabled,name);
    if (!enabled) return;
    let req;
    const exact=await call(names[0],{site_id:siteId,item_id:7},read);
    assert.equal(JSON.parse(exact.structuredContent.result).form.fields[0].required,true);
    const patch={site_id:siteId,item_id:7,expected_revision:digest,title:'Renamed form',request_id:requestId,user_confirmed:true};
    const before=postCount();
    assert.equal(errorOf(await call(names[1],patch,read)).code,'insufficient_scope');
    assert.equal((await call(names[1],{...patch,title:'<script>bad</script>'})).isError,true);
    assert.equal((await call(names[1],{...patch,expected_revision:'stale'})).isError,true);
    assert.equal((await call(names[1],{...patch,user_confirmed:false})).isError,true);
    assert.equal((await call(names[0],{site_id:siteId,per_page:26},read)).isError,true);
    assert.equal(postCount(),before);
    const renamed=await call(names[1],patch);
    assert.equal(renamed.structuredContent.status,'running');
    assert.equal(renamed.structuredContent.requires_local_human_approval,true);
    req=requests.findLast(r=>r.method==='POST');
    assert.equal(req.body.kind,'cf7_form_rename');assert.equal(req.idempotency,requestId);
    assert.deepEqual(JSON.parse(req.body.content),{expected_revision:digest,title:'Renamed form'});
  });
  await t.test('unknown-plugin AI plans use exact schemas, native preview, scope and idempotency', async () => {
    const names=['wordrava_plugin_context','wordrava_run_plugin_read','wordrava_preview_plugin_plan','wordrava_execute_plugin_plan'];
    for(const name of names)assert.ok(byName[name],name+' is exposed in the real MCP catalog');
    assert.equal(errorOf(await call(names[0],{site_id:siteId,plugin:'runtime-unknown'},sites)).code,'insufficient_scope');
    await call(names[0],{site_id:siteId,plugin:'runtime-unknown'},read);
    assert.deepEqual(JSON.parse(requests.findLast(r=>r.method==='POST').body.content),{plugin:'runtime-unknown',page:1,per_page:25});
    const plan={schema_version:'1.0',plugin:'runtime-unknown',context_revision:digest,intent:'Read the installed plugin state',steps:[{capability_id:digest,arguments:{}}]};
    await call(names[1],{site_id:siteId,plan},read);
    assert.deepEqual(requests.findLast(r=>r.method==='POST').body,{kind:'plugin_runtime_read',contentType:'post',content:JSON.stringify({plan})});
    const change={...plan,intent:'Apply exact reviewed plugin setting',steps:[{capability_id:digest,arguments:{value:true},verify:{capability_id:digest,arguments:{},expect:{value:true}}}]};
    await call(names[2],{site_id:siteId,plan:change},read);
    assert.equal(requests.findLast(r=>r.method==='POST').body.kind,'plugin_runtime_preview');
    const execution={site_id:siteId,plan:change,preview_revision:digest,user_confirmed:true,request_id:requestId};
    assert.equal(errorOf(await call(names[3],execution,read)).code,'insufficient_scope');
    await call(names[3],execution);
    const req=requests.findLast(r=>r.method==='POST');assert.equal(req.body.kind,'plugin_runtime_execute');assert.equal(req.body.confirmChanges,true);assert.equal(req.idempotency,requestId);
    assert.deepEqual(JSON.parse(req.body.content),{plan:change,preview_revision:digest});
    const before=postCount();
    for(const invalid of [{...plan,plugin:'../other'},{...plan,php:'return 1;'},{...plan,steps:[]},{...plan,steps:Array(6).fill(plan.steps[0])},{...plan,steps:[{capability_id:digest,arguments:{},path:'/x/%'}]}])
      assert.equal((await call(names[1],{site_id:siteId,plan:invalid},read)).isError,true);
    assert.equal((await call(names[1],{site_id:siteId,plan:change},read)).isError,true);
    assert.equal((await call(names[3],{...execution,user_confirmed:false})).isError,true);
    assert.equal(postCount(),before,'invalid or unauthorized plans never reach Center');
  });
  await t.test('retired package tools never submit requests', async () => {
    const before = postCount();
    for (const name of ['wordrava_stage_package','wordrava_inspect_plugin_zip','wordrava_inspect_theme_zip','wordrava_install_plugin_zip','wordrava_install_theme_zip']) {
      assert.equal((await call(name, { site_id: siteId })).isError, true);
    }
    assert.equal(postCount(), before);
  });
});
