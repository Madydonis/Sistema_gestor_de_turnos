import { useState, useEffect, useCallback, useRef } from 'react';
import Layout from '../components/Layout';
import { Toast, useMensaje } from '../components/Toast';
import { useUser } from '../hooks/useUser';
import { getTurnosPorResidente, getExamenesResidente, guardarPlanEstudio, getPlanEstudio, toggleNotificacionEstudio, getNotificacionEstudio } from '../services/api';

const C = {
  dark: '#1e2235', gold: '#C9A227', gray: '#9FA2B4', grayL: '#6B7280', border: '#DFE0EB',
  r1t: '#00B69B', r2t: '#6226EF', r3t: '#EF3826',
};

const meses = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
const diasSem = ['Dom','Lun','Mar','Mie','Jue','Vie','Sab'];

const fmt = (f) => {
  const d = f instanceof Date ? f : new Date(f);
  return isNaN(d.getTime()) ? '—' : `${d.getDate()} ${meses[d.getMonth()]} ${d.getFullYear()}`;
};

const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;

const TIPO_ESTUDIO = {
  0: { label: 'Dia de examen',      bg: '#FEE2E2', text: '#991B1B' },
  2: { label: 'Estudio exprés',      bg: '#FEF3C7', text: '#92400E' },
  1: { label: 'Estudio breve',       bg: '#D1FAE5', text: '#065F46' },
  6: { label: 'Intensivo pre-examen', bg: '#EDE9FE', text: '#5B21B6' },
  4: { label: 'Estudio libre',        bg: '#DBEAFE', text: '#1E40AF' },
};

const styleTab = (activo) => ({
  padding: '10px 22px', cursor: 'pointer', fontSize: 14, border: 'none', borderRadius: 4,
  fontFamily: 'Inter, sans-serif', background: activo ? C.dark : 'transparent',
  color: activo ? '#fff' : '#6B7280', fontWeight: activo ? 600 : 400,
});

