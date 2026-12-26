import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import { Toast, useMensaje } from '../components/Toast';
import { useUser } from '../hooks/useUser';
import { getServicios, getGruposR3, asignarServiciosGrupoR3 } from '../services/api';

const C = { dark: '#252733', gold: '#C9A227', gray: '#9FA2B4', border: '#DFE0EB' };
const nCol = (n) => n === 1 ? { bg: '#E6FAF8', text: '#00B69B' } : n === 2 ? { bg: '#EDE8FD', text: '#6226EF' } : { bg: '#FDECEB', text: '#EF3826' };

function serviciosPermitidos(nivel, servicios, r) {
  if (nivel === 1) {
    let filtrados = servicios.filter(s => s.nivelMinimo <= 1);
    if (r?.intensivoAprobado) {
      filtrados = filtrados.concat(servicios.filter(s => s.idServicio === 4));
    }
    return filtrados;
  }
  return servicios;
}

const fmt = (f) => new Date(f).toLocaleDateString('es-GT', { day: '2-digit', month: 'short', year: 'numeric' });

const groupByCiclo = (groups) => {
  const map = {};
  groups.forEach(g => {
    const key = g.idCiclo ?? 0;
    if (!map[key]) map[key] = { idCiclo: key, ciclo: g.ciclo, grupos: [] };
    map[key].grupos.push(g);
  });
  return Object.values(map).sort((a, b) => {
    const fa = a.grupos[0]?.fechaInicio || '';
    const fb = b.grupos[0]?.fechaInicio || '';
    return new Date(fb) - new Date(fa);
  });
};

const IconChevron = ({ open }) => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" style={{ transition: '0.2s', transform: open ? 'rotate(90deg)' : 'none' }}>
    <polyline points="9 18 15 12 9 6" />
  </svg>
);

