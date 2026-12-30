
import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import { createClient } from "@supabase/supabase-js";
import emailjs from "@emailjs/browser";
import { CONFIG } from "./config.js";
import "./index.css";

const supabase = createClient(CONFIG.supabaseUrl, CONFIG.supabaseKey);
const LUGAR = { "Cubierta (Pabellón)":"Polideportivo Villa Fontana", "Aire libre (Exterior)":"Pista exterior del Soto" };
const HORAS = ["10:00","11:00","12:00","16:00","17:00","18:00","19:00","20:00"];
const OBJ = ["Bote/Manejo de balón","Tiro","Defensa","Finalización","Toma de decisiones","Físico/Agilidad","Otros"];
const VACIA = { plan:"", pista:"", objetivos:[], otros:"", edad:"", club:"", categoria:"", fecha:"", hora:"", lugar:"", notas:"" };

const hoy = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0,10); };
const detalle = (r) => [["Modalidad",r.plan],["Pista",r.pista],["Objetivos",r.objetivos.join(", ") + (r.objetivos.includes("Otros") ? ": " + r.otros : "")],["Edad",r.edad],["Club",r.club],["Categoría",r.categoria],["Fecha",r.fecha.split("-").reverse().join("/")],["Hora",r.hora],["Lugar",r.lugar],["Comentarios",r.notas || "Sin comentarios"]];

async function correos(r, email) {
  const datos = { to_email:email, jugador:email, detalles:detalle(r).map(([a,b]) => a + ": " + b).join("\n") };
  const clave = { publicKey:CONFIG.emailjsKey };
  const enviar = (plantilla) => emailjs.send(CONFIG.emailjsService, plantilla, datos, clave);
  const uno = await enviar(CONFIG.plantillaEntrenador).then(() => true, () => false);
  await new Promise(ok => setTimeout(ok, 1100));
  const dos = await enviar(CONFIG.plantillaJugador).then(() => true, () => false);
  return uno && dos;
}

async function api(a, d) {
  if (a === "alta" || a === "login") {
    const cred = { email:d.email, password:d.password };
    const { data, error } = a === "alta" ? await supabase.auth.signUp(cred) : await supabase.auth.signInWithPassword(cred);
    if (error) return { error: a === "alta" ? "No se pudo crear la cuenta: " + error.message : "Correo o contraseña incorrectos." };
    return data.session ? { ok:true } : { error:"Revisa la configuración: desactiva 'Confirm email' en Supabase." };
  }
  if (a === "reservar") {
    const { error } = await supabase.from("reservas").insert({ ...d.r, edad:Number(d.r.edad), email:d.email });
    if (error) return { error: error.code === "23505" ? "Esa hora ya está ocupada." : "No se pudo guardar la reserva." };
    return { ok:true, correo: await correos(d.r, d.email) };
  }
  if (a === "estado") {
    const { error } = await supabase.from("reservas").update({ estado:d.estado }).eq("id", d.id);
    if (error) return { error:"No se pudo cambiar el estado." };
  }
  const [res, per, ocu] = await Promise.all([
    supabase.from("reservas").select("*"), supabase.from("perfiles").select("email"), supabase.rpc("horas_ocupadas")]);
  if (res.error || per.error || ocu.error) return { error:"No se pudieron cargar los datos." };
  return { reservas:res.data, users:per.data.map(x => x.email), ocupadas:ocu.data.map(x => x.fecha + " " + x.hora) };
}

const campo = "w-full rounded-lg bg-slate-900 border border-slate-600 p-3 focus:outline-none focus:ring-2 focus:ring-orange-500";
const boton = "rounded-lg bg-orange-500 text-slate-950 font-bold px-5 py-3 disabled:opacity-50";
const sec = "rounded-lg border border-slate-600 px-4 py-2";
const chip = (on) => "rounded-lg border p-3 text-left " + (on ? "border-orange-500 bg-orange-500/20 font-bold" : "border-slate-600");
const Etq = ({ t, children }) => <label className="block space-y-1"><span className="text-sm text-slate-300">{t}</span>{children}</label>;

