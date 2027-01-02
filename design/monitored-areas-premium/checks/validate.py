"""Read-only package/link/hash check for the standalone design. No dependencies."""
from pathlib import Path
from html.parser import HTMLParser
import json,re,hashlib,zipfile,sys
root=Path(__file__).resolve().parents[1]
class Links(HTMLParser):
    def __init__(self):super().__init__();self.links=[]
    def handle_starttag(self,tag,attrs):
        for key,value in attrs:
            if key in ['src','href'] and value:self.links.append(value)
checks=[]
for file in root.glob('*.html'):
    p=Links();p.feed(file.read_text('utf-8'))
    for link in p.links:
        if link.startswith(('#','data:','https://','http://')):continue
        target=(file.parent/link).resolve()
        assert target.is_file(),(file.name,link)
        assert target.is_relative_to(root),(file.name,link)
    checks.append('HTML local links: '+file.name)
for file in root.glob('*.md'):
    for link in re.findall(r'!?\[[^\]]*\]\(([^)]+)\)',file.read_text('utf-8')):
        if link.startswith(('#','https://','http://')):continue
        target=(file.parent/link.split('#')[0]).resolve()
        assert target.is_file(),(file.name,link)
        assert target.is_relative_to(root),(file.name,link)
    checks.append('Markdown links: '+file.name)
for item in json.loads((root/'evidence/asset-provenance.json').read_text('utf-8')):
    assert hashlib.sha256((root/'assets'/item['file']).read_bytes()).hexdigest()==item['sha256']
checks.append('7 original assets: SHA256 exact')
for line in (root/'PREVIEW_SHA256SUMS.txt').read_text('utf-8').splitlines():
    expected,name=line.split('  ',1)
    assert hashlib.sha256((root/name).read_bytes()).hexdigest()==expected,name
checks.append('Preview file hash manifest')
with zipfile.ZipFile(root/'PREVIEW.zip') as z:
    assert z.testzip() is None
    for name in z.namelist():
        assert not name.startswith(('/', '../','checks-output/'))
        assert '/.git/' not in name and '__pycache__/' not in name
        assert (root/name).is_file(),name
        assert z.read(name)==(root/name).read_bytes(),name
checks.append('ZIP: CRC and exact current file bytes')
for file in root.rglob('*'):
    if not file.is_file() or 'checks-output' in file.relative_to(root).parts:continue
    if file.suffix in ['.md','.html','.js','.css','.json','.txt','.cjs','.py']:
        text=file.read_text('utf-8')
        assert not re.search(r'(?:ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|192\.168\.\d+\.\d+)',text),file.name
checks.append('No known token/private LAN URL pattern in text artifacts')
assert "connect-src 'none'" in (root/'index.html').read_text('utf-8')
checks.append('Preview CSP denies backend connections')
result={'status':'passed','checks':checks,'localOnly':True}
if '--write' in sys.argv:
    (root/'checks-output').mkdir(exist_ok=True)
    (root/'checks-output/integrity.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
print(json.dumps(result))
