import React, { useState, useEffect, useRef, useCallback } from "react";

/* ============================================================
   EL ESQUEMA — cuaderno de campo personal
   North Star: Junio 2027
   ============================================================ */

const STORAGE_KEY = "esquema:data:v1";
const NORTH_STAR_DATE = new Date("2027-06-04T00:00:00");

/* Adaptador dual: window.storage dentro de Claude (publicado),
   localStorage cuando corre fuera (Vercel, hosting propio). */
const hasClaudeStorage = () => typeof window !== "undefined" && !!window.storage;
const storeGet = async (key) => {
  if (hasClaudeStorage()) {
    try { const r = await window.storage.get(key); return r?.value ?? null; } catch { return null; }
  }
  try { return localStorage.getItem(key); } catch { return null; }
};
const storeSet = async (key, val) => {
  if (hasClaudeStorage()) { await window.storage.set(key, val); return; }
  localStorage.setItem(key, val);
};

const DEFAULT_DATA = {
  vision:
    "Junio 2027: Network fuerte (founders y amigos reales). Trabajo de growth pagando $200k/año donde mejoro muy cañón. Cuerpo y mente sanos — estoy a gusto con mi existencia. $100–150k ahorrados/invertidos, decidiendo si emprendo o sigo con el motion que traigo. Me río, vuelvo a escuchar música. Founders Inc es un recuerdo distante. Experimentación estructurada, problem solving creativo, orden, disciplina y network son básicos de mi día. Puedo decir que estoy feliz.",
  pillars: [
    { id: "p1", name: "Network y amigos", progress: 5 },
    { id: "p2", name: "Trabajo growth $200k", progress: 5 },
    { id: "p3", name: "Cuerpo y mente", progress: 10 },
    { id: "p4", name: "Capital $100–150k", progress: 0 },
  ],
  streaks: [
    { id: "s1", name: "Limpio de THC", lastDone: null, count: 0 },
    { id: "s2", name: "Sin masturbación", lastDone: null, count: 0 },
    { id: "s3", name: "Entrené", lastDone: null, count: 0 },
  ],
  days: {},
  commitments: [],
  people: [],
  experiments: [],
  problems: [],
};

const todayKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
};

const daysBetween = (a, b) => Math.round((b - a) / 86400000);

const fmtDate = (iso) => {
  if (!iso) return "—";
  const [y, m, d] = iso.split("-");
  const months = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  return `${parseInt(d)} ${months[parseInt(m) - 1]} ${y.slice(2)}`;
};

const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36);

/* ---------- styles ---------- */
const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,300;9..144,500;9..144,700;9..144,900&family=IBM+Plex+Mono:wght@400;500;600&family=Karla:wght@400;500;700&display=swap');