function Acceso() {
  const [alta, setAlta] = useState(false), [email, setEmail] = useState(""), [clave, setClave] = useState(""), [ver, setVer] = useState(false), [error, setError] = useState(""), [espera, setEspera] = useState(false);
  const enviar = async (e) => {
    e.preventDefault();
    const m = email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(m)) return setError("Escribe un correo válido.");
    if (clave.length < 6) return setError("La contraseña debe tener al menos 6 caracteres.");
    setEspera(true);
    const res = await api(alta ? "alta" : "login", { email:m, password:clave });
    setEspera(false);
    if (res.error) return setError(res.error);
    try { if (window.PasswordCredential) await navigator.credentials.store(new PasswordCredential({ id:m, password:clave })); } catch {}
  };
  return <form onSubmit={enviar} method="post" noValidate className="space-y-4 pt-10">
    <h1 className="text-4xl font-black">Reserva tu tecnificación</h1>
    <div className="grid grid-cols-2 gap-2">
      {["Iniciar sesión","Crear cuenta"].map((t,i) => <button type="button" key={t} onClick={() => { setAlta(!!i); setError(""); }} className={chip(alta === !!i)}>{t}</button>)}
    </div>
    <Etq t="Correo electrónico"><input type="email" name="email" autoComplete="username" className={campo} value={email} onChange={e => setEmail(e.target.value)} /></Etq>
    <Etq t="Contraseña"><div className="relative">
      <input type={ver ? "text" : "password"} name="password" autoComplete={alta ? "new-password" : "current-password"} className={campo + " pr-14"} value={clave} onChange={e => setClave(e.target.value)} />
      <button type="button" onClick={e => { e.preventDefault(); setVer(!ver); }} aria-label={ver ? "Ocultar contraseña" : "Ver contraseña"} className="absolute right-0 top-0 h-full px-4 text-xl">{ver ? "🙈" : "👁️"}</button>
    </div></Etq>
    {error && <p role="alert" className="text-red-400">{error}</p>}
    <button disabled={espera} className={boton + " w-full"}>{espera ? "Un momento…" : alta ? "Crear cuenta" : "Iniciar sesión"}</button>
  </form>;
}

