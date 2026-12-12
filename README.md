# برامج المحل

برامج صغيرة تشتغل بدون نت بعد تثبيتها على الشاشة الرئيسية للموبايل. البيانات تنخزن على جهاز المستخدم فقط، وما تنرفع لأي مكان.

- `tujjar/` دفتر التجار: توصيات التجار وحساباتهم من ذهب (عيار 21 بالغرام) وأجور (بالدينار)، مع كشف حساب ونسخة احتياطية. وبيه «سجل الشغل» الخاص بصاحب المحل: مراحل الشغل (قص ليزر، بولش…) ونقص كل مرحلة، ولا يظهر منه شي بكشف حساب التاجر.

## البناء والفحص

```
python3 tujjar/build.py                 # يبني tujjar/site
python3 make_pages.py <مجلد>            # يجمع الموقع المنشور كله
node tujjar/tests/logic.test.js         # فحص الحساب
python3 -m http.server 8765 --directory tujjar/site &
node tujjar/tests/e2e.js && node tujjar/tests/e2e2.js && node tujjar/tests/e2e3.js && node tujjar/tests/storage.js && node tujjar/tests/update.js
OLD_SITE=<مجلد نسخة منشورة سابقة> node tujjar/tests/upgrade.js   # الترقية مع بقاء البيانات
```

الفرع `main` هو الموقع المنشور، والفرع `source` هو المصدر. عند كل تحديث يتغير رقم الإصدار في `tujjar/build.py` حتى توصل النسخة الجديدة للأجهزة المثبّت عليها البرنامج.

الخط: IBM Plex Sans Arabic برخصة SIL OFL 1.1 (النص في `tujjar/vendor/LICENSE`).
