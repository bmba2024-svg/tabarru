# تبرع | Tabarru

منصة عربية مستقلة لتسهيل الوصول إلى متبرعي الدم في اليمن.

## المتطلبات
- Node.js 20+
- Supabase project
- Vite + React + TypeScript

## متغيرات البيئة
استخدم أسماء Tabarru المخصصة حتى لا تتعارض مع متغيرات مشاريع أخرى:

```env
VITE_TABARRU_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_TABARRU_SUPABASE_ANON_KEY=YOUR_SUPABASE_PUBLISHABLE_KEY
```

لا تضع مفتاح `service_role` في متغيرات VITE أو في المتصفح.

## التشغيل
```bash
npm install
npm run dev
npm run build
```

## قاعدة البيانات
نفّذ ملف `supabase/migrations/202612130001_initial_tabarru.sql` على مشروع Tabarru فقط.

## الخصوصية
- لا توجد صلاحية قراءة مباشرة لجدول المتبرعين.
- البحث يتم عبر دالة محددة تعيد أرقام الاتصال فقط عند موافقة صاحبها.
- الملاحظات الصحية لا تظهر في نتائج البحث.
- يجب على المتبرع الموافقة على نشر ملفه الأساسي.
