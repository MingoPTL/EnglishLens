"""Real inference smoke test. Use --local for authenticated Docker port."""
import argparse
import io
import json
from pathlib import Path
import requests
from PIL import Image

parser = argparse.ArgumentParser()
parser.add_argument('url')
parser.add_argument('--local', action='store_true')
parser.add_argument('--device', choices=('cpu', 'cuda'), default='cuda')
args = parser.parse_args()
root = Path(__file__).resolve().parents[1]
headers = {}
if args.local:
    pairs = dict(line.split('=', 1) for line in (root / '.env').read_text().splitlines() if '=' in line)
    headers['X-EnglishLens-Token'] = pairs['ENGLISHLENS_API_TOKEN'].strip()
session = requests.Session()
session.headers.update(headers)
base = args.url.rstrip('/')
r = session.get(base + '/api/status', timeout=30)
r.raise_for_status()
print('Status:', json.dumps(r.json(), ensure_ascii=False), flush=True)
image = Image.open(root / 'vendor/recognize-anything/images/demo/demo1.jpg').convert('RGB')
image.thumbnail((800, 800))
body = io.BytesIO()
image.save(body, format='JPEG', quality=85)
for mode in ('manual', 'auto'):
    r = session.post(base + '/api/infer', params={'mode': mode, 'labels': 'dog,couch,lamp', 'threshold': '.3'},
                     data=body.getvalue(), headers={'Content-Type': 'image/jpeg'}, timeout=240)
    r.raise_for_status()
    result = r.json()
    print(json.dumps({'mode': mode, 'device': result['device'], 'seconds': result['seconds'],
                      'boxes': len(result['detections']), 'tags': result['tags']}, ensure_ascii=False), flush=True)
    assert result['device'] == args.device, f'Expected {args.device}'
    assert result['detections'], 'Expected boxes on the sample'
r = session.get(base + '/api/vocabulary', params={'word': 'bottle'}, timeout=60)
r.raise_for_status()
print('Vocabulary:', json.dumps(r.json(), ensure_ascii=False), flush=True)
