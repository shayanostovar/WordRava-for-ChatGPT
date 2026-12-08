# Updates and MCP tools

A WordPress or Center backend fix does not require refreshing MCP tools when tool definitions stay the same. The deployed implementation serves subsequent calls. Installing a Connector update is separate from refreshing the chat connection.

Changes to tool names, descriptions, schemas, annotations, authentication or UI resources require the client to discover the new metadata. WordRava publishes a canonical catalog hash and tools/list change notifications. A notification means that a refresh was requested, not proof that ChatGPT refreshed. Dynamic tools and workspace policies remain controlled by the host and administrator.

For a custom MCP connection added directly to ChatGPT, deploy first, open the connection under Plugins, select Refresh when available, review changed permissions, then use a new chat. A workspace using dynamic tools discovers per-connection tools; an administrator may still need to review changes according to its policy. Do not reinstall the WordPress plugin or re-pair merely to fix a stale tool catalog. Published plugins have their own review/publication flow.

Official references: [connect and test](https://developers.openai.com/plugins/deploy/connect-chatgpt), [dynamic tool administration](https://learn.chatgpt.com/docs/enterprise/apps-and-connectors).

## فارسی

برای اصلاح منطق داخلی سنتر یا افزونه، اگر مشخصات ابزارها عوض نشده باشد Refresh لازم نیست. نصب نسخهٔ تازهٔ افزونهٔ وردپرس با تازه‌سازی ابزارهای چت دو کار جداست.

وقتی نام، توضیحات، ورودی یا خروجی ابزارها تغییر کند، اتصال باید مشخصات تازه را دریافت کند. وردروا اعلان تغییر می‌فرستد؛ دریافت خودکار آن به پشتیبانی کلاینت و تنظیمات محیط کاری بستگی دارد. برای اتصال مستقیم سفارشی ChatGPT، در صورت قدیمی‌ماندن ابزارها از تنظیمات همان اتصال Refresh بزنید و چت جدیدی شروع کنید. نیازی به نصب مجدد افزونه یا اتصال دوبارهٔ وردپرس صرفاً برای تازه‌شدن ابزارها نیست.
