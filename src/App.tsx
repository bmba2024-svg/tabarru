import { useEffect, useMemo, useState } from "react";
import { Activity, ArrowLeft, MapPin, MessageCircle, Phone, Search, ShieldCheck, UserPlus, Users, LockKeyhole, LogOut, CheckCircle2, XCircle, RefreshCw } from "lucide-react";
import type { User } from "@supabase/supabase-js";
import { isSupabaseConfigured, supabase } from "./lib/supabase";

type Governorate = { id: string; name_ar: string };
type District = { id: string; governorate_id: string; name_ar: string };
type Donor = { id: string; full_name: string; blood_type: string; governorate_name: string; district_name: string; last_donation_date: string | null; phone: string | null; whatsapp: string | null; notes: string | null };
type RecoveryRequest = { id: string; full_name: string; registered_phone: string; contact_phone: string; reason: string; status: "pending" | "approved" | "rejected"; admin_notes: string | null; created_at: string; reviewed_at: string | null };
type DeletionRequest = { id: string; full_name: string; registered_phone: string; contact_phone: string; reason: string; status: "pending" | "deleted" | "rejected" | "needs_review"; admin_notes: string | null; created_at: string; reviewed_at: string | null };
const ADMIN_EMAIL = "m.m.farae7@gmail.com";

const bloodTypes = ["A+","A-","B+","B-","AB+","AB-","O+","O-"];
const emptyForm = { full_name:"", phone:"", whatsapp:"", blood_type:"", governorate_id:"", district_id:"", last_donation_date:"", notes:"", consent_to_publish:false, publish_phone:false, publish_whatsapp:false };

