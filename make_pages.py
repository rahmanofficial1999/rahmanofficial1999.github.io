#!/usr/bin/env python3
"""يجمع الموقع المنشور: صفحة البداية + كل برنامج بمجلده. الاستعمال: python3 make_pages.py <مجلد الإخراج>"""
import os, shutil, subprocess, sys
ROOT = os.path.dirname(os.path.abspath(__file__))
out = os.path.abspath(sys.argv[1])
APPS = ['tujjar']
for app in APPS:
    subprocess.check_call([sys.executable, os.path.join(ROOT, app, 'build.py')])
    dst = os.path.join(out, app)
    if os.path.isdir(dst):
        shutil.rmtree(dst)
    shutil.copytree(os.path.join(ROOT, app, 'site'), dst)
    h = os.path.join(dst, '_headers')
    if os.path.isfile(h):
        os.remove(h)
shutil.copyfile(os.path.join(ROOT, 'pages', 'index.html'), os.path.join(out, 'index.html'))
open(os.path.join(out, '.nojekyll'), 'w').close()
print('pages ready in', out)
