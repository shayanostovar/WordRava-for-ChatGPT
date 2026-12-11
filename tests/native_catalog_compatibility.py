"""Validate the single recorded documentation correction without repacking installers."""
import copy
import hashlib
import json

def canonical(value):
    return json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(',', ':')).encode()

def registry_digest(registry):
    return hashlib.sha256(canonical(sorted(registry['tools'], key=lambda t: t['name']))).hexdigest()

def assert_compatible(packaged_bytes, current_bytes, approval):
    if packaged_bytes == current_bytes:
        return
    packaged, current = json.loads(packaged_bytes), json.loads(current_bytes)
    assert registry_digest(packaged) == packaged['tool_catalog_hash'], 'Invalid packaged catalog digest'
    assert registry_digest(current) == current['tool_catalog_hash'], 'Invalid current catalog digest'
    assert packaged['tool_catalog_version'] == 'sha256:' + packaged['tool_catalog_hash']
    assert current['tool_catalog_version'] == 'sha256:' + current['tool_catalog_hash']
    assert approval['scope'] == 'one-reviewed-description-only', 'Unsupported catalog compatibility scope'
    assert packaged['tool_catalog_hash'] == approval['from_hash'], 'Unreviewed installer catalog'
    assert current['tool_catalog_hash'] == approval['to_hash'], 'Unreviewed live catalog'
    normalized = copy.deepcopy(packaged)
    matches = [t for t in normalized['tools'] if t['name'] == approval['tool']]
    assert len(matches) == 1 and matches[0]['description'] == approval['from_description']
    matches[0]['description'] = approval['to_description']
    normalized['tool_catalog_hash'] = approval['to_hash']
    normalized['tool_catalog_version'] = 'sha256:' + approval['to_hash']
    # Every name, schema, output, annotation, OAuth scope, UI metadata and all
    # envelope fields must still match. No general metadata exemption exists.
    assert normalized == current, 'Executable catalog or unreviewed metadata changed'
