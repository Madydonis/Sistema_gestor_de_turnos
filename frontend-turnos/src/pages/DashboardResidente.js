import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import { Toast, useMensaje } from '../components/Toast';
import { useUser } from '../hooks/useUser';
import { getTurnosPorResidente, getExamenesResidente, marcarExamenVisto, registrarBienestar, getResidentes } from '../services/api';

const C = {
  dark: '#1e2235', gold: '#C9A227', goldL: '#F8D78E', gray: '#9FA2B4', grayL: '#6B7280', border: '#DFE0EB',
  r1bg: '#E6FAF8', r1t: '#00B69B', r2bg: '#EDE8FD', r2t: '#6226EF', r3bg: '#FDECEB', r3t: '#EF3826',
};

const getBadge = (nivel) =>
  nivel === 3 ? { bg: C.r3bg, text: C.r3t } : nivel === 2 ? { bg: C.r2bg, text: C.r2t } : { bg: C.r1bg, text: C.r1t };

const diasSemana = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const meses = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

const fmtFecha = (f) => {
  const d = new Date(f);
  return `${diasSemana[d.getDay()]}, ${d.getDate()} de ${meses[d.getMonth()]} ${d.getFullYear()}`;
};

const fmtHora = (h) => h ? h.substring(0, 5) : '--:--';

const IconTurno = ({ w = 16 }) => <svg width={w} height={w} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /><circle cx="12" cy="16" r="2" /></svg>;
const IconExam = ({ w = 16 }) => <svg width={w} height={w} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="16" y1="13" x2="8" y2="13" /><line x1="16" y1="17" x2="8" y2="17" /></svg>;

