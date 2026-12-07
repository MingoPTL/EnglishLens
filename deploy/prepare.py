"""Create an allowlisted Vercel upload directory; never copy models or secrets."""
import json
import secrets
from pathlib import Path

root = Path(__file__).resolve().parents[1]
site = root / 'deploy/site'
(site / 'api').mkdir(parents=True, exist_ok=True)
env = root / '.env'
if not env.exists():
    env.write_text('ENGLISHLENS_API_TOKEN=' + secrets.token_hex(32) + '\n')
for name in ('index.html', 'style.css', 'app.js', 'vocabulary.js'):
    text = (root / 'web' / name).read_text(encoding='utf-8')
    if name == 'index.html':
        text = text.replace('<script src="/app.js">', '<script src="/survey.js"></script><script src="/app.js">')
        text = text.replace('Camera trên máy tính', 'Camera của bạn')
        text = text.replace('Hỗ trợ webcam và DroidCam Client đã cài trên Windows.', 'Ảnh chụp được gửi tới máy chủ EnglishLens để nhận diện. Chỉ chụp khi bạn đồng ý gửi ảnh.')
    if name == 'app.js':
        text = text.replace('await api("/api/camera/disconnect", {});', 'if (!window.ENGLISHLENS_SURVEY) await api("/api/camera/disconnect", {});')
        text = text.replace('Mở lại start-ui.cmd.', 'Máy chủ khảo sát có thể đang ngoại tuyến. Vui lòng thử lại sau.')
        text = text.replace('tại localhost để dùng webcam.', 'qua HTTPS để dùng camera.')
        text += '\n$("ipTab").hidden=true; $("usbTab").textContent="Camera của bạn"; setSource("usb");\n'
    (site / name).write_text(text, encoding='utf-8')
(site / 'survey.js').write_text('window.ENGLISHLENS_SURVEY=true;', encoding='utf-8')
(site / '.vercelignore').write_text('.env*\n.vercel\n', encoding='utf-8')
(site / 'api/proxy.js').write_text((root / 'deploy/proxy.cjs').read_text(encoding='utf-8'), encoding='utf-8')
(site / 'vercel.json').write_text(json.dumps({
    'framework': None,
    'functions': {'api/proxy.js': {'maxDuration': 60}},
    'rewrites': [{'source': '/api/:route', 'destination': '/api/proxy?route=:route'}],
    'headers': [{'source': '/(.*)', 'headers': [
        {'key': 'X-Content-Type-Options', 'value': 'nosniff'},
        {'key': 'Permissions-Policy', 'value': 'camera=(self), microphone=()'}]}]
}, indent=2), encoding='utf-8')
print('Prepared deploy/site. Backend key stays in .env; do not publish it.')
