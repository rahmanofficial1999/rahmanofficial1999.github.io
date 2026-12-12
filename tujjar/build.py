#!/usr/bin/env python3
"""يبني مجلد site الجاهز للرفع: صفحة وحدة + ملف العمل بدون نت + الخطوط والأيقونات."""
import hashlib, json, os, shutil, sys

ROOT = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(ROOT, 'src')
OUT = os.path.join(ROOT, 'site')
FONT_SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'vendor', 'fonts')
ICONS = os.path.join(ROOT, 'icons')
VERSION = os.environ.get('DT_VERSION', '1.1.0')

AR_RANGE = 'U+0600-06FF,U+0750-077F,U+0870-088E,U+0890-0891,U+0897-08E1,U+08E3-08FF,U+200C-200E,U+2010-2011,U+204F,U+2E41,U+FB50-FDFF,U+FE70-FE74,U+FE76-FEFC'
LAT_RANGE = 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD'
WEIGHTS = [400, 500, 600, 700]


def read(name):
    with open(os.path.join(SRC, name), encoding='utf-8') as f:
        return f.read()


def main():
    if os.path.isdir(OUT):
        shutil.rmtree(OUT)
    os.makedirs(os.path.join(OUT, 'fonts'))
    os.makedirs(os.path.join(OUT, 'icons'))

    faces, assets = [], ['./', 'manifest.webmanifest']
    for w in WEIGHTS:
        for sub, short, rng in (('arabic', 'ar', AR_RANGE), ('latin', 'lat', LAT_RANGE)):
            src = os.path.join(FONT_SRC, f'ibm-plex-sans-arabic-{sub}-{w}-normal.woff2')
            dst = f'fonts/plex-{short}-{w}.woff2'
            shutil.copyfile(src, os.path.join(OUT, dst))
            assets.append(dst)
            faces.append('@font-face{font-family:"Plex Arabic";font-style:normal;font-weight:%d;font-display:swap;'
                         'src:url(%s) format("woff2");unicode-range:%s}' % (w, dst, rng))
    lic = os.path.join(os.path.dirname(FONT_SRC), 'LICENSE')
    if os.path.isfile(lic):
        shutil.copyfile(lic, os.path.join(OUT, 'fonts', 'LICENSE.txt'))
    for name in sorted(os.listdir(ICONS)):
        if name.endswith('.png'):
            shutil.copyfile(os.path.join(ICONS, name), os.path.join(OUT, 'icons', name))
            assets.append('icons/' + name)

    css = '\n'.join(faces) + '\n' + read('style.css')
    js = '\n'.join(read(n) for n in ('logic.js', 'store.js', 'statement.js', 'ui.js')).replace('__VERSION__', VERSION)
    assert '</script' not in js.lower(), 'script end tag inside JS'
    html = read('index.template.html').replace('/*__CSS__*/', css).replace('/*__JS__*/', js).replace('__VERSION__', VERSION)
    with open(os.path.join(OUT, 'index.html'), 'w', encoding='utf-8') as f:
        f.write(html)

    manifest = {
        'name': 'دفتر التجار', 'short_name': 'دفتر التجار',
        'description': 'توصيات التجار وحساباتهم من ذهب وأجور',
        'lang': 'ar', 'dir': 'rtl', 'start_url': './', 'scope': './',
        'display': 'standalone', 'orientation': 'portrait',
        'background_color': '#0F2B23', 'theme_color': '#0F2B23',
        'icons': [
            {'src': 'icons/icon-192.png', 'sizes': '192x192', 'type': 'image/png', 'purpose': 'any'},
            {'src': 'icons/icon-512.png', 'sizes': '512x512', 'type': 'image/png', 'purpose': 'any'},
            {'src': 'icons/icon-maskable-512.png', 'sizes': '512x512', 'type': 'image/png', 'purpose': 'maskable'},
        ],
    }
    with open(os.path.join(OUT, 'manifest.webmanifest'), 'w', encoding='utf-8') as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)

    h = hashlib.sha256()
    for rel in ['index.html'] + assets[1:]:
        with open(os.path.join(OUT, rel), 'rb') as f:
            h.update(rel.encode('utf-8') + b'\0' + f.read())
    digest = h.hexdigest()[:10]
    sw = read('sw.js').replace('__VERSION__', VERSION).replace('__HASH__', digest).replace('__ASSETS__', json.dumps(assets, ensure_ascii=False))
    with open(os.path.join(OUT, 'sw.js'), 'w', encoding='utf-8') as f:
        f.write(sw)

    headers = (
        '/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: no-referrer\n  X-Robots-Tag: noindex\n'
        '/\n  Cache-Control: no-cache\n'
        '/index.html\n  Cache-Control: no-cache\n'
        '/sw.js\n  Cache-Control: no-cache\n'
        '/manifest.webmanifest\n  Content-Type: application/manifest+json; charset=utf-8\n  Cache-Control: no-cache\n'
        '/fonts/*\n  Cache-Control: public, max-age=31536000, immutable\n'
    )
    with open(os.path.join(OUT, '_headers'), 'w', encoding='utf-8') as f:
        f.write(headers)

    total = 0
    for d, _, files in os.walk(OUT):
        for n in files:
            total += os.path.getsize(os.path.join(d, n))
    print('built', VERSION, digest, 'index.html', os.path.getsize(os.path.join(OUT, 'index.html')), 'bytes; total', total, 'bytes;', len(assets), 'cached assets')


if __name__ == '__main__':
    main()
