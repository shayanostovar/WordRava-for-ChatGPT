import { App } from '@modelcontextprotocol/ext-apps';

const app = new App({ name: 'WordRava site picker', version: '1.6.5' });
const root = document.querySelector<HTMLElement>('#sites')!;
const status = document.querySelector<HTMLElement>('#status')!;
let ready = false;
let latest: any = null;
function render(data: any) {
  latest = data;
  root.replaceChildren();
  const fa = data?.language === 'fa';
  document.documentElement.lang = fa ? 'fa' : 'en';
  document.documentElement.dir = fa ? 'rtl' : 'ltr';
  document.querySelector('#heading')!.textContent = fa ? 'روی کدام سایت کار کنیم؟' : 'Which site should we work on?';
  document.querySelector('#hint')!.textContent = fa ? 'یک سایت انتخاب کنید. اعتبار هر سایت از حساب مالک آن تأمین می‌شود.' : 'Choose a site. Each site uses its owner’s shared allowance.';
  const sites = Array.isArray(data?.items) ? data.items : [];
  for (const site of sites) {
    if (!/^[a-f0-9-]{36}$/i.test(site.id ?? '')) continue;
    let url: URL; try { url = new URL(site.url); if (url.protocol !== 'https:' || url.username || url.password) continue; } catch { continue; }
    const button = document.createElement('button');
    button.type = 'button'; button.className = 'site';
    button.disabled = !ready || site.isBlocked === true;
    const name = document.createElement('strong'); name.textContent = String(site.name || url.hostname);
    const address = document.createElement('span'); address.textContent = url.host + (url.pathname === '/' ? '' : url.pathname) + (site.isBlocked ? (fa ? ' · غیرفعال' : ' · Blocked') : ''); address.dir = 'ltr';
    button.append(name, address);
    const access=data?.site_access?.find((item:any)=>item.site_id===site.id);
    if(access){const role=document.createElement('span');role.textContent=access.role==='owner'?(fa?'مالک':'Owner'):access.role==='editor'?(fa?'همکار · ویرایشگر':'Colleague · Editor'):(fa?'همکار · فقط خواندن':'Colleague · Read only');button.append(role);}
    button.onclick = async () => {
      button.disabled = true;
      try {
        // A chat message selects context only. Every operation still verifies ownership server-side.
        const result = await app.sendMessage({role:'user', content:[{type:'text',text:fa
          ? `برای درخواست فعلی من از سایت WordRava با شناسهٔ ${site.id} استفاده کن.`
          : `Use WordRava site_id ${site.id} for my pending request.`}]});
        if (result.isError) throw Error('message_rejected');
        status.textContent = fa ? 'سایت انتخاب شد؛ ادامه در گفتگو.' : 'Site selected. Continue in the chat.';
      } catch {
        status.textContent = (fa ? 'این میزبان انتخاب با دکمه را پشتیبانی نمی‌کند. این شناسه را در گفتگو بفرستید: ' : 'This host could not send the selection. Send this site ID in chat: ') + site.id;
        button.disabled = false;
      }
    };
    root.append(button);
  }
  if (!sites.length) status.textContent = data?.pending_site_access?.length ? (fa ? 'درخواست اتصال شما ثبت شده است؛ تأیید مرورگر یا مدیر وردپرس را در همان راهنمای اتصال دنبال کنید.' : 'Your access request is pending. Follow the setup browser or WordPress administrator approval in the original guide.') : (fa ? 'برای افزودن سایت، راهنمای اتصال را از افزونهٔ وردپرس باز کنید.' : 'Open the connection guide inside the WordPress plugin to add a site.');
}
app.ontoolresult = result => render({...result.structuredContent,site_access:result._meta?.site_access,pending_site_access:result._meta?.pending_site_access});
app.connect().then(() => { ready = true; if (latest) render(latest); }).catch(() => {
  status.textContent = 'Continue by choosing a site in the chat / سایت را در گفتگو انتخاب کنید.';
});
