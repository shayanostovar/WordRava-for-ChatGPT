"""Verify the exact coordinated EN/FA archives without claiming marketplace approval."""
import hashlib, json, re, zipfile
from pathlib import Path
from native_catalog_compatibility import assert_compatible
root=Path(__file__).resolve().parents[1]
folder=root/'downloads/native-preview'
m=json.loads((folder/'manifest.json').read_text())
version=json.loads((root/'package.json').read_text())['version']
assert m['version']==version and m['scope']=='owner-authorized-standard-release' and m['complete_connector_release'] is False
assert m['production_published'] is False
assert re.fullmatch(r'[0-9a-f]{40}',m['source_commit'])
assert {p['locale'] for p in m['packages']}=={'en','fa'}
archives={}
for p in m['packages']:
    path=folder/p['file']
    raw=path.read_bytes()
    assert 0 < len(raw) <= 2_000_000, 'Native preview exceeds Center upload limit'
    assert len(raw)==p['bytes'] and hashlib.sha256(raw).hexdigest()==p['sha256']
    assert p['file']==f"wordrava-connector-{version}-native-preview-{p['locale']}.zip"
    with zipfile.ZipFile(path) as z:
        assert z.testzip() is None
        names=z.namelist()
        assert len(names)==len(set(names)) and all(n.startswith('wordrava-connector/') and '..' not in n.split('/') for n in names)
        assert not any('rtl-license' in n or 'ioncube' in n.lower() for n in names)
        base='wordrava-connector/'
        assert re.search(r'^ \* Version: '+re.escape(version)+r'\r?$',z.read(base+'wordrava-connector.php').decode(),re.M)
        assert re.search(r'^Stable tag: '+re.escape(version)+r'\r?$',z.read(base+'readme.txt').decode(),re.M)
        assert re.search(r"WORDRAVA_PACKAGE_LOCALE[^\n]*['\"]"+p['locale']+r"['\"]",z.read(base+'includes/package-locale.php').decode())
        for name in ['assets/admin.hotfix.css','assets/admin-ui.js','includes/class-wordrava-approval-policy.php','includes/class-wordrava-managed-extensions.php','includes/class-wordrava-admin-ui.php']:
            assert base+name in names,name
        assert z.read(base+'contracts/capability-manifest-v1.json')==(root/'contracts/capability-manifest-v1.json').read_bytes()
        embedded=z.read(base+'contracts/mcp-tool-registry-v1.json')
        current=(root/'contracts/mcp-tool-registry-v1.json').read_bytes()
        approval=json.loads((root/'contracts/native-preview-catalog-compatibility.json').read_bytes())
        assert_compatible(embedded,current,approval)
        archives[p['locale']]={n:hashlib.sha256(z.read(n)).hexdigest() for n in names if n!=base+'includes/package-locale.php'}
assert archives['en']==archives['fa'],'Only the declared locale may differ'
print('Both native preview ZIPs passed exact checksum, CRC, version, locale and shared registry validation.')
