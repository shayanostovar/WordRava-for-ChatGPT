import {sitePickerHtml} from './site-picker-bundle.js';
export const SITE_PICKER_URI = 'ui://wordrava/sites-1.6.5.html';
export const SITE_SELECTION_POLICY = 'One WordRava OAuth account can manage its owned sites and shared sites approved by the WordPress administrator. Membership roles are server-enforced; never propose a write for a viewer. Each site debits its actual owner’s allowance, shared by that owner’s sites and colleagues. For an ambiguous target, call wordrava_list_sites and ask which site; wait for the user to choose if multiple sites are available. Show the site picker buttons when supported, otherwise present site names and URLs as a numbered list. Never guess the first or most recently used site, carry selection between different chats, or silently change an explicitly selected target. A clear site choice in the current chat may be reused until the user changes it. Every execution must pass that exact owned site_id. Ordinary authorized reversible changes run under risk-based local permission without requesting another administrator approval; only return an approval link when the actual server requires it. All sites belonging to the same owner share that owner’s quota. If update_notifications is nonempty, tell the user once which component needs updating and offer its Center download link.';
// Static, credential-free resource. All site data arrives in the authorized tool result.
export function registerSitePickerResource(server: any) {
  server.registerResource('wordrava-site-picker', SITE_PICKER_URI,
    {mimeType:'text/html;profile=mcp-app',description:'Select one of your WordRava sites.'},
    async () => ({contents:[{uri:SITE_PICKER_URI,mimeType:'text/html;profile=mcp-app',text:sitePickerHtml,
      _meta:{ui:{prefersBorder:true,csp:{connectDomains:[],resourceDomains:[]}},'openai/widgetPrefersBorder':true}}]}));
}
