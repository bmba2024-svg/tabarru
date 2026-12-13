import { useEffect, useMemo, useState } from "react";
import { Activity, ArrowLeft, MapPin, MessageCircle, Phone, Search, ShieldCheck, UserPlus, Users } from "lucide-react";
import { isSupabaseConfigured, supabase } from "./lib/supabase";

type Governorate = { id: string; name_ar: string };
type District = { id: string; governorate_id: string; name_ar: string };
type Donor = { id: string; full_name: string; blood_type: string; governorate_name: string; district_name: string; last_donation_date: string | null; phone: string | null; whatsapp: string | null; notes: string | null };

const bloodTypes = ["A+","A-","B+","B-","AB+","AB-","O+","O-"];
const emptyForm = { full_name:"", phone:"", whatsapp:"", blood_type:"", governorate_id:"", district_id:"", last_donation_date:"", notes:"", consent_to_publish:false, publish_phone:false, publish_whatsapp:false };

export default function App() {
  const [view, setView] = useState<"home"|"search"|"register"|"recovery">("home");
  const [governorates, setGovernorates] = useState<Governorate[]>([]);
  const [districts, setDistricts] = useState<District[]>([]);
  const [donors, setDonors] = useState<Donor[]>([]);
  const [governorateId, setGovernorateId] = useState("");
  const [districtId, setDistrictId] = useState("");
  const [bloodType, setBloodType] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [recoveryForm, setRecoveryForm] = useState({ full_name: "", registered_phone: "", contact_phone: "", reason: "" });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!supabase) return;
    void Promise.all([
      supabase.from("governorates").select("id,name_ar").order("sort_order"),
      supabase.from("districts").select("id,governorate_id,name_ar").order("name_ar")
    ]).then(([g,d]) => {
      if (g.data) setGovernorates(g.data as Governorate[]);
      if (d.data) setDistricts(d.data as District[]);
      if (g.error || d.error) setError("تعذر تحميل المناطق. تحقق من إعداد قاعدة البيانات.");
    });
  }, []);

  const visibleDistricts = useMemo(() => districts.filter(d => d.governorate_id === (view === "register" ? form.governorate_id : governorateId)), [districts, governorateId, form.governorate_id, view]);

  async function searchDonors() {
    if (!supabase) return;
    setLoading(true); setError(""); setMessage("");
    const { data, error: requestError } = await supabase.rpc("search_donors", {
      p_governorate_id: governorateId || null,
      p_district_id: districtId || null,
      p_blood_type: bloodType || null
    });
    if (requestError) setError("تعذر تحميل قائمة المتبرعين. حاول مرة أخرى.");
    else { setDonors((data ?? []) as Donor[]); setMessage(data?.length ? "" : "لا يوجد متبرعون مطابقون حالياً. جرّب تغيير خيارات البحث."); }
    setLoading(false);
  }

  async function submitDonor(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    setLoading(true); setError(""); setMessage("");
    const { error: requestError } = await supabase.rpc("register_donor", {
      p_full_name: form.full_name.trim(), p_phone: form.phone.trim(), p_whatsapp: form.whatsapp.trim() || null,
      p_blood_type: form.blood_type, p_governorate_id: form.governorate_id, p_district_id: form.district_id || null,
      p_last_donation_date: form.last_donation_date || null, p_health_notes: form.notes.trim() || null,
      p_consent_to_publish: form.consent_to_publish, p_publish_phone: form.publish_phone, p_publish_whatsapp: form.publish_whatsapp
    });
    if (requestError) setError(requestError.message.includes("consent") ? "يلزم الموافقة على نشر الملف حتى يظهر ضمن نتائج البحث." : "تعذر حفظ بياناتك. تحقق من الحقول وحاول مجدداً.");
    else { setForm(emptyForm); setMessage("تم استلام تسجيلك بنجاح. شكراً لمساهمتك في إنقاذ الأرواح."); setView("home"); }
    setLoading(false);
  }

  async function submitRecovery(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    setLoading(true); setError(""); setMessage("");
    const { error: requestError } = await supabase.rpc("submit_donor_recovery_request", {
      p_full_name: recoveryForm.full_name.trim(),
      p_registered_phone: recoveryForm.registered_phone.trim(),
      p_contact_phone: recoveryForm.contact_phone.trim(),
      p_reason: recoveryForm.reason.trim()
    });
    if (requestError) {
      setError(requestError.message.includes("pending") ? "يوجد طلب استعادة قيد المراجعة لهذا الرقم. يرجى انتظار تواصل الإدارة." : "تعذر إرسال الطلب حالياً. تحقق من البيانات وحاول مجدداً.");
    } else {
      setMessage("تم استلام طلبك بنجاح. ستراجعه الإدارة وتتواصل معك على رقم التواصل الذي أدخلته. لن يتم تعديل أي بيانات قبل التحقق من الملكية.");
      setRecoveryForm({ full_name: "", registered_phone: "", contact_phone: "", reason: "" });
    }
    setLoading(false);
  }

  const updateForm = (key: keyof typeof emptyForm, value: string | boolean) => setForm(current => ({ ...current, [key]: value }));

  return <div className="app-shell">
    <header className="topbar"><a className="brand" href="#" onClick={e=>{e.preventDefault();setView("home");}}><img className="brand-mark" src="/logo.svg" alt="شعار تبرّع"/><span><b>تبرع</b><small>قطرة منك.. حياة لغيرك</small></span></a><button className="top-link" onClick={()=>setView("search")}><Users size={17}/> المتبرعون</button></header>
    <main>
      {view === "home" && <section className="home-choices" aria-label="الخدمات الرئيسية">
        <button className="choice-card choice-register" onClick={()=>setView("register")}>
          <span className="choice-icon"><UserPlus size={34} strokeWidth={1.8}/></span>
          <span className="choice-title">إضافة معلوماتك</span>
          <span className="choice-description">سجّل بياناتك لتكون ضمن قائمة المتبرعين.</span>
          <span className="choice-arrow"><ArrowLeft size={19}/></span>
        </button>
        <button className="choice-card choice-search" onClick={()=>setView("search")}>
          <span className="choice-icon"><Search size={36} strokeWidth={1.8}/></span>
          <span className="choice-title">المتبرعون</span>
          <span className="choice-description">ابحث عن متبرع حسب المحافظة والمديرية وفصيلة الدم.</span>
          <span className="choice-arrow"><ArrowLeft size={19}/></span>
        </button>
      </section>}
      {view === "home" && <><section className="home-message" aria-label="رسالة إنسانية"><span className="message-mark">♥</span><p>قد تكون قطرة دم منك... <strong>سببًا في حياة إنسان.</strong></p><small>تبرّع بإنسانية، فالعطاء حياة.</small></section><button className="home-recovery-link" onClick={()=>{setError("");setMessage("");setView("recovery");}}>سجّلت بياناتك وتريد تعديلها؟ <strong>استعادة ملكية السجل</strong></button></>}
      {view !== "home" && <div className="page-heading"><button className="back-btn" onClick={()=>setView("home")}><ArrowLeft size={18}/> الرئيسية</button><span className="eyebrow">منصة تبرع بالدم في اليمن</span><h1>{view === "search" ? "ابحث عن متبرع" : view === "register" ? "أضف معلوماتك كمتبرع" : "استعادة ملكية بياناتي"}</h1><p>{view === "search" ? "اختر المحافظة والمديرية وفصيلة الدم للوصول إلى المتبرعين." : view === "register" ? "ساهم في مساعدة المرضى بتسجيل بياناتك ومشاركة ما تسمح بنشره فقط." : "إذا فقدت الوصول إلى رقمك القديم، أرسل طلباً للإدارة لمراجعة ملكية السجل."}</p></div>}
      {view === "search" && <section className="panel">
        <div className="filter-grid"><label>المحافظة<select value={governorateId} onChange={e=>{setGovernorateId(e.target.value);setDistrictId("");}}><option value="">كل المحافظات</option>{governorates.map(g=><option key={g.id} value={g.id}>{g.name_ar}</option>)}</select></label><label>المديرية<select value={districtId} onChange={e=>setDistrictId(e.target.value)} disabled={!governorateId}><option value="">كل المديريات</option>{visibleDistricts.map(d=><option key={d.id} value={d.id}>{d.name_ar}</option>)}</select></label><label>فصيلة الدم<select value={bloodType} onChange={e=>setBloodType(e.target.value)}><option value="">كل الفصائل</option>{bloodTypes.map(b=><option key={b}>{b}</option>)}</select></label><button className="primary-btn search-btn" onClick={searchDonors} disabled={loading}><Search size={18}/>{loading?"جارٍ البحث...":"ابحث الآن"}</button></div>
        {error && <div className="alert error">{error}</div>}{message && <div className="alert">{message}</div>}
        <div className="results-head"><h2>المتبرعون المتاحون</h2><span>{donors.length} نتيجة</span></div>
        <div className="donor-grid">{donors.map(d=><article className="donor-card" key={d.id}><div className="donor-top"><span className="blood-badge">{d.blood_type}</span><span className="available"><i/> مسجل</span></div><h3>{d.full_name}</h3><p className="location"><MapPin size={15}/>{d.governorate_name}{d.district_name ? "، "+d.district_name : ""}</p>{d.last_donation_date && <p className="muted">آخر تبرع: {new Date(d.last_donation_date).toLocaleDateString("ar-YE")}</p>}<div className="contact-row">{d.phone && <a href={`tel:${d.phone}`}><Phone size={16}/> اتصال</a>}{d.whatsapp && <a href={`https://wa.me/${d.whatsapp.replace(/[^0-9]/g,"")}`} target="_blank" rel="noreferrer"><MessageCircle size={16}/> واتساب</a>}</div></article>)}</div>
      </section>}
      {view === "recovery" && <section className="panel form-panel"><form onSubmit={submitRecovery}>
        <div className="consent-box"><strong><ShieldCheck size={18}/> حماية بياناتك</strong><p>هذا الطلب لا يغيّر بياناتك تلقائياً. ستراجع الإدارة المعلومات وتتواصل معك للتحقق من ملكية السجل قبل السماح بأي تعديل. لا تكتب كلمات مرور أو رموز تحقق أو معلومات صحية حساسة.</p></div>
        <div className="form-grid recovery-grid">
          <label>الاسم الكامل المسجل<input required minLength={3} maxLength={120} value={recoveryForm.full_name} onChange={e=>setRecoveryForm(v=>({...v,full_name:e.target.value}))} placeholder="الاسم الذي استخدمته عند التسجيل"/></label>
          <label>رقم الهاتف المسجل سابقاً<input required type="tel" minLength={7} maxLength={25} value={recoveryForm.registered_phone} onChange={e=>setRecoveryForm(v=>({...v,registered_phone:e.target.value}))} placeholder="الرقم الموجود في سجل المتبرع"/></label>
          <label className="full">رقم يمكن للإدارة التواصل معك عليه<input required type="tel" minLength={7} maxLength={25} value={recoveryForm.contact_phone} onChange={e=>setRecoveryForm(v=>({...v,contact_phone:e.target.value}))} placeholder="رقمك الحالي، حتى لو لم يكن عليه واتساب"/></label>
          <label className="full">معلومات تساعد الإدارة على التحقق<textarea required minLength={20} maxLength={1000} rows={4} value={recoveryForm.reason} onChange={e=>setRecoveryForm(v=>({...v,reason:e.target.value}))} placeholder="اشرح سبب فقدان الوصول وأي معلومات تساعد في إثبات أن السجل يخصك."/></label>
        </div>
        {error && <div className="alert error">{error}</div>}{message && <div className="alert">{message}</div>}
        <button className="primary-btn submit-btn" disabled={loading}>{loading?"جارٍ إرسال الطلب...":"إرسال طلب استعادة الملكية"} <ArrowLeft size={18}/></button>
      </form></section>}
      {view === "register" && <section className="panel form-panel"><form onSubmit={submitDonor}><div className="form-grid"><label>الاسم الكامل<input required minLength={3} value={form.full_name} onChange={e=>updateForm("full_name",e.target.value)} placeholder="اكتب اسمك الكامل"/></label><label>رقم الهاتف<input required type="tel" value={form.phone} onChange={e=>updateForm("phone",e.target.value)} placeholder="مثال: 7xxxxxxxx"/></label><label>رقم واتساب (اختياري)<input type="tel" value={form.whatsapp} onChange={e=>updateForm("whatsapp",e.target.value)} placeholder="رقم واتساب"/></label><label>فصيلة الدم<select required value={form.blood_type} onChange={e=>updateForm("blood_type",e.target.value)}><option value="">اختر فصيلة الدم</option>{bloodTypes.map(b=><option key={b}>{b}</option>)}</select></label><label>المحافظة<select required value={form.governorate_id} onChange={e=>{updateForm("governorate_id",e.target.value);updateForm("district_id","");}}><option value="">اختر المحافظة</option>{governorates.map(g=><option key={g.id} value={g.id}>{g.name_ar}</option>)}</select></label><label>المديرية<select value={form.district_id} onChange={e=>updateForm("district_id",e.target.value)} disabled={!form.governorate_id}><option value="">اختر المديرية (اختياري)</option>{visibleDistricts.map(d=><option key={d.id} value={d.id}>{d.name_ar}</option>)}</select></label><label>تاريخ آخر تبرع<input type="date" value={form.last_donation_date} onChange={e=>updateForm("last_donation_date",e.target.value)}/></label><label className="full">ملاحظات صحية (اختيارية وخاصة)<textarea rows={3} value={form.notes} onChange={e=>updateForm("notes",e.target.value)} placeholder="هذه الملاحظات لا تظهر للزوار."/></label></div>
        <div className="consent-box"><strong><ShieldCheck size={18}/> الخصوصية والموافقة</strong><p>بموافقتك، تسمح بعرض اسمك وفصيلة دمك وموقعك في نتائج البحث. رقم الهاتف وواتساب لا يظهران إلا إذا اخترت ذلك بشكل منفصل. الملاحظات الصحية خاصة ولا تُعرض.</p><label className="check"><input type="checkbox" required checked={form.consent_to_publish} onChange={e=>updateForm("consent_to_publish",e.target.checked)}/> أوافق على نشر ملف المتبرع بالمعلومات الأساسية أعلاه.</label><label className="check"><input type="checkbox" checked={form.publish_phone} onChange={e=>updateForm("publish_phone",e.target.checked)}/> أوافق على إظهار رقم هاتفي للباحثين.</label><label className="check"><input type="checkbox" checked={form.publish_whatsapp} onChange={e=>updateForm("publish_whatsapp",e.target.checked)}/> أوافق على إظهار رقم واتساب للباحثين.</label></div>
        {error && <div className="alert error">{error}</div>}<button className="primary-btn submit-btn" disabled={loading}>{loading?"جارٍ حفظ البيانات...":"حفظ بياناتي كمتبرع"} <ArrowLeft size={18}/></button></form></section>}
      
    </main>
    <footer><div className="footer-brand"><img className="footer-logo" src="/logo.svg" alt=""/> تبرع</div><span>منصة مجتمعية لتسهيل الوصول إلى متبرعي الدم في اليمن</span><small>تبرع ليست جهة طبية، ولا تتحقق من أهلية التبرع. يرجى استشارة المختصين قبل التبرع.</small></footer>
    {!isSupabaseConfigured && <div className="setup-banner"><Activity size={17}/> الواجهة جاهزة، وبانتظار إعداد مفاتيح اتصال قاعدة بيانات Tabarru.</div>}
  </div>;
}
