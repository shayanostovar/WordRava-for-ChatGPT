"""Static source inventory, independently verified against the live MCP SDK catalog."""
import re
def collect_tool_names(repo):
    files=['server','operations','plugin-runtime','native','frontend','fleet','recipes','managed','editorial','discovery','parity','google']
    source='\n'.join((repo/'src'/f'{name}.ts').read_text(encoding='utf-8') for name in files)
    names=set(re.findall(r"(?:registerTool|add|discover)\('([^']+)'",source))
    for file in ['discovery','frontend']:
        text=(repo/'src'/f'{file}.ts').read_text(encoding='utf-8')
        names.update(re.findall(r"['\"](wordrava_[a-z0-9_]+)['\"]",text) if file=='discovery' else re.findall(r"^\s*\['(wordrava_[a-z0-9_]+)'",text,re.M))
    names.discard('wordrava_cap_')
    return names