function Asistente({ s, fin }) {
  const [paso, setPaso] = useState(1), [r, setR] = useState(VACIA), [error, setError] = useState(""), [enviando, setEnviando] = useState(false), [exito, setExito] = useState(null), [todas, setTodas] = useState([]);
  React.useEffect(() => { api("datos", s).then(x => setTodas(x.ocupadas || [])); }, []);
  const set = (k, v) => { setR(x => ({ ...x, [k]:v })); setError(""); };
  const ocupadas = HORAS.filter(h => todas.includes(r.fecha + " " + h));
  const valido = () => {
    if (paso === 1) return r.plan && r.pista;
    if (paso === 2) return r.objetivos.length && (!r.objetivos.includes("Otros") || r.otros.trim()) && r.edad >= 5 && r.edad <= 99 && r.club.trim() && r.categoria;
    if (paso === 3) return r.fecha >= hoy() && r.hora && !ocupadas.includes(r.hora) && new Date(r.fecha + "T" + r.hora) > new Date();
    return true;
  };
  const seguir = () => valido() ? (setError(""), setPaso(paso + 1)) : setError(paso === 3 ? "Elige una fecha y una hora futuras." : "Completa todos los campos (edad entre 5 y 99).");
  const confirmar = async () => {
    setEnviando(true);
    const res = await api("reservar", { ...s, r });
    setEnviando(false);
    if (res.error) return setError(res.error);
    setExito(res);
  };
  if (exito) return <div className="space-y-4 text-center pt-10">
    <p className="text-6xl">🏀</p><h2 className="text-3xl font-black">Reserva registrada</h2>
    <p>Queda pendiente de que el entrenador la confirme.</p><p className="text-slate-400">{exito.correo ? "Revisa tu correo (mira también en spam)." : "Tu reserva está guardada, pero algún correo no se pudo enviar."}</p>
    <button className={boton} onClick={fin}>Ver mis sesiones</button>
  </div>;
  return <div className="space-y-4">
    <div><p className="text-sm text-slate-300 mb-1">Paso {paso} de 4</p>
      <div className="h-2 rounded bg-slate-700"><div className="h-2 rounded bg-orange-500 transition-all" style={{ width: paso*25 + "%" }} /></div></div>
    {paso === 1 && <>
      <h2 className="text-2xl font-black">Elige modalidad</h2>
      {["Individual (1 jugador)","Dúo (2 jugadores)","Trío (3 jugadores)"].map(p => <button key={p} aria-pressed={r.plan === p} onClick={() => set("plan", p)} className={chip(r.plan === p) + " w-full"}>{p}</button>)}
      {r.plan && <><h3 className="font-bold pt-2">Tipo de pista</h3><div className="grid gap-2">
        {Object.keys(LUGAR).map(p => <button key={p} aria-pressed={r.pista === p} onClick={() => { setR({ ...r, pista:p, lugar:LUGAR[p] }); setError(""); }} className={chip(r.pista === p)}>{p}</button>)}
      </div></>}
    </>}
    {paso === 2 && <>
      <h2 className="text-2xl font-black">¿Qué quieres mejorar?</h2>
      <div className="flex flex-wrap gap-2">{OBJ.map(o => { const on = r.objetivos.includes(o); return <button key={o} aria-pressed={on} onClick={() => set("objetivos", on ? r.objetivos.filter(x => x !== o) : [...r.objetivos, o])} className={chip(on)}>{o}</button>; })}</div>
      {r.objetivos.includes("Otros") && <Etq t="¿Cuál?"><input className={campo} value={r.otros} onChange={e => set("otros", e.target.value)} /></Etq>}
      <Etq t="Edad"><input type="number" min="5" max="99" className={campo} value={r.edad} onChange={e => set("edad", e.target.value)} /></Etq>
      <Etq t="Club / Equipo actual"><input className={campo} value={r.club} onChange={e => set("club", e.target.value)} /></Etq>
      <Etq t="Categoría"><select className={campo} value={r.categoria} onChange={e => set("categoria", e.target.value)}><option value="">Elige una</option>{["Benjamín","Alevín","Infantil","Cadete","Junior","Senior"].map(c => <option key={c}>{c}</option>)}</select></Etq>
    </>}
    {paso === 3 && <>
      <h2 className="text-2xl font-black">Cuándo y dónde</h2>
      <p className="rounded-lg bg-slate-900 p-3">Lugar: {r.lugar}</p>
      <Etq t="Fecha"><input type="date" min={hoy()} className={campo} value={r.fecha} onChange={e => { setR({ ...r, fecha:e.target.value, hora:"" }); setError(""); }} /></Etq>
      <Etq t="Hora"><select className={campo} value={r.hora} onChange={e => set("hora", e.target.value)}><option value="">Elige una</option>{HORAS.map(h => <option key={h} value={h} disabled={ocupadas.includes(h)}>{h}{ocupadas.includes(h) ? " (ocupada)" : ""}</option>)}</select></Etq>
      <Etq t="¿Qué esperas encontrar o conseguir en esta sesión?"><textarea rows="4" className={campo} value={r.notas} onChange={e => set("notas", e.target.value)} /></Etq>
    </>}
    {paso === 4 && <><h2 className="text-2xl font-black">Revisa tu reserva</h2>
      <dl className="rounded-lg bg-slate-900 p-4 space-y-2">{detalle(r).map(([a,b]) => <div key={a}><dt className="text-sm text-slate-400">{a}</dt><dd className="break-words">{b}</dd></div>)}</dl></>}
    {error && <p role="alert" className="text-red-400">{error}</p>}
    <div className="flex justify-between">
      {paso > 1 ? <button className={sec} disabled={enviando} onClick={() => { setPaso(paso - 1); setError(""); }}>Atrás</button> : <span />}
      {paso < 4 ? <button className={boton} onClick={seguir}>Siguiente</button> : <button className={boton} disabled={enviando} onClick={confirmar}>{enviando ? "Confirmando…" : "Confirmar Reserva"}</button>}
    </div>
  </div>;
}

