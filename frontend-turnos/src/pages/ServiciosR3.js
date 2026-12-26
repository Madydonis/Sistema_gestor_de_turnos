import { useState, useEffect, useCallback } from 'react';
import Layout from '../components/Layout';
import { useUser } from '../hooks/useUser';
import { getServicios, getGruposR3, asignarServiciosGrupoR3, getServiciosGrupo } from '../services/api';

const C = { dark:'#252733', gold:'#C9A227', gray:'#9FA2B4', border:'#DFE0EB' };
const nCol=(n)=>n===1?{bg:'#E6FAF8',text:'#00B69B'}:n===2?{bg:'#EDE8FD',text:'#6226EF'}:{bg:'#FDECEB',text:'#EF3826'};

function serviciosPermitidos(nivel, servicios) {
  if (nivel === 1) return servicios.filter(s => s.nivelMinimo <= 1);
  return servicios;
}

const MESES = ['','Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];

export default function ServiciosR3() {
  const user = useUser();
  const [grupos, setGrupos] = useState([]);
  const [servicios, setSvc] = useState([]);
  const [grupoSel, setGrupoSel] = useState(null);
  const [asigForm, setForm] = useState({});
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState('');
  const [diasRestantes, setDiasRestantes] = useState(null);

  const cargar = useCallback(async () => {
    try {
      const [g, s] = await Promise.all([getGruposR3(user.id), getServicios()]);
      setSvc(s.data || []);
      const data = g.data || [];
      setGrupos(data);
      if (data.length > 0 && !grupoSel) {
        setGrupoSel(data[0]);
      }
    } catch (e) {
      console.error('Error cargando datos:', e);
    }
  }, [user.id]);

  useEffect(() => { cargar(); }, [cargar]);

  useEffect(() => {
    if (!grupoSel) return;
    const f = {};
    (grupoSel.miembros || []).forEach(m => {
      f[m.idResidente] = m.servicioAsignado || 0;
    });
    setForm(f);

    if (grupoSel.tieneAsignacion) {
      setDiasRestantes(null);
    } else {
      const fechaInicio = new Date(grupoSel.fechaInicio);
      const hoy = new Date();
      const diasTranscurridos = Math.floor((hoy - fechaInicio) / (1000 * 60 * 60 * 24));
      const restantes = Math.max(0, 3 - diasTranscurridos);
      setDiasRestantes(restantes);
    }
  }, [grupoSel]);

  const handleSelectGrupo = (g) => {
    setGrupoSel(g);
    setMsg('');
  };

  const handleGuardar = async () => {
    if (!grupoSel) return;
    const asignaciones = Object.entries(asigForm)
      .filter(([_, idSvc]) => Number(idSvc) > 0)
      .map(([idRes, idSvc]) => ({
        idResidente: Number(idRes),
        idServicio: Number(idSvc)
      }));

    if (asignaciones.length === 0) {
      setMsg('Asigna al menos un servicio antes de guardar.');
      return;
    }

    setLoading(true);
    try {
      const res = await asignarServiciosGrupoR3({
        idGrupo: grupoSel.idGrupo,
        idCiclo: grupoSel.idCiclo,
        asignadoPor: user.id,
        asignaciones
      });
      setMsg(res.data.message || 'Servicios guardados correctamente.');
      setDiasRestantes(null);
      cargar();
    } catch (e) {
      setMsg('Error al guardar servicios.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Layout>
      <div style={{ padding: '20px 0' }}>
        <h1 style={{ fontSize: 24, fontWeight: 700, color: C.dark, marginBottom: 6 }}>
          Módulo de Servicios
        </h1>
        <p style={{ color: C.gray, fontSize: 14, marginBottom: 24 }}>
          Asigna el servicio que cubrirá cada miembro de tu grupo durante el ciclo.
        </p>

        {msg && (
          <div style={{
            padding: '10px 14px', borderRadius: 8, marginBottom: 16, fontSize: 13,
            background: msg.startsWith('✓') || msg.includes('correctamente') ? '#F0FDF4' : '#FEF2F2',
            color: msg.startsWith('✓') || msg.includes('correctamente') ? '#15803D' : '#DC2626',
            border: `1px solid ${msg.startsWith('✓') || msg.includes('correctamente') ? '#BBF7D0' : '#FECACA'}`
          }}>
            {msg}
          </div>
        )}

        {diasRestantes !== null && diasRestantes >= 0 && (
          <div style={{
            padding: '12px 16px', borderRadius: 8, marginBottom: 16, fontSize: 13,
            background: diasRestantes === 0 ? '#FEF2F2' : '#FFFBEB',
            color: diasRestantes === 0 ? '#DC2626' : '#92400E',
            border: `1px solid ${diasRestantes === 0 ? '#FECACA' : '#FDE68A'}`
          }}>
            {diasRestantes === 0
              ? 'El plazo de 3 días para asignar servicios ha vencido. Asigna los servicios cuanto antes.'
              : `Tienes ${diasRestantes} día${diasRestantes > 1 ? 's' : ''} para asignar los servicios (plazo máximo 3 días desde la activación del grupo).`
            }
          </div>
        )}

        {grupos.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 60, color: C.gray }}>
            <div style={{ fontSize: 40, marginBottom: 12 }}>📋</div>
            <p>No tienes grupos donde seas jefe de grupo.</p>
          </div>
        ) : (
          <>
            {grupos.length > 1 && (
              <div style={{ display: 'flex', gap: 8, marginBottom: 20, flexWrap: 'wrap' }}>
                {grupos.map(g => (
                  <button key={g.idGrupo} onClick={() => handleSelectGrupo(g)}
                    style={{
                      padding: '8px 18px', borderRadius: 8, border: 'none',
                      background: grupoSel?.idGrupo === g.idGrupo ? C.dark : '#F3F4F6',
                      color: grupoSel?.idGrupo === g.idGrupo ? '#fff' : '#374151',
                      fontWeight: 600, fontSize: 13, cursor: 'pointer',
                      fontFamily: 'Inter, sans-serif'
                    }}>
                    {g.nombre}
                  </button>
                ))}
              </div>
            )}

            {grupoSel && (
              <div style={{
                background: '#fff', borderRadius: 12,
                border: `1px solid ${C.border}`, overflow: 'hidden'
              }}>
                <div style={{
                  padding: '18px 22px', borderBottom: `1px solid ${C.border}`,
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center'
                }}>
                  <div>
                    <h3 style={{ fontSize: 18, fontWeight: 700, margin: 0 }}>
                      {grupoSel.nombre}
                    </h3>
                    <p style={{ fontSize: 13, color: C.gray, margin: '4px 0 0' }}>
                      {grupoSel.mesNombre} {grupoSel.anio} · Ciclo ID: {grupoSel.idCiclo}
                      {grupoSel.ciclo && ` (${new Date(grupoSel.ciclo.fechaInicio).toLocaleDateString('es-GT',{day:'numeric',month:'short'})} - ${new Date(grupoSel.ciclo.fechaFin).toLocaleDateString('es-GT',{day:'numeric',month:'short',year:'numeric'})})`}
                    </p>
                  </div>
                  <span style={{
                    background: grupoSel.tieneAsignacion ? '#DCFCE7' : '#FEF3C7',
                    color: grupoSel.tieneAsignacion ? '#15803D' : '#92400E',
                    padding: '4px 12px', borderRadius: 20, fontSize: 12, fontWeight: 700
                  }}>
                    {grupoSel.tieneAsignacion ? '✓ Servicios asignados' : 'Pendiente'}
                  </span>
                </div>

                <div style={{ padding: '8px 22px' }}>
                  {(grupoSel.miembros || []).length === 0 ? (
                    <p style={{ textAlign: 'center', padding: 30, color: C.gray, fontSize: 14 }}>
                      No hay miembros activos en este grupo.
                    </p>
                  ) : (
                    [...(grupoSel.miembros || [])].sort((a, b) => {
                      if (a.esJefe !== b.esJefe) return a.esJefe ? -1 : 1;
                      return (b.residente?.nivelResidencia || 1) - (a.residente?.nivelResidencia || 1);
                    }).map(m => {
                      const r = m.residente;
                      if (!r) return null;
                      const nc = nCol(r.nivelResidencia);
                      const svcDisp = serviciosPermitidos(r.nivelResidencia, servicios);
                      return (
                        <div key={m.idResidente} style={{
                          display: 'flex', justifyContent: 'space-between',
                          alignItems: 'center', padding: '14px 0',
                          borderBottom: `1px solid ${C.border}`
                        }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                            <div style={{
                              ...nc, width: 32, height: 32, borderRadius: '50%',
                              display: 'flex', alignItems: 'center', justifyContent: 'center',
                              fontSize: 12, fontWeight: 700, flexShrink: 0
                            }}>
                              R{r.nivelResidencia}
                            </div>
                            <div>
                              <div style={{ fontWeight: 600, fontSize: 14 }}>
                                {r.nombre} {r.apellido}
                                {m.esJefe && (
                                  <span style={{
                                    fontSize: 10, background: '#FFFBEB', color: '#92400E',
                                    padding: '1px 6px', borderRadius: 6, marginLeft: 8, fontWeight: 700
                                  }}>★ Jefe</span>
                                )}
                              </div>
                            </div>
                          </div>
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
                            {svcDisp.map(s => (
                              <option key={s.idServicio} value={s.idServicio}>
                                {s.nombre} {s.nivelMinimo > 1 ? `(R${s.nivelMinimo}+)` : ''}
                              </option>
                            ))}
                          </select>
                        </div>
                      );
                    })
                  )}
                </div>

                <div style={{
                  padding: '16px 22px', borderTop: `1px solid ${C.border}`,
                  display: 'flex', justifyContent: 'flex-end', gap: 12
                }}>
                  <button onClick={handleGuardar} disabled={loading}
                    style={{
                      padding: '12px 32px', background: C.dark, color: '#fff',
                      border: 'none', borderRadius: 8, cursor: loading ? 'not-allowed' : 'pointer',
                      fontWeight: 700, fontSize: 14, fontFamily: 'Inter, sans-serif',
                      opacity: loading ? 0.7 : 1
                    }}>
                    {loading ? 'Guardando...' : 'Guardar servicios'}
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </Layout>
  );
}
