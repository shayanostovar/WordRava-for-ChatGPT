# WordRava 1.6.9 — additional AI connections

A logged-in WordPress user opens WordRava → Add or review a connection, chooses ChatGPT or Claude, and prepares their connection. The plugin gives a private browser guide, a safe copyable prompt, links and the exact public OAuth settings. No Center registration, password or email invitation is needed.

If WordRava is already connected to that person's AI account, its existing tools check the public request UUID. The person confirms the matching connection reference in the original private browser guide. If WordRava is new, the guided OAuth/PKCE exchange prepares the request directly. Neither path grants website access yet.

A WordPress administrator reviews the exact pending request in the plugin and approves Viewer or Editor access. Only then can that AI connection use the site. Operations stay within the site's existing permissions and debit the original owner's shared allowance. Existing owner and colleague OAuth connections and site bindings are preserved. Rejecting or revoking one site request never revokes that person's other sites or OAuth sessions.

Center invitation and ordinary-account membership-management interfaces are removed. A system administrator can view each site's users and connection requests read-only in Center → Websites. WordPress administrators alone manage new membership decisions with a nonce and the existing paired server credentials.

Standard English and Persian installers keep the original logo, purple palette, fixed light appearance and fixed edition language. The 194 MCP tool definitions and canonical catalog hash remain unchanged; this behavior update does not require tool rediscovery. Protected RTL Market packaging remains pending fresh exact-version vendor protection/runtime acceptance.

## راهنمای فارسی

در پیشخوان وردپرس وارد وردروا شوید و «افزودن یا بررسی اتصال» را بزنید. سرویس ChatGPT یا Claude، نام اتصال و سطح دسترسی درخواستی را انتخاب و اتصال را آماده کنید. راهنمای خصوصی را در همان مرورگر حساب هوش مصنوعی باز کنید و پرامپت آماده را به گفتگوی خودتان بفرستید. حساب سنتر و دعوت‌نامهٔ ایمیلی لازم نیست.

اگر وردروا از قبل در حساب شما موجود است، همان اتصال حفظ می‌شود. شناسه‌ای را که ابزار وردروا نشان می‌دهد در راهنمای خصوصی انتخاب و تأیید کنید. برای اتصال تازه، راهنمای OAuth همان درخواست را ادامه دهید. تا تأیید مدیر سایت دسترسی فعال نمی‌شود.

مدیر وردپرس در همین افزونه درخواست مشخص را با نقش «فقط خواندن» یا «ویرایشگر در محدودهٔ مجوز سایت» تأیید می‌کند. مصرف از اعتبار مشترک مالک اصلی کم می‌شود و اتصال قبلی مالک باقی می‌ماند. لغو دسترسی این سایت، اتصال فرد به سایت‌های دیگر را قطع نمی‌کند. ادمین سیستم در سنتر فقط فهرست کاربران و درخواست‌های هر سایت را می‌بیند.

## Content recovery and hierarchy reliability

Independent content updates capture selected native fields and minimal concurrency guards, without reading Elementor data for a parent, slug or order change. Existing full-resource revision tokens remain accepted. Rollback restores changed fields and preserves unrelated later edits. Slug collisions and proposed hierarchy cycles are rejected during preflight.

The real `wordrava_bulk_update_content` backend operation accepts up to 100 unique pages in one synchronous execute, orders a valid final hierarchy safely, and retains per-page recovery. With explicit `migrate_urls:true`, it plans same-site 301 redirects, known native content/Elementor hyperlinks and matching canonical overrides. It includes affected descendants and a bounded link scope. Arbitrary options, menu storage and unsupported builder-specific references are not rewritten. Existing native SEO index hooks run where supported. Real HTTP canonical/301 verification has an eight-second budget; remaining URLs are returned for subsequent read-only checks. A successful write is never repeated because frontend evidence is unavailable. External WordPress hook side effects are not guaranteed reversible.

Recovery records use the existing scoped authenticated private vault, with one-MiB encrypted chunks for large records, a 32-MiB record bound, and the existing shared private-storage limits. Content plans check recovery capacity before execute. An error before the native mutation starts is persisted as failed with `outcome_unknown:false`; uncertain writes remain explicitly uncertain. These are bounded storage guarantees, not unlimited backups.

تغییر والد، نامک و فیلدهای مستقل فقط همان فیلدها را برای بازیابی نگه می‌دارد. عملیات گروهی تا ۱۰۰ صفحه را در یک اجرا پشتیبانی می‌کند. مهاجرت لینک و ریدایرکت با پارامتر صریح `migrate_urls:true` و بررسی محدودهٔ تغییر فعال می‌شود. بازیابی بزرگ در فضای خصوصی رمزنگاری‌شده است؛ خطای پیش از تغییر به‌صورت شکست قطعی گزارش می‌شود.
