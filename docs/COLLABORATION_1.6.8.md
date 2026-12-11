# WordRava 1.6.8 · Colleagues / همکاران

## English
Open Center → Sites → Site colleagues. Choose a website and create a private seven-day invitation for the colleague’s email. Choose Viewer (read only) or Editor (changes within the existing WordPress grants). Copy the private invitation link and send it to that person. Invitations are not sent by email automatically. The invited email must match their WordRava account; an invited person can create an account on the acceptance page.

Each person connects their own ChatGPT or Claude using the same WordRava account that accepted the invitation. Existing owner connections, site identifiers and pairing keys remain intact. Shared-site operations require Connector 1.6.8. Owners retain access to older connected sites.

For Claude, add a custom remote MCP connector with OAuth and **Use your own OAuth client**. Server: `https://wordrava.shayanostovar.com/mcp`; Client ID: `wordrava-claude`; no client secret. The exact callback is `https://claude.ai/api/mcp/auth_callback`. ChatGPT retains its existing `wordrava-chatgpt` public client. Sign in to your existing WordRava account on the consent page. Each provider has separate PKCE codes, refresh tokens and disconnect controls. Host account/workspace availability still applies.

All requests on a website use its owner’s allowance. Adding sites or colleagues does not multiply the owner’s plan (for example 120 total requests, not 120 per member). A user who also owns other websites has a separate owner pool for those sites. Membership roles are checked on each request. Revoking a colleague does not disconnect the owner or their other AI sessions. Changing a role invalidates old queued permission epochs. Private receipts, drafts and encrypted recovery handles remain bound to their originating actor; the owner can inspect central execution history.

The 194 MCP tool definitions and canonical catalog hash remain unchanged. No tool refresh is requested for this backend update. First-time Claude authorization still requires the person’s own OAuth consent. No automated test claims to authorize a real person’s ChatGPT or Claude account.

## فارسی
در سنتر ← سایت‌ها ← همکاران سایت، سایت و ایمیل همکار را انتخاب کنید. نقش «فقط خواندن» اجازهٔ ویرایش ندارد؛ نقش «ویرایشگر» در محدودهٔ مجوزهای فعلی وردپرس کار می‌کند. لینک خصوصی دعوت را کپی و برای همان فرد ارسال کنید. دعوت هفت روز معتبر است و ایمیل خودکار ارسال نمی‌شود. ایمیل حساب همکار باید با ایمیل دعوت یکی باشد. ساخت حساب در صفحهٔ پذیرش دعوت امکان‌پذیر است.

هر نفر ChatGPT یا Claude خودش را با همان حساب وردروا که دعوت را پذیرفته وصل می‌کند. شناسهٔ سایت، کلید اتصال و اتصال فعلی مالک حفظ می‌شود. برای اجرای عملیات همکار، افزونهٔ سایت باید ۱.۶.۸ باشد؛ اتصال قبلی مالک به نسخه‌های قدیمی‌تر همچنان معتبر است.

برای Claude اتصال MCP سفارشی را با OAuth و گزینهٔ کلاینت OAuth خودتان اضافه کنید: آدرس `https://wordrava.shayanostovar.com/mcp` و شناسهٔ `wordrava-claude`؛ رمز کلاینت خالی باشد. در صفحهٔ وردروا با حساب موجود خودتان وارد شوید. اتصال ChatGPT از شناسهٔ قبلی `wordrava-chatgpt` استفاده می‌کند. قطع اتصال هر سرویس، سرویس دیگر یا سایر افراد را قطع نمی‌کند.

اعتبار عملیات هر سایت از حساب مالک آن تأمین می‌شود. مثلاً پلن ۱۲۰ تایی در مجموع ۱۲۰ درخواست برای سایت‌ها و همکاران همان مالک دارد. دعوت فرد جدید یا افزودن سایت، اعتبار را چند برابر نمی‌کند. لغو همکار، اتصال مالک را تغییر نمی‌دهد. نتیجهٔ خصوصی و فایل‌های بازیابی هر همکار برای دیگر همکاران قابل استفاده نیست. مجوزهای وردپرس و بررسی عملیات حساس حفظ شده‌اند.

این نسخه تعریف ۱۹۴ ابزار MCP را تغییر نداده و به Refresh Tools نیاز ندارد. اجازهٔ اتصال اولیهٔ ChatGPT و Claude باید توسط خود هر فرد صادر شود. ظاهر روشن، رنگ بنفش و زبان ثابت بستهٔ فارسی و انگلیسی حفظ شده‌اند.