function Panel({ s }) {
  const { email, coach } = s;
  const [d, setD] = useState(null);
  React.useEffect(() => { api("datos", s).then(setD); }, []);
  const cambiar = async (id, estado) => setD(await api("estado", { ...s, id, estado }));
  if (!d) return <p>Cargando…</p>;
  if (d.error) return <p role="alert">{d.error}</p>;
  const lista = d.reservas;
  const vistas = [...lista].sort((a,b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora));
  const usuarios = d.users.filter(u => u !== email);
  return <div className="space-y-3">
    <h2 className="text-2xl font-black">{coach ? "Panel de Entrenador" : "Mi perfil / Mis sesiones"}</h2>
    {coach ? <div className="rounded-lg bg-slate-900 p-4"><h3 className="font-bold">Usuarios registrados ({usuarios.length})</h3>{usuarios.map(u => <p key={u} className="break-all">{u}: {lista.filter(x => x.email === u).length} reservas</p>)}</div> : <p className="text-slate-400 break-all">{email}</p>}
    {!vistas.length && <p>Todavía no hay reservas.</p>}
    {vistas.map(x => <details key={x.id} className="rounded-lg border border-slate-600 p-3">
      <summary className="cursor-pointer"><b>{x.fecha.split("-").reverse().join("/")} a las {x.hora}</b> <span className="text-orange-400">{x.estado}</span></summary>
      {coach && <p className="break-all pt-2">{x.email}</p>}
      {detalle(x).map(([a,b]) => <p key={a} className="break-words"><span className="text-slate-400">{a}:</span> {b}</p>)}
      {x.estado !== "Cancelada" && <div className="flex gap-2 pt-2">
        {coach && x.estado === "Pendiente" && <button className={sec} onClick={() => cambiar(x.id, "Confirmada")}>Confirmar</button>}
        <button className={sec} onClick={() => cambiar(x.id, "Cancelada")}>Cancelar reserva</button></div>}
    </details>)}
  </div>;
}

function App() {
  const [s, setS] = useState(undefined), [vista, setVista] = useState("panel");
  React.useEffect(() => {
    const cargar = async (sesion) => {
      if (!sesion) return setS(null);
      const { data } = await supabase.rpc("es_entrenador");
      setS({ email:sesion.user.email, coach:!!data });
    };
    supabase.auth.getSession().then(({ data }) => cargar(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, sesion) => setTimeout(() => cargar(sesion), 0));
    return () => data.subscription.unsubscribe();
  }, []);
  if (s === undefined) return <p className="p-4">Cargando…</p>;
  return <main className="max-w-md mx-auto p-4 space-y-4">
    {!s ? <Acceso /> : <>
      <nav className="flex gap-2 justify-between">
        <div className="flex gap-2">{!s.coach && <button className={sec} onClick={() => setVista("reservar")}>Reservar</button>}<button className={sec} onClick={() => setVista("panel")}>{s.coach ? "Panel" : "Mis sesiones"}</button></div>
        <button className="text-slate-400 underline" onClick={() => { setVista("panel"); supabase.auth.signOut(); }}>Salir</button>
      </nav>
      {vista === "reservar" && !s.coach ? <Asistente s={s} fin={() => setVista("panel")} /> : <Panel s={s} />}
    </>}
  </main>;
}
createRoot(document.getElementById("app")).render(<App />);
