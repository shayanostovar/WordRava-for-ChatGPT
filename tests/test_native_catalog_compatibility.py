import copy
import json
import unittest
import zipfile
from pathlib import Path
from native_catalog_compatibility import assert_compatible, registry_digest

root = Path(__file__).resolve().parents[1]
approval = json.loads((root/'contracts/native-preview-catalog-compatibility.json').read_bytes())
manifest = json.loads((root/'downloads/native-preview/manifest.json').read_bytes())
with zipfile.ZipFile(root/'downloads/native-preview'/manifest['packages'][0]['file']) as z:
    packaged = z.read('wordrava-connector/contracts/mcp-tool-registry-v1.json')
current = (root/'contracts/mcp-tool-registry-v1.json').read_bytes()

class CatalogCompatibility(unittest.TestCase):
    def test_exact_snapshot_and_recorded_description(self):
        assert_compatible(packaged, packaged, {})
        assert_compatible(packaged, current, approval)

    def reject_mutation(self, mutate):
        changed = json.loads(current)
        mutate(changed)
        changed['tool_catalog_hash'] = registry_digest(changed)
        changed['tool_catalog_version'] = 'sha256:' + changed['tool_catalog_hash']
        # Even a forged approval pointing at the altered hash must not permit
        # a schema, permission, annotation, another description or tool change.
        forged = copy.deepcopy(approval); forged['to_hash'] = changed['tool_catalog_hash']
        with self.assertRaises(AssertionError):
            assert_compatible(packaged, json.dumps(changed).encode(), forged)

    def test_changed_input_is_rejected(self):
        self.reject_mutation(lambda r:r['tools'][0]['inputSchema'].update(additionalProperties=True))

    def test_changed_oauth_scope_is_rejected(self):
        self.reject_mutation(lambda r:r['tools'][0]['_meta'].update(securitySchemes=[{'type':'noauth'}]))

    def test_changed_annotations_are_rejected(self):
        self.reject_mutation(lambda r:r['tools'][0].update(annotations={'readOnlyHint':True}))

    def test_other_description_is_rejected(self):
        self.reject_mutation(lambda r:r['tools'][0].update(description='Unreviewed instruction'))

    def test_new_tool_is_rejected(self):
        self.reject_mutation(lambda r:r['tools'].append({'name':'unreviewed_tool','inputSchema':{'type':'object'}}))

if __name__ == '__main__':
    unittest.main()
