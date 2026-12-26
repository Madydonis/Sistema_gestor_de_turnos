import { useState, useEffect } from 'react';
import Layout from '../components/Layout';
import { getTurnos, getResidentes, getGruposLigeros, getGrupo } from '../services/api';

const fmtFecha = (f) => new Date(f).toLocaleDateString('es-GT', { day: 'numeric', month: 'short', year: 'numeric' });
const fmtFechaCorta = (f) => new Date(f).toLocaleDateString('es-GT', { day: 'numeric', month: 'short' });

const trato = (nombre, genero) => {
  if (genero === 'F') return 'Dra.';
  if (genero === 'M') return 'Dr.';
  if (!nombre) return 'Dr(a).';
  return nombre.endsWith('a') || nombre.endsWith('á') ? 'Dra.' : 'Dr.';
};

const nivelColor = (n) => n === 1 ? { bg: '#E6FAF8', text: '#00B69B' } :
                              n === 2 ? { bg: '#EDE8FD', text: '#6226EF' } :
                                        { bg: '#FDECEB', text: '#EF3826' };

const extraerNumeroGrupo = (grupo, idGrupo) => {
  if (grupo && grupo.nombre) {
    const match = grupo.nombre.match(/Grupo (\d+)/i);
    if (match) return match[1];
  }
  if (idGrupo !== undefined && idGrupo !== null) {
    const idNum = parseInt(idGrupo, 10);
    if (idNum > 40) {
      if (idNum >= 45 && idNum <= 47) return '4';
      if (idNum >= 41 && idNum <= 44) return '4';
      return idNum.toString()[0];
    }
    return idNum.toString();
  }
  return '?';
};

const IconPersonas = ({ color = '#fff' }) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
    <circle cx="9" cy="7" r="4" fill={color} opacity="0.9"/>
    <circle cx="17" cy="7" r="3" fill={color} opacity="0.5"/>
    <path d="M1 20c0-3.3 3.6-6 8-6s8 2.7 8 6" fill={color} opacity="0.9"/>
    <path d="M19 14c2.2.6 4 2.4 4 6" stroke={color} strokeWidth="1.5" strokeLinecap="round" fill="none" opacity="0.5"/>
  </svg>
);

