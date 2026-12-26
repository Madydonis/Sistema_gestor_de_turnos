import { useState, useEffect } from 'react';
import Layout from '../components/Layout';
import { Toast, useMensaje } from '../components/Toast';
import { useUser } from '../hooks/useUser';
import {
  getCalendario, getExamenes, getExamenesResidente, crearExamen,
  eliminarExamen, getClases, crearClase, eliminarClase,
  getPlanEstudio,
} from '../services/api';

const MESES = ['Enero','Febrero','Marzo','Abril','Mayo','Junio',
               'Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
const DIAS  = ['Dom','Lun','Mar','Mié','Jue','Vie','Sáb'];

const BASE_COL = [
  { bg: '#dbeafe', text: '#1d4ed8' },
  { bg: '#dcfce7', text: '#15803d' },
  { bg: '#fef3c7', text: '#92400e' },
  { bg: '#f3e8ff', text: '#7e22ce' },
];

const getColorGrupo = (nombreGrupo) => {
  if (!nombreGrupo) return { bg: '#f3f4f6', text: '#374151' };
  const m = nombreGrupo.match(/(\d)/);
  if (m) return BASE_COL[(parseInt(m[1]) - 1) % 4] || BASE_COL[0];
  return { bg: '#f3f4f6', text: '#374151' };
};

const limpiarNombre = (nombre) => {
  if (!nombre) return 'Sin grupo';
  return nombre.replace(/ - .*/i, '').trim();
};

export default function Calendario() {
  const user = useUser();
  const esCoord = user.rol === 'COORDINADOR';
  const hoy  = new Date();
  const [anio, setAnio]     = useState(hoy.getFullYear());
  const [mes,  setMes]      = useState(hoy.getMonth() + 1);
  const [turnosMap, setTurnosMap] = useState({});
  const [examenes, setExamenes]   = useState([]);
  const [clases, setClases]   = useState([]);
  const [planEstudio, setPlanEstudio] = useState([]);
  const [popover,  setPopover]    = useState(null);
  const { msg, mostrar, cerrar } = useMensaje();
  const [fabOpen, setFabOpen] = useState(false);
  const [fabModal, setFabModal] = useState(null);
  const [nuevoExamen, setNuevoExamen] = useState({ fecha: '', descripcion: '', titulo: '' });
  const [nuevaClase, setNuevaClase] = useState({
    nombre: '', descripcion: '', fecha: '', fechaFin: '', recurrencia: 'NONE',
    horaInicio: '', horaFin: '', todoElDia: true
  });
  const [detalle, setDetalle] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteMotivo, setDeleteMotivo] = useState('');

  const cargarExamenes = async () => {
    try {
      const { data: ex } = esCoord ? await getExamenes() : await getExamenesResidente(user.id);
      setExamenes(Array.isArray(ex) ? ex : []);
    } catch (e) { console.error('Error cargando exámenes:', e); }
  };

  const cargarClases = async () => {
    try {
      const { data: cl } = await getClases();
      setClases(Array.isArray(cl) ? cl : []);
    } catch (e) { console.error('Error cargando clases:', e); }
  };

  useEffect(() => {
    const cargar = async () => {
      try {
        const { data } = await getCalendario(anio, mes);
        const plano = {};
        if (Array.isArray(data)) {
          data.forEach(item => {
            if (item.turnos && Array.isArray(item.turnos)) {
              const turnos = esCoord ? item.turnos
                : item.turnos.filter(t => t.asignaciones?.some(a => a.idResidente === user.id));
              if (turnos.length === 0) return;
              turnos.forEach(t => {
                const dia = new Date(t.fecha || item.fecha).getDate();
                if (!plano[dia]) plano[dia] = [];
                plano[dia].push({ ...t, fecha: t.fecha || item.fecha });
              });
            } else {
              if (!esCoord && !item.asignaciones?.some(a => a.idResidente === user.id)) return;
              const dia = new Date(item.fecha).getDate();
              if (!plano[dia]) plano[dia] = [];
              plano[dia].push(item);
            }
          });
        }
        setTurnosMap(plano);
      } catch (e) {
        console.error('Error cargando calendario:', e);
      }
    };
    cargar();
  }, [anio, mes]);

  useEffect(() => {
    cargarExamenes();
    cargarClases();
    if (!esCoord && user.id) {
      getPlanEstudio(user.id).then(({ data }) => setPlanEstudio(Array.isArray(data) ? data : [])).catch(() => {});
    }
  }, [anio, mes]);

  const diasEnMes  = new Date(anio, mes, 0).getDate();
  const primerDia  = new Date(anio, mes - 1, 1).getDay();

  const turnosDia  = (dia) => turnosMap[dia] || [];
  const examsDia   = (dia) => examenes.filter(e => {
    const f = new Date(e.fecha);
    return f.getFullYear() === anio && f.getMonth() + 1 === mes && f.getDate() === dia;
  });
  const clasesDia  = (dia) => {
    const fecha = new Date(anio, mes - 1, dia);
    fecha.setHours(0, 0, 0, 0);
    return clases.filter(c => {
      if (!c.activa) return false;
      const inicio = c.fecha ? new Date(c.fecha) : null;
      if (!inicio) return false;
      inicio.setHours(0, 0, 0, 0);
      if (fecha < inicio) return false;
      const rec = c.recurrencia || 'NONE';
      if (rec !== 'NONE' && c.fechaFin) {
        const fin = new Date(c.fechaFin);
        fin.setHours(0, 0, 0, 0);
        if (fecha > fin) return false;
      }
      if (rec === 'NONE') return fecha.getTime() === inicio.getTime();
      if (rec === 'DAILY') return true;
      if (rec === 'BUSINESS_DAYS') { const d = fecha.getDay(); return d >= 1 && d <= 5; }
      if (rec === 'WEEKLY') return diffDias(inicio, fecha) % 7 === 0;
      if (rec === 'BIWEEKLY') return diffDias(inicio, fecha) % 14 === 0;
      if (rec === 'MONTHLY') return fecha.getDate() === inicio.getDate();
      return false;
    });
  };
  const diffDias = (a, b) => Math.round((b - a) / (1000 * 60 * 60 * 24));
  const examenesPorId = {};
  examenes.forEach(e => { examenesPorId[e.idExamen] = e.titulo || 'Examen'; });

  const navMes = (dir) => {
    let nm = mes + dir, ny = anio;
    if (nm > 12) { nm = 1; ny++; }
    if (nm < 1)  { nm = 12; ny--; }
    setMes(nm); setAnio(ny);
  };

  return (
    <Layout>
      <Toast texto={msg.texto} tipo={msg.tipo} onClose={cerrar} />
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:24 }}>
        <h2 style={{ fontSize:22, fontWeight:700 }}>Calendario de Turnos</h2>
        <div style={{ display:'flex', alignItems:'center', gap:12 }}>
          <button onClick={() => navMes(-1)}
            style={{ background:'none', border:'1px solid #e5e7eb', borderRadius:8,
                     padding:'6px 14px', cursor:'pointer', fontWeight:700, fontSize:16 }}>‹</button>
          <span style={{ fontSize:16, fontWeight:700, minWidth:160, textAlign:'center' }}>
            {MESES[mes-1]} {anio}
          </span>
          <button onClick={() => navMes(1)}
            style={{ background:'none', border:'1px solid #e5e7eb', borderRadius:8,
                     padding:'6px 14px', cursor:'pointer', fontWeight:700, fontSize:16 }}>›</button>
        </div>
      </div>

      <div style={{ position:'relative', background:'#fff', borderRadius:12, boxShadow:'0 1px 4px rgba(0,0,0,0.06)', overflow:'hidden' }}>
        <div style={{ display:'grid', gridTemplateColumns:'repeat(7, 1fr)', background:'#f9fafb' }}>
          {DIAS.map((d, idx) => (
            <div key={idx} style={{ padding:'10px 0', textAlign:'center', fontSize:13,
                                    fontWeight:700, color:'#6b7280', borderBottom:'1px solid #e5e7eb' }}>
              {d}
            </div>
          ))}
        </div>

        <div style={{ display:'grid', gridTemplateColumns:'repeat(7, 1fr)' }}>
          {Array.from({ length: primerDia }).map((_, i) => (
            <div key={`v${i}`} style={{ minHeight:100, borderRight:'1px solid #f3f4f6',
                                         borderBottom:'1px solid #f3f4f6', background:'#fafafa' }} />
          ))}

          {Array.from({ length: diasEnMes }, (_, i) => i + 1).map(dia => {
            const tsDia  = turnosDia(dia);
            const exDia  = examsDia(dia);
            const clDia  = clasesDia(dia);
            const esHoy  = dia === hoy.getDate() &&
                           mes === hoy.getMonth() + 1 &&
                           anio === hoy.getFullYear();

            return (
              <div key={dia}
                style={{ minHeight:110, padding:'8px 10px',
                         borderRight:'1px solid #f3f4f6', borderBottom:'1px solid #f3f4f6',
                         background: esHoy ? '#fffbeb' : '#fff',
                         cursor: tsDia.length > 0 ? 'pointer' : 'default' }}
                onClick={() => tsDia.length > 0 && setPopover({ dia, turnos: tsDia })}>

                <div style={{ fontSize:13, fontWeight: esHoy ? 700 : 400,
                               color: esHoy ? '#c9a227' : '#374151', marginBottom:6 }}>
                  {dia}
                </div>

                {tsDia.map((t, idx) => {
                  const nombre = limpiarNombre(t.grupo?.nombre);
                  const color  = getColorGrupo(t.grupo?.nombre);
                  return (
                    <div key={`t-${t.idTurno}-${idx}`}
                      style={{ background:color.bg, color:color.text,
                               fontSize:11, fontWeight:700, padding:'4px 8px',
                               borderRadius:6, marginBottom:4, whiteSpace:'nowrap',
                               overflow:'hidden', textOverflow:'ellipsis' }}>
                      {nombre}
                    </div>
                  );
                })}

                {exDia.map(e => (
                  <div key={`ex-${e.idExamen}`}
                    onClick={(ev) => { ev.stopPropagation(); setDetalle({ tipo: 'examen', item: e }); }}
                    style={{ background:'#fee2e2', color:'#dc2626', fontSize:10,
                             padding:'2px 6px', borderRadius:6, marginBottom:2, fontWeight:600, cursor: esCoord ? 'pointer' : 'default' }}>
                    {e.titulo || 'Examen'}
                  </div>
                ))}

                {planEstudio.filter(p => {
                  const pf = new Date(p.fecha);
                  return pf.getFullYear() === anio && pf.getMonth() + 1 === mes && pf.getDate() === dia;
                }).map(p => (
                  <div key={`pl-${p.idPlanEstudio}`}
                    style={{ background:'#F3F4F6', color:'#6B7280', fontSize:10,
                             padding:'2px 6px', borderRadius:6, marginBottom:2, fontWeight:600, lineHeight:1.3 }}>
                    <div>Estudio - {p.horas}h</div>
                    <div style={{ fontSize:8, fontWeight:400, opacity:0.7 }}>{examenesPorId[p.idExamen] || ''}</div>
                  </div>
                ))}

                {clDia.map(c => (
                  <div key={`cl-${c.idClase}-${dia}`}
                    onClick={(ev) => { ev.stopPropagation(); setDetalle({ tipo: 'clase', item: c }); }}
                    style={{ background:'#E6FAF8', color:'#00B69B', fontSize:10,
                             padding:'2px 6px', borderRadius:6, marginBottom:2, fontWeight:600, cursor: esCoord ? 'pointer' : 'default', lineHeight:1.3 }}>
                    {c.nombre || 'Clase'}
                    {!c.todoElDia && c.horaInicio && <span style={{ fontWeight:400, opacity:0.7 }}> {c.horaInicio}</span>}
                  </div>
                ))}
              </div>
            );
          })}
        </div>

          <div style={{ display: 'flex', gap: 14, marginTop: 0, padding: '8px 16px', fontSize: 10, color: '#9FA2B4', flexWrap: 'wrap', borderTop: '1px solid #f3f4f6' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <div style={{ width: 9, height: 9, borderRadius: 2, background: '#fee2e2' }} />
              Examen
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <div style={{ width: 9, height: 9, borderRadius: 2, background: '#E6FAF8' }} />
              Clase
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <div style={{ width: 9, height: 9, borderRadius: 2, background: '#F3F4F6' }} />
              Estudio
            </div>
          </div>

      </div>

        {esCoord && (
          <>
            {fabOpen && (
              <div style={{ position: 'fixed', bottom: 72, right: 36, background: '#fff', borderRadius: 12, boxShadow: '0 4px 20px rgba(0,0,0,0.15)', padding: 6, zIndex: 999, minWidth: 160, border: '1px solid #DFE0EB' }}>
                <button onClick={() => { setFabModal('examen'); setFabOpen(false); setNuevoExamen({ fecha: '', descripcion: '', titulo: '' }); }}
                  style={{ display: 'block', width: '100%', padding: '10px 16px', border: 'none', background: 'transparent', textAlign: 'left', cursor: 'pointer', fontSize: 14, fontWeight: 600, color: '#374151', borderRadius: 6, fontFamily: 'Inter, sans-serif' }}
                  onMouseEnter={e => e.currentTarget.style.background = '#F3F4F6'}
                  onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                  Agregar examen
                </button>
                <button onClick={() => { setFabModal('clase'); setFabOpen(false); setNuevaClase({ nombre: '', descripcion: '', fecha: '', fechaFin: '', recurrencia: 'NONE', horaInicio: '', horaFin: '', todoElDia: true }); }}
                  style={{ display: 'block', width: '100%', padding: '10px 16px', border: 'none', background: 'transparent', textAlign: 'left', cursor: 'pointer', fontSize: 14, fontWeight: 600, color: '#374151', borderRadius: 6, fontFamily: 'Inter, sans-serif' }}
                  onMouseEnter={e => e.currentTarget.style.background = '#F3F4F6'}
                  onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                  Agregar clase
                </button>
              </div>
            )}
            <button onClick={() => setFabOpen(o => !o)}
              style={{ position: 'fixed', bottom: 16, right: 36, width: 36, height: 36, borderRadius: '50%', background: '#2563EB', color: '#fff', border: 'none', cursor: 'pointer', fontSize: 18, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 8px rgba(37,99,235,0.3)', zIndex: 999, transition: 'transform 0.15s', transform: fabOpen ? 'rotate(45deg)' : 'rotate(0deg)' }}>
              +
            </button>
          </>
        )}

      {popover && (
        <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.4)',
                      display:'flex', alignItems:'center', justifyContent:'center', zIndex:999 }}
          onClick={() => setPopover(null)}>
          <div style={{ background:'#fff', borderRadius:16, padding:'24px 32px', minWidth:480,
                         maxWidth:600, maxHeight:'85vh', overflowY:'auto',
                         boxShadow:'0 8px 32px rgba(0,0,0,0.15)' }}
            onClick={e => e.stopPropagation()}>

            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:20 }}>
              <h3 style={{ fontSize:18, fontWeight:700 }}>
                {MESES[mes-1]} {popover.dia}, {anio}
              </h3>
              <button onClick={() => setPopover(null)}
                style={{ background:'none', border:'none', fontSize:22, cursor:'pointer', color:'#6b7280' }}>
                ×
              </button>
            </div>

            {popover.turnos.map((t, idx) => {
              const nombre = limpiarNombre(t.grupo?.nombre);
              const color  = getColorGrupo(t.grupo?.nombre);
              return (
                <div key={`pop-${t.idTurno}-${idx}`}
                  style={{ padding:'14px 0' }}>

                  <div style={{ display:'flex', justifyContent:'space-between',
                                alignItems:'center', marginBottom:12 }}>
                    <span style={{ background:color.bg, color:color.text,
                                   padding:'5px 16px', borderRadius:20, fontSize:15, fontWeight:700 }}>
                      {nombre}
                    </span>
                    <span style={{ fontSize:13, color:'#6b7280', display:'flex', alignItems:'center', gap:10 }}>
                      <span style={{
                        color: t.estado === 'FINALIZADO' ? '#6B7280' : t.estado === 'EN_CURSO' ? '#C2410C' : '#15803D',
                        fontSize:12, fontWeight:600
                      }}>
                        {t.estado?.replace(/_/g, ' ')}
                      </span>
                      {t.tipo === 'FIN_DE_SEMANA' ? '07:00–07:00 · 24h' : '15:00–07:00 · 16h'}
                    </span>
                  </div>

                  {(t.asignaciones?.length ?? 0) > 0 ? (
                    t.asignaciones
                      .sort((a, b) => {
                        if (a.residente?.esJefe !== b.residente?.esJefe) return a.residente?.esJefe ? -1 : 1;
                        return (b.residente?.nivelResidencia || 0) - (a.residente?.nivelResidencia || 0);
                      })
                      .map((a, idx2) => {
                      const esYo = a.idResidente === user.id;
                      const estiloNormal = esCoord || esYo;
                      const svc = a.idServicio && a.idServicio > 0
                        ? (a.servicio?.nombre || `Servicio ${a.idServicio}`)
                        : 'Sin asignar';
                      const nc = a.residente?.nivelResidencia === 1
                        ? { bg:'#E6FAF8', text:'#00B69B' }
                        : a.residente?.nivelResidencia === 2
                          ? { bg:'#EDE8FD', text:'#6226EF' }
                          : { bg:'#FDECEB', text:'#EF3826' };
                      return (
                        <div key={`a-${a.idResidente}-${idx2}`}
                          style={{ display:'flex', justifyContent:'space-between',
                                   alignItems:'center', fontSize: estiloNormal ? 14 : 13,
                                   padding:'7px 0', opacity: estiloNormal ? 1 : 0.65 }}>
                          <div style={{ display:'flex', alignItems:'center', gap:10, minWidth:0 }}>
                            <span style={{ ...nc, padding:'2px 8px', borderRadius:8,
                                           fontSize: estiloNormal ? 12 : 11, fontWeight:700 }}>
                              R{a.residente?.nivelResidencia}
                            </span>
                            <span style={{ whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis', fontWeight: a.residente?.esJefe ? 700 : (estiloNormal ? 400 : 600), color: estiloNormal ? '#252733' : '#6b7280' }}>{a.residente?.nombre} {a.residente?.apellido}</span>
                            {a.residente?.esJefe && <span style={{ fontSize: estiloNormal ? 14 : 12, color:'#C9A227', marginLeft:4 }}>★</span>}
                          </div>
                          <span style={{ color: '#9CA3AF',
                                         fontSize: estiloNormal ? 13 : 12, whiteSpace:'nowrap', marginLeft:16, fontWeight: estiloNormal ? 500 : 400 }}>
                            {svc}
                          </span>
                        </div>
                      );
                    })
                  ) : (
                    <p style={{ fontSize:13, color:'#9ca3af', margin:'6px 0 0 16px' }}>Sin asignaciones registradas.</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {detalle && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 999 }} onClick={() => setDetalle(null)}>
          <div style={{ background: '#fff', borderRadius: 16, padding: 28, width: 420, boxShadow: '0 8px 32px rgba(0,0,0,0.3)', color: '#252733' }} onClick={e => e.stopPropagation()}>
            {detalle.tipo === 'examen' ? (
              <>
                <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 8 }}>{detalle.item.titulo}</h3>
                <p style={{ fontSize: 13, color: '#6B7280', marginBottom: 4 }}>{new Date(detalle.item.fecha).toLocaleDateString('es-GT', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
                {detalle.item.descripcion && <p style={{ fontSize: 13, color: '#374151', marginBottom: 12 }}>{detalle.item.descripcion}</p>}
                <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
                  {esCoord && (
                    <button onClick={() => setDeleteTarget({ tipo: 'examen', id: detalle.item.idExamen })}
                      style={{ padding: '8px 20px', background: '#DC2626', color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontSize: 13, fontFamily: 'Inter, sans-serif' }}>Eliminar examen</button>
                  )}
                  <button onClick={() => setDetalle(null)} style={{ padding: '8px 20px', background: 'transparent', border: '1px solid #DFE0EB', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontSize: 13, color: '#6B7280', fontFamily: 'Inter, sans-serif' }}>Cerrar</button>
                </div>
              </>
            ) : (
              <>
                <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 8 }}>{detalle.item.nombre}</h3>
                <p style={{ fontSize: 13, color: '#6B7280', marginBottom: 4 }}>
                  {detalle.item.fecha ? new Date(detalle.item.fecha).toLocaleDateString('es-GT', { day: 'numeric', month: 'long', year: 'numeric' }) : ''}
                  {detalle.item.fechaFin && ` — ${new Date(detalle.item.fechaFin).toLocaleDateString('es-GT', { day: 'numeric', month: 'long', year: 'numeric' })}`}
                </p>
                {!detalle.item.todoElDia && detalle.item.horaInicio && (
                  <p style={{ fontSize: 13, color: '#374151', fontWeight: 600, marginBottom: 4 }}>
                    {detalle.item.horaInicio} – {detalle.item.horaFin || '—'}
                  </p>
                )}
                <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
                  <span style={{ fontSize: 10, color: '#6B7280', background: '#F3F4F6', padding: '2px 8px', borderRadius: 4, fontWeight: 600, textTransform: 'capitalize', display: 'inline-block' }}>
                    {{
                      NONE: 'No se repite',
                      DAILY: 'Todos los días',
                      WEEKLY: 'Cada semana',
                      BIWEEKLY: 'Cada 2 semanas',
                      MONTHLY: 'Cada mes',
                      BUSINESS_DAYS: 'Días hábiles',
                    }[detalle.item.recurrencia] || 'No se repite'}
                  </span>
                </div>
                {detalle.item.descripcion && <p style={{ fontSize: 13, color: '#374151', marginBottom: 12 }}>{detalle.item.descripcion}</p>}
                <div style={{ display: 'flex', gap: 10 }}>
                  {esCoord && (
                    <button onClick={() => setDeleteTarget({ tipo: 'clase', id: detalle.item.idClase })}
                      style={{ padding: '8px 20px', background: '#DC2626', color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontSize: 13, fontFamily: 'Inter, sans-serif' }}>Eliminar clase</button>
                  )}
                  <button onClick={() => setDetalle(null)} style={{ padding: '8px 20px', background: 'transparent', border: '1px solid #DFE0EB', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontSize: 13, color: '#6B7280', fontFamily: 'Inter, sans-serif' }}>Cerrar</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {deleteTarget && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }} onClick={() => { setDeleteTarget(null); setDeleteMotivo(''); }}>
          <div style={{ background: '#fff', borderRadius: 16, padding: 28, width: 420, boxShadow: '0 8px 32px rgba(0,0,0,0.3)', color: '#252733' }} onClick={e => e.stopPropagation()}>
            <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 12 }}>Eliminar {deleteTarget.tipo === 'examen' ? 'examen' : 'clase'}</h3>
            <p style={{ fontSize: 13, color: '#6B7280', marginBottom: 12 }}>Esta acción notificará a los residentes. Escribe el motivo:</p>
            <textarea value={deleteMotivo} onChange={e => setDeleteMotivo(e.target.value)} placeholder="Motivo del cambio..." rows={3}
              style={{ width: '100%', padding: '10px 12px', border: '1px solid #DFE0EB', borderRadius: 8, fontSize: 14, outline: 'none', marginBottom: 16, fontFamily: 'Inter, sans-serif', boxSizing: 'border-box', resize: 'vertical' }} />
            <div style={{ display: 'flex', gap: 10 }}>
              <button onClick={() => { setDeleteTarget(null); setDeleteMotivo(''); }}
                style={{ flex: 1, padding: '11px', borderRadius: 8, border: '1px solid #DFE0EB', background: 'transparent', cursor: 'pointer', fontWeight: 600, fontSize: 14, color: '#6B7280', fontFamily: 'Inter, sans-serif' }}>Cancelar</button>
              <button onClick={async () => {
                if (!deleteMotivo.trim()) { mostrar('Escribe el motivo.', 'error'); return; }
                try {
                  if (deleteTarget.tipo === 'examen') await eliminarExamen(deleteTarget.id);
                  else await eliminarClase(deleteTarget.id);
                  mostrar(deleteTarget.tipo === 'examen' ? 'Examen eliminado.' : 'Clase eliminada.', 'success');
                  setDeleteTarget(null); setDeleteMotivo(''); setDetalle(null); cargarExamenes(); cargarClases();
                } catch { mostrar('Error al eliminar.', 'error'); }
              }} style={{ flex: 1, padding: '11px', borderRadius: 8, border: 'none', background: '#DC2626', color: '#fff', cursor: 'pointer', fontWeight: 700, fontSize: 14, fontFamily: 'Inter, sans-serif' }}>Eliminar</button>
            </div>
          </div>
        </div>
      )}

      {fabModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 999 }} onClick={() => setFabModal(null)}>
          <div style={{ background: '#fff', borderRadius: 16, padding: 28, width: 480, maxHeight: '88vh', overflowY: 'auto', boxShadow: '0 8px 32px rgba(0,0,0,0.3)', color: '#252733' }} onClick={e => e.stopPropagation()}>
            {fabModal === 'examen' ? (<>
              <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 12 }}>Nuevo examen</h3>
              <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4 }}>Fecha</label>
              <input type="date" value={nuevoExamen.fecha} onChange={e => setNuevoExamen({ ...nuevoExamen, fecha: e.target.value })}
                style={{ width: '100%', padding: '10px 12px', border: '1px solid #DFE0EB', borderRadius: 8, fontSize: 14, outline: 'none', marginBottom: 14, fontFamily: 'Inter, sans-serif', boxSizing: 'border-box' }} />
              <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4 }}>Título</label>
              <input placeholder="Ej: Parcial 1" value={nuevoExamen.titulo} onChange={e => setNuevoExamen({ ...nuevoExamen, titulo: e.target.value })}
                style={{ width: '100%', padding: '10px 12px', border: '1px solid #DFE0EB', borderRadius: 8, fontSize: 14, outline: 'none', marginBottom: 14, fontFamily: 'Inter, sans-serif', boxSizing: 'border-box' }} />
              <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4 }}>Descripción</label>
              <input placeholder="Opcional" value={nuevoExamen.descripcion} onChange={e => setNuevoExamen({ ...nuevoExamen, descripcion: e.target.value })}
                style={{ width: '100%', padding: '10px 12px', border: '1px solid #DFE0EB', borderRadius: 8, fontSize: 14, outline: 'none', marginBottom: 20, fontFamily: 'Inter, sans-serif', boxSizing: 'border-box' }} />
              <div style={{ display: 'flex', gap: 10 }}>
                <button onClick={() => setFabModal(null)} style={{ flex: 1, padding: '11px', borderRadius: 8, border: '1px solid #DFE0EB', background: 'transparent', cursor: 'pointer', fontWeight: 600, fontSize: 14, color: '#6B7280', fontFamily: 'Inter, sans-serif' }}>Cancelar</button>
                <button onClick={async () => {
                  if (!nuevoExamen.titulo || !nuevoExamen.fecha) { mostrar('Completa título y fecha.', 'error'); return; }
                  try {
                    await crearExamen({ titulo: nuevoExamen.titulo, descripcion: nuevoExamen.descripcion, fecha: new Date(nuevoExamen.fecha), idCoordinador: user.id || 1 });
                    mostrar('Examen creado.', 'success'); setFabModal(null); setFabOpen(false); cargarExamenes();
                  } catch { mostrar('Error al crear examen.', 'error'); }
                }} style={{ flex: 1, padding: '11px', borderRadius: 8, border: 'none', background: '#252733', color: '#fff', cursor: 'pointer', fontWeight: 700, fontSize: 14, fontFamily: 'Inter, sans-serif' }}>Crear examen</button>
              </div>
            </>) : (<>
              <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 12 }}>Nueva clase</h3>

              <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4 }}>Nombre</label>
              <input placeholder="Ej: Cardiología" value={nuevaClase.nombre} onChange={e => setNuevaClase({ ...nuevaClase, nombre: e.target.value })}
                style={{ width: '100%', padding: '10px 12px', border: '1px solid #DFE0EB', borderRadius: 8, fontSize: 14, outline: 'none', marginBottom: 14, fontFamily: 'Inter, sans-serif', boxSizing: 'border-box' }} />

              <div style={{ display: 'flex', gap: 12, marginBottom: 14 }}>
                <div style={{ flex: 1 }}>
                  <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4 }}>Desde</label>
                  <input type="date" value={nuevaClase.fecha} onChange={e => setNuevaClase({ ...nuevaClase, fecha: e.target.value })}
                    style={{ width: '100%', padding: '10px 12px', border: '1px solid #DFE0EB', borderRadius: 8, fontSize: 14, outline: 'none', fontFamily: 'Inter, sans-serif', boxSizing: 'border-box' }} />
                </div>
                <div style={{ flex: 1 }}>
                  <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4 }}>Hasta</label>
                  <input type="date" value={nuevaClase.fechaFin} onChange={e => setNuevaClase({ ...nuevaClase, fechaFin: e.target.value })}
                    style={{ width: '100%', padding: '10px 12px', border: '1px solid #DFE0EB', borderRadius: 8, fontSize: 14, outline: 'none', fontFamily: 'Inter, sans-serif', boxSizing: 'border-box' }} />
                </div>
              </div>

              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#374151', marginBottom: 14, cursor: 'pointer' }}>
                <input type="checkbox" checked={nuevaClase.todoElDia} onChange={e => setNuevaClase({ ...nuevaClase, todoElDia: e.target.checked })}
                  style={{ accentColor: '#252733' }} />
                Todo el día
              </label>

              {!nuevaClase.todoElDia && (
                <div style={{ display: 'flex', gap: 12, marginBottom: 14 }}>
                  <div style={{ flex: 1 }}>
                    <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4 }}>Hora inicio</label>
                    <input type="time" value={nuevaClase.horaInicio} onChange={e => setNuevaClase({ ...nuevaClase, horaInicio: e.target.value })}
                      style={{ width: '100%', padding: '10px 12px', border: '1px solid #DFE0EB', borderRadius: 8, fontSize: 14, outline: 'none', fontFamily: 'Inter, sans-serif', boxSizing: 'border-box' }} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4 }}>Hora fin</label>
                    <input type="time" value={nuevaClase.horaFin} onChange={e => setNuevaClase({ ...nuevaClase, horaFin: e.target.value })}
                      style={{ width: '100%', padding: '10px 12px', border: '1px solid #DFE0EB', borderRadius: 8, fontSize: 14, outline: 'none', fontFamily: 'Inter, sans-serif', boxSizing: 'border-box' }} />
                  </div>
                </div>
              )}

              <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4 }}>Repite</label>
              <select value={nuevaClase.recurrencia} onChange={e => setNuevaClase({ ...nuevaClase, recurrencia: e.target.value })}
                style={{ width: '100%', padding: '10px 12px', border: '1px solid #DFE0EB', borderRadius: 8, fontSize: 14, outline: 'none', marginBottom: 14, fontFamily: 'Inter, sans-serif', boxSizing: 'border-box' }}>
                <option value="NONE">No se repite</option>
                <option value="DAILY">Todos los días</option>
                <option value="WEEKLY">Cada semana</option>
                <option value="BIWEEKLY">Cada 2 semanas</option>
                <option value="MONTHLY">Cada mes</option>
                <option value="BUSINESS_DAYS">Días hábiles (lun–vie)</option>
              </select>

              <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4 }}>Descripción (opcional)</label>
              <input placeholder="Opcional" value={nuevaClase.descripcion} onChange={e => setNuevaClase({ ...nuevaClase, descripcion: e.target.value })}
                style={{ width: '100%', padding: '10px 12px', border: '1px solid #DFE0EB', borderRadius: 8, fontSize: 14, outline: 'none', marginBottom: 20, fontFamily: 'Inter, sans-serif', boxSizing: 'border-box' }} />

              <div style={{ display: 'flex', gap: 10 }}>
                <button onClick={() => setFabModal(null)} style={{ flex: 1, padding: '11px', borderRadius: 8, border: '1px solid #DFE0EB', background: 'transparent', cursor: 'pointer', fontWeight: 600, fontSize: 14, color: '#6B7280', fontFamily: 'Inter, sans-serif' }}>Cancelar</button>
                <button onClick={async () => {
                  if (!nuevaClase.nombre || !nuevaClase.fecha) { mostrar('Completa nombre y desde.', 'error'); return; }
                  try {
                    await crearClase({
                      nombre: nuevaClase.nombre, descripcion: nuevaClase.descripcion || null,
                      fecha: new Date(nuevaClase.fecha),
                      fechaFin: nuevaClase.fechaFin ? new Date(nuevaClase.fechaFin) : null,
                      horaInicio: nuevaClase.todoElDia ? null : nuevaClase.horaInicio || null,
                      horaFin: nuevaClase.todoElDia ? null : nuevaClase.horaFin || null,
                      recurrencia: nuevaClase.recurrencia, todoElDia: nuevaClase.todoElDia,
                      periodicidad: nuevaClase.recurrencia === 'WEEKLY' ? 'SEMANAL' : nuevaClase.recurrencia === 'BIWEEKLY' ? 'QUINCENAL' : nuevaClase.recurrencia === 'MONTHLY' ? 'MENSUAL' : 'SEMANAL',
                      idCoordinador: user.id || 1
                    });
                    mostrar('Clase creada.', 'success'); setFabModal(null); setFabOpen(false); cargarClases();
                  } catch { mostrar('Error al crear clase.', 'error'); }
                }} style={{ flex: 1, padding: '11px', borderRadius: 8, border: 'none', background: '#252733', color: '#fff', cursor: 'pointer', fontWeight: 700, fontSize: 14, fontFamily: 'Inter, sans-serif' }}>Crear clase</button>
              </div>
            </>)}
          </div>
        </div>
      )}
    </Layout>
  );
}