:root{
  --ink:#0e0d0b;
  --ink2:#191713;
  --ink3:#242118;
  --paper:#ece5d8;
  --paper-dim:#a89e8c;
  --paper-faint:#6e6657;
  --line:#332e24;
  --gold:#d4a44c;
  --red:#c75146;
  --green:#7da06b;
  --blue:#7a93a8;
}
.esq *{box-sizing:border-box;margin:0;padding:0}
.esq{
  min-height:100vh;background:var(--ink);color:var(--paper);
  font-family:'Karla',sans-serif;font-size:15px;line-height:1.5;
  background-image:radial-gradient(ellipse 80% 50% at 50% -10%, rgba(212,164,76,0.07), transparent),
    repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(255,255,255,0.006) 2px, rgba(255,255,255,0.006) 4px);
}
.esq h1,.esq h2,.esq .disp{font-family:'Fraunces',serif}
.esq .mono{font-family:'IBM Plex Mono',monospace}
.esq ::selection{background:var(--gold);color:var(--ink)}
.esq input,.esq textarea,.esq select{
  background:var(--ink2);border:1px solid var(--line);color:var(--paper);
  font-family:'Karla',sans-serif;font-size:14px;padding:9px 12px;border-radius:2px;width:100%;
  outline:none;transition:border-color .15s;
}
.esq input:focus,.esq textarea:focus{border-color:var(--gold)}
.esq textarea{resize:vertical;min-height:70px}
.esq button{cursor:pointer;font-family:'IBM Plex Mono',monospace;border-radius:2px;transition:all .15s}
.btnP{background:var(--gold);color:var(--ink);border:1px solid var(--gold);padding:9px 18px;font-size:12px;font-weight:600;letter-spacing:.08em;text-transform:uppercase}
.btnP:hover{background:#e6bb68}
.btnP:disabled{background:var(--ink3);color:var(--paper-faint);border-color:var(--line);cursor:not-allowed}
.btnG{background:transparent;color:var(--paper-dim);border:1px solid var(--line);padding:8px 14px;font-size:11px;letter-spacing:.06em;text-transform:uppercase}
.btnG:hover{border-color:var(--paper-dim);color:var(--paper)}
.btnTiny{background:transparent;border:1px solid var(--line);color:var(--paper-dim);padding:4px 10px;font-size:10px;letter-spacing:.05em;text-transform:uppercase}
.btnTiny:hover{border-color:var(--gold);color:var(--gold)}
.card{background:var(--ink2);border:1px solid var(--line);padding:20px;border-radius:2px}
.tag{font-family:'IBM Plex Mono',monospace;font-size:10px;letter-spacing:.1em;text-transform:uppercase;padding:3px 8px;border:1px solid;border-radius:2px;display:inline-block}
.fadeUp{animation:fadeUp .4s ease both}
@keyframes fadeUp{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
.navBtn{background:transparent;border:none;border-bottom:2px solid transparent;color:var(--paper-faint);padding:12px 4px;font-size:11px;letter-spacing:.12em;text-transform:uppercase;font-weight:500}
.navBtn:hover{color:var(--paper-dim)}
.navBtn.on{color:var(--gold);border-bottom-color:var(--gold)}
.barOuter{height:5px;background:var(--ink3);border-radius:2px;overflow:hidden}
.barIn{height:100%;background:var(--gold);transition:width .5s ease}
.lbl{font-family:'IBM Plex Mono',monospace;font-size:10px;letter-spacing:.12em;text-transform:uppercase;color:var(--paper-faint);display:block;margin-bottom:6px}
`;

/* ---------- shared bits ---------- */
function Section({ kicker, title, children, right }) {
  return (
    <div className="fadeUp">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginBottom: 22 }}>
        <div>
          <div className="mono" style={{ fontSize: 10, letterSpacing: ".18em", textTransform: "uppercase", color: "var(--gold)", marginBottom: 4 }}>
            {kicker}
          </div>
          <h2 style={{ fontSize: 30, fontWeight: 700, lineHeight: 1.1 }}>{title}</h2>
        </div>
        {right}
      </div>
      {children}
    </div>
  );
}

function Empty({ children }) {
  return (
    <div style={{ border: "1px dashed var(--line)", padding: "34px 20px", textAlign: "center", color: "var(--paper-faint)", fontSize: 13, fontStyle: "italic" }}>
      {children}
    </div>
  );
}

/* ============================================================ */
export default function Esquema() {
  const [data, setData] = useState(null);
  const [loadErr, setLoadErr] = useState(false);
  const [tab, setTab] = useState("norte");
  const saveTimer = useRef(null);
  const [saving, setSaving] = useState(false);

  /* load */
  useEffect(() => {
    (async () => {
      try {
        const v = await storeGet(STORAGE_KEY);
        if (v) setData({ ...DEFAULT_DATA, ...JSON.parse(v) });
        else setData(DEFAULT_DATA);
      } catch (e) {
        setData(DEFAULT_DATA);
      }
    })();
  }, []);

  /* debounced save */
  const update = useCallback((fn) => {
    setData((prev) => {
      const next = typeof fn === "function" ? fn(prev) : fn;
      clearTimeout(saveTimer.current);
      setSaving(true);
      saveTimer.current = setTimeout(async () => {
        try {
          await storeSet(STORAGE_KEY, JSON.stringify(next));
          setLoadErr(false);
        } catch (e) {
          setLoadErr(true);
        }
        setSaving(false);
      }, 600);
      return next;
    });
  }, []);

  if (!data)
    return (
      <div className="esq" style={{ display: "flex", alignItems: "center", justifyContent: "center" }}>
        <style>{CSS}</style>
        <div className="mono" style={{ color: "var(--paper-faint)", fontSize: 12, letterSpacing: ".2em" }}>CARGANDO EL ESQUEMA…</div>
      </div>
    );

  const exportData = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `esquema-backup-${todayKey()}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const importData = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      try { update({ ...DEFAULT_DATA, ...JSON.parse(reader.result) }); } catch { /* archivo inválido */ }
    };
    reader.readAsText(f);
    e.target.value = "";
  };

  const daysLeft = Math.max(0, daysBetween(new Date(), NORTH_STAR_DATE));
  const tabs = [
    ["norte", "Norte"],
    ["hoy", "Hoy"],
    ["compromisos", "Compromisos"],
    ["relaciones", "Relaciones"],
    ["experimentos", "Experimentos"],
    ["problemas", "Problemas"],
  ];

  return (
    <div className="esq">
      <style>{CSS}</style>
      <div style={{ maxWidth: 880, margin: "0 auto", padding: "28px 20px 90px" }}>
        {/* header */}
        <header style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", borderBottom: "1px solid var(--line)", paddingBottom: 14, marginBottom: 6 }}>
          <h1 style={{ fontSize: 22, fontWeight: 900, letterSpacing: "-.01em" }}>
            EL ESQUEMA<span style={{ color: "var(--gold)" }}>.</span>
          </h1>
          <div className="mono" style={{ fontSize: 11, color: "var(--paper-faint)", display: "flex", alignItems: "baseline", gap: 12 }}>
            <span><span style={{ color: "var(--gold)", fontWeight: 600 }}>{daysLeft}</span> días al norte</span>
            {saving && <span style={{ opacity: 0.6 }}>guardando…</span>}
            {loadErr && <span style={{ color: "var(--red)" }}>error al guardar</span>}
            <button className="btnTiny" onClick={exportData}>Exportar</button>
            <label className="btnTiny" style={{ cursor: "pointer" }}>
              Importar
              <input type="file" accept=".json" onChange={importData} style={{ display: "none" }} />
            </label>
          </div>
        </header>

        {/* nav */}
        <nav style={{ display: "flex", gap: 22, marginBottom: 34, flexWrap: "wrap", borderBottom: "1px solid var(--line)" }}>
          {tabs.map(([k, label]) => (
            <button key={k} className={`navBtn ${tab === k ? "on" : ""}`} onClick={() => setTab(k)}>
              {label}
            </button>
          ))}
        </nav>

        {tab === "norte" && <Norte data={data} update={update} daysLeft={daysLeft} />}
        {tab === "hoy" && <Hoy data={data} update={update} />}
        {tab === "compromisos" && <Compromisos data={data} update={update} />}
        {tab === "relaciones" && <Relaciones data={data} update={update} />}
        {tab === "experimentos" && <Experimentos data={data} update={update} />}
        {tab === "problemas" && <Problemas data={data} update={update} />}
      </div>
    </div>
  );
}

/* ============================================================
   NORTE
   ============================================================ */