const IconCalendario = ({ size = 16, color = '#6b7280' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <rect x="3" y="4" width="18" height="17" rx="2" stroke={color} strokeWidth="2" fill="none"/>
    <path d="M16 2v4M8 2v4M3 10h18" stroke={color} strokeWidth="2" strokeLinecap="round"/>
  </svg>
);

export default function Inicio() {
  const [turnos, setTurnos] = useState([]);
  const [residentes, setResidentes] = useState([]);
  const [grupos, setGrupos] = useState([]);
  const [alertas, setAlertas] = useState([]);
  const [modalDetalle, setModalDetalle] = useState(null);
  const [jefeIds, setJefeIds] = useState(new Set());

  useEffect(() => {
    if (!modalDetalle?.idGrupo) { setJefeIds(new Set()); return; }
    const cargarJefe = async () => {
      try {
        const { data } = await getGrupo(modalDetalle.idGrupo);
        const ids = new Set(
          (data?.grupoResidentes || []).filter(gr => gr.esJefe).map(gr => gr.idResidente)
        );
        setJefeIds(ids);
      } catch { setJefeIds(new Set()); }
    };
    cargarJefe();
  }, [modalDetalle?.idGrupo]);

  useEffect(() => {
    const cargar = async () => {
      let todosLosTurnos = [];
      let todosLosResidentes = [];
      const as = [];
      const hoy = new Date();

      try {
        const r = await getResidentes();
        todosLosResidentes = r.data || [];
        setResidentes(todosLosResidentes);
        const fuera = todosLosResidentes.filter(res =>
          (res.estado || '').toString().trim().toUpperCase() === 'ROTACION_EXTERNA'
        );
        if (fuera.length > 0) as.push(`${fuera.length} residente(s) no disponible(s): ${fuera.map(x => x.nombre).join(', ')}.`);
      } catch (e) {
        console.error('Error cargando residentes:', e);
      }
      try {
        const rg = (await getGruposLigeros()).data || [];
        setGrupos(rg);
        const minMiembros = {};
        let maxCicloConMiembros = 0;
        rg.forEach(gr => {
          const numGrupo = extraerNumeroGrupo({ nombre: gr.nombre }, gr.idGrupo);
          const key = `C${gr.idCiclo}-G${numGrupo}`;
          const miembros = gr.miembrosActivos ?? 0;
          const activos = (gr.grupoResidentes || []).filter(r => r.activo);
          const tieneJefe = activos.some(r => r.esJefe);
          if (miembros > 0 && gr.idCiclo > maxCicloConMiembros) maxCicloConMiembros = gr.idCiclo;
          if (minMiembros[key] === undefined) {
            minMiembros[key] = { miembros, numGrupo, idCiclo: gr.idCiclo, fechaInicio: gr.fechaInicio, fechaFin: gr.fechaFin, tieneJefe };
          } else {
            if (miembros < minMiembros[key].miembros) minMiembros[key].miembros = miembros;
            if (!tieneJefe) minMiembros[key].tieneJefe = false;
            if (new Date(gr.fechaInicio) < new Date(minMiembros[key].fechaInicio)) minMiembros[key].fechaInicio = gr.fechaInicio;
            if (new Date(gr.fechaFin) > new Date(minMiembros[key].fechaFin)) minMiembros[key].fechaFin = gr.fechaFin;
          }
        });
        const cicloObjetivo = maxCicloConMiembros > 0 ? maxCicloConMiembros : null;
        Object.values(minMiembros).forEach(info => {
          if (cicloObjetivo && info.idCiclo !== cicloObjetivo) return;
          const fechas = `${fmtFechaCorta(info.fechaInicio)} - ${fmtFechaCorta(info.fechaFin)}`;
          if (info.miembros === 0)
            as.push({ text: `Grupo ${info.numGrupo}`, detail: ` sin miembros (${fechas}).`, type: 'warning' });
          else if (info.miembros < 4)
            as.push({ text: `Grupo ${info.numGrupo}`, detail: ` solo ${info.miembros}/4 miembros (${fechas}).`, type: 'warning' });
          if (info.miembros > 0 && !info.tieneJefe)
            as.push({ text: `Grupo ${info.numGrupo}`, detail: ` sin jefe designado.`, type: 'error' });
        });
      } catch (e) {
        console.error('Error cargando grupos:', e.response?.data || e.message);
      }

      try {
        const t = await getTurnos();
        todosLosTurnos = t.data || [];
        setTurnos(todosLosTurnos);
        
        console.log('=== DEPURACIÓN TURNOS ===');
        console.log('Todos los turnos:', todosLosTurnos);
        
        const manana = new Date(hoy);
        manana.setDate(hoy.getDate() + 1);
        if (!todosLosTurnos.some(t => new Date(t.fecha).toDateString() === manana.toDateString()))
          as.push({ text: 'No hay turno asignado para mañana.', type: 'warning' });
        
      } catch (e) {
        console.error('Error cargando turnos:', e);
      }

      const enVacaciones = todosLosResidentes.filter(r =>
        (r.estado || '').toString().trim().toUpperCase() === 'VACACIONES'
      );
      if (enVacaciones.length > 0) {
        const nombres = enVacaciones.map(r => `${r.nombre} ${r.apellido}`).join(', ');
        as.push({ text: `Residente(s) de vacaciones: ${nombres}`, type: 'info' });
      }

      console.log('Alertas generadas:', as);
      setAlertas(as);
    };
    cargar();
  }, []);

  const hoy = new Date();
  const activos = residentes.filter(r => r.estado?.toString().trim().toUpperCase() === 'ACTIVO').length;
  const turnoHoy = turnos.find(t => new Date(t.fecha).toDateString() === hoy.toDateString());
  const enTurnoHoy = turnoHoy?.asignaciones?.length || (turnoHoy ? 4 : 0);
  const enDescanso = residentes.filter(r => {
    const est = r.estado?.toString().trim().toUpperCase();
    return est === 'VACACIONES' || est === 'RECESO';
  }).length;

  const proximas = turnos
    .filter(t => new Date(t.fecha) > hoy)
    .sort((a, b) => new Date(a.fecha) - new Date(b.fecha))
    .slice(0, 5);

  console.log('Próximas guardias:', proximas.map(t => ({
    fecha: t.fecha,
    grupo: t.grupo,
    idGrupo: t.idGrupo,
    numeroMostrado: extraerNumeroGrupo(t.grupo, t.idGrupo)
  })));

  const AvatarCircle = ({ i }) => (
    <div style={{
      width: 36, height: 36, borderRadius: '50%', background: '#e5e7eb', border: '2px solid #fff',
      display: 'flex', alignItems: 'center', justifyContent: 'center', marginLeft: i > 0 ? -10 : 0,
    }}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="8" r="4" fill="#9ca3af"/>
        <path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" fill="#9ca3af"/>
      </svg>
    </div>
  );

  return (
    <Layout>
      <h2 style={{ fontSize: 22, fontWeight: 700, marginBottom: 20 }}>Inicio</h2>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 300px', gap: 20, alignItems: 'start' }}>
        <div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 16, marginBottom: 20 }}>
            <div style={{ background: '#1e2235', borderRadius: 14, padding: '20px 22px', color: '#fff', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minHeight: 150 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
                <div style={{ width: 34, height: 34, borderRadius: '50%', background: 'rgba(255,255,255,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><IconPersonas color="#fff" /></div>
                <span style={{ fontSize: 13, fontWeight: 500, lineHeight: 1.4 }}>Médicos internos<br />activos</span>
              </div>
              <div style={{ fontSize: 48, fontWeight: 800, lineHeight: 1 }}>{activos}</div>
            </div>
            <div style={{ background: '#fff', borderRadius: 14, padding: '20px 22px', boxShadow: '0 1px 4px rgba(0,0,0,0.06)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minHeight: 150 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
                <div style={{ width: 34, height: 34, borderRadius: '50%', background: '#f3f4f6', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><IconPersonas color="#9ca3af" /></div>
                <span style={{ fontSize: 13, fontWeight: 500, color: '#374151', lineHeight: 1.4 }}>Médicos internos<br />en turno</span>
              </div>
              <div style={{ fontSize: 48, fontWeight: 800, color: '#111827', lineHeight: 1 }}>{String(enTurnoHoy).padStart(2, '0')}</div>
            </div>
            <div style={{ background: '#fff', borderRadius: 14, padding: '20px 22px', boxShadow: '0 1px 4px rgba(0,0,0,0.06)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minHeight: 150 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
                <div style={{ width: 34, height: 34, borderRadius: '50%', background: '#f3f4f6', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><IconPersonas color="#9ca3af" /></div>
                <span style={{ fontSize: 13, fontWeight: 500, color: '#374151', lineHeight: 1.4 }}>Médicos internos<br />en descanso</span>
              </div>
              <div style={{ fontSize: 48, fontWeight: 800, color: '#111827', lineHeight: 1 }}>{String(enDescanso).padStart(2, '0')}</div>
            </div>
          </div>

          <div style={{ background: '#f0f4ff', borderRadius: 14, padding: '20px 22px', border: '1px solid #e0e7ff' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14, fontSize: 14, color: '#374151', fontWeight: 600 }}>
              <IconCalendario size={16} color="#374151" />
              <span>Turno de hoy —</span>
              <strong>{fmtFecha(hoy)}</strong>
            </div>

            {turnoHoy ? (
              <div style={{ background: '#fff', borderRadius: 10, padding: '16px 18px' }}>
                <div style={{ fontSize: 17, fontWeight: 700, marginBottom: 14 }}>
                  {`Grupo ${extraerNumeroGrupo(turnoHoy.grupo, turnoHoy.idGrupo)}`}
                  <span style={{ fontSize: 13, fontWeight: 400, color: '#6b7280', marginLeft: 10 }}>
                    {turnoHoy.tipo === 'FIN_DE_SEMANA' ? '07:00 — 07:00 (24h)' : '15:00 — 07:00 (16h)'}
                  </span>
                </div>
                <div style={{ display: 'flex', marginBottom: 14 }}>
                  {Array.from({ length: Math.min(turnoHoy.asignaciones?.length || 4, 4) }).map((_, i) => (
                    <AvatarCircle key={i} i={i} />
                  ))}
                </div>
                <div style={{ fontSize: 14, color: '#374151', marginBottom: 4 }}>{turnoHoy.asignaciones?.length || 4} médicos en turno</div>
                <div style={{ fontSize: 14, color: '#6b7280', marginBottom: 2 }}>Asignación: <span style={{ color: '#374151' }}>{turnoHoy.generadoAutomatico ? 'Automática' : 'Manual'}</span></div>
                <div style={{ fontSize: 14, color: '#6b7280', marginBottom: 16 }}>Estado: <span style={{ color: '#16a34a', fontWeight: 600 }}>{(turnoHoy.estado === 'PROGRAMADO' ? 'Activo' : (turnoHoy.estado || '')).replace(/_/g, ' ')}</span></div>
                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button onClick={() => setModalDetalle(turnoHoy)}
                    style={{ padding: '9px 20px', background: '#c9a227', color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontSize: 13, fontFamily: 'Inter, sans-serif' }}>
                    Ver detalles
                  </button>
                </div>
              </div>
            ) : (
              <div style={{ background: '#fff', borderRadius: 10, padding: '28px 18px', textAlign: 'center', color: '#9ca3af', fontSize: 14 }}>
                No hay turno asignado para hoy.
              </div>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ background: '#fff', borderRadius: 14, padding: '18px 20px', boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}>
            <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 12 }}>Alertas</div>
            <div style={{ maxHeight: 220, overflowY: 'auto' }}>
              {alertas.length === 0 ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#16a34a' }}><span>✓</span><span>Sin alertas activas.</span></div>
              ) : alertas.map((a, i) => {
                const esObj = typeof a === 'object';
                const texto = esObj ? a.text : a;
                const detail = esObj ? a.detail : '';
                const esInfo = esObj && a.type === 'info';
                const esError = esObj && a.type === 'error';
                const bgColor = esError ? '#FEF2F2' : esInfo ? '#EFF6FF' : '#FEF3C7';
                const txtColor = esError ? '#DC2626' : esInfo ? '#1E40AF' : '#92400E';
                return (
                  <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 8, padding: '8px 10px', borderRadius: 8, marginBottom: i < alertas.length - 1 ? 8 : 0, fontSize: 13, lineHeight: 1.4, background: bgColor, color: txtColor }}>
                    {esError ? <span style={{ fontSize: 14, flexShrink: 0, color: '#DC2626' }}>✕</span> : (!esInfo && <span style={{ fontSize: 14, flexShrink: 0, color: '#92400E' }}>⚠</span>)}
                    <span><strong>{texto}</strong>{detail}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div style={{ background: '#fff', borderRadius: 14, padding: '18px 20px', boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}>
            <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 12 }}>Próximas guardias</div>
            {proximas.length === 0 ? (
              <p style={{ fontSize: 13, color: '#9ca3af' }}>No hay guardias programadas.</p>
            ) : proximas.map((t) => (
              <div key={t.idTurno} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '9px 0', borderBottom: '1px solid #f3f4f6', fontSize: 13 }}>
                <div>
                  <span style={{ fontWeight: 600, color: '#111827' }}>{`Grupo ${extraerNumeroGrupo(t.grupo, t.idGrupo)}`}</span>
                  <span style={{ color: '#9ca3af', marginLeft: 6 }}>{fmtFechaCorta(t.fecha)}</span>
                </div>
                <span style={{ background: t.tipo === 'FIN_DE_SEMANA' ? '#dbeafe' : '#dcfce7', color: t.tipo === 'FIN_DE_SEMANA' ? '#1d4ed8' : '#15803d', padding: '2px 8px', borderRadius: 10, fontSize: 11, fontWeight: 600 }}>
                  {t.tipo === 'FIN_DE_SEMANA' ? '24h' : '16h'}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {modalDetalle && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 999 }}
          onClick={() => setModalDetalle(null)}>
          <div style={{ background: '#fff', borderRadius: 16, padding: 28, minWidth: 460, maxWidth: 540, boxShadow: '0 8px 32px rgba(0,0,0,0.15)' }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 }}>
              <div>
                <h3 style={{ fontSize: 20, fontWeight: 700, margin:0 }}>
                  {`Grupo ${extraerNumeroGrupo(modalDetalle.grupo, modalDetalle.idGrupo)}`}
                </h3>
                <p style={{ fontSize: 14, color: '#6b7280', margin: '4px 0 0' }}>
                  {fmtFecha(modalDetalle.fecha)} · {modalDetalle.tipo === 'FIN_DE_SEMANA' ? 'Fin de semana (24h)' : 'Entre semana (16h)'}
                </p>
              </div>
              <button onClick={() => setModalDetalle(null)} style={{ background: 'none', border: 'none', fontSize: 24, cursor: 'pointer', color: '#6b7280', padding:0, lineHeight:1 }}>×</button>
            </div>
            {modalDetalle.asignaciones?.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {[...modalDetalle.asignaciones]
                  .sort((a, b) => {
                    const aJ = jefeIds.has(a.idResidente);
                    const bJ = jefeIds.has(b.idResidente);
                    if (aJ !== bJ) return aJ ? -1 : 1;
                    return (b.residente?.nivelResidencia || 1) - (a.residente?.nivelResidencia || 1);
                  })
                  .map((a, idx) => {
                    const nc = nivelColor(a.residente?.nivelResidencia || 1);
                    const esJefe = jefeIds.has(a.idResidente);
                    return (
                      <div key={idx} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', background: '#f9fafb', borderRadius: 10 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                          <span style={{ background:nc.bg, color:nc.text, padding:'4px 12px', borderRadius:8, fontSize:14, fontWeight:700 }}>
                            R{a.residente?.nivelResidencia || '?'}
                          </span>
                          <div>
                            <span style={{ fontWeight: esJefe ? 700 : 500, fontSize:15 }}>
                              {trato(a.residente?.nombre, a.residente?.genero)} {a.residente?.nombre} {a.residente?.apellido}
                              {esJefe && (
                                <span style={{ fontSize: 11, background: '#FFFBEB', color: '#92400E', padding: '2px 8px', borderRadius: 6, marginLeft: 8, fontWeight: 700 }}>★ Jefe</span>
                              )}
                            </span>
                            <div style={{ fontSize: 13, color: '#6b7280', marginTop: 2 }}>{a.servicio?.nombre || 'Sin servicio'}</div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
              </div>
            ) : (
              <p style={{ fontSize: 14, color: '#9ca3af', textAlign: 'center', padding: 20 }}>Sin asignaciones de servicio aún.</p>
            )}
          </div>
        </div>
      )}
    </Layout>
  );
}