export default function ServicioResidente() {
  const navigate = useNavigate();
  const user = useUser();
  const [grupos, setGrupos] = useState([]);
  const [servicios, setSvc] = useState([]);
  const [loading, setLoading] = useState(true);
  const [grupoSel, setGrupoSel] = useState(null);
  const [asigForm, setForm] = useState({});
  const [saving, setSaving] = useState(false);
  const { msg, mostrar, cerrar } = useMensaje();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [expandidos, setExpandidos] = useState({});
  const [tab, setTab] = useState('asignar');

  useEffect(() => { if (user.nivelResidencia < 3) navigate('/portal-residente', { replace: true }); }, [user.nivelResidencia, navigate]);

  const esJefe = grupos.some(g => g.elEsJefe);

  const cargar = useCallback(async () => {
    setLoading(true);
    try {
      const [g, s] = await Promise.all([
        getGruposR3(user.id),
        getServicios(),
      ]);
      const data = g.data || [];
      setGrupos(data);
      setSvc(s.data || []);
      if (data.length > 0 && !grupoSel) {
        const pending = data.filter(g => !g.tieneAsignacion && new Date(g.fechaInicio) >= new Date());
        setGrupoSel(pending.length > 0 ? pending[0] : data[0]);
      }
    } catch (e) { console.error(e); }
    setLoading(false);
  }, [user.id]);

  useEffect(() => { if (user.id) cargar(); }, [user.id, cargar]);

  useEffect(() => {
    if (!grupoSel) return;
    const f = {};
    (grupoSel.miembros || []).forEach(m => {
      f[m.idResidente] = m.servicioAsignado || 0;
    });
    setForm(f);
  }, [grupoSel]);

  const servicioMap = {};
  servicios.forEach(s => { servicioMap[s.idServicio] = s; });

  const hoy = new Date();
  const futureUnassigned = grupos.filter(g =>
    !g.tieneAsignacion && new Date(g.fechaInicio) >= hoy
  );
  const cicloIdsWithPendientes = new Set(futureUnassigned.map(g => g.idCiclo).filter(id => id != null));
  const pendientesByCiclo = groupByCiclo(futureUnassigned);
  const historialByCiclo = groupByCiclo(grupos.filter(g =>
    (g.tieneAsignacion || (g.miembros || []).some(m => m.servicioAsignado)) && !cicloIdsWithPendientes.has(g.idCiclo)
  ));
  const hayPendientes = pendientesByCiclo.length > 0;

  const serviciosBase = (() => {
    const base = servicios.filter(s => s.idServicio !== 5);
    const esGrupo5 = grupoSel && (grupoSel.miembros || []).length === 5;
    if (esGrupo5) {
      const sup = servicios.find(s => s.idServicio === 5);
      if (sup) base.push(sup);
    }
    return base;
  })();

  const handleSelectGrupo = (g) => {
    setGrupoSel(g);
  };

  const handleGuardar = () => {
    if (!grupoSel) return;
    const asignaciones = Object.entries(asigForm)
      .filter(([_, idSvc]) => Number(idSvc) > 0)
      .map(([idRes, idSvc]) => ({ idResidente: Number(idRes), idServicio: Number(idSvc) }));
    if (asignaciones.length === 0) {
      mostrar('Asigna al menos un servicio antes de guardar.', 'warning');
      return;
    }

    const svcIds = asignaciones.map(a => a.idServicio);
    const dup = svcIds.filter((id, i) => svcIds.indexOf(id) !== i);
    if (dup.length > 0) {
      const nombres = [...new Set(dup.map(id => {
        const s = serviciosBase.find(s => s.idServicio === id);
        return s ? s.nombre : `ID ${id}`;
      }))];
      mostrar(`No se puede repetir servicio: ${nombres.join(', ')}. Cada servicio debe ser único en el grupo.`, 'error');
      return;
    }

    setConfirmOpen(true);
  };

  const confirmarGuardar = async () => {
    if (!esJefe) return;
    setConfirmOpen(false);
    setSaving(true);
    try {
      const asignaciones = Object.entries(asigForm)
        .filter(([_, idSvc]) => Number(idSvc) > 0)
        .map(([idRes, idSvc]) => ({ idResidente: Number(idRes), idServicio: Number(idSvc) }));
      const res = await asignarServiciosGrupoR3({
        idGrupo: grupoSel.idGrupo,
        idCiclo: grupoSel.idCiclo,
        asignadoPor: user.id,
        asignaciones
      });
      mostrar(res.data.message || 'Servicios guardados correctamente.', 'success');
      cargar();
    } catch (e) {
      mostrar('Error al guardar servicios.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const toggleExpand = (key) => setExpandidos(prev => ({ ...prev, [key]: !prev[key] }));

  return (
    <Layout>
      <div style={{ padding: '20px 0' }}>
        <h1 style={{ fontSize: 24, fontWeight: 700, color: C.dark, marginBottom: 4 }}>
          Servicios
        </h1>
        <p style={{ color: C.gray, fontSize: 14, marginBottom: 24 }}>
          Asigna el servicio que cubrirá cada miembro de tu grupo durante el ciclo.
        </p>

        <Toast texto={msg.texto} tipo={msg.tipo} onClose={cerrar} />

        <div style={{ display: 'flex', gap: 0, marginBottom: 24, borderBottom: `1px solid ${C.border}` }}>
          {['asignar', 'historial'].map(t => (
            <button key={t} onClick={() => setTab(t)}
              style={{
                padding: '10px 24px', border: 'none', background: 'transparent',
                fontWeight: 600, fontSize: 14, cursor: 'pointer', fontFamily: 'Inter, sans-serif',
                color: tab === t ? C.dark : C.gray,
                borderBottom: tab === t ? `2px solid ${C.dark}` : '2px solid transparent',
                transition: '0.15s'
              }}>
              {t === 'asignar' ? 'Asignar' : 'Historial'}
            </button>
          ))}
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: 60, color: C.gray }}>Cargando...</div>
        ) : (
          <>
            {tab === 'asignar' && (
            <>
            {!esJefe ? (
              <div style={{ textAlign: 'center', padding: 40, color: C.gray, background: '#fff', borderRadius: 12, border: `1px solid ${C.border}`, marginBottom: 24 }}>
                <p>No hay grupos a asignar.</p>
              </div>
            ) : hayPendientes ? (
              pendientesByCiclo.map(cicloGroup => {
                const firstGroup = cicloGroup.grupos[0];
                const isSelected = esJefe && grupoSel && grupoSel.idCiclo === cicloGroup.idCiclo;
                const allAssigned = cicloGroup.grupos.every(g => g.tieneAsignacion);
                const isReadOnly = !esJefe;
                const key = `ciclo-${cicloGroup.idCiclo}`;
                const expanded = expandidos[key];
                return (
                  <div key={key} style={{ marginBottom: 24, background: '#fff', borderRadius: 12, border: `1px solid ${C.border}`, overflow: 'hidden' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 22px', borderBottom: isSelected || (isReadOnly && expanded) ? `1px solid ${C.border}` : 'none' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12, cursor: isSelected && esJefe ? 'default' : 'pointer', flex: 1 }}
                        onClick={() => !isSelected && toggleExpand(key)}>
                        {isReadOnly && <IconChevron open={expanded} />}
                        <div>
                          <div style={{ fontSize: 15, fontWeight: 700, color: C.dark }}>
                            Ciclo {cicloGroup.idCiclo}
                            {cicloGroup.ciclo && ` (${fmt(cicloGroup.ciclo.fechaInicio)} - ${fmt(cicloGroup.ciclo.fechaFin)})`}
                          </div>
                          <div style={{ fontSize: 12, color: C.gray, marginTop: 2 }}>
                            {cicloGroup.grupos.length} grupo{cicloGroup.grupos.length !== 1 ? 's' : ''} · {firstGroup?.miembros?.length || 0} miembro{(firstGroup?.miembros?.length || 0) !== 1 ? 's' : ''}
                          </div>
                        </div>
                      </div>
                      {esJefe && !allAssigned && !isSelected && (
                        <button onClick={() => handleSelectGrupo(firstGroup)}
                          style={{ padding: '8px 20px', background: C.dark, color: '#fff', border: 'none', borderRadius: 8, fontWeight: 600, fontSize: 13, cursor: 'pointer', fontFamily: 'Inter, sans-serif' }}>
                          Asignar servicios
                        </button>
                      )}
                      {allAssigned && (
                        <span style={{ fontSize: 12, color: C.gray, fontStyle: 'italic' }}>Completado</span>
                      )}
                    </div>

                    {isSelected && esJefe && (
                      <>
                        <div style={{ padding: '8px 22px' }}>
                          {(grupoSel.miembros || []).length === 0 ? (
                            <p style={{ textAlign: 'center', padding: 30, color: C.gray, fontSize: 14 }}>No hay miembros activos en este grupo.</p>
                          ) : (
                            [...(grupoSel.miembros || [])].sort((a, b) => {
                              if (a.esJefe !== b.esJefe) return a.esJefe ? -1 : 1;
                              return (b.residente?.nivelResidencia || 1) - (a.residente?.nivelResidencia || 1);
                            }).map(m => {
                              const r = m.residente;
                              if (!r) return null;
                              const nc = nCol(r.nivelResidencia);
                              const soyYo = r.idResidente === user.id;
                               const svcDisp = serviciosPermitidos(r.nivelResidencia, serviciosBase, r);
                              const yaAsignado = m.servicioAsignado;
                              const svcNombre = yaAsignado ? servicioMap[yaAsignado]?.nombre : null;
                              const takenByOthers = Object.entries(asigForm)
                                .filter(([idRes, _]) => Number(idRes) !== m.idResidente)
                                .map(([_, idSvc]) => Number(idSvc))
                                .filter(id => id > 0);
                              return (
                                <div key={m.idResidente} style={{
                                  display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                                  padding: '14px 0', borderBottom: `1px solid ${C.border}`,
                                  background: soyYo ? '#F8FAFF' : 'transparent'
                                }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                                    <span style={{ ...nc, width: 32, height: 32, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700, flexShrink: 0 }}>R{r.nivelResidencia}</span>
                                    <div>
                                      <span style={{ fontWeight: soyYo ? 700 : 500, fontSize: 14 }}>
                                        {r.nombre} {r.apellido}
                                        {soyYo && <span style={{ fontSize: 10, color: '#2563EB', marginLeft: 6, fontWeight: 600 }}>(tú)</span>}
                                      </span>
                                      {m.esJefe && <span style={{ fontSize: 10, background: '#FFFBEB', color: '#92400E', padding: '1px 6px', borderRadius: 6, marginLeft: 8, fontWeight: 700 }}>★ Jefe</span>}
                                    </div>
                                  </div>
                                  {yaAsignado ? (
                                    <span style={{ fontSize: 13, fontWeight: 600, color: '#059669', background: '#ECFDF5', padding: '6px 14px', borderRadius: 8, border: '1px solid #A7F3D0' }}>
                                      {svcNombre || '—'}
                                    </span>
                                  ) : (
                                  <select
                                    value={asigForm[m.idResidente] || 0}
                                    onChange={e => setForm(prev => ({ ...prev, [m.idResidente]: Number(e.target.value) }))}
                                    style={{
                                      padding: '9px 12px', border: `1px solid ${C.border}`, borderRadius: 8,
                                      fontSize: 14, outline: 'none', minWidth: 200,
                                      fontFamily: 'Inter, sans-serif',
                                      background: asigForm[m.idResidente] ? '#fff' : '#F9FAFB'
                                    }}>
                                      <option value={0}>— Sin asignar —</option>
                                    {svcDisp.map(s => {
                                      const isTaken = takenByOthers.includes(s.idServicio);
                                      return (
                                        <option key={s.idServicio} value={s.idServicio} disabled={isTaken}
                                          style={{ color: isTaken ? '#ccc' : 'inherit' }}>
                                          {s.nombre}
                                        </option>
                                      );
                                    })}
                                  </select>
                                  )}
                                </div>
                              );
                            })
                          )}
                        </div>

                        <div style={{ padding: '16px 22px', borderTop: `1px solid ${C.border}`, display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
                          <button onClick={handleGuardar} disabled={saving}
                            style={{
                              padding: '12px 32px', background: C.dark, color: '#fff',
                              border: 'none', borderRadius: 8, cursor: saving ? 'not-allowed' : 'pointer',
                              fontWeight: 700, fontSize: 14, fontFamily: 'Inter, sans-serif',
                              opacity: saving ? 0.7 : 1
                            }}>
                            {saving ? 'Guardando...' : 'Guardar servicios'}
                          </button>
                        </div>
                      </>
                    )}

                    {expanded && isReadOnly && (
                      <div style={{ padding: '8px 22px', background: '#fafafa' }}>
                        {cicloGroup.grupos.map(g => (
                          <div key={`ro-${g.idGrupo}`} style={{ marginBottom: 12 }}>
                            <div style={{ fontSize: 13, fontWeight: 700, color: C.dark, marginBottom: 8 }}>{g.nombre}</div>
                            {[...(g.miembros || [])].sort((a, b) => {
                              if (a.esJefe !== b.esJefe) return a.esJefe ? -1 : 1;
                              return (b.residente?.nivelResidencia || 1) - (a.residente?.nivelResidencia || 1);
                            }).map(m => {
                              const r = m.residente; if (!r) return null;
                              const nc = nCol(r.nivelResidencia);
                              const sAsignado = m.servicioAsignado ? servicioMap[m.servicioAsignado] : null;
                              const soyYo = r.idResidente === user.id;
                              return (
                                <div key={m.idResidente} style={{
                                  display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px',
                                  background: '#fff', borderRadius: 8, border: '1px solid #f3f4f6', marginBottom: 4
                                }}>
                                  <span style={{ ...nc, width: 28, height: 28, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 700, flexShrink: 0 }}>R{r.nivelResidencia}</span>
                                  <div style={{ flex: 1 }}>
                                    <span style={{ fontWeight: soyYo ? 700 : 500, fontSize: 13 }}>
                                      {r.nombre} {r.apellido}
                                      {soyYo && <span style={{ fontSize: 10, color: '#2563EB', marginLeft: 6, fontWeight: 600 }}>(tú)</span>}
                                    </span>
                                    {m.esJefe && <span style={{ fontSize: 10, background: '#FFFBEB', color: '#92400E', padding: '1px 6px', borderRadius: 6, marginLeft: 6, fontWeight: 700 }}>Jefe</span>}
                                  </div>
                                  <span style={{ fontSize: 12, fontWeight: 600, color: C.dark }}>
                                    {sAsignado ? sAsignado.nombre : '—'}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            ) : (
              <div style={{ textAlign: 'center', padding: 40, color: C.gray, background: '#fff', borderRadius: 12, border: `1px solid ${C.border}`, marginBottom: 24 }}>
                <p>No tienes grupos pendientes por asignar.</p>
              </div>
            )}
            </>)}

            {tab === 'historial' && (
            <>
            <h3 style={{ fontSize: 15, fontWeight: 700, color: C.dark, margin: '0 0 12px' }}>Historial de asignaciones</h3>
            {historialByCiclo.length > 0 ? (
              <div style={{ background: '#fff', borderRadius: 12, border: `1px solid ${C.border}`, overflow: 'hidden' }}>
                <div style={{ padding: '16px 22px', borderBottom: `1px solid ${C.border}`, background: '#FAFBFC' }}>
                  <h3 style={{ fontSize: 15, fontWeight: 700, color: C.dark, margin: 0 }}>Historial de asignaciones</h3>
                </div>
                {historialByCiclo.map(cicloGroup => (
                  <div key={`hist-ciclo-${cicloGroup.idCiclo}`} style={{ borderBottom: `1px solid ${C.border}` }}>
                    <div style={{ padding: '10px 18px', background: '#f9fafb', fontSize: 12, fontWeight: 700, color: C.gray, textTransform: 'uppercase', letterSpacing: 0.5 }}>
                      Ciclo {cicloGroup.idCiclo}
                      {cicloGroup.ciclo && ` (${fmt(cicloGroup.ciclo.fechaInicio)} - ${fmt(cicloGroup.ciclo.fechaFin)})`}
                    </div>
                    {cicloGroup.grupos.sort((a, b) => new Date(b.fechaInicio) - new Date(a.fechaInicio)).map(g => {
                      const key = `hist-${g.idGrupo}`;
                      const abierto = expandidos[key];
                      return (
                        <div key={key}>
                          <div onClick={() => toggleExpand(key)}
                            style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 18px', cursor: 'pointer', fontSize: 13, borderTop: `1px solid ${C.border}` }}
                            onMouseEnter={e => e.currentTarget.style.background = '#f9fafb'}
                            onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                            <div style={{ width: 18, display: 'flex', justifyContent: 'center', color: C.gray, flexShrink: 0 }}>
                              <IconChevron open={abierto} />
                            </div>
                            <div style={{ fontWeight: 700, color: C.dark, minWidth: 100 }}>{g.nombre}</div>
                            <div style={{ fontSize: 12, color: C.gray, minWidth: 120 }}>{g.mesNombre} {g.anio}</div>
                            <div style={{ flex: 1 }} />
                            <div style={{ fontSize: 12, color: C.gray }}>{(g.miembros || []).length} miembro{(g.miembros || []).length !== 1 ? 's' : ''}</div>
                          </div>
                          {abierto && (
                            <div style={{ background: '#fafafa', padding: '4px 18px 12px 54px', display: 'flex', flexDirection: 'column', gap: 4 }}>
                              {[...(g.miembros || [])].sort((a, b) => {
                                if (a.esJefe !== b.esJefe) return a.esJefe ? -1 : 1;
                                return (b.residente?.nivelResidencia || 1) - (a.residente?.nivelResidencia || 1);
                              }).map(m => {
                                const r = m.residente;
                                if (!r) return null;
                                const nc = nCol(r.nivelResidencia);
                                const sAsignado = m.servicioAsignado ? servicioMap[m.servicioAsignado] : null;
                                const soyYo = r.idResidente === user.id;
                                return (
                                  <div key={m.idResidente} style={{
                                    display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px',
                                    background: '#fff', borderRadius: 8, border: '1px solid #f3f4f6'
                                  }}>
                                    <span style={{ ...nc, width: 28, height: 28, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 700, flexShrink: 0 }}>
                                      R{r.nivelResidencia}
                                    </span>
                                    <div style={{ flex: 1 }}>
                                      <span style={{ fontWeight: soyYo ? 700 : 500, fontSize: 13 }}>
                                        {r.nombre} {r.apellido}
                                        {soyYo && <span style={{ fontSize: 10, color: '#2563EB', marginLeft: 6, fontWeight: 600 }}>(tú)</span>}
                                      </span>
                                      {m.esJefe && <span style={{ fontSize: 10, background: '#FFFBEB', color: '#92400E', padding: '1px 6px', borderRadius: 6, marginLeft: 6, fontWeight: 700 }}>Jefe</span>}
                                    </div>
                                    <span style={{ fontSize: 12, fontWeight: 600, color: C.dark }}>
                                      {sAsignado ? sAsignado.nombre : '—'}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ textAlign: 'center', padding: 40, color: C.gray }}>
                No hay historial de asignaciones.
              </div>
            )}
            </>
            )}
          </>
        )}
      </div>

      {confirmOpen && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999
        }} onClick={() => setConfirmOpen(false)}>
          <div style={{
            background: '#fff', borderRadius: 16, padding: 28, maxWidth: 480, width: '90%',
            boxShadow: '0 20px 60px rgba(0,0,0,0.3)', fontFamily: 'Inter, sans-serif'
          }} onClick={e => e.stopPropagation()}>
            <h3 style={{ fontSize: 18, fontWeight: 700, color: C.dark, margin: '0 0 8px' }}>
              ¿Confirmar asignación?
            </h3>
            <p style={{ fontSize: 14, color: '#6B7280', lineHeight: 1.5, marginBottom: 20 }}>
                  Se asignarán los servicios seleccionados a los miembros del ciclo{' '}
                  <strong>{grupoSel?.idCiclo}</strong> ({grupoSel?.ciclo ? `${fmt(grupoSel.ciclo.fechaInicio)} - ${fmt(grupoSel.ciclo.fechaFin)}` : ''}). Esto aplicará a todos los meses del ciclo. Se notificará a cada residente sobre su servicio.
            </p>
            <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
              <button onClick={() => setConfirmOpen(false)}
                style={{ padding: '10px 24px', background: '#F3F4F6', color: '#374151', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontSize: 14, fontFamily: 'Inter, sans-serif' }}>
                Cancelar
              </button>
              <button onClick={confirmarGuardar} disabled={saving}
                style={{ padding: '10px 24px', background: C.dark, color: '#fff', border: 'none', borderRadius: 8, cursor: saving ? 'not-allowed' : 'pointer', fontWeight: 600, fontSize: 14, fontFamily: 'Inter, sans-serif', opacity: saving ? 0.7 : 1 }}>
                {saving ? 'Guardando...' : 'Sí, asignar servicios'}
              </button>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}