function Norte({ data, update, daysLeft }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(data.vision);
  const pct = Math.round(data.pillars.reduce((a, p) => a + p.progress, 0) / data.pillars.length);

  return (
    <Section kicker="Junio 2027" title="El hombre que voy a ser"
      right={<div className="mono" style={{ textAlign: "right" }}>
        <div style={{ fontSize: 34, fontWeight: 600, color: "var(--gold)", lineHeight: 1 }}>{pct}%</div>
        <div style={{ fontSize: 10, color: "var(--paper-faint)", letterSpacing: ".1em" }}>DEL CAMINO</div>
      </div>}>

      <div className="card" style={{ borderLeft: "3px solid var(--gold)", marginBottom: 26 }}>
        {editing ? (
          <>
            <textarea value={draft} onChange={(e) => setDraft(e.target.value)} style={{ minHeight: 160, fontSize: 15, lineHeight: 1.65 }} />
            <div style={{ display: "flex", gap: 10, marginTop: 12 }}>
              <button className="btnP" onClick={() => { update((d) => ({ ...d, vision: draft })); setEditing(false); }}>Guardar</button>
              <button className="btnG" onClick={() => { setDraft(data.vision); setEditing(false); }}>Cancelar</button>
            </div>
          </>
        ) : (
          <>
            <p className="disp" style={{ fontSize: 17, lineHeight: 1.7, fontWeight: 300, fontStyle: "italic" }}>{data.vision}</p>
            <button className="btnTiny" style={{ marginTop: 14 }} onClick={() => setEditing(true)}>Editar visión</button>
          </>
        )}
      </div>

      <span className="lbl" style={{ marginBottom: 12 }}>Pilares — evalúate honestamente, cada domingo</span>
      <div style={{ display: "grid", gap: 14 }}>
        {data.pillars.map((p) => (
          <div key={p.id} className="card" style={{ padding: "16px 20px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 10, alignItems: "baseline" }}>
              <span style={{ fontWeight: 700, fontSize: 15 }}>{p.name}</span>
              <span className="mono" style={{ color: "var(--gold)", fontSize: 13 }}>{p.progress}%</span>
            </div>
            <div className="barOuter"><div className="barIn" style={{ width: `${p.progress}%` }} /></div>
            <input type="range" min={0} max={100} value={p.progress}
              onChange={(e) => update((d) => ({ ...d, pillars: d.pillars.map((x) => x.id === p.id ? { ...x, progress: +e.target.value } : x) }))}
              style={{ marginTop: 10, padding: 0, accentColor: "#d4a44c", background: "transparent", border: "none" }} />
          </div>
        ))}
      </div>

      <div className="mono" style={{ marginTop: 26, fontSize: 11, color: "var(--paper-faint)", textAlign: "center", letterSpacing: ".08em" }}>
        {daysLeft} días. Cada uno cuenta o no cuenta. Tú decides cuál fue hoy.
      </div>
    </Section>
  );
}

/* ============================================================
   HOY — check-in diario, cosa difícil, señal/ruido, rachas
   ============================================================ */
function Hoy({ data, update }) {
  const tk = todayKey();
  const day = data.days[tk] || { hard: "", hardDone: false, signal: null, note: "", tasks: [] };
  const tasks = day.tasks || [];
  const setDay = (patch) => update((d) => ({ ...d, days: { ...d.days, [tk]: { ...day, ...patch } } }));
  const [newStreak, setNewStreak] = useState("");
  const [taskInput, setTaskInput] = useState("");

  const addTasks = () => {
    const lines = taskInput.split("\n").map((l) => l.replace(/^[-*•\d.)\s]+/, "").trim()).filter(Boolean);
    if (!lines.length) return;
    setDay({ tasks: [...tasks, ...lines.map((text) => ({ id: uid(), text, done: false }))] });
    setTaskInput("");
  };

  const yesterdayKeyStr = (() => {
    const d = new Date(); d.setDate(d.getDate() - 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  })();
  const yesterdayPending = (data.days[yesterdayKeyStr]?.tasks || []).filter((t) => !t.done);
  const pullYesterday = () => {
    const existing = new Set(tasks.map((t) => t.text));
    const pulled = yesterdayPending.filter((t) => !existing.has(t.text)).map((t) => ({ id: uid(), text: t.text, done: false }));
    if (pulled.length) setDay({ tasks: [...tasks, ...pulled] });
  };

  const doneCount = tasks.filter((t) => t.done).length;

  const dueToday = data.commitments.filter((c) => c.status === "pendiente" && c.deadline <= tk);
  const upcoming = data.commitments.filter((c) => c.status === "pendiente" && c.deadline > tk).slice(0, 4);

  const markStreak = (s) => {
    if (s.lastDone === tk) return;
    const yesterday = new Date(); yesterday.setDate(yesterday.getDate() - 1);
    const yk = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, "0")}-${String(yesterday.getDate()).padStart(2, "0")}`;
    const newCount = s.lastDone === yk ? s.count + 1 : 1;
    update((d) => ({ ...d, streaks: d.streaks.map((x) => x.id === s.id ? { ...x, lastDone: tk, count: newCount } : x) }));
  };

  const last7 = [...Array(7)].map((_, i) => {
    const dt = new Date(); dt.setDate(dt.getDate() - (6 - i));
    const k = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
    return { k, signal: data.days[k]?.signal ?? null };
  });

  return (
    <Section kicker={fmtDate(tk)} title="Hoy">
      {/* cosa difícil */}
      <div className="card" style={{ marginBottom: 18, borderLeft: `3px solid ${day.hardDone ? "var(--green)" : "var(--red)"}` }}>
        <span className="lbl">La cosa difícil de hoy — fuera de tu zona de confort</span>
        <div style={{ display: "flex", gap: 10 }}>
          <input value={day.hard} placeholder="¿Qué te incomoda hacer hoy y vas a hacer de todos modos?"
            onChange={(e) => setDay({ hard: e.target.value })} />
          <button className={day.hardDone ? "btnP" : "btnG"} style={{ whiteSpace: "nowrap" }}
            onClick={() => setDay({ hardDone: !day.hardDone })}>
            {day.hardDone ? "✓ Hecha" : "Marcar"}
          </button>
        </div>
      </div>

      {/* tareas del día */}
      <div className="card" style={{ marginBottom: 18 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
          <span className="lbl">Tareas de hoy</span>
          {tasks.length > 0 && (
            <span className="mono" style={{ fontSize: 11, color: doneCount === tasks.length ? "var(--green)" : "var(--paper-faint)" }}>
              {doneCount}/{tasks.length}
            </span>
          )}
        </div>

        {tasks.length > 0 && (
          <div style={{ marginBottom: 12 }}>
            <div className="barOuter" style={{ marginBottom: 12 }}>
              <div className="barIn" style={{ width: `${tasks.length ? (doneCount / tasks.length) * 100 : 0}%`, background: doneCount === tasks.length ? "var(--green)" : "var(--gold)" }} />
            </div>
            {tasks.map((t) => (
              <div key={t.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "6px 0", borderBottom: "1px solid var(--line)" }}>
                <button
                  onClick={() => setDay({ tasks: tasks.map((x) => x.id === t.id ? { ...x, done: !x.done } : x) })}
                  style={{
                    width: 18, height: 18, flexShrink: 0, border: `1px solid ${t.done ? "var(--green)" : "var(--paper-faint)"}`,
                    background: t.done ? "var(--green)" : "transparent", color: "var(--ink)", fontSize: 11, lineHeight: 1,
                    display: "flex", alignItems: "center", justifyContent: "center",
                  }}>
                  {t.done ? "✓" : ""}
                </button>
                <span style={{ flex: 1, fontSize: 14, color: t.done ? "var(--paper-faint)" : "var(--paper)", textDecoration: t.done ? "line-through" : "none" }}>
                  {t.text}
                </span>
                <button onClick={() => setDay({ tasks: tasks.filter((x) => x.id !== t.id) })}
                  style={{ background: "none", border: "none", color: "var(--paper-faint)", fontSize: 13, padding: "0 4px" }}>×</button>
              </div>
            ))}
          </div>
        )}

        <textarea value={taskInput} style={{ minHeight: 54 }}
          placeholder={"Una tarea por línea — pega tu lista completa y dale Añadir.\nGrabar 3 videos\nMandar 10 cold DMs\nIr al gym"}
          onChange={(e) => setTaskInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !taskInput.includes("\n")) { e.preventDefault(); addTasks(); } }} />
        <div style={{ display: "flex", gap: 10, marginTop: 10, flexWrap: "wrap" }}>
          <button className="btnP" onClick={addTasks}>Añadir</button>
          {yesterdayPending.length > 0 && (
            <button className="btnG" onClick={pullYesterday}>Traer {yesterdayPending.length} pendiente{yesterdayPending.length !== 1 ? "s" : ""} de ayer</button>
          )}
        </div>
      </div>

      {/* compromisos que vencen */}
      <div className="card" style={{ marginBottom: 18 }}>
        <span className="lbl">Compromisos que vencen hoy o ya vencieron</span>
        {dueToday.length === 0 ? (
          <div style={{ color: "var(--paper-faint)", fontSize: 13, fontStyle: "italic" }}>Nada vence hoy.</div>
        ) : dueToday.map((c) => (
          <div key={c.id} style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px solid var(--line)" }}>
            <span>{c.title}</span>
            <span className="mono" style={{ fontSize: 11, color: c.deadline < tk ? "var(--red)" : "var(--gold)" }}>
              {c.deadline < tk ? `VENCIDO ${fmtDate(c.deadline)}` : "HOY"}
            </span>
          </div>
        ))}
        {upcoming.length > 0 && (
          <div style={{ marginTop: 12 }}>
            <span className="lbl">Próximos</span>
            {upcoming.map((c) => (
              <div key={c.id} style={{ display: "flex", justifyContent: "space-between", fontSize: 13, color: "var(--paper-dim)", padding: "3px 0" }}>
                <span>{c.title}</span><span className="mono" style={{ fontSize: 11 }}>{fmtDate(c.deadline)}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* rachas */}
      <div className="card" style={{ marginBottom: 18 }}>
        <span className="lbl">Rachas — el defecto de carácter se mata un día a la vez</span>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(180px,1fr))", gap: 10 }}>
          {data.streaks.map((s) => {
            const doneToday = s.lastDone === tk;
            const broken = s.lastDone && s.lastDone !== tk && daysBetween(new Date(s.lastDone), new Date(tk)) > 1;
            return (
              <div key={s.id} style={{ border: "1px solid var(--line)", padding: 14, position: "relative" }}>
                <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 4 }}>{s.name}</div>
                <div className="mono" style={{ fontSize: 26, fontWeight: 600, color: doneToday ? "var(--green)" : broken ? "var(--red)" : "var(--paper-dim)" }}>
                  {broken ? 0 : s.count}<span style={{ fontSize: 11, color: "var(--paper-faint)" }}> días</span>
                </div>
                <button className="btnTiny" style={{ marginTop: 8, ...(doneToday ? { borderColor: "var(--green)", color: "var(--green)" } : {}) }}
                  onClick={() => markStreak(s)} disabled={doneToday}>
                  {doneToday ? "✓ Hoy" : "Marcar hoy"}
                </button>
                <button onClick={() => update((d) => ({ ...d, streaks: d.streaks.filter((x) => x.id !== s.id) }))}
                  style={{ position: "absolute", top: 6, right: 8, background: "none", border: "none", color: "var(--paper-faint)", fontSize: 12 }}>×</button>
              </div>
            );
          })}
        </div>
        <div style={{ display: "flex", gap: 10, marginTop: 12 }}>
          <input value={newStreak} placeholder="Nueva racha (ej. Leí 20 min)" onChange={(e) => setNewStreak(e.target.value)} />
          <button className="btnG" onClick={() => {
            if (!newStreak.trim()) return;
            update((d) => ({ ...d, streaks: [...d.streaks, { id: uid(), name: newStreak.trim(), lastDone: null, count: 0 }] }));
            setNewStreak("");
          }}>Añadir</button>
        </div>
      </div>

      {/* cierre del día */}
      <div className="card">
        <span className="lbl">Cierre del día — ratio señal / ruido</span>
        <div style={{ display: "flex", gap: 6, marginBottom: 14, flexWrap: "wrap" }}>
          {[1,2,3,4,5,6,7,8,9,10].map((n) => (
            <button key={n} onClick={() => setDay({ signal: n })}
              style={{
                width: 38, height: 38, border: "1px solid var(--line)", fontFamily: "'IBM Plex Mono',monospace", fontSize: 13,
                background: day.signal === n ? "var(--gold)" : "transparent",
                color: day.signal === n ? "var(--ink)" : n <= 3 ? "var(--red)" : n <= 6 ? "var(--paper-dim)" : "var(--green)",
                fontWeight: day.signal === n ? 700 : 400,
              }}>{n}</button>
          ))}
        </div>
        <textarea value={day.note} placeholder="¿Dónde se fue el día? ¿Anduviste en la pendeja o estuviste en señal? Sin 'no pasa nada'."
          onChange={(e) => setDay({ note: e.target.value })} />
        <div style={{ display: "flex", gap: 4, marginTop: 16, alignItems: "flex-end", height: 46 }}>
          {last7.map((d) => (
            <div key={d.k} title={`${fmtDate(d.k)}: ${d.signal ?? "—"}`}
              style={{ flex: 1, background: d.signal ? "var(--gold)" : "var(--ink3)", opacity: d.signal ? 0.4 + d.signal * 0.06 : 1, height: d.signal ? `${d.signal * 10}%` : 4, transition: "height .3s" }} />
          ))}
        </div>
        <div className="mono" style={{ fontSize: 10, color: "var(--paper-faint)", marginTop: 6, letterSpacing: ".1em" }}>SEÑAL ÚLTIMOS 7 DÍAS</div>
      </div>
    </Section>
  );
}

/* ============================================================
   COMPROMISOS
   ============================================================ */
function Compromisos({ data, update }) {
  const [title, setTitle] = useState("");
  const [deadline, setDeadline] = useState("");
  const tk = todayKey();
  const [pm, setPm] = useState({}); // postmortems en edición
  const [renegId, setRenegId] = useState(null);
  const [renegDate, setRenegDate] = useState("");
  const [renegWhy, setRenegWhy] = useState("");

  const active = data.commitments.filter((c) => c.status === "pendiente").sort((a, b) => a.deadline.localeCompare(b.deadline));
  const done = data.commitments.filter((c) => c.status !== "pendiente").sort((a, b) => (b.closedAt || "").localeCompare(a.closedAt || ""));
  const kept = done.filter((c) => c.status === "cumplido").length;
  const rate = done.length ? Math.round((kept / done.length) * 100) : null;

  const add = () => {
    if (!title.trim() || !deadline) return;
    update((d) => ({ ...d, commitments: [...d.commitments, { id: uid(), title: title.trim(), deadline, status: "pendiente", created: tk, renegs: 0 }] }));
    setTitle(""); setDeadline("");
  };

  const close = (c, status, postmortem) => {
    update((d) => ({ ...d, commitments: d.commitments.map((x) => x.id === c.id ? { ...x, status, postmortem: postmortem || null, closedAt: tk } : x) }));
  };

  const reneg = (c) => {
    if (!renegDate || !renegWhy.trim()) return;
    update((d) => ({ ...d, commitments: d.commitments.map((x) => x.id === c.id ? { ...x, deadline: renegDate, renegs: (x.renegs || 0) + 1, renegNote: renegWhy.trim() } : x) }));
    setRenegId(null); setRenegDate(""); setRenegWhy("");
  };

  const pmInvalid = (txt) => {
    const t = (txt || "").trim().toLowerCase();
    return t.length < 15 || t.startsWith("pero") || t.includes("no pasa nada");
  };

  return (
    <Section kicker="Disciplina · Accountability · Orden" title="Compromisos"
      right={rate !== null && (
        <div className="mono" style={{ textAlign: "right" }}>
          <div style={{ fontSize: 30, fontWeight: 600, color: rate >= 70 ? "var(--green)" : "var(--red)", lineHeight: 1 }}>{rate}%</div>
          <div style={{ fontSize: 10, color: "var(--paper-faint)", letterSpacing: ".1em" }}>CUMPLIDOS ({kept}/{done.length})</div>
        </div>
      )}>

      <div className="card" style={{ marginBottom: 22 }}>
        <span className="lbl">Nuevo compromiso — binario y con fecha. "Subo 6 videos antes del viernes", no "subir más videos".</span>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <input style={{ flex: "2 1 240px" }} value={title} placeholder="¿Qué vas a hacer, medible sí/no?" onChange={(e) => setTitle(e.target.value)} />
          <input style={{ flex: "1 1 140px" }} type="date" value={deadline} min={tk} onChange={(e) => setDeadline(e.target.value)} />
          <button className="btnP" onClick={add}>Comprometer</button>
        </div>
      </div>

      {active.length === 0 && <Empty>Sin compromisos activos. Un hombre sin compromisos no le debe nada a su futuro.</Empty>}

      {active.map((c) => {
        const overdue = c.deadline < tk;
        const dueToday = c.deadline === tk;
        return (
          <div key={c.id} className="card fadeUp" style={{ marginBottom: 12, borderLeft: `3px solid ${overdue ? "var(--red)" : dueToday ? "var(--gold)" : "var(--line)"}` }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "baseline" }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: 15 }}>{c.title}</div>
                <div className="mono" style={{ fontSize: 11, color: overdue ? "var(--red)" : "var(--paper-faint)", marginTop: 3 }}>
                  vence {fmtDate(c.deadline)} {c.renegs > 0 && <span style={{ color: "var(--gold)" }}>· renegociado ×{c.renegs}</span>}
                </div>
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <button className="btnTiny" style={{ borderColor: "var(--green)", color: "var(--green)" }} onClick={() => close(c, "cumplido")}>✓ Cumplido</button>
                {!overdue && <button className="btnTiny" onClick={() => { setRenegId(renegId === c.id ? null : c.id); setRenegDate(""); setRenegWhy(""); }}>Renegociar</button>}
                <button className="btnTiny" style={{ borderColor: "var(--red)", color: "var(--red)" }}
                  onClick={() => setPm((p) => ({ ...p, [c.id]: p[c.id] === undefined ? "" : undefined }))}>✗ Fallé</button>
              </div>
            </div>

            {renegId === c.id && (
              <div style={{ marginTop: 14, paddingTop: 14, borderTop: "1px dashed var(--line)" }}>
                <span className="lbl">Cambiar el plan es válido — pero por escrito y ANTES del deadline. No en silencio.</span>
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                  <input type="date" min={tk} value={renegDate} onChange={(e) => setRenegDate(e.target.value)} style={{ flex: "0 1 160px" }} />
                  <input value={renegWhy} placeholder="¿Por qué cambia el plan?" onChange={(e) => setRenegWhy(e.target.value)} style={{ flex: 1 }} />
                  <button className="btnG" onClick={() => reneg(c)}>Confirmar</button>
                </div>
              </div>
            )}

            {pm[c.id] !== undefined && (
              <div style={{ marginTop: 14, paddingTop: 14, borderTop: "1px dashed var(--red)" }}>
                <span className="lbl" style={{ color: "var(--red)" }}>Post-mortem obligatorio. No puede empezar con "pero" ni contener "no pasa nada". Mínimo 15 caracteres de verdad.</span>
                <textarea value={pm[c.id]} placeholder="¿Qué pasó realmente? ¿Cuál fue la decisión exacta donde lo dejaste morir?"
                  onChange={(e) => setPm((p) => ({ ...p, [c.id]: e.target.value }))} />
                <button className="btnP" style={{ marginTop: 10 }} disabled={pmInvalid(pm[c.id])}
                  onClick={() => { close(c, "fallado", pm[c.id].trim()); setPm((p) => ({ ...p, [c.id]: undefined })); }}>
                  Registrar fallo
                </button>
              </div>
            )}
          </div>
        );
      })}

      {done.length > 0 && (
        <div style={{ marginTop: 30 }}>
          <span className="lbl">Historial</span>
          {done.map((c) => (
            <div key={c.id} style={{ padding: "10px 0", borderBottom: "1px solid var(--line)", display: "flex", gap: 12, alignItems: "baseline" }}>
              <span className="tag" style={{ borderColor: c.status === "cumplido" ? "var(--green)" : "var(--red)", color: c.status === "cumplido" ? "var(--green)" : "var(--red)", flexShrink: 0 }}>
                {c.status === "cumplido" ? "✓" : "✗"}
              </span>
              <div style={{ flex: 1 }}>
                <span style={{ color: c.status === "cumplido" ? "var(--paper)" : "var(--paper-dim)" }}>{c.title}</span>
                {c.postmortem && <div style={{ fontSize: 12, color: "var(--paper-faint)", fontStyle: "italic", marginTop: 2 }}>"{c.postmortem}"</div>}
              </div>
              <span className="mono" style={{ fontSize: 10, color: "var(--paper-faint)" }}>{fmtDate(c.closedAt)}</span>
            </div>
          ))}
        </div>
      )}
    </Section>
  );
}

/* ============================================================
   RELACIONES — CRM personal con ratio dar/pedir
   ============================================================ */
function Relaciones({ data, update }) {
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [narr, setNarr] = useState("");
  const [open, setOpen] = useState(null);
  const [touch, setTouch] = useState({ type: "di", note: "" });
  const tk = todayKey();

  const add = () => {
    if (!name.trim()) return;
    update((d) => ({ ...d, people: [...d.people, { id: uid(), name: name.trim(), role: role.trim(), narrative: narr.trim(), touches: [] }] }));
    setName(""); setRole(""); setNarr("");
  };

  const addTouch = (p) => {
    if (!touch.note.trim()) return;
    update((d) => ({ ...d, people: d.people.map((x) => x.id === p.id ? { ...x, touches: [{ id: uid(), date: tk, type: touch.type, note: touch.note.trim() }, ...x.touches] } : x) }));
    setTouch({ type: "di", note: "" });
  };

  const stats = (p) => {
    const gave = p.touches.filter((t) => t.type === "di").length;
    const asked = p.touches.filter((t) => t.type === "pedi").length;
    const last = p.touches[0]?.date || null;
    const daysSince = last ? daysBetween(new Date(last), new Date(tk)) : null;
    return { gave, asked, last, daysSince, inDebt: asked > gave };
  };

  const weekStart = (() => { const d = new Date(); d.setDate(d.getDate() - d.getDay()); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; })();
  const givesThisWeek = data.people.reduce((a, p) => a + p.touches.filter((t) => t.type === "di" && t.date >= weekStart).length, 0);

  const sorted = [...data.people].sort((a, b) => {
    const sa = stats(a), sb = stats(b);
    return (sb.inDebt ? 1 : 0) - (sa.inDebt ? 1 : 0) || (sb.daysSince ?? 999) - (sa.daysSince ?? 999);
  });

  return (
    <Section kicker="La lección de Julián" title="Relaciones"
      right={<div className="mono" style={{ textAlign: "right" }}>
        <div style={{ fontSize: 30, fontWeight: 600, color: givesThisWeek >= 3 ? "var(--green)" : "var(--gold)", lineHeight: 1 }}>{givesThisWeek}/3</div>
        <div style={{ fontSize: 10, color: "var(--paper-faint)", letterSpacing: ".1em" }}>APORTES ESTA SEMANA</div>
      </div>}>

      <div className="card" style={{ marginBottom: 22 }}>
        <span className="lbl">Nueva persona — founders, inversionistas, amigos que quieres de verdad</span>
        <div style={{ display: "grid", gap: 10 }}>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <input style={{ flex: "1 1 160px" }} value={name} placeholder="Nombre" onChange={(e) => setName(e.target.value)} />
            <input style={{ flex: "1 1 160px" }} value={role} placeholder="Quién es (founder, VC, amigo…)" onChange={(e) => setRole(e.target.value)} />
          </div>
          <input value={narr} placeholder="Narrativa: ¿qué quieres que esta persona piense de ti?" onChange={(e) => setNarr(e.target.value)} />
          <button className="btnP" style={{ justifySelf: "start" }} onClick={add}>Añadir</button>
        </div>
      </div>

      {sorted.length === 0 && <Empty>Tu red está vacía aquí. Hans no construyó la suya por accidente — empieza con 5 nombres.</Empty>}

      {sorted.map((p) => {
        const s = stats(p);
        const isOpen = open === p.id;
        return (
          <div key={p.id} className="card fadeUp" style={{ marginBottom: 12, borderLeft: `3px solid ${s.inDebt ? "var(--red)" : "var(--line)"}` }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", cursor: "pointer", flexWrap: "wrap", gap: 8 }} onClick={() => setOpen(isOpen ? null : p.id)}>
              <div>
                <span style={{ fontWeight: 700, fontSize: 15 }}>{p.name}</span>
                {p.role && <span style={{ color: "var(--paper-faint)", fontSize: 13, marginLeft: 8 }}>{p.role}</span>}
              </div>
              <div className="mono" style={{ fontSize: 11, display: "flex", gap: 14 }}>
                <span style={{ color: "var(--green)" }}>di {s.gave}</span>
                <span style={{ color: s.inDebt ? "var(--red)" : "var(--paper-dim)" }}>pedí {s.asked}</span>
                <span style={{ color: s.daysSince === null ? "var(--paper-faint)" : s.daysSince > 21 ? "var(--red)" : "var(--paper-faint)" }}>
                  {s.daysSince === null ? "sin contacto" : `hace ${s.daysSince}d`}
                </span>
              </div>
            </div>
            {s.inDebt && <div className="mono" style={{ fontSize: 10, color: "var(--red)", marginTop: 6, letterSpacing: ".08em" }}>EN DEUDA — APORTA ALGO ANTES DE VOLVER A PEDIR</div>}

            {isOpen && (
              <div style={{ marginTop: 14, paddingTop: 14, borderTop: "1px dashed var(--line)" }}>
                {p.narrative && <p style={{ fontSize: 13, fontStyle: "italic", color: "var(--paper-dim)", marginBottom: 12 }}>Narrativa: "{p.narrative}"</p>}
                <div style={{ display: "flex", gap: 8, marginBottom: 10, flexWrap: "wrap" }}>
                  {[["di", "Aporté", "var(--green)"], ["pedi", "Pedí", "var(--red)"], ["neutro", "Contacto", "var(--blue)"]].map(([v, l, col]) => (
                    <button key={v} className="btnTiny" style={touch.type === v ? { borderColor: col, color: col } : {}}
                      onClick={() => setTouch((t) => ({ ...t, type: v }))}>{l}</button>
                  ))}
                </div>
                <div style={{ display: "flex", gap: 10 }}>
                  <input value={touch.note} placeholder="¿Qué pasó? (intro, recurso, favor pedido…)" onChange={(e) => setTouch((t) => ({ ...t, note: e.target.value }))} />
                  <button className="btnG" onClick={() => addTouch(p)}>Registrar</button>
                </div>
                {p.touches.length > 0 && (
                  <div style={{ marginTop: 12 }}>
                    {p.touches.slice(0, 6).map((t) => (
                      <div key={t.id} style={{ display: "flex", gap: 10, fontSize: 13, padding: "5px 0", color: "var(--paper-dim)" }}>
                        <span className="mono" style={{ fontSize: 10, color: t.type === "di" ? "var(--green)" : t.type === "pedi" ? "var(--red)" : "var(--blue)", width: 46, flexShrink: 0, textTransform: "uppercase" }}>{t.type === "di" ? "DI" : t.type === "pedi" ? "PEDÍ" : "·"}</span>
                        <span style={{ flex: 1 }}>{t.note}</span>
                        <span className="mono" style={{ fontSize: 10, color: "var(--paper-faint)" }}>{fmtDate(t.date)}</span>
                      </div>
                    ))}
                  </div>
                )}
                <button className="btnTiny" style={{ marginTop: 10, borderColor: "var(--red)", color: "var(--red)" }}
                  onClick={() => update((d) => ({ ...d, people: d.people.filter((x) => x.id !== p.id) }))}>Eliminar persona</button>
              </div>
            )}
          </div>
        );
      })}
    </Section>
  );
}

/* ============================================================
   EXPERIMENTOS — método científico, máx 2 abiertos
   ============================================================ */
function Experimentos({ data, update }) {
  const tk = todayKey();
  const [form, setForm] = useState({ hypothesis: "", metric: "", volume: "", review: "" });
  const [concl, setConcl] = useState({});

  const open = data.experiments.filter((e) => e.status === "abierto");
  const closed = data.experiments.filter((e) => e.status === "concluido").sort((a, b) => (b.closedAt || "").localeCompare(a.closedAt || ""));
  const blocked = open.length >= 2;

  const add = () => {
    if (blocked || !form.hypothesis.trim() || !form.metric.trim() || !form.review) return;
    update((d) => ({ ...d, experiments: [...d.experiments, { id: uid(), ...form, hypothesis: form.hypothesis.trim(), metric: form.metric.trim(), volume: form.volume.trim(), status: "abierto", created: tk }] }));
    setForm({ hypothesis: "", metric: "", volume: "", review: "" });
  };

  const conclude = (e) => {
    const c = concl[e.id];
    if (!c || !c.result?.trim() || !c.learning?.trim()) return;
    update((d) => ({ ...d, experiments: d.experiments.map((x) => x.id === e.id ? { ...x, status: "concluido", result: c.result.trim(), learning: c.learning.trim(), verdict: c.verdict || "inconcluso", closedAt: tk } : x) }));
    setConcl((p) => ({ ...p, [e.id]: undefined }));
  };

  return (
    <Section kicker="La tabla de Nico · el researcher de Quinn" title="Experimentos">
      <div className="card" style={{ marginBottom: 22, opacity: blocked ? 0.55 : 1 }}>
        <span className="lbl">{blocked ? "BLOQUEADO — tienes 2 experimentos sin concluir. Concluye antes de abrir. Nada de bandazos." : "Nuevo experimento — hipótesis, métrica, volumen mínimo, fecha de revisión"}</span>
        <div style={{ display: "grid", gap: 10 }}>
          <input disabled={blocked} value={form.hypothesis} placeholder='Hipótesis: "Si hago X, entonces Y porque Z"' onChange={(e) => setForm((f) => ({ ...f, hypothesis: e.target.value }))} />
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <input disabled={blocked} style={{ flex: "1 1 180px" }} value={form.metric} placeholder="Métrica a impactar" onChange={(e) => setForm((f) => ({ ...f, metric: e.target.value }))} />
            <input disabled={blocked} style={{ flex: "1 1 180px" }} value={form.volume} placeholder="Volumen mínimo (ej. 10 cuentas, 50 videos)" onChange={(e) => setForm((f) => ({ ...f, volume: e.target.value }))} />
            <input disabled={blocked} style={{ flex: "0 1 150px" }} type="date" min={tk} value={form.review} onChange={(e) => setForm((f) => ({ ...f, review: e.target.value }))} />
          </div>
          <button className="btnP" style={{ justifySelf: "start" }} disabled={blocked} onClick={add}>Abrir experimento</button>
        </div>
      </div>

      {open.length === 0 && <Empty>Cero experimentos corriendo. Un founder sin experimentos es un founder adivinando.</Empty>}

      {open.map((e) => {
        const due = e.review <= tk;
        const c = concl[e.id];
        return (
          <div key={e.id} className="card fadeUp" style={{ marginBottom: 12, borderLeft: `3px solid ${due ? "var(--gold)" : "var(--blue)"}` }}>
            <div style={{ fontWeight: 700, fontSize: 15 }}>{e.hypothesis}</div>
            <div className="mono" style={{ fontSize: 11, color: "var(--paper-faint)", marginTop: 6, display: "flex", gap: 16, flexWrap: "wrap" }}>
              <span>MÉTRICA: <span style={{ color: "var(--paper-dim)" }}>{e.metric}</span></span>
              {e.volume && <span>VOLUMEN: <span style={{ color: "var(--paper-dim)" }}>{e.volume}</span></span>}
              <span style={{ color: due ? "var(--gold)" : undefined }}>REVISIÓN: {fmtDate(e.review)}{due && " — YA TOCA"}</span>
            </div>
            {c === undefined ? (
              <button className="btnTiny" style={{ marginTop: 12 }} onClick={() => setConcl((p) => ({ ...p, [e.id]: { result: "", learning: "", verdict: "" } }))}>Concluir</button>
            ) : (
              <div style={{ marginTop: 14, paddingTop: 14, borderTop: "1px dashed var(--line)" }}>
                <span className="lbl">La fase que nunca hacías. Resultado + aprendizaje, obligatorios.</span>
                <div style={{ display: "grid", gap: 10 }}>
                  <input value={c.result} placeholder="Resultado medido (números, no vibras)" onChange={(ev) => setConcl((p) => ({ ...p, [e.id]: { ...c, result: ev.target.value } }))} />
                  <textarea value={c.learning} placeholder="¿Qué aprendiste? ¿Qué harías distinto?" onChange={(ev) => setConcl((p) => ({ ...p, [e.id]: { ...c, learning: ev.target.value } }))} />
                  <div style={{ display: "flex", gap: 8 }}>
                    {[["valida", "Hipótesis válida", "var(--green)"], ["invalida", "Inválida", "var(--red)"], ["inconcluso", "Inconcluso", "var(--paper-dim)"]].map(([v, l, col]) => (
                      <button key={v} className="btnTiny" style={c.verdict === v ? { borderColor: col, color: col } : {}}
                        onClick={() => setConcl((p) => ({ ...p, [e.id]: { ...c, verdict: v } }))}>{l}</button>
                    ))}
                  </div>
                  <button className="btnP" style={{ justifySelf: "start" }} disabled={!c.result?.trim() || !c.learning?.trim()} onClick={() => conclude(e)}>Cerrar experimento</button>
                </div>
              </div>
            )}
          </div>
        );
      })}

      {closed.length > 0 && (
        <div style={{ marginTop: 30 }}>
          <span className="lbl">Bitácora de conclusiones — tu tabla de Nico</span>
          {closed.map((e) => (
            <div key={e.id} style={{ padding: "12px 0", borderBottom: "1px solid var(--line)" }}>
              <div style={{ display: "flex", gap: 10, alignItems: "baseline" }}>
                <span className="tag" style={{ flexShrink: 0, borderColor: e.verdict === "valida" ? "var(--green)" : e.verdict === "invalida" ? "var(--red)" : "var(--paper-faint)", color: e.verdict === "valida" ? "var(--green)" : e.verdict === "invalida" ? "var(--red)" : "var(--paper-faint)" }}>
                  {e.verdict === "valida" ? "VÁLIDA" : e.verdict === "invalida" ? "INVÁLIDA" : "INCONCLUSO"}
                </span>
                <span style={{ fontWeight: 600 }}>{e.hypothesis}</span>
              </div>
              <div style={{ fontSize: 13, color: "var(--paper-dim)", marginTop: 4 }}>→ {e.result}</div>
              <div style={{ fontSize: 13, color: "var(--paper-faint)", fontStyle: "italic" }}>Aprendizaje: {e.learning}</div>
            </div>
          ))}
        </div>
      )}
    </Section>
  );
}

/* ============================================================
   PROBLEMAS — cadenas de escalación anti "no pasa nada"
   ============================================================ */
function Problemas({ data, update }) {
  const tk = todayKey();
  const [newProb, setNewProb] = useState("");
  const [attempt, setAttempt] = useState({});

  const open = data.problems.filter((p) => p.status === "abierto");
  const solved = data.problems.filter((p) => p.status === "resuelto");

  const add = () => {
    if (!newProb.trim()) return;
    update((d) => ({ ...d, problems: [...d.problems, { id: uid(), statement: newProb.trim(), status: "abierto", created: tk, attempts: [] }] }));
    setNewProb("");
  };

  const addAttempt = (p, outcome) => {
    const a = attempt[p.id];
    if (!a?.trim()) return;
    update((d) => ({
      ...d,
      problems: d.problems.map((x) => x.id === p.id ? {
        ...x,
        attempts: [...x.attempts, { id: uid(), date: tk, text: a.trim(), outcome }],
        status: outcome === "funciono" ? "resuelto" : "abierto",
        solvedAt: outcome === "funciono" ? tk : x.solvedAt,
      } : x),
    }));
    setAttempt((prev) => ({ ...prev, [p.id]: "" }));
  };

  return (
    <Section kicker='El antídoto contra "no pasa nada"' title="Problemas">
      <div className="card" style={{ marginBottom: 22 }}>
        <span className="lbl">Nuevo problema — aquí nada se abandona. Solo se resuelve o se sigue escalando.</span>
        <div style={{ display: "flex", gap: 10 }}>
          <input value={newProb} placeholder='Ej. "No puedo hacer UGC con mi cara"' onChange={(e) => setNewProb(e.target.value)} />
          <button className="btnP" onClick={add}>Abrir</button>
        </div>
        <p style={{ fontSize: 12, color: "var(--paper-faint)", marginTop: 10, fontStyle: "italic" }}>
          No puedo hacer UGC → cambio mi avatar con IA → subo en 10 cuentas → 10 chrome profiles. Las cosas no se acaban en el primer bloqueo; se acaban cuando agotas las opciones — o sea, nunca.
        </p>
      </div>

      {open.length === 0 && <Empty>Sin problemas abiertos. O todo va perfecto, o no estás intentando nada difícil.</Empty>}

      {open.map((p) => (
        <div key={p.id} className="card fadeUp" style={{ marginBottom: 12, borderLeft: "3px solid var(--red)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", flexWrap: "wrap", gap: 8 }}>
            <div style={{ fontWeight: 700, fontSize: 15 }}>{p.statement}</div>
            <span className="mono" style={{ fontSize: 11, color: "var(--paper-faint)" }}>{p.attempts.length} intento{p.attempts.length !== 1 ? "s" : ""}</span>
          </div>

          {/* cadena */}
          {p.attempts.length > 0 && (
            <div style={{ marginTop: 14, paddingLeft: 10, borderLeft: "1px solid var(--line)" }}>
              {p.attempts.map((a, i) => (
                <div key={a.id} style={{ marginBottom: 10, position: "relative" }}>
                  <div style={{ position: "absolute", left: -14, top: 5, width: 7, height: 7, borderRadius: 99, background: a.outcome === "funciono" ? "var(--green)" : "var(--red)" }} />
                  <div style={{ fontSize: 13 }}>
                    <span className="mono" style={{ fontSize: 10, color: "var(--paper-faint)", marginRight: 8 }}>#{i + 1}</span>
                    {a.text}
                    <span className="mono" style={{ fontSize: 10, marginLeft: 8, color: a.outcome === "funciono" ? "var(--green)" : "var(--red)" }}>
                      {a.outcome === "funciono" ? "FUNCIONÓ" : "BLOQUEADO"}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div style={{ marginTop: 14, paddingTop: 14, borderTop: "1px dashed var(--line)" }}>
            <span className="lbl">{p.attempts.length === 0 ? "Primer intento" : `Intento #${p.attempts.length + 1} — el anterior se bloqueó, ¿cuál es la vuelta creativa?`}</span>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <input style={{ flex: "1 1 220px" }} value={attempt[p.id] || ""} placeholder="¿Qué vas a intentar?" onChange={(e) => setAttempt((prev) => ({ ...prev, [p.id]: e.target.value }))} />
              <button className="btnTiny" style={{ borderColor: "var(--green)", color: "var(--green)" }} onClick={() => addAttempt(p, "funciono")}>Funcionó</button>
              <button className="btnTiny" style={{ borderColor: "var(--red)", color: "var(--red)" }} onClick={() => addAttempt(p, "bloqueado")}>Bloqueado → escalar</button>
            </div>
          </div>
        </div>
      ))}

      {solved.length > 0 && (
        <div style={{ marginTop: 30 }}>
          <span className="lbl">Resueltos — evidencia de que el método funciona</span>
          {solved.map((p) => (
            <div key={p.id} style={{ padding: "10px 0", borderBottom: "1px solid var(--line)", display: "flex", gap: 12, alignItems: "baseline" }}>
              <span className="tag" style={{ borderColor: "var(--green)", color: "var(--green)", flexShrink: 0 }}>✓ {p.attempts.length} INT.</span>
              <div style={{ flex: 1 }}>
                <div>{p.statement}</div>
                <div style={{ fontSize: 12, color: "var(--green)", fontStyle: "italic" }}>→ {p.attempts[p.attempts.length - 1]?.text}</div>
              </div>
              <span className="mono" style={{ fontSize: 10, color: "var(--paper-faint)" }}>{fmtDate(p.solvedAt)}</span>
            </div>
          ))}
        </div>
      )}
    </Section>
  );
}
