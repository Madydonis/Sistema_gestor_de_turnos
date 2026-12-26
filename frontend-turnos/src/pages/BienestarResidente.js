import { useState, useEffect, useMemo } from 'react';
import Layout from '../components/Layout';
import { Toast, useMensaje } from '../components/Toast';
import { useUser } from '../hooks/useUser';
import { getBienestar, registrarBienestar, getTurnosPorResidente } from '../services/api';

const C = {
  dark: '#1e2235', gold: '#C9A227', goldL: '#F8D78E', gray: '#9FA2B4',
  grayL: '#6B7280', border: '#DFE0EB', success: '#059669', danger: '#DC2626',
  warning: '#D97706', r1t: '#00B69B', r2t: '#6226EF', r3t: '#EF3826',
  bg: '#F5F6FA',
};

const meses = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];

export default function BienestarResidente() {
  const user = useUser();
  const [registros, setRegistros] = useState([]);
  const [turnos, setTurnos] = useState([]);
  const [form, setForm] = useState({ horasSueno: '', comidas: '', almuerzo: '', notas: '' });
  const [postTurno, setPostTurno] = useState(null);
  const [forzarRegistro, setForzarRegistro] = useState(false);
  const [cargando, setCargando] = useState(true);
  const { msg, mostrar, cerrar } = useMensaje();

  useEffect(() => {
    let cancelled = false;
    const cargar = async () => {
      if (!user.id || cancelled) return;
      try {
        const [r, t] = await Promise.all([
          getBienestar(user.id),
          getTurnosPorResidente(user.id),
        ]);
        if (cancelled) return;
        const dataR = r.data || [];
        const dataT = t.data || [];
        setRegistros(dataR);
        setTurnos(dataT);
        const hoy = new Date(); hoy.setHours(0, 0, 0, 0);
        const turnoHoy = dataT.find(turno => {
          const fd = new Date(turno.fecha); fd.setHours(0, 0, 0, 0);
          return fd <= hoy && !localStorage.getItem(`pt-${turno.idTurno}`) &&
            (turno.estado === 'FINALIZADO' || turno.estado === 'EN_CURSO');
        });
        if (turnoHoy) setPostTurno(turnoHoy);
      } catch (e) { if (!cancelled) console.error('Error cargando bienestar:', e); }
      if (!cancelled) setCargando(false);
    };
    cargar();
    return () => { cancelled = true; };
  }, [user.id]);

  const ahora = new Date();
  const mesActual = ahora.getMonth();
  const anioActual = ahora.getFullYear();

  const hace30 = new Date(); hace30.setDate(hace30.getDate() - 29); hace30.setHours(0, 0, 0, 0);
  const registrosMes = registros.filter(r => {
    const rf = new Date(r.fecha); rf.setHours(0, 0, 0, 0);
    return rf >= hace30 && rf <= new Date(new Date().setHours(0, 0, 0, 0));
  });

  const totalReg = registrosMes.length;
  const promSueno = totalReg > 0 ? (registrosMes.reduce((s, r) => s + r.horasSueno, 0) / totalReg).toFixed(1) : '--';
  const diasBajo6 = registrosMes.filter(r => r.horasSueno < 6).length;
  const almuerzoStats = (() => {
    const turnoSet = new Set(turnos.map(t => { const d = new Date(t.fecha); d.setHours(0,0,0,0); return d.getTime(); }));
    const almuerzoRegs = registrosMes.filter(r => {
      const rf = new Date(r.fecha); rf.setHours(0,0,0,0);
      return turnoSet.has(rf.getTime());
    });
    const total = almuerzoRegs.length;
    if (total === 0) return { pctTiempo: 0, pctTarde: 0, pctNo: 0, countTiempo: 0, countTarde: 0, countNo: 0 };
    const cTiempo = almuerzoRegs.filter(r => r.almuerzo === 'a_tiempo').length;
    const cTarde = almuerzoRegs.filter(r => r.almuerzo === 'tarde').length;
    const cNo = almuerzoRegs.filter(r => r.almuerzo === 'no').length;
    return {
      pctTiempo: Math.round((cTiempo / total) * 100),
      pctTarde: Math.round((cTarde / total) * 100),
      pctNo: Math.round((cNo / total) * 100),
      countTiempo: cTiempo, countTarde: cTarde, countNo: cNo,
    };
  })();

  const nomMes = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'][mesActual];

  const hoy = new Date(); hoy.setHours(0, 0, 0, 0);
  const hoyTs = hoy.getTime();
  const esHoyTurno = turnos.some(t => { const d = new Date(t.fecha); d.setHours(0,0,0,0); return d.getTime() === hoyTs; });
  const esHoyPostTurno = turnos.some(t => { const d = new Date(t.fecha); d.setHours(0,0,0,0); return d.getTime() === hoyTs - 86400000; });
  const tipoDia = esHoyTurno ? 'turno' : esHoyPostTurno ? 'posturno' : null;
  const fechaStr = `${hoy.getDate()}/${hoy.getMonth()+1}/${hoy.getFullYear()}`;

  const registrosHoy = registros.filter(r => {
    const rf = new Date(r.fecha); rf.setHours(0, 0, 0, 0);
    return rf.getTime() === hoyTs;
  });
  const puedeRegistrar = (esHoyTurno || esHoyPostTurno) && registrosHoy.length === 0;

  const alerta3dias = (() => {
    const turnoRegs = registros.filter(r => turnos.some(t => {
      const td = new Date(t.fecha); td.setHours(0,0,0,0);
      const rd = new Date(r.fecha); rd.setHours(0,0,0,0);
      return rd.getTime() === td.getTime();
    })).sort((a, b) => new Date(b.fecha) - new Date(a.fecha));
    return turnoRegs.length >= 3 && turnoRegs.slice(0, 3).every(r => r.horasSueno < 6);
  })();

  const alertaTurnosConsecutivos = (() => {
    const ordenados = [...turnos].filter(t => new Date(t.fecha) <= new Date())
      .sort((a, b) => new Date(a.fecha) - new Date(b.fecha));
    let consec = 1, maxConsec = 1;
    for (let i = 1; i < ordenados.length; i++) {
      const diff = (new Date(ordenados[i].fecha) - new Date(ordenados[i - 1].fecha)) / 86400000;
      if (diff <= 2) { consec++; maxConsec = Math.max(maxConsec, consec); }
      else consec = 1;
    }
    return maxConsec >= 3;
  })();

  const fechasTurno = useMemo(() => new Set(turnos.map(t => {
    const d = new Date(t.fecha); d.setHours(0, 0, 0, 0);
    return d.getTime();
  })), [turnos]);

  const ultimos30 = useMemo(() => {
    const dias = [];
    for (let i = 29; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i); d.setHours(0, 0, 0, 0);
      const r = registros.find(r => {
        const rf = new Date(r.fecha); rf.setHours(0, 0, 0, 0);
        return rf.getTime() === d.getTime();
      });
      dias.push({ fecha: d, registro: r, esTurno: fechasTurno.has(d.getTime()), label: `${d.getDate()}/${meses[d.getMonth()]}` });
    }
    return dias;
  }, [registros, fechasTurno]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.almuerzo) { mostrar('Selecciona una opción de almuerzo.', 'error'); return; }
    try {
      await registrarBienestar({
        idResidente: user.id,
        fecha: new Date().toISOString(),
        horasSueno: Number(form.horasSueno),
        comidas: Number(form.comidas),
        almuerzo: form.almuerzo,
        notas: form.notas,
      });
      if (Number(form.horasSueno) < 6) mostrar('Registro guardado. Alerta por pocas horas de sueño.', 'warning');
      else mostrar('Registro guardado.', 'success');
      setForm({ horasSueno: '', comidas: '', almuerzo: '', notas: '' });
      const { data } = await getBienestar(user.id);
      setRegistros(data || []);
    } catch { mostrar('Error al guardar.', 'error'); }
  };

  const handlePostTurno = (resp) => {
    localStorage.setItem(`pt-${postTurno.idTurno}`, resp);
    setPostTurno(null);
    mostrar('Gracias por tu respuesta. ¡Descansa bien!', 'success');
  };

  if (cargando) return <Layout><p style={{ padding: 40, color: C.grayL }}>Cargando...</p></Layout>;

  return (
    <Layout>
      <Toast texto={msg.texto} tipo={msg.tipo} onClose={cerrar} />

      <div style={{ marginBottom: 24 }}>
        <h2 style={{ fontSize: 22, fontWeight: 700, color: C.dark, margin: 0 }}>Bienestar y Autocuidado</h2>
        <p style={{ fontSize: 12, color: C.grayL, marginTop: 6, fontStyle: 'italic', maxWidth: 600 }}>
          Los datos son auto-reportados y sirven para que identifiques patrones, no como diagnóstico médico.
          La constancia ayuda a ver tendencias.
        </p>
      </div>

      {(alerta3dias || alertaTurnosConsecutivos) && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 20 }}>
          {alerta3dias && (
            <div style={{ background: '#FEF3C7', border: '1px solid #F59E0B', borderRadius: 10, padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ fontSize: 18 }}>⚠</span>
              <span style={{ fontSize: 13, color: '#92400E' }}>En tus últimos turnos no has descansado lo suficiente, tu rendimiento puede verse afectado.</span>
            </div>
          )}
          {alertaTurnosConsecutivos && (
            <div style={{ background: '#EDE8FD', border: '1px solid #6226EF', borderRadius: 10, padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ fontSize: 18 }}>ℹ</span>
              <span style={{ fontSize: 13, color: '#4C1D95' }}>Llevas 3 turnos seguidos. Pide ayuda si es necesario.</span>
            </div>
          )}
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 24 }}>
        <div style={{ background: '#fff', borderRadius: 14, padding: 22, border: `1px solid ${C.border}` }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
            <h3 style={{ fontSize: 15, fontWeight: 700, color: C.dark, margin: 0 }}>Registro rápido</h3>
            {!puedeRegistrar && !forzarRegistro && (
              <button onClick={() => setForzarRegistro(true)}
                style={{ fontSize: 11, background: 'none', border: `1px solid ${C.border}`, borderRadius: 6, padding: '4px 10px', cursor: 'pointer', color: C.grayL, fontFamily: 'Inter, sans-serif' }}>
                Activar registro
              </button>
            )}
            {forzarRegistro && (
              <button onClick={() => setForzarRegistro(false)}
                style={{ fontSize: 11, background: 'none', border: `1px solid ${C.border}`, borderRadius: 6, padding: '4px 10px', cursor: 'pointer', color: C.grayL, fontFamily: 'Inter, sans-serif' }}>
                Desactivar
              </button>
            )}
          </div>
          <div style={{ fontSize: 13, color: C.dark, fontWeight: 600, marginBottom: 10 }}>
            {puedeRegistrar || forzarRegistro ? `Registrando para: ${fechaStr}${puedeRegistrar ? ` (${tipoDia === 'turno' ? 'día de turno' : 'posturno'})` : ''}` : `Hoy ${fechaStr} no aplica para registro`}
          </div>
          {registrosHoy.length > 0 && (
            <p style={{ fontSize: 12, color: C.success, marginBottom: 12, fontWeight: 600 }}>
              Ya registraste hoy ({new Date(registrosHoy[0].fecha).toLocaleTimeString('es-GT', { hour: '2-digit', minute: '2-digit' })})
            </p>
          )}
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14, opacity: puedeRegistrar || forzarRegistro ? 1 : 0.4, pointerEvents: puedeRegistrar || forzarRegistro ? 'auto' : 'none' }}>
            <div>
              <label style={{ fontSize: 12, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 4 }}>
                ¿Cuántas horas aproximadamente dormiste? <span style={{ color: C.grayL, fontWeight: 400 }}>(0-12)</span>
              </label>
              <input type="number" min="0" max="12" step="0.5"
                style={{ width: '100%', padding: '10px 14px', border: `1px solid ${C.border}`, borderRadius: 8, fontSize: 14, outline: 'none', fontFamily: 'Inter, sans-serif', boxSizing: 'border-box' }}
                value={form.horasSueno} onChange={e => setForm({ ...form, horasSueno: e.target.value })} placeholder="Ej: 7" required />
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 4 }}>
                ¿Cuántas comidas completas hiciste? <span style={{ color: C.grayL, fontWeight: 400 }}>(0-3)</span>
              </label>
              <input type="number" min="0" max="3" step="1"
                style={{ width: '100%', padding: '10px 14px', border: `1px solid ${C.border}`, borderRadius: 8, fontSize: 14, outline: 'none', fontFamily: 'Inter, sans-serif', boxSizing: 'border-box' }}
                value={form.comidas} onChange={e => setForm({ ...form, comidas: e.target.value })} placeholder="Ej: 3" required />
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 6 }}>Almuerzo</label>
              <div style={{ display: 'flex', gap: 12 }}>
                {[
                  { value: 'a_tiempo', label: 'A tiempo (12pm)' },
                  { value: 'tarde', label: 'Tarde' },
                  { value: 'no', label: 'No almorcé' },
                ].map(opt => (
                  <label key={opt.value} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: '#374151', cursor: 'pointer' }}>
                    <input type="radio" name="almuerzo" value={opt.value} checked={form.almuerzo === opt.value} required={opt.value === 'a_tiempo'}
                      onChange={e => setForm({ ...form, almuerzo: e.target.value })}
                      style={{ width: 16, height: 16, cursor: 'pointer' }} />
                    {opt.label}
                  </label>
                ))}
              </div>
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 4 }}>
                Nota rápida <span style={{ color: C.grayL, fontWeight: 400 }}>(opcional)</span>
              </label>
              <input
                style={{ width: '100%', padding: '10px 14px', border: `1px solid ${C.border}`, borderRadius: 8, fontSize: 14, outline: 'none', fontFamily: 'Inter, sans-serif', boxSizing: 'border-box' }}
                value={form.notas} onChange={e => setForm({ ...form, notas: e.target.value })} placeholder="¿Cómo te sientes?" />
            </div>
            <button type="submit"
              style={{ width: '100%', padding: 12, background: C.dark, color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 700, fontSize: 14, fontFamily: 'Inter, sans-serif' }}>
              Guardar registro
            </button>
          </form>
        </div>

        <div style={{ background: '#fff', borderRadius: 14, padding: 22, border: `1px solid ${C.border}` }}>
          <h3 style={{ fontSize: 15, fontWeight: 700, color: C.dark, marginBottom: 16 }}>Resumen — últimos 30 días</h3>
          {totalReg === 0 ? (
            <p style={{ color: C.grayL, fontSize: 13, padding: '20px 0', textAlign: 'center' }}>
              Aún no tienes registros. ¡Empieza hoy!
            </p>
          ) : (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, marginBottom: 20 }}>
                {[
                  { label: 'Registros realizados', value: totalReg, color: C.gold },
                  { label: 'Prom. sueño (todos)', value: `${promSueno}h`, color: C.r1t },
                  { label: 'Días sueño bajo (todos)', value: diasBajo6, color: C.r3t },
                ].map(s => (
                  <div key={s.label} style={{ background: C.bg, borderRadius: 10, padding: '14px 16px', textAlign: 'center' }}>
                    <div style={{ fontSize: 24, fontWeight: 700, color: s.color }}>{s.value}</div>
                    <div style={{ fontSize: 11, color: C.grayL, marginTop: 2 }}>{s.label}</div>
                  </div>
                ))}
              </div>

              {registrosHoy.length > 0 && (
                <div style={{ background: '#F0FDF4', borderRadius: 10, padding: '12px 16px', marginBottom: 20 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: '#166534', marginBottom: 6 }}>Hoy</div>
                  <div style={{ display: 'flex', gap: 20, fontSize: 13, color: '#374151' }}>
                    <span>Sueño: <strong>{registrosHoy[0].horasSueno}h</strong></span>
                    <span>Comidas: <strong>{registrosHoy[0].comidas}</strong></span>
                    <span>Almuerzo: <strong>{{
                      'a_tiempo': 'A tiempo', 'tarde': 'Tarde', 'no': 'No almorzó'
                    }[registrosHoy[0].almuerzo] || registrosHoy[0].almuerzo}</strong></span>
                  </div>
                </div>
              )}

              <div style={{ borderTop: `1px solid ${C.border}`, paddingTop: 16 }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: C.dark, marginBottom: 12 }}>Alimentación — días de turno</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 32 }}>
                  <svg width="120" height="120" viewBox="0 0 100 100">
                    {(() => { const R = 36, CIRC = 2 * Math.PI * R;
                      const sTiempo = CIRC * almuerzoStats.pctTiempo / 100;
                      const sTarde = CIRC * almuerzoStats.pctTarde / 100;
                      const sNo = CIRC * almuerzoStats.pctNo / 100;
                      return <>
                        <circle cx="50" cy="50" r={R} fill="none" stroke="#E5E7EB" strokeWidth="12" />
                        {almuerzoStats.pctTiempo > 0 && (
                          <circle cx="50" cy="50" r={R} fill="none" stroke="#059669" strokeWidth="12"
                            strokeDasharray={`${sTiempo} ${CIRC - sTiempo}`}
                            strokeDashoffset="0"
                            transform="rotate(-90, 50, 50)" />
                        )}
                        {almuerzoStats.pctTarde > 0 && (
                          <circle cx="50" cy="50" r={R} fill="none" stroke="#F59E0B" strokeWidth="12"
                            strokeDasharray={`${sTarde} ${CIRC - sTarde}`}
                            strokeDashoffset={`${CIRC - sTiempo}`}
                            transform="rotate(-90, 50, 50)" />
                        )}
                        <circle cx="50" cy="50" r={R} fill="none" stroke={almuerzoStats.pctNo > 0 ? '#DC2626' : '#E5E7EB'} strokeWidth="12"
                          strokeDasharray={`${sNo} ${CIRC - sNo}`}
                          strokeDashoffset={`${CIRC - (sTiempo + sTarde)}`}
                          transform="rotate(-90, 50, 50)" />
                      </>;
                    })()}
                  </svg>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                      <div style={{ width: 10, height: 10, borderRadius: '50%', background: '#059669' }} />
                      <span style={{ fontSize: 13, color: '#374151' }}>A tiempo: <strong>{almuerzoStats.countTiempo} días</strong></span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                      <div style={{ width: 10, height: 10, borderRadius: '50%', background: '#F59E0B' }} />
                      <span style={{ fontSize: 13, color: '#374151' }}>Tarde: <strong>{almuerzoStats.countTarde} días</strong></span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <div style={{ width: 10, height: 10, borderRadius: '50%', background: '#DC2626' }} />
                      <span style={{ fontSize: 13, color: '#374151' }}>No almorzó: <strong>{almuerzoStats.countNo} días</strong></span>
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>



      <div style={{ background: '#fff', borderRadius: 14, padding: 22, border: `1px solid ${C.border}`, marginBottom: 16 }}>
        <h3 style={{ fontSize: 15, fontWeight: 700, color: C.dark, marginBottom: 4 }}>Horas de sueño</h3>
        <p style={{ fontSize: 11, color: C.grayL, marginBottom: 16 }}>Línea roja = mínimo recomendado (6h)</p>

        <div style={{ display: 'flex', gap: 4 }}>
          <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', paddingBottom: 18, fontSize: 9, color: C.grayL, minWidth: 20, textAlign: 'right', paddingRight: 4 }}>
            <span>12h</span>
            <span>9h</span>
            <span style={{ color: '#EF4444', fontWeight: 600 }}>6h</span>
            <span>3h</span>
            <span style={{ visibility: 'hidden' }}>0</span>
          </div>
          <div style={{ position: 'relative', height: 160, flex: 1, display: 'flex', gap: 3, padding: '0 2px' }}>
            <div style={{ position: 'absolute', left: 0, right: 0, bottom: '50%', height: 1, background: '#EF4444', zIndex: 1 }} />
            {ultimos30.map((d, i) => {
              const tieneReg = d.registro;
              const h = tieneReg ? d.registro.horasSueno : 0;
              const color = !tieneReg ? '#E5E7EB' : h < 6 ? '#FCA5A5' : '#6EE7B7';
              return (
                <div key={i} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', position: 'relative' }}>
                  {tieneReg && <span style={{ fontSize: 9, color: C.dark, fontWeight: 600, marginBottom: 2 }}>{h}h</span>}
                  <div style={{ width: '100%', height: tieneReg ? `${(h / 12) * 100}%` : 4, background: color, borderRadius: '4px 4px 0 0', transition: 'height 0.2s', opacity: tieneReg ? 1 : 0.3 }}
                    title={`${d.label}: ${tieneReg ? h + 'h' : 'Sin registro'}`} />
                  <span style={{ fontSize: 9, color: C.grayL, marginTop: 3, whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: 4, background: d.esTurno ? '#FEF3C7' : 'transparent', padding: d.esTurno ? '1px 4px' : '1px 0', borderRadius: 4 }}>
                    {d.label}
                    {d.esTurno && <span style={{ width: 8, height: 8, borderRadius: '50%', background: C.gold, display: 'inline-block', border: '1px solid #B8860B' }} />}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div style={{ display: 'flex', gap: 16, marginTop: 12, fontSize: 11, color: C.grayL, flexWrap: 'wrap' }}>
          <span>Promedio 30 días: <strong style={{ color: C.dark }}>{promSueno}h</strong></span>
          <span>Días con sueño insuficiente: <strong style={{ color: C.r3t }}>{diasBajo6}</strong></span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><span style={{ width: 6, height: 6, borderRadius: '50%', background: C.gold, display: 'inline-block' }} /> Día de turno</span>
        </div>
      </div>

      <div style={{ background: '#fff', borderRadius: 14, padding: 22, border: `1px solid ${C.border}`, marginBottom: 24 }}>
        <h3 style={{ fontSize: 15, fontWeight: 700, color: C.dark, marginBottom: 12 }}>Resumen de carga</h3>
        {turnos.length === 0 ? (
          <p style={{ color: C.grayL, fontSize: 13 }}>No hay turnos registrados.</p>
        ) : (() => {
          const hoy = new Date();
          const mesActual = turnos.filter(t => {
            const tf = new Date(t.fecha);
            return tf.getMonth() === hoy.getMonth() && tf.getFullYear() === hoy.getFullYear();
          });
          const ordenados = [...turnos].filter(t => new Date(t.fecha) <= hoy)
            .sort((a, b) => new Date(a.fecha) - new Date(b.fecha));
          let descansos = 0;
          for (let i = 1; i < ordenados.length; i++) {
            const diff = (new Date(ordenados[i].fecha) - new Date(ordenados[i - 1].fecha)) / 86400000;
            if (diff > 1) descansos++;
          }
          const promDias = ordenados.length > 1
            ? Math.round((new Date(ordenados[ordenados.length - 1].fecha) - new Date(ordenados[0].fecha)) / 86400000 / (ordenados.length - 1))
            : '--';
          return (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div style={{ background: C.bg, borderRadius: 10, padding: '14px 16px', textAlign: 'center' }}>
                <div style={{ fontSize: 22, fontWeight: 700, color: C.r2t }}>{mesActual.length}</div>
                <div style={{ fontSize: 11, color: C.grayL }}>Turnos este mes</div>
              </div>
              <div style={{ background: C.bg, borderRadius: 10, padding: '14px 16px', textAlign: 'center' }}>
                <div style={{ fontSize: 22, fontWeight: 700, color: C.r1t }}>{promDias}</div>
                <div style={{ fontSize: 11, color: C.grayL }}>Días entre turnos</div>
              </div>
            </div>
          );
        })()}
      </div>

      {postTurno && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 999 }}
          onClick={() => setPostTurno(null)}>
          <div style={{ background: '#fff', borderRadius: 16, padding: 28, maxWidth: 440, width: '90%', boxShadow: '0 8px 32px rgba(0,0,0,0.2)' }}
            onClick={e => e.stopPropagation()}>
            <h3 style={{ fontSize: 16, fontWeight: 700, color: C.dark, marginBottom: 8 }}>Turno finalizado</h3>
            <div style={{ fontSize: 12, color: C.grayL, marginBottom: 4 }}>{new Date(postTurno.fecha).toLocaleDateString('es-GT', { day: 'numeric', month: 'long', year: 'numeric' })}</div>
            <p style={{ fontSize: 13, color: C.grayL, marginBottom: 16, lineHeight: 1.5 }}>
              ¿Cómo estuvo tu turno?
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {[
                { key: 'bien', label: 'Bien, fue un turno tranquilo', color: C.success },
                { key: 'normal', label: 'Normal, sin novedades', color: C.warning },
                { key: 'pesado', label: 'Pesado, pero pude manejarlo', color: C.r3t },
                { key: 'agotado', label: 'Muy pesado, estoy agotado', color: C.grayL },
              ].map(opt => (
                <button key={opt.key} onClick={() => handlePostTurno(opt.key)}
                  style={{ padding: '10px 16px', border: `1px solid ${opt.color}33`, background: `${opt.color}11`, borderRadius: 10, cursor: 'pointer', fontSize: 13, fontWeight: 600, color: opt.color, fontFamily: 'Inter, sans-serif', textAlign: 'left' }}>
                  {opt.label}
                </button>
              ))}
            </div>
            <div style={{ textAlign: 'center', marginTop: 16, fontSize: 14, fontWeight: 700, color: C.dark }}>Ya terminó este turno, recuerda descansar</div>
            <button onClick={() => setPostTurno(null)}
              style={{ marginTop: 12, padding: '8px 16px', background: 'transparent', border: 'none', cursor: 'pointer', fontSize: 12, color: C.grayL, fontFamily: 'Inter, sans-serif', width: '100%' }}>
              Cerrar
            </button>
          </div>
        </div>
      )}
    </Layout>
  );
}
