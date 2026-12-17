"use client";

import { useEffect, useState } from "react";

export default function LoginPage() {
  const [mode, setMode] = useState("login");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ email: "", password: "", password2: "", name: "", note: "" });

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("mode") === "register") setMode("register");
  }, []);

  const change = (key) => (event) => setForm((old) => ({ ...old, [key]: event.target.value }));

  async function submit(event) {
    event.preventDefault();
    setError("");
    if (mode === "register") {
      if (form.name.trim().length < 2) return setError("اكتب اسمًا صحيحًا.");
      if (form.password.length < 8) return setError("كلمة المرور يجب ألا تقل عن ٨ أحرف.");
      if (form.password !== form.password2) return setError("كلمتا المرور غير متطابقتين.");
      if (form.note.trim().length < 5) return setError("اكتب سبب طلب الانضمام.");
    }
    setBusy(true);
    try {
      const endpoint = mode === "login" ? "/api/auth/login" : "/api/register";
      const body = mode === "login"
        ? { email: form.email, password: form.password }
        : { email: form.email, password: form.password, name: form.name, note: form.note };
      const response = await fetch(endpoint, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", "x-khizana": "1" },
        body: JSON.stringify(body),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        const messages = {
          invalid: "البريد الإلكتروني أو كلمة المرور غير صحيحة.",
          locked: "محاولات كثيرة؛ حاول بعد ١٥ دقيقة.",
          exists: "هذا البريد مسجل مسبقًا.",
          weak_password: "كلمة المرور ضعيفة.",
          limit: "تم بلوغ الحد المسموح. حاول لاحقًا.",
          bad_email: "صيغة البريد الإلكتروني غير صحيحة.",
        };
        throw new Error(messages[result.error] || "تعذّر إكمال الطلب.");
      }
      window.location.href = mode === "login" && result.status === "approved" ? "/admin" : "/admin#register";
    } catch (e) {
      setError(e.message || "حدث خطأ غير متوقع.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main dir="rtl" style={{minHeight:"100vh",display:"grid",placeItems:"center",padding:20,background:"#f4f1e9",color:"#173d32",fontFamily:"system-ui,sans-serif"}}>
      <section style={{width:"min(100%,440px)",background:"#fff",padding:28,borderRadius:18,boxShadow:"0 12px 40px #183d3218"}}>
        <div style={{textAlign:"center",fontSize:28,fontWeight:800,marginBottom:8}}>خِزانة</div>
        <h1 style={{fontSize:22,textAlign:"center",margin:"8px 0 6px"}}>{mode === "login" ? "دخول المحررين" : "إنشاء حساب محرر"}</h1>
        <p style={{textAlign:"center",color:"#64736d",fontSize:14,marginBottom:24}}>{mode === "login" ? "الدخول للمالك والمحررين المعتمدين." : "سيبقى حسابك قيد المراجعة حتى موافقة المالك."}</p>
        <form onSubmit={submit} style={{display:"grid",gap:12}}>
          {mode === "register" && <label style={{display:"grid",gap:6}}>الاسم<input required value={form.name} onChange={change("name")} maxLength={80} style={inputStyle}/></label>}
          <label style={{display:"grid",gap:6}}>البريد الإلكتروني<input required type="email" dir="ltr" autoComplete="username" value={form.email} onChange={change("email")} style={inputStyle}/></label>
          <label style={{display:"grid",gap:6}}>كلمة المرور<input required type="password" dir="ltr" autoComplete={mode === "login" ? "current-password" : "new-password"} value={form.password} onChange={change("password")} style={inputStyle}/></label>
          {mode === "register" && <>
            <label style={{display:"grid",gap:6}}>تأكيد كلمة المرور<input required type="password" dir="ltr" value={form.password2} onChange={change("password2")} style={inputStyle}/></label>
            <label style={{display:"grid",gap:6}}>سبب طلب الانضمام<textarea required rows={3} maxLength={500} value={form.note} onChange={change("note")} style={{...inputStyle,resize:"vertical"}}/></label>
          </>}
          {error && <p role="alert" style={{color:"#a12b2b",fontSize:14,margin:0}}>{error}</p>}
          <button disabled={busy} type="submit" style={{border:0,borderRadius:10,padding:13,background:"#174b3c",color:"#fff",fontWeight:700,cursor:"pointer",opacity:busy ? 0.65 : 1}}>{busy ? "جارٍ التنفيذ…" : mode === "login" ? "تسجيل الدخول" : "إنشاء الحساب"}</button>
        </form>
        <p style={{textAlign:"center",marginTop:20,fontSize:14}}>
          {mode === "login" ? "ليس لديك حساب؟ " : "لديك حساب بالفعل؟ "}
          <button type="button" onClick={()=>{setMode(mode === "login" ? "register" : "login");setError("");}} style={{border:0,background:"none",color:"#17624c",fontWeight:700,cursor:"pointer"}}>{mode === "login" ? "إنشاء حساب" : "تسجيل الدخول"}</button>
        </p>
        <p style={{textAlign:"center",fontSize:13}}><a href="/" style={{color:"#64736d"}}>العودة إلى الموقع</a></p>
      </section>
    </main>
  );
}

const inputStyle = {width:"100%",boxSizing:"border-box",border:"1px solid #d7ded8",borderRadius:9,padding:"11px 12px",font:"inherit",background:"#fff",color:"#173d32"};
