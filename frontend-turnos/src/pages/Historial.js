import React, { useState, useEffect } from 'react';
import Layout from '../components/Layout';
import { getTurnos, getHistorial, getCiclos, descargarRolPdf } from '../services/api';

const C = { dark: '#1e2235', gold: '#C9A227', gray: '#6b7280', border: '#e5e7eb' };

const MESES = ['', 'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

const nivelColor = (n) =>
  n === 1 ? { bg: '#E6FAF8', text: '#00B69B' } :
  n === 2 ? { bg: '#EDE8FD', text: '#6226EF' } :
             { bg: '#FDECEB', text: '#EF3826' };

const limpiarNombre = (n) => (n || '').replace(/ - .*/, '').trim();
const fmt = (f) => new Date(f).toLocaleDateString('es-GT', { day: '2-digit', month: '2-digit', year: 'numeric' });

const fmtDateTime = (f) => new Date(f).toLocaleString('es-GT', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

const trato = (nombre, genero) => {
  if (genero === 'F') return 'Dra.';
  if (genero === 'M') return 'Dr.';
  if (!nombre) return 'Dr(a).';
  return nombre.endsWith('a') || nombre.endsWith('á') ? 'Dra.' : 'Dr.';
};

const ACCION_META = {
  CAMBIO_FECHA_TURNO:        { bg: '#EFF6FF', text: '#1D4ED8', label: 'Cambio de fecha' },
  QUITAR_RESIDENTE_TURNO:    { bg: '#FEF2F2', text: '#991B1B', label: 'Quitar de turno' },
  CANCELACION_TURNO:         { bg: '#FEF2F2', text: '#991B1B', label: 'Cancelación' },
  CAMBIO_MIEMBRO_GRUPO:      { bg: '#F0FDF4', text: '#166534', label: 'Intercambio de miembro' },
  AGREGAR_MIEMBRO_GRUPO:     { bg: '#ECFDF5', text: '#065F46', label: 'Agregar miembro' },
  QUITAR_MIEMBRO_GRUPO:      { bg: '#FEF2F2', text: '#991B1B', label: 'Quitar miembro' },
  CAMBIAR_GRUPO:             { bg: '#F0FDF4', text: '#166534', label: 'Cambio de grupo' },
  CREAR_GRUPO:               { bg: '#EFF6FF', text: '#1D4ED8', label: 'Creación de grupo' },
  CREAR_CICLO:               { bg: '#F3E8FF', text: '#6B21A8', label: 'Creación de ciclo' },
  ASIGNAR_JEFE_GRUPO:        { bg: '#FFFBEB', text: '#92400E', label: 'Asignar jefe' },
  QUITAR_JEFE_GRUPO:         { bg: '#FEF2F2', text: '#991B1B', label: 'Quitar jefe' },
  ASIGNAR_MIEMBRO_MANUAL:    { bg: '#ECFDF5', text: '#065F46', label: 'Asignación manual' },
  ASIGNAR_MIEMBRO_AUTO:      { bg: '#E0F2FE', text: '#0369A1', label: 'Asignación automática' },
};
const TODAS_ACCIONES = Object.keys(ACCION_META);

const normalizarAccion = (a) => {
  if (!a) return '—';
  return a.charAt(0).toUpperCase() + a.slice(1).toLowerCase().replace(/_/g, ' ');
};

const accionMeta = (accion) =>
  ACCION_META[accion] || { bg: '#F3F4F6', text: '#374151', label: normalizarAccion(accion) };

const IconSearch  = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>;
const IconExport  = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>;
const IconClear   = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>;
const IconTurnos  = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="4" y="2" width="16" height="20" rx="2"/><path d="M8 7h8M8 11h8M8 15h5"/></svg>;
const IconAdmin   = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="10"/><path d="M12 8v4l2 2"/></svg>;
const IconChevron = ({ open }) => <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" style={{ transition: '0.2s', transform: open ? 'rotate(90deg)' : 'none' }}><polyline points="9 18 15 12 9 6"/></svg>;
const IconPrev    = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><polyline points="15 18 9 12 15 6"/></svg>;
const IconNext    = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><polyline points="9 18 15 12 9 6"/></svg>;

export default function Historial() {
  const [tab, setTab] = useState('turnos');
  const [turnosAgrupados, setTurnosAgrupados] = useState([]);
  const [histAdmin, setHistAdmin] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [cicloEtiquetas, setCicloEtiquetas] = useState({});

  const [busqueda, setBusqueda] = useState('');
  const [filtroAnio, setFiltroAnio] = useState('');
  const [filtroMes, setFiltroMes] = useState('');
  const [expandidos, setExpandidos] = useState({});
  const [pagina, setPagina] = useState(1);

  const [busquedaAdmin, setBusquedaAdmin] = useState('');
  const [filtroAccion, setFiltroAccion] = useState('');
  const [paginaAdmin, setPaginaAdmin] = useState(1);
  const [expandido, setExpandido] = useState({});

  const FILAS = 10;

  useEffect(() => {
    const cargar = async () => {
      setCargando(true);
      try {
        const [{ data: turnosData }, { data: adminData }, { data: ciclosData }] = await Promise.all([
          getTurnos(),
          getHistorial({}),
          getCiclos()
        ]);

        const etiquetas = {};
        (ciclosData || []).forEach(c => { etiquetas[c.idCiclo] = c.etiqueta || `Ciclo ${c.idCiclo}`; });
        setCicloEtiquetas(etiquetas);

        const agrupados = (turnosData || []).map(t => ({
          idTurno: t.idTurno,
          fecha: t.fecha,
          grupo: limpiarNombre(t.grupo?.nombre) || `Grupo ${t.idGrupo}`,
          ciclo: t.grupo?.idCiclo || '',
          horaInicio: t.horaInicio,
          horaFin: t.horaFin,
          tipo: t.tipo === 'FIN_DE_SEMANA' ? '24h' : '16h',
          estado: t.estado,
          residentes: (t.asignaciones || [])
            .map(a => ({
              idResidente: a.idResidente,
              nombre: a.residente?.nombre || `ID ${a.idResidente}`,
              apellido: a.residente?.apellido || '',
              nivel: a.residente?.nivelResidencia || 1,
              servicio: a.servicio?.nombre || 'Sin servicio',
              esJefe: a.residente?.esJefe || false,
              genero: a.residente?.genero || null,
            }))
            .sort((a, b) => (b.esJefe ? 1 : 0) - (a.esJefe ? 1 : 0) || b.nivel - a.nivel)
        }));

        setTurnosAgrupados(agrupados.sort((a, b) => new Date(b.fecha) - new Date(a.fecha)));
        setHistAdmin(adminData || []);
      } catch (e) {
        console.error('Error al cargar historial:', e);
      } finally {
        setCargando(false);
      }
    };
    cargar();
  }, []);

  const toggleExpand = (key) => setExpandidos(prev => ({ ...prev, [key]: !prev[key] }));

  const limpiarFiltrosTurnos = () => { setBusqueda(''); setFiltroMes(''); setFiltroAnio(''); setPagina(1); };
  const limpiarFiltrosAdmin  = () => { setBusquedaAdmin(''); setFiltroAccion(''); setPaginaAdmin(1); };

  const todosResidentes = [];
  const visto = new Set();
  turnosAgrupados.forEach(t => {
    t.residentes.forEach(r => {
      const key = `${r.nombre} ${r.apellido}`;
      if (!visto.has(key)) { visto.add(key); todosResidentes.push({ nombre: r.nombre, apellido: r.apellido, key }); }
    });
  });

  const filtradosTurnos = turnosAgrupados.filter(t => {
    const b = busqueda.toLowerCase().trim();
    const fechaStr = t.fecha?.toString() || '';
    const matchBusqueda = !b || t.grupo?.toLowerCase().includes(b) ||
      t.residentes.some(r => `${r.nombre} ${r.apellido}`.toLowerCase().includes(b));
    const matchAnio = !filtroAnio || parseInt(fechaStr.substring(0, 4)) === Number(filtroAnio);
    const matchMes  = !filtroMes  || parseInt(fechaStr.substring(5, 7)) === Number(filtroMes);
    return matchBusqueda && matchAnio && matchMes;
  });

  const totalPaginasTurnos = Math.ceil(filtradosTurnos.length / FILAS);
  const paginadosTurnos = filtradosTurnos.slice((pagina - 1) * FILAS, pagina * FILAS);

  const accionesUnicas = TODAS_ACCIONES;

  const filtradosAdmin = histAdmin.filter(h => {
    const b = busquedaAdmin.toLowerCase().trim();
    const matchBusqueda = !b || (h.detalle || '').toLowerCase().includes(b) || (h.accion || '').toLowerCase().includes(b);
    const matchAccion   = !filtroAccion || h.accion === filtroAccion;
    return matchBusqueda && matchAccion;
  });

  const totalPaginasAdmin = Math.ceil(filtradosAdmin.length / FILAS);
  const paginadosAdmin = filtradosAdmin.slice((paginaAdmin - 1) * FILAS, paginaAdmin * FILAS);

  const exportarPDF = () => {
    const mes  = filtroMes  ? Number(filtroMes)  : new Date().getMonth() + 1;
    const anio = filtroAnio ? Number(filtroAnio) : new Date().getFullYear();
    descargarRolPdf(anio, mes);
  };

  const textoExportar = () => {
    const partes = [];
    if (filtroMes)  partes.push(MESES[Number(filtroMes)]);
    if (filtroAnio) partes.push(filtroAnio);
    return partes.length > 0 ? `Exportar ${partes.join(' ')}` : 'Exportar mes actual';
  };

  const hayFiltrosTurnos = busqueda || filtroMes || filtroAnio;
  const hayFiltrosAdmin  = busquedaAdmin || filtroAccion;

  return (
    <Layout>
      <h1 style={{ fontSize: 24, fontWeight: 700, color: C.dark, marginBottom: 20 }}>Historial</h1>

      <div style={{ display: 'flex', gap: 4, marginBottom: 20, background: '#f3f4f6', padding: 4, borderRadius: 10, width: 'fit-content' }}>
        {[
          { k: 'turnos', l: 'Historial',     icon: <IconTurnos /> },
          { k: 'admin',  l: 'Historial Administrativo', icon: <IconAdmin /> },
        ].map(t => (
          <button key={t.k} onClick={() => setTab(t.k)} style={{
            padding: '10px 20px', border: 'none', borderRadius: 8, cursor: 'pointer',
            fontSize: 14, fontWeight: 600, fontFamily: 'Inter, sans-serif',
            background: tab === t.k ? C.dark : 'transparent',
            color: tab === t.k ? '#fff' : C.gray,
            display: 'flex', alignItems: 'center', gap: 8,
          }}>{t.icon}{t.l}</button>
        ))}
      </div>

      {tab === 'turnos' && (
        <div style={{ background: '#fff', borderRadius: 12, border: `1px solid ${C.border}`, overflow: 'hidden' }}>
          <div style={{ padding: '14px 18px', display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap', borderBottom: `1px solid ${C.border}` }}>
            <div style={{ position: 'relative', flex: 1, minWidth: 220 }}>
              <span style={{ position: 'absolute', left: 12, top: 10, color: C.gray }}><IconSearch /></span>
              <input
                placeholder="Buscar grupo o residente..."
                value={busqueda}
                onChange={e => { setBusqueda(e.target.value); setPagina(1); }}
                list="residentes-list"
                style={{ padding: '9px 12px 9px 34px', border: `1px solid ${C.border}`, borderRadius: 8, fontSize: 13, outline: 'none', width: '100%', boxSizing: 'border-box' }} />
              <datalist id="residentes-list">
                {todosResidentes.map(r => <option key={r.key} value={`${r.nombre} ${r.apellido}`} />)}
              </datalist>
            </div>

            <select value={filtroMes} onChange={e => { setFiltroMes(e.target.value); setPagina(1); }}
              style={{ padding: '9px 12px', border: `1px solid ${C.border}`, borderRadius: 8, fontSize: 13, outline: 'none', background: '#fff' }}>
              <option value="">Todos los meses</option>
              {MESES.slice(1).map((m, i) => <option key={i + 1} value={i + 1}>{m}</option>)}
            </select>

            <input type="number" placeholder="Año" value={filtroAnio}
              onChange={e => { setFiltroAnio(e.target.value); setPagina(1); }}
              style={{ padding: '9px 12px', border: `1px solid ${C.border}`, borderRadius: 8, fontSize: 13, width: 90, outline: 'none' }} />

            {hayFiltrosTurnos && (
              <button onClick={limpiarFiltrosTurnos}
                style={{ padding: '9px 12px', background: 'transparent', color: C.gray, border: `1px solid ${C.border}`, borderRadius: 8, cursor: 'pointer', fontSize: 13, display: 'flex', alignItems: 'center', gap: 4 }}>
                <IconClear /> Limpiar
              </button>
            )}

            <button onClick={exportarPDF}
              style={{ padding: '9px 16px', background: '#4a4a4a', color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontSize: 13, display: 'flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap' }}>
              <IconExport /> {textoExportar()}
            </button>
          </div>

          {hayFiltrosTurnos && (
            <div style={{ padding: '8px 18px', background: '#f9fafb', fontSize: 12, color: C.gray, borderBottom: `1px solid ${C.border}` }}>
              Mostrando {filtradosTurnos.length} turno{filtradosTurnos.length !== 1 ? 's' : ''}
              {busqueda  && <> con "<strong>{busqueda}</strong>"</>}
              {filtroMes && <> en <strong>{MESES[Number(filtroMes)]}</strong></>}
              {filtroAnio && <> de <strong>{filtroAnio}</strong></>}
            </div>
          )}

          {cargando ? (
            <div style={{ padding: 36, textAlign: 'center', color: C.gray, fontSize: 13 }}>Cargando...</div>
          ) : paginadosTurnos.length === 0 ? (
            <div style={{ padding: 36, textAlign: 'center', color: C.gray }}>Sin registros.</div>
          ) : paginadosTurnos.map(t => {
            const key = `turno-${t.idTurno}`;
            const abierto = expandidos[key];
            return (
              <div key={key} style={{ borderBottom: '1px solid #f3f4f6' }}>
                <div onClick={() => toggleExpand(key)}
                  style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 18px', cursor: 'pointer', fontSize: 13, transition: 'background 0.12s' }}
                  onMouseEnter={e => e.currentTarget.style.background = '#f9fafb'}
                  onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                  <div style={{ width: 18, display: 'flex', justifyContent: 'center', color: C.gray, flexShrink: 0 }}>
                    <IconChevron open={abierto} />
                  </div>
                  <div style={{ minWidth: 100, fontWeight: 500, color: '#374151' }}>{fmt(t.fecha)}</div>
                  <div style={{ fontWeight: 700, color: '#C9A227', minWidth: 100 }}>{limpiarNombre(t.grupo)}</div>
                  <div style={{ fontSize: 12, color: C.gray, minWidth: 100 }}>{t.ciclo ? (cicloEtiquetas[t.ciclo] || `Ciclo ${t.ciclo}`) : '—'}</div>
                  <div style={{ flex: 1 }}>
                    <span style={{
                      background: t.tipo === '24h' ? '#DBEAFE' : '#DCFCE7',
                      color: t.tipo === '24h' ? '#1D4ED8' : '#15803D',
                      padding: '3px 10px', borderRadius: 10, fontSize: 11, fontWeight: 600
                    }}>{t.horaInicio} – {t.horaFin} · {t.tipo}</span>
                  </div>
                  <div style={{ fontSize: 12, color: C.gray, whiteSpace: 'nowrap' }}>{t.residentes.length} residente{t.residentes.length !== 1 ? 's' : ''}</div>
                </div>
                {abierto && (
                  <div style={{ background: '#fafafa', padding: '4px 18px 12px 48px', display: 'flex', flexDirection: 'column', gap: 4 }}>
                    {t.residentes.map((r, idx) => {
                      const nc = nivelColor(r.nivel);
                      return (
                        <div key={`${key}-r-${idx}`} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px', background: '#fff', borderRadius: 8, border: '1px solid #f3f4f6' }}>
                          <div style={{
                            width: 30, height: 30, borderRadius: '50%', background: nc.bg, color: nc.text,
                            display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 11, flexShrink: 0
                          }}>R{r.nivel}</div>
                          <div style={{ flex: 1 }}>
                            <span style={{ fontWeight: r.esJefe ? 700 : 500, fontSize: 13 }}>
                              {trato(r.nombre, r.genero)} {r.nombre} {r.apellido}
                            </span>
                            {r.esJefe && <span style={{ fontSize: 10, background: '#FFFBEB', color: '#92400E', padding: '1px 6px', borderRadius: 6, marginLeft: 6, fontWeight: 700 }}>★ Jefe</span>}
                          </div>
                          <div style={{ fontSize: 12, color: C.gray }}>{r.servicio}</div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}

          <div style={{ padding: '12px 18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: `1px solid ${C.border}`, fontSize: 13, color: C.gray }}>
            <span>
              {filtradosTurnos.length > 0
                ? `${(pagina - 1) * FILAS + 1}–${Math.min(pagina * FILAS, filtradosTurnos.length)} de ${filtradosTurnos.length} turnos`
                : '0 resultados'}
            </span>
            <div style={{ display: 'flex', gap: 8 }}>
              <button onClick={() => setPagina(p => Math.max(1, p - 1))} disabled={pagina === 1}
                style={{ width: 32, height: 32, border: `1px solid ${C.border}`, borderRadius: 6, background: pagina === 1 ? '#f9fafb' : '#fff', cursor: pagina === 1 ? 'default' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: C.gray }}>
                <IconPrev />
              </button>
              <button onClick={() => setPagina(p => Math.min(totalPaginasTurnos || 1, p + 1))} disabled={pagina >= totalPaginasTurnos}
                style={{ width: 32, height: 32, border: `1px solid ${C.border}`, borderRadius: 6, background: pagina >= totalPaginasTurnos ? '#f9fafb' : '#fff', cursor: pagina >= totalPaginasTurnos ? 'default' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: C.gray }}>
                <IconNext />
              </button>
            </div>
          </div>
        </div>
      )}

      {tab === 'admin' && (
        <div style={{ background: '#fff', borderRadius: 12, border: `1px solid ${C.border}`, overflow: 'hidden' }}>
          <div style={{ padding: '14px 18px', display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap', borderBottom: `1px solid ${C.border}` }}>
            <div style={{ position: 'relative', flex: 1, minWidth: 220 }}>
              <span style={{ position: 'absolute', left: 12, top: 10, color: C.gray }}><IconSearch /></span>
              <input
                placeholder="Buscar en el detalle..."
                value={busquedaAdmin}
                onChange={e => { setBusquedaAdmin(e.target.value); setPaginaAdmin(1); }}
                style={{ padding: '9px 12px 9px 34px', border: `1px solid ${C.border}`, borderRadius: 8, fontSize: 13, outline: 'none', width: '100%', boxSizing: 'border-box' }} />
            </div>

            <select value={filtroAccion} onChange={e => { setFiltroAccion(e.target.value); setPaginaAdmin(1); }}
              style={{ padding: '9px 12px', border: `1px solid ${C.border}`, borderRadius: 8, fontSize: 13, outline: 'none', background: '#fff', minWidth: 200 }}>
              <option value="">Todas las acciones</option>
              {accionesUnicas.map(a => (
                <option key={a} value={a}>{accionMeta(a).label}</option>
              ))}
            </select>

            {hayFiltrosAdmin && (
              <button onClick={limpiarFiltrosAdmin}
                style={{ padding: '9px 12px', background: 'transparent', color: C.gray, border: `1px solid ${C.border}`, borderRadius: 8, cursor: 'pointer', fontSize: 13, display: 'flex', alignItems: 'center', gap: 4 }}>
                <IconClear /> Limpiar
              </button>
            )}
          </div>

          {hayFiltrosAdmin && (
            <div style={{ padding: '8px 18px', background: '#f9fafb', fontSize: 12, color: C.gray, borderBottom: `1px solid ${C.border}` }}>
              Mostrando {filtradosAdmin.length} registro{filtradosAdmin.length !== 1 ? 's' : ''}
            </div>
          )}

          {cargando ? (
            <div style={{ padding: 36, textAlign: 'center', color: C.gray }}>Cargando...</div>
          ) : paginadosAdmin.length === 0 ? (
            <div style={{ padding: 36, textAlign: 'center', color: C.gray }}>Sin registros.</div>
          ) : paginadosAdmin.map(h => {
            const meta = accionMeta(h.accion);
            const partes = (h.detalle || '').split('|||');
            const tieneDetalles = partes.length > 1;
            const exp = expandido[h.idHistorial];
            return (
              <div key={h.idHistorial || Math.random()}
                style={{ padding: '14px 18px', borderBottom: '1px solid #f3f4f6', display: 'flex', gap: 16, alignItems: 'flex-start' }}>
                <div style={{ minWidth: 130, fontSize: 12, color: C.gray, paddingTop: 2 }}>
                  {fmtDateTime(h.fecha)}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                    <span style={{
                      background: meta.bg, color: meta.text,
                      padding: '2px 10px', borderRadius: 12, fontSize: 11, fontWeight: 700
                    }}>{meta.label}</span>
                    <span style={{ fontSize: 12, color: C.gray }}>Coordinador #{h.idCoordinador}</span>
                  </div>
                  <div style={{ fontSize: 13, color: '#374151', lineHeight: 1.5 }}>
                    {partes[0] || '—'}
                  </div>
                  {tieneDetalles && (
                    <div style={{ marginTop: 6 }}>
                      <button onClick={() => setExpandido(p => ({ ...p, [h.idHistorial]: !exp }))}
                        style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 12, color: '#6366F1', fontFamily: 'Inter, sans-serif', padding: 0, display: 'flex', alignItems: 'center', gap: 4 }}>
                        {exp ? '▲ Ocultar detalles' : '▼ Ver detalles'}
                      </button>
                      {exp && (
                        <div style={{ marginTop: 6, padding: '8px 12px', background: '#F9FAFB', borderRadius: 8, fontSize: 13, color: '#374151', lineHeight: 1.6 }}>
                          {partes[1]}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          <div style={{ padding: '12px 18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: `1px solid ${C.border}`, fontSize: 13, color: C.gray }}>
            <span>
              {filtradosAdmin.length > 0
                ? `${(paginaAdmin - 1) * FILAS + 1}–${Math.min(paginaAdmin * FILAS, filtradosAdmin.length)} de ${filtradosAdmin.length} registros`
                : '0 resultados'}
            </span>
            <div style={{ display: 'flex', gap: 8 }}>
              <button onClick={() => setPaginaAdmin(p => Math.max(1, p - 1))} disabled={paginaAdmin === 1}
                style={{ width: 32, height: 32, border: `1px solid ${C.border}`, borderRadius: 6, background: paginaAdmin === 1 ? '#f9fafb' : '#fff', cursor: paginaAdmin === 1 ? 'default' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: C.gray }}>
                <IconPrev />
              </button>
              <button onClick={() => setPaginaAdmin(p => Math.min(totalPaginasAdmin || 1, p + 1))} disabled={paginaAdmin >= totalPaginasAdmin}
                style={{ width: 32, height: 32, border: `1px solid ${C.border}`, borderRadius: 6, background: paginaAdmin >= totalPaginasAdmin ? '#f9fafb' : '#fff', cursor: paginaAdmin >= totalPaginasAdmin ? 'default' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: C.gray }}>
                <IconNext />
              </button>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}