import { useEffect, useMemo, useState } from "react";
import { Activity, ArrowLeft, BadgeCheck, Droplet, HeartHandshake, MapPin, MessageCircle, Phone, Search, ShieldCheck, UserPlus, Users, X } from "lucide-react";
import { isSupabaseConfigured, supabase } from "./lib/supabase";

type Governorate = { id: string; name_ar: string };
type District = { id: string; governorate_id: string; name_ar: string };
type Donor = { id: string; full_name: string; blood_type: string; governorate_name: string; district_name: string; last_donation_date: string | null; phone: string | null; whatsapp: string | null; notes: string | null };

const bloodTypes = ["A+","A-","B+","B-","AB+","AB-","O+","O-"];
const emptyForm = { full_name:"", phone:"", whatsapp:"", blood_type:"", governorate_id:"", district_id:"", last_donation_date:"", notes:"", consent_to_publish:false, publish_phone:false, publish_whatsapp:false };

export default function App() {
  const [view, setView] = useState<"home"|"search"|"register">("home");
  const [governorates, setGovernorates] = useState<Governorate[]>([]);
  const [districts, setDistricts] = useState<District[]>([]);
  const [donors, setDonors] = useState<Donor[]>([]);
  const [governorateId, setGovernorateId] = useState("");
  const [districtId, setDistrictId] = useState("");
  const [bloodType, setBloodType] = useState("");
  const [form, setForm] = useState(emptyForm);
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

  const updateForm = (key: keyof typeof emptyForm, value: string | boolean) => setForm(current => ({ ...current, [key]: value }));

  return <div className="app-shell">
    <header className="topbar"><a className="brand" href="#" onClick={e=>{e.preventDefault();setView("home");}}><span className="brand-mark"><Droplet size={25} fill="currentColor"/></span><span><b>تبرع</b><small>قطرة منك.. حياة لغيرك</small></span></a><button className="top-link" onClick={()=>setView("search")}><Users size={17}/> المتبرعون</button></header>
    <main>
      {view === "home" && <section className="hero">
        <div className="hero-copy"><span className="eyebrow"><HeartHandshake size={16}/> منصة مجتمعية للتبرع بالدم</span><h1>قد تكون <em>قطرة دم</em><br/>سبباً في حياة إنسان.</h1><p>نقرّب المسافة بين من يحتاج إلى الدم ومن يستطيع التبرع به، في مختلف محافظات اليمن.</p><div className="hero-actions"><button className="primary-btn" onClick={()=>setView("register")}><UserPlus size={18}/> سجّل كمتبرع</button><button className="secondary-btn" onClick={()=>setView("search")}><Search size={18}/> ابحث عن متبرع</button></div><div className="trust-note"><ShieldCheck size={16}/> بياناتك لا تُعرض إلا بموافقتك</div></div>
        <div className="hero-art"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="blood-drop"><Droplet size={92} fill="currentColor" strokeWidth={1.2}/><span>حياة</span></div><div className="float-card card-top"><span className="pulse-dot"/> التبرع ينقذ الأرواح</div><div className="float-card card-bottom"><HeartHandshake size={20}/> كن سبباً في الأمل</div></div>
      </section>}
      {view !== "home" && <div className="page-heading"><button className="back-btn" onClick={()=>setView("home")}><ArrowLeft size={18}/> الرئيسية</button><span className="eyebrow">منصة تبرع بالدم في اليمن</span><h1>{view === "search" ? "ابحث عن متبرع" : "أضف معلوماتك كمتبرع"}</h1><p>{view === "search" ? "اختر المحافظة والمديرية وفصيلة الدم للوصول إلى المتبرعين." : "ساهم في مساعدة المرضى بتسجيل بياناتك ومشاركة ما تسمح بنشره فقط."}</p></div>}
      {view === "search" && <section className="panel">
        <div className="filter-grid"><label>المحافظة<select value={governorateId} onChange={e=>{setGovernorateId(e.target.value);setDistrictId("");}}><option value="">كل المحافظات</option>{governorates.map(g=><option key={g.id} value={g.id}>{g.name_ar}</option>)}</select></label><label>المديرية<select value={districtId} onChange={e=>setDistrictId(e.target.value)} disabled={!governorateId}><option value="">كل المديريات</option>{visibleDistricts.map(d=><option key={d.id} value={d.id}>{d.name_ar}</option>)}</select></label><label>فصيلة الدم<select value={bloodType} onChange={e=>setBloodType(e.target.value)}><option value="">كل الفصائل</option>{bloodTypes.map(b=><option key={b}>{b}</option>)}</select></label><button className="primary-btn search-btn" onClick={searchDonors} disabled={loading}><Search size={18}/>{loading?"جارٍ البحث...":"ابحث الآن"}</button></div>
        {error && <div className="alert error">{error}</div>}{message && <div className="alert">{message}</div>}
        <div className="results-head"><h2>المتبرعون المتاحون</h2><span>{donors.length} نتيجة</span></div>
        <div className="donor-grid">{donors.map(d=><article className="donor-card" key={d.id}><div className="donor-top"><span className="blood-badge">{d.blood_type}</span><span className="available"><i/> مسجل</span></div><h3>{d.full_name}</h3><p className="location"><MapPin size={15}/>{d.governorate_name}{d.district_name ? "، "+d.district_name : ""}</p>{d.last_donation_date && <p className="muted">آخر تبرع: {new Date(d.last_donation_date).toLocaleDateString("ar-YE")}</p>}<div className="contact-row">{d.phone && <a href={`tel:${d.phone}`}><Phone size={16}/> اتصال</a>}{d.whatsapp && <a href={`https://wa.me/${d.whatsapp.replace(/[^0-9]/g,"")}`} target="_blank" rel="noreferrer"><MessageCircle size={16}/> واتساب</a>}</div></article>)}</div>
      </section>}
      {view === "register" && <section className="panel form-panel"><form onSubmit={submitDonor}><div className="form-grid"><label>الاسم الكامل<input required minLength={3} value={form.full_name} onChange={e=>updateForm("full_name",e.target.value)} placeholder="اكتب اسمك الكامل"/></label><label>رقم الهاتف<input required type="tel" value={form.phone} onChange={e=>updateForm("phone",e.target.value)} placeholder="مثال: 7xxxxxxxx"/></label><label>رقم واتساب (اختياري)<input type="tel" value={form.whatsapp} onChange={e=>updateForm("whatsapp",e.target.value)} placeholder="رقم واتساب"/></label><label>فصيلة الدم<select required value={form.blood_type} onChange={e=>updateForm("blood_type",e.target.value)}><option value="">اختر فصيلة الدم</option>{bloodTypes.map(b=><option key={b}>{b}</option>)}</select></label><label>المحافظة<select required value={form.governorate_id} onChange={e=>{updateForm("governorate_id",e.target.value);updateForm("district_id","");}}><option value="">اختر المحافظة</option>{governorates.map(g=><option key={g.id} value={g.id}>{g.name_ar}</option>)}</select></label><label>المديرية<select value={form.district_id} onChange={e=>updateForm("district_id",e.target.value)} disabled={!form.governorate_id}><option value="">اختر المديرية (اختياري)</option>{visibleDistricts.map(d=><option key={d.id} value={d.id}>{d.name_ar}</option>)}</select></label><label>تاريخ آخر تبرع<input type="date" value={form.last_donation_date} onChange={e=>updateForm("last_donation_date",e.target.value)}/></label><label className="full">ملاحظات صحية (اختيارية وخاصة)<textarea rows={3} value={form.notes} onChange={e=>updateForm("notes",e.target.value)} placeholder="هذه الملاحظات لا تظهر للزوار."/></label></div>
        <div className="consent-box"><strong><ShieldCheck size={18}/> الخصوصية والموافقة</strong><p>بموافقتك، تسمح بعرض اسمك وفصيلة دمك وموقعك في نتائج البحث. رقم الهاتف وواتساب لا يظهران إلا إذا اخترت ذلك بشكل منفصل. الملاحظات الصحية خاصة ولا تُعرض.</p><label className="check"><input type="checkbox" required checked={form.consent_to_publish} onChange={e=>updateForm("consent_to_publish",e.target.checked)}/> أوافق على نشر ملف المتبرع بالمعلومات الأساسية أعلاه.</label><label className="check"><input type="checkbox" checked={form.publish_phone} onChange={e=>updateForm("publish_phone",e.target.checked)}/> أوافق على إظهار رقم هاتفي للباحثين.</label><label className="check"><input type="checkbox" checked={form.publish_whatsapp} onChange={e=>updateForm("publish_whatsapp",e.target.checked)}/> أوافق على إظهار رقم واتساب للباحثين.</label></div>
        {error && <div className="alert error">{error}</div>}<button className="primary-btn submit-btn" disabled={loading}>{loading?"جارٍ حفظ البيانات...":"حفظ بياناتي كمتبرع"} <ArrowLeft size={18}/></button></form></section>}
      {view === "home" && <section className="how-section"><div className="section-title"><span className="eyebrow">خطوات بسيطة.. أثر كبير</span><h2>كيف تعمل منصة تبرع؟</h2></div><div className="steps-grid"><article><span className="step-icon"><UserPlus/></span><b>١. سجّل بياناتك</b><p>أدخل معلوماتك وفصيلة دمك وحدد ما تسمح بمشاركته.</p></article><article><span className="step-icon"><Search/></span><b>٢. ابحث بسهولة</b><p>ابحث حسب المحافظة والمديرية وفصيلة الدم.</p></article><article><span className="step-icon"><HeartHandshake/></span><b>٣. تواصل بأمان</b><p>تواصل مع المتبرع مباشرة عبر وسائل الاتصال المتاحة.</p></article></div></section>}
    </main>
    <footer><div className="footer-brand"><Droplet size={19} fill="currentColor"/> تبرع</div><span>منصة مجتمعية لتسهيل الوصول إلى متبرعي الدم في اليمن</span><small>تبرع ليست جهة طبية، ولا تتحقق من أهلية التبرع. يرجى استشارة المختصين قبل التبرع.</small></footer>
    {!isSupabaseConfigured && <div className="setup-banner"><Activity size={17}/> الواجهة جاهزة، وبانتظار إعداد مفاتيح اتصال قاعدة بيانات Tabarru.</div>}
  </div>;
}