export default function DashboardResidente() {
  const user = useUser();
  const navigate = useNavigate();
  const [turnos, setTurnos] = useState([]);
  const [examenes, setExamenes] = useState([]);
  const [residente, setResidente] = useState(null);
  const [tab, setTab] = useState('turnos');
  const [bwForm, setBwForm] = useState({ horasSueno: '', comidas: '', almuerzo: '', notas: '' });
  const { msg, mostrar, cerrar } = useMensaje();

  useEffect(() => {
    let cancelled = false;
    const cargar = async () => {
      if (!user.id) return;
      try {
        const [t, e, all] = await Promise.all([
          getTurnosPorResidente(user.id),
          getExamenesResidente(user.id),
          getResidentes(),
        ]);
        if (cancelled) return;
        setTurnos(t.data || []);
        setExamenes(e.data || []);
        const yo = (all.data || []).find(r => r.idResidente === user.id);
        setResidente(yo || null);
      } catch (error) {
        if (!cancelled) console.error('Error cargando datos:', error);
      }
    };
    cargar();
    return () => { cancelled = true; };
  }, [user.id]);

  const handleMarcarVisto = async (idExamen) => {
    try {
      await marcarExamenVisto(user.id, idExamen);
      setExamenes(prev => prev.map(e => e.idExamen === idExamen ? { ...e, visto: true } : e));
      mostrar('Examen marcado como visto.', 'success');
    } catch (error) {
      mostrar('Error al marcar examen.', 'error');
    }
  };

  const handleBienestar = async (e) => {
    e.preventDefault();
    try {
      await registrarBienestar({
        idResidente: user.id,
        fecha: new Date().toISOString(),
        horasSueno: Number(bwForm.horasSueno),
        comidas: Number(bwForm.comidas),
        almuerzo: bwForm.almuerzo,
        notas: bwForm.notas,
      });
      if (Number(bwForm.horasSueno) < 6) mostrar('Registro guardado. Alerta por pocas horas de sueño.', 'warning');
      else mostrar('Registro de bienestar guardado.', 'success');
      setBwForm({ horasSueno: '', comidas: '', almuerzo: '', notas: '' });
    } catch (error) {
      mostrar('Error al guardar el registro.', 'error');
    }
  };

  const hoy = new Date(); hoy.setHours(0, 0, 0, 0);
  const proximos = turnos.filter(t => new Date(t.fecha) >= hoy).sort((a, b) => new Date(a.fecha) - new Date(b.fecha)).slice(0, 5);
  const pasados = turnos.filter(t => new Date(t.fecha) < hoy).sort((a, b) => new Date(b.fecha) - new Date(a.fecha)).slice(0, 5);
  const exPendientes = examenes.filter(e => !e.visto);
  const grupoActual = residente?.grupoActual?.nombre || user.grupoActual?.nombre || '';

  const nivelBadge = getBadge(user.nivelResidencia || residente?.nivelResidencia || 1);

  const tabStyle = (t) => ({
    padding: '10px 22px', cursor: 'pointer', fontSize: 14, border: 'none', borderRadius: 6,
    fontFamily: 'Inter, sans-serif', fontWeight: tab === t ? 600 : 400,
    background: tab === t ? C.dark : 'transparent',
    color: tab === t ? '#fff' : C.grayL,
    transition: 'all 0.15s',
  });

  return (
    <Layout>
      <Toast texto={msg.texto} tipo={msg.tipo} onClose={cerrar} />

      <div style={{ display: 'flex', alignItems: 'center', gap: 20, marginBottom: 28, background: '#fff', borderRadius: 16, padding: '24px 28px', border: `1px solid ${C.border}` }}>
        <div onClick={() => navigate('/perfil-residente')}
          style={{ width: 64, height: 64, borderRadius: '50%', background: C.dark, color: C.goldL, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 26, flexShrink: 0, cursor: 'pointer', transition: 'opacity 0.15s' }}
          onMouseEnter={e => e.currentTarget.style.opacity = '0.8'}
          onMouseLeave={e => e.currentTarget.style.opacity = '1'}
          title="Ver perfil">
          {(user.nombre?.[0] || '?').toUpperCase()}
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <h1 style={{ fontSize: 22, fontWeight: 700, color: C.dark, margin: 0 }}>{user.nombre} {user.apellido}</h1>
            <span style={{ padding: '3px 10px', borderRadius: 20, fontSize: 12, fontWeight: 700, background: nivelBadge.bg, color: nivelBadge.text }}>R{user.nivelResidencia || residente?.nivelResidencia || 1}</span>
            {grupoActual && <span style={{ padding: '3px 10px', borderRadius: 20, fontSize: 12, fontWeight: 700, background: '#FEF3C7', color: '#92400E' }}>{grupoActual.replace(/ - .*/, '')}</span>}
          </div>
          <p style={{ fontSize: 13, color: C.grayL, marginTop: 4 }}>
            {user.colegiado || residente?.colegiado ? `Colegiado: ${user.colegiado || residente?.colegiado}` : ''}
            {residente?.correoElectronico ? ` · ${residente.correoElectronico}` : ''}
          </p>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16, marginBottom: 28 }}>
        {[
          { label: 'Próximos turnos', value: proximos.length, color: C.gold, icon: <IconTurno w={20} /> },
          { label: 'Exámenes pendientes', value: exPendientes.length, color: C.r3t, icon: <IconExam w={20} /> },
          { label: 'Total turnos', value: turnos.length, color: C.r1t, icon: <IconTurno w={20} /> },
        ].map(s => (
          <div key={s.label} style={{ background: C.dark, borderRadius: 14, padding: '18px 22px', border: `1px solid ${s.color}22` }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
              <span style={{ color: s.color }}>{s.icon}</span>
              <span style={{ fontSize: 28, fontWeight: 700, color: '#fff' }}>{s.value}</span>
            </div>
            <div style={{ fontSize: 13, color: C.gray }}>{s.label}</div>
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', gap: 8, marginBottom: 24, background: '#E5E7EB', padding: 4, borderRadius: 10, width: 'fit-content' }}>
        {['turnos', 'examenes', 'bienestar'].map(t => (
          <button key={t} style={tabStyle(t)} onClick={() => setTab(t)}>
            {t === 'turnos' ? 'Mis Turnos' : t === 'examenes' ? 'Exámenes' : 'Bienestar'}
          </button>
        ))}
      </div>

      {tab === 'turnos' && (
        <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap' }}>
          <div style={{ flex: '1 1 400px', background: '#fff', borderRadius: 14, padding: 22, border: `1px solid ${C.border}` }}>
            <h3 style={{ fontSize: 15, fontWeight: 700, color: C.dark, marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ color: C.gold }}><IconTurno /></span> Próximos turnos
            </h3>
            {proximos.length === 0 ? (
              <p style={{ color: C.grayL, fontSize: 13, padding: '20px 0', textAlign: 'center' }}>No tienes turnos próximos.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {proximos.map(t => {
                  const badge = getBadge(user.nivelResidencia || 1);
                  return (
                    <div key={t.idTurno} style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '12px 14px', borderRadius: 10, background: '#F9FAFB', border: '1px solid #F3F4F6' }}>
                      <div style={{ textAlign: 'center', minWidth: 44 }}>
                        <div style={{ fontSize: 18, fontWeight: 700, color: C.dark, lineHeight: 1.2 }}>{new Date(t.fecha).getDate()}</div>
                        <div style={{ fontSize: 10, color: C.grayL, textTransform: 'uppercase' }}>{meses[new Date(t.fecha).getMonth()].substring(0, 3)}</div>
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 13, fontWeight: 600, color: C.dark }}>{fmtFecha(t.fecha)}</div>
                        <div style={{ fontSize: 12, color: C.grayL, marginTop: 2 }}>
                          {t.horaInicio && `${fmtHora(t.horaInicio)} - ${fmtHora(t.horaFin)}`}
                          {t.tipo && ` · ${t.tipo === 'FIN_DE_SEMANA' ? 'Fin de semana' : 'Semana'}`}
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                        <span style={{ padding: '2px 8px', borderRadius: 6, fontSize: 10, fontWeight: 700, background: badge.bg, color: badge.text }}>R{user.nivelResidencia || 1}</span>
                        <span style={{ padding: '3px 10px', borderRadius: 12, fontSize: 11, fontWeight: 600, background: t.estado === 'FINALIZADO' ? '#FEE2E2' : '#D1FAE5', color: t.estado === 'FINALIZADO' ? '#DC2626' : '#059669' }}>
                          {t.estado || 'PROGRAMADO'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {pasados.length > 0 && (
            <div style={{ flex: '1 1 300px', background: '#fff', borderRadius: 14, padding: 22, border: `1px solid ${C.border}` }}>
              <h3 style={{ fontSize: 15, fontWeight: 700, color: C.grayL, marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ color: C.gray }}><IconTurno /></span> Últimos turnos
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {pasados.map(t => (
                  <div key={t.idTurno} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 12px', borderRadius: 8, background: '#F9FAFB' }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: C.grayL, minWidth: 30 }}>{new Date(t.fecha).getDate()}/{new Date(t.fecha).getMonth() + 1}</div>
                    <div style={{ flex: 1, fontSize: 12, color: C.grayL }}>
                      {fmtHora(t.horaInicio)} - {fmtHora(t.horaFin)}
                    </div>
                    <span style={{ padding: '2px 8px', borderRadius: 6, fontSize: 10, fontWeight: 700, background: '#FEE2E2', color: '#DC2626' }}>FINALIZADO</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'examenes' && (
        <div style={{ background: '#fff', borderRadius: 14, padding: 22, border: `1px solid ${C.border}` }}>
          <h3 style={{ fontSize: 15, fontWeight: 700, color: C.dark, marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ color: C.r3t }}><IconExam /></span> Mis exámenes
          </h3>
          {examenes.length === 0 ? (
            <p style={{ color: C.grayL, fontSize: 13, padding: '24px 0', textAlign: 'center' }}>No hay examenes registrados.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {examenes.map(e => (
                <div key={e.idExamen} style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '14px 16px', borderRadius: 10, background: '#F9FAFB', border: '1px solid #F3F4F6' }}>
                  <div style={{ width: 36, height: 36, borderRadius: '50%', background: e.visto ? '#D1FAE5' : '#FEF3C7', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <span style={{ fontSize: 16 }}>{e.visto ? '✓' : '!'}</span>
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 14, fontWeight: 600, color: C.dark }}>{e.titulo || 'Examen'}</div>
                    <div style={{ fontSize: 12, color: C.grayL, marginTop: 2 }}>
                      {new Date(e.fecha).toLocaleDateString('es-GT', { day: 'numeric', month: 'long', year: 'numeric' })}
                      {e.descripcion ? ` — ${e.descripcion}` : ''}
                    </div>
                  </div>
                  {e.visto ? (
                    <span style={{ padding: '4px 12px', borderRadius: 20, fontSize: 11, fontWeight: 600, background: '#D1FAE5', color: '#059669' }}>Visto</span>
                  ) : (
                    <button onClick={() => handleMarcarVisto(e.idExamen)}
                      style={{ padding: '6px 16px', background: C.dark, color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontSize: 12, fontWeight: 600, fontFamily: 'Inter, sans-serif', whiteSpace: 'nowrap' }}>
                      Marcar visto
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'bienestar' && (
        <div style={{ maxWidth: 500 }}>
          <div style={{ background: '#fff', borderRadius: 14, padding: 24, border: `1px solid ${C.border}` }}>
            <h3 style={{ fontSize: 15, fontWeight: 700, color: C.dark, marginBottom: 18 }}>Registro de bienestar diario</h3>
            <form onSubmit={handleBienestar} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div>
                <label style={{ fontSize: 12, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 4 }}>¿Cuántas horas aproximadamente dormiste?</label>
                <input type="number" min="0" max="24" step="0.5"
                  style={{ width: '100%', padding: '10px 14px', border: `1px solid ${C.border}`, borderRadius: 8, fontSize: 14, outline: 'none', fontFamily: 'Inter, sans-serif' }}
                  value={bwForm.horasSueno} onChange={e => setBwForm({ ...bwForm, horasSueno: e.target.value })} required placeholder="Ej: 7" />
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 4 }}>
                  ¿Cuántas comidas completas hiciste? <span style={{ color: C.grayL, fontWeight: 400 }}>(0-3)</span>
                </label>
                <input type="number" min="0" max="3" step="1"
                  style={{ width: '100%', padding: '10px 14px', border: `1px solid ${C.border}`, borderRadius: 8, fontSize: 14, outline: 'none', fontFamily: 'Inter, sans-serif' }}
                  value={bwForm.comidas} onChange={e => setBwForm({ ...bwForm, comidas: e.target.value })} required placeholder="Ej: 3" />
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
                      <input type="radio" name="bw-almuerzo" value={opt.value} checked={bwForm.almuerzo === opt.value}
                        onChange={e => setBwForm({ ...bwForm, almuerzo: e.target.value })}
                        style={{ width: 16, height: 16, cursor: 'pointer' }} />
                      {opt.label}
                    </label>
                  ))}
                </div>
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 4 }}>Notas (opcional)</label>
                <textarea
                  style={{ width: '100%', padding: '10px 14px', border: `1px solid ${C.border}`, borderRadius: 8, fontSize: 14, outline: 'none', resize: 'vertical', minHeight: 80, fontFamily: 'Inter, sans-serif' }}
                  value={bwForm.notas} onChange={e => setBwForm({ ...bwForm, notas: e.target.value })} placeholder="Como te sientes hoy?" />
              </div>
              <button type="submit"
                style={{ width: '100%', padding: 12, background: C.dark, color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 700, fontSize: 14, fontFamily: 'Inter, sans-serif' }}>
                Guardar registro
              </button>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
}