export default function App() {
  const [view, setView] = useState<"home"|"search"|"register"|"recovery"|"deletion">("home");
  const [governorates, setGovernorates] = useState<Governorate[]>([]);
  const [districts, setDistricts] = useState<District[]>([]);
  const [donors, setDonors] = useState<Donor[]>([]);
  const [governorateId, setGovernorateId] = useState("");
  const [districtId, setDistrictId] = useState("");
  const [bloodType, setBloodType] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [recoveryForm, setRecoveryForm] = useState({ full_name: "", registered_phone: "", contact_phone: "", reason: "" });
  const [deletionForm, setDeletionForm] = useState({ full_name: "", registered_phone: "", contact_phone: "", reason: "" });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [adminUser, setAdminUser] = useState<User | null>(null);
  const [adminRows, setAdminRows] = useState<RecoveryRequest[]>([]);
  const [deletionRows, setDeletionRows] = useState<DeletionRequest[]>([]);
  const [adminNotes, setAdminNotes] = useState<Record<string, string>>({});
  const [adminLoading, setAdminLoading] = useState(false);
  const [adminNotice, setAdminNotice] = useState("");
  const isAdminRoute = window.location.pathname === "/admin";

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

  useEffect(() => {
    if (!isAdminRoute || !supabase) return;
    void supabase.auth.getSession().then(({ data }) => setAdminUser(data.session?.user ?? null));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setAdminUser(session?.user ?? null);
    });
    return () => subscription.unsubscribe();
  }, [isAdminRoute]);

  useEffect(() => {
    if (!isAdminRoute || !supabase || adminUser?.email?.toLowerCase() !== ADMIN_EMAIL || !adminUser.email_confirmed_at) return;
    setAdminLoading(true);
    void Promise.all([
      supabase.from("donor_recovery_requests").select("id,full_name,registered_phone,contact_phone,reason,status,admin_notes,created_at,reviewed_at").order("created_at", { ascending: false }),
      supabase.from("donor_deletion_requests").select("id,full_name,registered_phone,contact_phone,reason,status,admin_notes,created_at,reviewed_at").order("created_at", { ascending: false })
    ]).then(([recovery, deletion]) => {
      if (recovery.error || deletion.error) setAdminNotice("تعذر تحميل الطلبات. تحقق من صلاحية المدير وتسجيل الدخول.");
      else { setAdminRows((recovery.data ?? []) as RecoveryRequest[]); setDeletionRows((deletion.data ?? []) as DeletionRequest[]); }
      setAdminLoading(false);
    });
  }, [isAdminRoute, adminUser]);

  async function sendAdminMagicLink() {
    if (!supabase) return;
    setAdminLoading(true); setAdminNotice("");
    const { error: authError } = await supabase.auth.signInWithOtp({
      email: ADMIN_EMAIL,
      options: { emailRedirectTo: `${window.location.origin}/admin` }
    });
    setAdminNotice(authError ? "تعذر إرسال رابط الدخول. تحقق من إعداد البريد في Supabase." : "أرسلنا رابط دخول آمن إلى بريد المدير. افتح الرسالة من نفس الجهاز لإكمال الدخول.");
    setAdminLoading(false);
  }

  async function refreshAdminRequests() {
    if (!supabase) return;
    setAdminLoading(true); setAdminNotice("");
    const [recovery, deletion] = await Promise.all([
      supabase.from("donor_recovery_requests").select("id,full_name,registered_phone,contact_phone,reason,status,admin_notes,created_at,reviewed_at").order("created_at", { ascending: false }),
      supabase.from("donor_deletion_requests").select("id,full_name,registered_phone,contact_phone,reason,status,admin_notes,created_at,reviewed_at").order("created_at", { ascending: false })
    ]);
    if (recovery.error || deletion.error) setAdminNotice("تعذر تحديث القائمة. تأكد من أنك مسجل بحساب المدير.");
    else { setAdminRows((recovery.data ?? []) as RecoveryRequest[]); setDeletionRows((deletion.data ?? []) as DeletionRequest[]); }
    setAdminLoading(false);
  }

  async function reviewRecoveryRequest(row: RecoveryRequest, status: "approved" | "rejected") {
    if (!supabase) return;
    setAdminLoading(true); setAdminNotice("");
    const { error: updateError } = await supabase.from("donor_recovery_requests").update({
      status,
      admin_notes: adminNotes[row.id]?.trim() || null,
      reviewed_at: new Date().toISOString()
    }).eq("id", row.id);
    if (updateError) setAdminNotice("لم يتم حفظ القرار. تحقق من صلاحية المدير وحاول مجدداً.");
    else {
      setAdminNotice(status === "approved" ? "تمت الموافقة على الطلب." : "تم رفض الطلب.");
      await refreshAdminRequests();
    }
    setAdminLoading(false);
  }

  async function submitDeletion(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!supabase) return;
    setLoading(true); setError(""); setMessage("");
    const { error: requestError } = await supabase.rpc("submit_donor_deletion_request", {
      p_full_name: deletionForm.full_name.trim(), p_registered_phone: deletionForm.registered_phone.trim(),
      p_contact_phone: deletionForm.contact_phone.trim(), p_reason: deletionForm.reason.trim()
    });
    if (requestError) setError(requestError.message.includes("pending") ? "يوجد طلب حذف قيد المراجعة لهذا الرقم. يرجى انتظار رد الإدارة." : "تعذر إرسال الطلب حالياً. تحقق من البيانات وحاول مجدداً.");
    else { setMessage("تم استلام طلب حذف بياناتك. ستتواصل معك الإدارة للتحقق من الملكية قبل اتخاذ القرار. لن تُحذف البيانات تلقائياً."); setDeletionForm({ full_name: "", registered_phone: "", contact_phone: "", reason: "" }); }
    setLoading(false);
  }
  async function reviewDeletionRequest(row: DeletionRequest, decision: "delete" | "reject") {
    if (!supabase) return;
    if (!window.confirm(decision === "delete" ? "تأكيد حذف سجل المتبرع نهائياً؟ لن يتم الحذف إلا إذا تطابق الاسم ورقم الهاتف مع سجل واحد فقط." : "تأكيد رفض طلب حذف البيانات؟")) return;
    setAdminLoading(true); setAdminNotice("");
    const { data, error: reviewError } = await supabase.rpc("review_donor_deletion_request", {
      p_request_id: row.id, p_decision: decision, p_admin_notes: adminNotes[row.id]?.trim() || null
    });
    if (reviewError) setAdminNotice("تعذر تنفيذ القرار. تحقق من صلاحية المدير وحاول مجدداً.");
    else if (data === "deleted") setAdminNotice("تم حذف سجل المتبرع وحفظ سجل الطلب للمراجعة.");
    else if (data === "rejected") setAdminNotice("تم رفض طلب الحذف.");
    else if (data === "not_found") setAdminNotice("لم يتم العثور على سجل مطابق؛ لم يتم حذف أي بيانات.");
    else if (data === "multiple_matches") setAdminNotice("وجدنا أكثر من سجل مطابق؛ لم يتم حذف أي بيانات، والطلب يحتاج مراجعة يدوية.");
    else setAdminNotice("تم تحديث حالة الطلب.");
    await refreshAdminRequests(); setAdminLoading(false);
  }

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

  if (isAdminRoute) {
    const verifiedAdmin = adminUser?.email?.toLowerCase() === ADMIN_EMAIL && Boolean(adminUser.email_confirmed_at);
    return <div className="app-shell admin-shell">
      <header className="topbar"><a className="brand" href="/" onClick={e=>{e.preventDefault();window.location.href="/";}}><img className="brand-mark" src="/tabarru-logo-v3.svg" alt="شعار تبرع"/><span><b>إدارة تبرع</b><small>منطقة خاصة بالمدير</small></span></a>
        {verifiedAdmin && <button className="top-link" onClick={()=>{if(supabase) void supabase.auth.signOut();}}><LogOut size={17}/> تسجيل الخروج</button>}
      </header>
      <main className="admin-main">
        <div className="page-heading"><span className="eyebrow"><LockKeyhole size={15}/> دخول خاص ومقيّد</span><h1>لوحة إدارة الطلبات</h1><p>هذه الصفحة مخصصة لحساب المدير المصرّح له فقط.</p></div>
        {!supabase && <div className="alert error">اتصال قاعدة البيانات غير مهيأ.</div>}
        {supabase && !verifiedAdmin && <section className="panel admin-login-panel">
          <div className="admin-lock-icon"><LockKeyhole size={30}/></div>
          <h2>{adminUser ? "هذا الحساب غير مخوّل" : "تسجيل دخول المدير"}</h2>
          <p>{adminUser ? "الحساب الحالي لا يملك صلاحية إدارة المنصة. سجّل الخروج ثم استخدم بريد المدير المعتمد." : "سنرسل رابط دخول لمرة واحدة إلى بريد المدير المعتمد. لن يظهر هذا الخيار للزوار في صفحات الموقع."}</p>
          {adminNotice && <div className="alert">{adminNotice}</div>}
          {adminUser ? <button className="primary-btn submit-btn" onClick={()=>{if(supabase) void supabase.auth.signOut();}}><LogOut size={18}/> تسجيل الخروج</button> : <button className="primary-btn submit-btn" disabled={adminLoading} onClick={()=>void sendAdminMagicLink()}>{adminLoading ? "جارٍ الإرسال..." : "إرسال رابط الدخول إلى بريدي"} <ArrowLeft size={18}/></button>}
        </section>}
        {verifiedAdmin && <section className="admin-content">
          <div className="admin-toolbar"><div><strong>إدارة طلبات المتبرعين</strong><small>طلبات الاستعادة والحذف — {ADMIN_EMAIL}</small></div><button className="secondary-btn" disabled={adminLoading} onClick={()=>void refreshAdminRequests()}><RefreshCw size={16}/> تحديث</button></div>
          {adminNotice && <div className="alert">{adminNotice}</div>}
          {adminLoading && <div className="panel admin-empty">جارٍ تحميل البيانات...</div>}
          {!adminLoading && adminRows.length === 0 && deletionRows.length === 0 && <div className="panel admin-empty">لا توجد طلبات حالياً.</div>}
          <div className="admin-request-list">{adminRows.map(row=><article className="panel admin-request-card" key={row.id}>
            <div className="admin-request-head"><div><h2>{row.full_name}</h2><small>{new Date(row.created_at).toLocaleString("ar-YE")}</small></div><span className={`admin-status status-${row.status}`}>{row.status === "pending" ? "قيد المراجعة" : row.status === "approved" ? "تمت الموافقة" : "مرفوض"}</span></div>
            <div className="admin-details"><p><b>الهاتف المسجل:</b> <a href={`tel:${row.registered_phone}`}>{row.registered_phone}</a></p><p><b>رقم التواصل الحالي:</b> <a href={`tel:${row.contact_phone}`}>{row.contact_phone}</a></p><p><b>تفاصيل إثبات الملكية:</b> {row.reason}</p></div>
            <label className="admin-notes-label">ملاحظات الإدارة<textarea rows={2} value={adminNotes[row.id] ?? row.admin_notes ?? ""} onChange={e=>setAdminNotes(v=>({...v,[row.id]:e.target.value}))} placeholder="ملاحظات داخلية لا تظهر لصاحب الطلب"/></label>
            {row.status === "pending" && <div className="admin-actions"><button className="admin-approve" disabled={adminLoading} onClick={()=>void reviewRecoveryRequest(row,"approved")}><CheckCircle2 size={17}/> موافقة</button><button className="admin-reject" disabled={adminLoading} onClick={()=>void reviewRecoveryRequest(row,"rejected")}><XCircle size={17}/> رفض</button></div>}
          </article>)}</div>
          <div className="admin-section-title">طلبات حذف البيانات</div>
          {!adminLoading && deletionRows.length === 0 && <div className="panel admin-empty">لا توجد طلبات حذف حتى الآن.</div>}
          <div className="admin-request-list">{deletionRows.map(row=><article className="panel admin-request-card" key={row.id}>
            <div className="admin-request-head"><div><h2>{row.full_name}</h2><small>{new Date(row.created_at).toLocaleString("ar-YE")}</small></div><span className={`admin-status ${row.status === "pending" ? "status-pending" : row.status === "deleted" ? "status-approved" : row.status === "rejected" ? "status-rejected" : "status-review"}`}>{row.status === "pending" ? "قيد المراجعة" : row.status === "deleted" ? "تم الحذف" : row.status === "rejected" ? "مرفوض" : "يتطلب مراجعة"}</span></div>
            <div className="admin-details"><p><b>الهاتف المسجل:</b> <a href={`tel:${row.registered_phone}`}>{row.registered_phone}</a></p><p><b>رقم التواصل:</b> <a href={`tel:${row.contact_phone}`}>{row.contact_phone}</a></p><p><b>سبب الطلب وإثبات الملكية:</b> {row.reason}</p></div>
            <label className="admin-notes-label">ملاحظات الإدارة<textarea rows={2} value={adminNotes[row.id] ?? row.admin_notes ?? ""} onChange={e=>setAdminNotes(v=>({...v,[row.id]:e.target.value}))} placeholder="ملاحظات داخلية لا تظهر لصاحب الطلب"/></label>
            {row.status === "pending" && <div className="admin-actions"><button className="admin-approve" disabled={adminLoading} onClick={()=>void reviewDeletionRequest(row,"delete")}><CheckCircle2 size={17}/> تحقق وحذف</button><button className="admin-reject" disabled={adminLoading} onClick={()=>void reviewDeletionRequest(row,"reject")}><XCircle size={17}/> رفض</button></div>}
          </article>)}</div>
        </section>}
      </main>
    </div>;
  }

  return <div className="app-shell">
    <header className="topbar"><a className="brand" href="#" onClick={e=>{e.preventDefault();setView("home");}}><img className="brand-mark" src="/tabarru-logo-v3.svg" alt="شعار تبرّع"/><span><b>تبرع</b><small>قطرة منك.. حياة لغيرك</small></span></a><button className="top-link" onClick={()=>setView("search")}><Users size={17}/> المتبرعون</button></header>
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
      {view === "home" && <><section className="home-message" aria-label="رسالة إنسانية"><span className="message-mark">♥</span><p>قد تكون قطرة دم منك... <strong>سببًا في حياة إنسان.</strong></p><small>تبرّع بإنسانية، فالعطاء حياة.</small></section><button className="home-recovery-link" onClick={()=>{setError("");setMessage("");setView("recovery");}}>سجّلت بياناتك وتريد تعديلها؟ <strong>استعادة ملكية السجل</strong></button><button className="home-recovery-link home-deletion-link" onClick={()=>{setError("");setMessage("");setView("deletion");}}>تريد حذف بياناتك من المنصة؟ <strong>طلب حذف بياناتي</strong></button></>}
      {view !== "home" && <div className="page-heading"><button className="back-btn" onClick={()=>setView("home")}><ArrowLeft size={18}/> الرئيسية</button><span className="eyebrow">منصة تبرع بالدم في اليمن</span><h1>{view === "search" ? "ابحث عن متبرع" : view === "register" ? "أضف معلوماتك كمتبرع" : view === "recovery" ? "استعادة ملكية بياناتي" : "طلب حذف بياناتي"}</h1><p>{view === "search" ? "اختر المحافظة والمديرية وفصيلة الدم للوصول إلى المتبرعين." : view === "register" ? "ساهم في مساعدة المرضى بتسجيل بياناتك ومشاركة ما تسمح بنشره فقط." : view === "recovery" ? "إذا فقدت الوصول إلى رقمك القديم، أرسل طلباً للإدارة لمراجعة ملكية السجل." : "أرسل طلباً لحذف بياناتك، وستتحقق الإدارة من ملكية السجل قبل الحذف."}</p></div>}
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
      {view === "deletion" && <section className="panel form-panel"><form onSubmit={submitDeletion}>
        <div className="consent-box"><strong><ShieldCheck size={18}/> حماية بياناتك قبل الحذف</strong><p>طلب الحذف لا يحذف بياناتك فوراً. ستراجع الإدارة الاسم ورقم الهاتف وتتواصل معك للتحقق من ملكية السجل. إذا لم يوجد سجل واحد مطابق أو وُجد أكثر من سجل، فلن يتم حذف أي سجل تلقائياً. لا تكتب كلمات مرور أو رموز تحقق أو معلومات صحية حساسة.</p></div>
        <div className="form-grid recovery-grid">
          <label>الاسم الكامل المسجل<input required minLength={3} maxLength={120} value={deletionForm.full_name} onChange={e=>setDeletionForm(v=>({...v,full_name:e.target.value}))} placeholder="الاسم الذي استخدمته عند التسجيل"/></label>
          <label>رقم الهاتف المسجل<input required type="tel" minLength={7} maxLength={25} value={deletionForm.registered_phone} onChange={e=>setDeletionForm(v=>({...v,registered_phone:e.target.value}))} placeholder="الرقم الموجود في سجل المتبرع"/></label>
          <label className="full">رقم تواصل حالي<input required type="tel" minLength={7} maxLength={25} value={deletionForm.contact_phone} onChange={e=>setDeletionForm(v=>({...v,contact_phone:e.target.value}))} placeholder="رقم يمكن للإدارة التواصل معك عليه"/></label>
          <label className="full">معلومات تساعد على إثبات ملكية السجل<textarea required minLength={20} maxLength={1000} rows={4} value={deletionForm.reason} onChange={e=>setDeletionForm(v=>({...v,reason:e.target.value}))} placeholder="اذكر سبب الحذف وأي تفاصيل تساعد الإدارة في التحقق من ملكيتك للسجل."/></label>
        </div>
        {error && <div className="alert error">{error}</div>}{message && <div className="alert">{message}</div>}
        <button className="primary-btn submit-btn" disabled={loading}>{loading?"جارٍ إرسال الطلب...":"إرسال طلب حذف البيانات"} <ArrowLeft size={18}/></button>
      </form></section>}
      {view === "register" && <section className="panel form-panel"><form onSubmit={submitDonor}><div className="form-grid"><label>الاسم الكامل<input required minLength={3} value={form.full_name} onChange={e=>updateForm("full_name",e.target.value)} placeholder="اكتب اسمك الكامل"/></label><label>رقم الهاتف<input required type="tel" value={form.phone} onChange={e=>updateForm("phone",e.target.value)} placeholder="مثال: 7xxxxxxxx"/></label><label>رقم واتساب (اختياري)<input type="tel" value={form.whatsapp} onChange={e=>updateForm("whatsapp",e.target.value)} placeholder="رقم واتساب"/></label><label>فصيلة الدم<select required value={form.blood_type} onChange={e=>updateForm("blood_type",e.target.value)}><option value="">اختر فصيلة الدم</option>{bloodTypes.map(b=><option key={b}>{b}</option>)}</select></label><label>المحافظة<select required value={form.governorate_id} onChange={e=>{updateForm("governorate_id",e.target.value);updateForm("district_id","");}}><option value="">اختر المحافظة</option>{governorates.map(g=><option key={g.id} value={g.id}>{g.name_ar}</option>)}</select></label><label>المديرية<select value={form.district_id} onChange={e=>updateForm("district_id",e.target.value)} disabled={!form.governorate_id}><option value="">اختر المديرية (اختياري)</option>{visibleDistricts.map(d=><option key={d.id} value={d.id}>{d.name_ar}</option>)}</select></label><label>تاريخ آخر تبرع<input type="date" value={form.last_donation_date} onChange={e=>updateForm("last_donation_date",e.target.value)}/></label><label className="full">ملاحظات صحية (اختيارية وخاصة)<textarea rows={3} value={form.notes} onChange={e=>updateForm("notes",e.target.value)} placeholder="هذه الملاحظات لا تظهر للزوار."/></label></div>
        <div className="consent-box"><strong><ShieldCheck size={18}/> الخصوصية والموافقة</strong><p>بموافقتك، تسمح بعرض اسمك وفصيلة دمك وموقعك في نتائج البحث. رقم الهاتف وواتساب لا يظهران إلا إذا اخترت ذلك بشكل منفصل. الملاحظات الصحية خاصة ولا تُعرض.</p><label className="check"><input type="checkbox" required checked={form.consent_to_publish} onChange={e=>updateForm("consent_to_publish",e.target.checked)}/> أوافق على نشر ملف المتبرع بالمعلومات الأساسية أعلاه.</label><label className="check"><input type="checkbox" checked={form.publish_phone} onChange={e=>updateForm("publish_phone",e.target.checked)}/> أوافق على إظهار رقم هاتفي للباحثين.</label><label className="check"><input type="checkbox" checked={form.publish_whatsapp} onChange={e=>updateForm("publish_whatsapp",e.target.checked)}/> أوافق على إظهار رقم واتساب للباحثين.</label></div>
        {error && <div className="alert error">{error}</div>}<button className="primary-btn submit-btn" disabled={loading}>{loading?"جارٍ حفظ البيانات...":"حفظ بياناتي كمتبرع"} <ArrowLeft size={18}/></button></form></section>}
      
    </main>
    <footer><div className="footer-brand"><img className="footer-logo" src="/tabarru-logo-v3.svg" alt=""/> تبرع</div><span>منصة مجتمعية لتسهيل الوصول إلى متبرعي الدم في اليمن</span><small>تبرع ليست جهة طبية، ولا تتحقق من أهلية التبرع. يرجى استشارة المختصين قبل التبرع.</small></footer>
    {!isSupabaseConfigured && <div className="setup-banner"><Activity size={17}/> الواجهة جاهزة، وبانتظار إعداد مفاتيح اتصال قاعدة بيانات Tabarru.</div>}
  </div>;
}