export default function EstudioResidente() {
  const user = useUser();
  const [turnos, setTurnos] = useState([]);
  const [examenes, setExamenes] = useState([]);
  const [examenSel, setExamenSel] = useState('');
  const [calendario, setCalendario] = useState(null);
  const [planGuardado, setPlanGuardado] = useState(false);
  const [notifActiva, setNotifActiva] = useState(false);
  const [cargandoNotif, setCargandoNotif] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [planData, setPlanData] = useState({});
  const [tab, setTab] = useState('generar');
  const [verExamenSel, setVerExamenSel] = useState('');
  const { msg, mostrar, cerrar } = useMensaje();
  const planLoadedRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    const cargar = async () => {
      if (!user.id) return;
      try {
        const [t, e] = await Promise.all([
          getTurnosPorResidente(user.id),
          getExamenesResidente(user.id),
        ]);
        if (!cancelled) { setTurnos(t.data || []); setExamenes(e.data || []); }
      } catch (err) { if (!cancelled) console.error(err); }
    };
    cargar();
    return () => { cancelled = true; };
  }, [user.id]);

  const cargarPlan = useCallback(async () => {
    if (!user.id) return;
    try {
      const [plan, notif] = await Promise.all([
        getPlanEstudio(user.id),
        getNotificacionEstudio(user.id),
      ]);
      if (plan.data?.length > 0) {
        setPlanGuardado(true);
        const grouped = {};
        plan.data.forEach(p => {
          const id = p.idExamen;
          if (!grouped[id]) grouped[id] = { entries: [] };
          grouped[id].entries.push({
            fecha: new Date(p.fecha),
            horas: p.horas,
            tipo: TIPO_ESTUDIO[p.tipoEstudio] || TIPO_ESTUDIO[4],
            esDiaExamen: p.tipoEstudio === 0,
          });
        });
        setPlanData(grouped);
        if (!planLoadedRef.current) {
          planLoadedRef.current = true;
          const ids = Object.keys(grouped).map(Number);
          setVerExamenSel(String(ids[0]));
        }
      }
      setNotifActiva(notif.data?.notificacionActiva || false);
    } catch (e) { console.error(e); }
    setCargandoNotif(false);
  }, [user.id]);

  useEffect(() => { cargarPlan(); }, [cargarPlan]);

  const examenesFuturos = examenes.filter(e => new Date(e.fecha) >= new Date(new Date().setHours(0,0,0,0)) && !planData[e.idExamen]);
  const fechaSet = new Set(turnos.map(t => ymd(new Date(t.fecha))));
  const examenesMap = new Map();
  examenes.forEach(e => {
    const k = ymd(new Date(e.fecha));
    if (!examenesMap.has(k)) examenesMap.set(k, e.titulo || 'Examen');
  });

  const generarCalendario = () => {
    if (!examenSel) { mostrar('Selecciona un examen.', 'error'); return; }
    const examen = examenes.find(e => e.idExamen === Number(examenSel));
    if (!examen) { mostrar('Examen no encontrado.', 'error'); return; }

    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    const fin = new Date(examen.fecha);
    if (fin < hoy) { mostrar('El examen ya pasó.', 'error'); return; }

    const dias = [];
    const d = new Date(hoy);
    while (d <= fin) {
      const hoyStr = ymd(d);
      const tieneTurno = fechaSet.has(hoyStr);
      const esDiaExamen = examenesMap.has(hoyStr);

      let examenProximo = false;
      for (let i = 1; i <= 3; i++) {
        const futuro = new Date(d);
        futuro.setDate(futuro.getDate() + i);
        if (examenesMap.has(ymd(futuro))) { examenProximo = true; break; }
      }

      let horas, tipo;
      if (esDiaExamen) {
        horas = 0;
        tipo = TIPO_ESTUDIO[0];
      } else if (tieneTurno && examenProximo) {
        horas = 2;
        tipo = TIPO_ESTUDIO[2];
      } else if (tieneTurno && !examenProximo) {
        horas = 1;
        tipo = TIPO_ESTUDIO[1];
      } else if (!tieneTurno && examenProximo) {
        horas = 6;
        tipo = TIPO_ESTUDIO[6];
      } else {
        horas = 4;
        tipo = TIPO_ESTUDIO[4];
      }

      dias.push({
        fecha: new Date(d),
        horas,
        tipo,
        tieneTurno,
        esDiaExamen,
        tituloExamen: esDiaExamen ? examenesMap.get(hoyStr) : null,
      });
      d.setDate(d.getDate() + 1);
    }
    setCalendario(dias);
    setPlanGuardado(false);
  };

  const totalHoras = calendario ? calendario.reduce((s, d) => s + d.horas, 0) : 0;

  const aprobarCalendario = async () => {
    if (!calendario || !user.id) return;
    setGuardando(true);
    try {
      const tipoMap = {};
      Object.entries(TIPO_ESTUDIO).forEach(([k, v]) => { tipoMap[v.label] = Number(k); });
      const entries = calendario
        .filter(d => d.horas > 0)
        .map(d => ({ fecha: ymd(d.fecha), horas: d.horas, tipoEstudio: tipoMap[d.tipo.label] ?? 4 }));
      await guardarPlanEstudio({
        idResidente: user.id,
        idExamen: Number(examenSel),
        notificacionActiva: notifActiva,
        entries,
      });
      mostrar('Calendario de estudio aprobado y guardado.', 'success');
      setPlanGuardado(true);
      const res = await getPlanEstudio(user.id);
      if (res.data?.length > 0) {
        const grouped = {};
        res.data.forEach(p => {
          const id = p.idExamen;
          if (!grouped[id]) grouped[id] = { entries: [] };
          grouped[id].entries.push({
            fecha: new Date(p.fecha),
            horas: p.horas,
            tipo: TIPO_ESTUDIO[p.tipoEstudio] || TIPO_ESTUDIO[4],
            esDiaExamen: p.tipoEstudio === 0,
          });
        });
        setPlanData(grouped);
        setVerExamenSel(String(examenSel));
      }
      setCalendario(null);
      setExamenSel('');
      setTab('ver');
    } catch (err) {
      mostrar('Error al guardar el plan.', 'error');
      console.error(err);
    }
    setGuardando(false);
  };

  const toggleNotif = async () => {
    const nueva = !notifActiva;
    setNotifActiva(nueva);
    try { await toggleNotificacionEstudio(user.id, nueva); }
    catch { setNotifActiva(!nueva); }
  };

  const examenesConPlanList = Object.keys(planData).map(idExamen => {
    const numId = Number(idExamen);
    const ex = examenes.find(e => e.idExamen === numId);
    return {
      idExamen: numId,
      titulo: ex?.titulo || 'Examen',
      fechaExamen: ex?.fecha || new Date().toISOString(),
    };
  });

  const renderTabla = (dias) => (
    <div style={{ background: '#fff', borderRadius: 14, border: `1px solid ${C.border}`, overflow: 'hidden' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
        <thead>
          <tr style={{ background: C.dark, color: '#fff' }}>
            <th style={{ padding: '10px 14px', textAlign: 'left', fontWeight: 600, fontSize: 12, width: 140 }}>Fecha</th>
            <th style={{ padding: '10px 14px', textAlign: 'center', fontWeight: 600, fontSize: 12, width: 50 }}>Dia</th>
            <th style={{ padding: '10px 14px', textAlign: 'left', fontWeight: 600, fontSize: 12 }}>Tipo</th>
            <th style={{ padding: '10px 14px', textAlign: 'center', fontWeight: 600, fontSize: 12, width: 60 }}>Horas</th>
          </tr>
        </thead>
        <tbody>
          {dias.map(d => (
            <tr key={ymd(d.fecha)} style={{
              borderBottom: '1px solid #F3F4F6',
              background: d.esDiaExamen ? '#FEF2F2' : 'transparent'
            }}>
              <td style={{ padding: '9px 14px', fontWeight: 600, color: C.dark, whiteSpace: 'nowrap' }}>{fmt(d.fecha)}</td>
              <td style={{ padding: '9px 14px', textAlign: 'center', color: C.grayL, fontSize: 12 }}>{diasSem[d.fecha.getDay()]}</td>
              <td style={{ padding: '9px 14px' }}>
                <span style={{ padding: '3px 10px', borderRadius: 6, fontSize: 11, fontWeight: 600, background: d.tipo.bg, color: d.tipo.text }}>
                  {d.tipo.label}
                </span>
                {d.tituloExamen && <span style={{ marginLeft: 6, fontSize: 11, color: C.grayL }}>({d.tituloExamen})</span>}
              </td>
              <td style={{ padding: '9px 14px', textAlign: 'center', fontWeight: 700, fontSize: 15, color: d.tipo.text }}>{d.horas}h</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <Layout>
      <Toast texto={msg.texto} tipo={msg.tipo} onClose={cerrar} />

      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 22, fontWeight: 700, color: C.dark, margin: 0 }}>Estudio</h1>
        <p style={{ fontSize: 13, color: C.grayL, marginTop: 4 }}>Plan de estudio personalizado</p>
      </div>

      <div style={{ display: 'flex', gap: 8, marginBottom: 24, background: '#e5e7eb', padding: 4, borderRadius: 8, width: 'fit-content' }}>
        {[{ k: 'generar', l: 'Generar plan' }, { k: 'ver', l: 'Ver plan de estudio' }].map(t => (
          <button key={t.k} onClick={() => { setTab(t.k); cerrar(); }} style={styleTab(tab === t.k)}>{t.l}</button>
        ))}
      </div>

      {tab === 'generar' && (
        <>
          {examenesFuturos.length > 0 && (
            <div style={{ background: '#fff', borderRadius: 14, padding: 22, border: `1px solid ${C.border}`, marginBottom: 20, display: 'flex', gap: 16, alignItems: 'flex-end', flexWrap: 'wrap' }}>
              <div>
                <label style={{ fontSize: 12, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 4 }}>Seleccionar examen</label>
                <select value={examenSel} onChange={e => { setExamenSel(e.target.value); setCalendario(null); }}
                  style={{ padding: '8px 12px', border: `1px solid ${C.border}`, borderRadius: 8, fontSize: 13, outline: 'none', minWidth: 260, fontFamily: 'Inter, sans-serif' }}>
                  <option value="">Selecciona un examen</option>
                  {examenesFuturos.map(e => (
                    <option key={e.idExamen} value={e.idExamen}>{e.titulo || 'Examen'} — {fmt(e.fecha)}</option>
                  ))}
                </select>
              </div>
              <button onClick={generarCalendario} disabled={!examenSel}
                style={{ padding: '9px 22px', background: C.dark, color: '#fff', border: 'none', borderRadius: 8, cursor: examenSel ? 'pointer' : 'default', fontWeight: 600, fontSize: 13, opacity: examenSel ? 1 : 0.5, fontFamily: 'Inter, sans-serif' }}>
                Generar
              </button>
            </div>
          )}

          {examenesFuturos.length === 0 && Object.keys(planData).length > 0 && (
            <div style={{ background: '#F0FDF4', borderRadius: 14, padding: 22, border: '1px solid #BBF7D0', marginBottom: 20, fontSize: 13, color: '#15803D' }}>
              Ya tienes un plan de estudio aprobado para todos los exámenes disponibles.
            </div>
          )}

          {examenesFuturos.length === 0 && Object.keys(planData).length === 0 && (
            <div style={{ textAlign: 'center', padding: 40, color: C.grayL, background: '#fff', borderRadius: 14, border: `1px solid ${C.border}` }}>
              No hay exámenes futuros disponibles.
            </div>
          )}

          {calendario && (
            <>
              <div style={{ fontSize: 15, fontWeight: 700, color: C.dark, marginBottom: 12 }}>
                Plan de estudio para <span style={{ color: C.gold }}>{(examenes.find(e => e.idExamen === Number(examenSel))?.titulo) || 'Examen'}</span>
              </div>
              <div style={{ display: 'flex', gap: 12, marginBottom: 16, flexWrap: 'wrap', alignItems: 'center' }}>
                <span style={{ fontSize: 14, fontWeight: 700, color: C.dark }}>
                  Total: <span style={{ color: C.gold }}>{totalHoras}h</span> de estudio · {calendario.length} dias
                </span>
                {!cargandoNotif && (
                  <label style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: C.grayL, cursor: 'pointer' }}>
                    <input type="checkbox" checked={notifActiva} onChange={toggleNotif} style={{ accentColor: C.dark }} />
                    Notificación de estudio
                  </label>
                )}
                <button onClick={aprobarCalendario} disabled={guardando}
                  style={{ padding: '8px 20px', background: C.gold, color: '#fff', border: 'none', borderRadius: 8, cursor: guardando ? 'default' : 'pointer', fontWeight: 600, fontSize: 13, fontFamily: 'Inter, sans-serif' }}>
                  {guardando ? 'Guardando…' : 'Aprobar calendario'}
                </button>
              </div>

              <div style={{ display: 'flex', gap: 14, marginBottom: 16, flexWrap: 'wrap' }}>
                {Object.values(TIPO_ESTUDIO).map(t => (
                  <span key={t.label} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: C.grayL }}>
                    <span style={{ width: 10, height: 10, borderRadius: 2, background: t.bg, border: `1px solid ${t.text}` }} />
                    {t.label}
                  </span>
                ))}
              </div>

              {renderTabla(calendario)}
            </>
          )}
        </>
      )}

      {tab === 'ver' && (
        <>
          {examenesConPlanList.length === 0 && (
            <div style={{ textAlign: 'center', padding: 40, color: C.grayL, background: '#fff', borderRadius: 14, border: `1px solid ${C.border}` }}>
              No tienes planes de estudio aprobados aún. Genera uno desde "Generar plan".
            </div>
          )}

          {examenesConPlanList.length > 0 && (
            <>
              <div style={{ background: '#fff', borderRadius: 14, padding: 22, border: `1px solid ${C.border}`, marginBottom: 20, display: 'flex', gap: 16, alignItems: 'flex-end', flexWrap: 'wrap' }}>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 4 }}>Seleccionar examen</label>
                  <select value={verExamenSel} onChange={e => setVerExamenSel(e.target.value)}
                    style={{ padding: '8px 12px', border: `1px solid ${C.border}`, borderRadius: 8, fontSize: 13, outline: 'none', minWidth: 260, fontFamily: 'Inter, sans-serif' }}>
                    {examenesConPlanList.map(e => (
                      <option key={e.idExamen} value={e.idExamen}>{e.titulo} — {fmt(e.fechaExamen)}</option>
                    ))}
                  </select>
                </div>
              </div>

              {verExamenSel && planData[verExamenSel] && (
                <>
                  <div style={{ fontSize: 15, fontWeight: 700, color: C.dark, marginBottom: 12 }}>
                    Plan de estudio para <span style={{ color: C.gold }}>{(examenes.find(e => e.idExamen === Number(verExamenSel))?.titulo) || 'Examen'}</span>
                  </div>
                  <div style={{ display: 'flex', gap: 12, marginBottom: 16, flexWrap: 'wrap', alignItems: 'center' }}>
                    <span style={{ fontSize: 14, fontWeight: 700, color: C.dark }}>
                      Total: <span style={{ color: C.gold }}>{planData[verExamenSel].entries.reduce((s, d) => s + d.horas, 0)}h</span> de estudio · {planData[verExamenSel].entries.length} dias
                    </span>
                  </div>

                  <div style={{ display: 'flex', gap: 14, marginBottom: 16, flexWrap: 'wrap' }}>
                    {Object.values(TIPO_ESTUDIO).map(t => (
                      <span key={t.label} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: C.grayL }}>
                        <span style={{ width: 10, height: 10, borderRadius: 2, background: t.bg, border: `1px solid ${t.text}` }} />
                        {t.label}
                      </span>
                    ))}
                  </div>

                  {renderTabla(planData[verExamenSel].entries)}
                </>
              )}
            </>
          )}
        </>
      )}
    </Layout>
  );
}
