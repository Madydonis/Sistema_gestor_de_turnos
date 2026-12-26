import { useState, useEffect } from 'react';
import Layout from '../components/Layout';
import { getResidentes, crearResidente, editarResidente, resetearContrasena } from '../services/api';
import { Toast, useMensaje } from '../components/Toast';
 
const ESTADOS = ['ACTIVO', 'INACTIVO', 'VACACIONES', 'ROTACION_EXTERNA', 'RECESO'];
const ESTADO_LABEL = { ACTIVO: 'Activo', INACTIVO: 'Inactivo', VACACIONES: 'Vacaciones', ROTACION_EXTERNA: 'Rotación externa', RECESO: 'Receso' };
const NIVELES = [{ v: 1, l: 'R1 — Primer año' }, { v: 2, l: 'R2 — Segundo año' }, { v: 3, l: 'R3 — Tercer año' }];
const PREFIJOS_TEL = ['+502', '+504', '+505'];
const TEL_DIGITS = (v) => (v || '').replace(/[^\d]/g, '');
const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const OPCIONES_FILAS = [5, 10, 20];
 
const nivelColor = (n) => ({
  1: { bg: '#E6FAF8', text: '#00B69B' },
  2: { bg: '#EDE8FD', text: '#6226EF' },
  3: { bg: '#FDECEB', text: '#EF3826' },
}[n] || { bg: '#f3f4f6', text: '#6b7280' });
 
const estadoColor = (e) => ({
  ACTIVO:           { bg: '#dcfce7', text: '#15803d' },
  INACTIVO:         { bg: '#f3f4f6', text: '#6b7280' },
  VACACIONES:       { bg: '#FFF3CD', text: '#856404' },
  ROTACION_EXTERNA: { bg: '#fef3c7', text: '#92400e' },
  RECESO:           { bg: '#e0f2fe', text: '#0369a1' },
}[e] || { bg: '#f3f4f6', text: '#6b7280' });
 
const nivelLabel = (n) => n === 1 ? 'R1' : n === 2 ? 'R2' : 'R3';
 
const vacioForm = {
  nombre: '', apellido: '', colegiado: '', correoElectronico: '',
  numeroTelefono: '', prefijoTelefono: '+502', nivelResidencia: 1, esJefeGrupo: false, estado: 'ACTIVO'
};
 
const inputStyle = {
  width: '100%', padding: '10px 12px', border: '1px solid #e5e7eb',
  borderRadius: 8, fontSize: 14, marginBottom: 14, outline: 'none',
  fontFamily: 'Inter, sans-serif', boxSizing: 'border-box', color: '#111827',
};
 
export default function GestorResidentes() {
  const { msg, mostrar, cerrar } = useMensaje();
  const [residentes, setResidentes]     = useState([]);
  const [vista, setVista]               = useState('lista');
  const [seleccionado, setSeleccionado] = useState(null);
  const [form, setForm]                 = useState(vacioForm);
  const [busqueda, setBusqueda]         = useState('');
  const [filtroNivel, setFiltroNivel]   = useState('');
  const [loading, setLoading]           = useState(false);
  const [error, setError]               = useState('');
  const [erroresCampos, setErroresCampos] = useState({});
  const [confirmandoReset, setConfirmandoReset] = useState(false);
  const [reseteando, setReseteando]      = useState(false);
  const [filasPorPagina, setFilasPorPagina] = useState(5);
  const [pagina, setPagina]             = useState(1);
 
  useEffect(() => { cargar(); }, []);
 
  const cargar = async () => {
    try {
      const { data } = await getResidentes();
      setResidentes(data);
    } catch { setError('Error al cargar residentes.'); }
  };
 
  const filtrados = residentes.filter(r => {
    const matchBusqueda = `${r.nombre} ${r.apellido} ${r.colegiado}`.toLowerCase().includes(busqueda.toLowerCase());
    const matchNivel    = filtroNivel === '' || r.nivelResidencia === Number(filtroNivel);
    return matchBusqueda && matchNivel;
  });
 
  const totalPaginas = Math.ceil(filtrados.length / filasPorPagina);
  const paginados    = filtrados.slice((pagina - 1) * filasPorPagina, pagina * filasPorPagina);
 
  const handleResetContrasena = async () => {
    setReseteando(true);
    try {
      await resetearContrasena(seleccionado.idResidente);
      setConfirmandoReset(false);
      mostrar('Contraseña reseteada. El residente deberá crear una nueva al iniciar sesión.', 'success');
    } catch {
      mostrar('Error al resetear la contraseña.', 'error');
    } finally { setReseteando(false); }
  };

  const validarForm = () => {
    const errs = {};
    if (form.numeroTelefono) {
      const d = TEL_DIGITS(form.numeroTelefono);
      if (d.length > 0 && d.length < 8) errs.numeroTelefono = 'El teléfono debe tener al menos 8 dígitos.';
      if (d.length > 15) errs.numeroTelefono = 'El teléfono no puede tener más de 15 dígitos.';
    }
    if (!EMAIL_REGEX.test(form.correoElectronico)) errs.correoElectronico = 'Correo electrónico no válido.';
    if (form.colegiado && !/^\d+$/.test(form.colegiado)) errs.colegiado = 'El colegiado debe contener solo dígitos.';
    setErroresCampos(errs);
    return Object.keys(errs).length === 0;
  };

  const handleGuardar = async (e) => {
    e.preventDefault();
    if (!validarForm()) return;
    setLoading(true); setError('');
    const telNum = form.numeroTelefono?.trim() || '';
    const datos = {
      ...form,
      numeroTelefono: telNum ? `${form.prefijoTelefono || '+502'} ${telNum}` : '',
      esJefeGrupo: form.nivelResidencia === 3 ? form.esJefeGrupo : false,
      contrasena: form.colegiado || '0000',
    };
    try {
      if (vista === 'crear') {
        await crearResidente(datos);
      } else {
        await editarResidente(seleccionado.idResidente, { ...datos, idResidente: seleccionado.idResidente });
      }
      await cargar();
      setVista('lista');
      setForm(vacioForm);
    } catch (err) {
      setError(err.response?.data?.message || 'Error al guardar.');
    } finally { setLoading(false); }
  };
 
 
  
  if (vista === 'detalle') return (
    <Layout>
      <Toast texto={msg.texto} tipo={msg.tipo} onClose={cerrar} />
      <div style={{ maxWidth: 560, margin: '0 auto' }}>
        <button onClick={() => { setVista('lista'); setError(''); setErroresCampos({}); }} style={{ background: 'none', border: 'none', color: '#2563eb', cursor: 'pointer', fontSize: 14, marginBottom: 20 }}>← Volver</button>
        <div style={{ background: '#fff', borderRadius: 16, padding: 32, boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 24 }}>
            <div style={{ width: 56, height: 56, borderRadius: '50%', background: '#303C63', color: '#F8D78E', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, fontWeight: 700 }}>
              {seleccionado?.nombre?.[0]}
            </div>
            <div>
              <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 4 }}>{seleccionado?.nombre} {seleccionado?.apellido}</h2>
              <div style={{ display: 'flex', gap: 8 }}>
                <span style={{ background: nivelColor(seleccionado?.nivelResidencia).bg, color: nivelColor(seleccionado?.nivelResidencia).text, padding: '3px 10px', borderRadius: 12, fontSize: 12, fontWeight: 700 }}>
                  {nivelLabel(seleccionado?.nivelResidencia)}
                </span>
                <span style={{ background: estadoColor(seleccionado?.estado).bg, color: estadoColor(seleccionado?.estado).text, padding: '3px 10px', borderRadius: 12, fontSize: 12, fontWeight: 600 }}>
                  {ESTADO_LABEL[seleccionado?.estado] || seleccionado?.estado}
                </span>
              </div>
            </div>
          </div>
          {[
            ['No. Colegiado', seleccionado?.colegiado],
            ['Correo', seleccionado?.correoElectronico],
            ['Teléfono', seleccionado?.numeroTelefono || '—'],
            ...(seleccionado?.nivelResidencia === 3 ? [['Jefe de grupo', seleccionado?.esJefeGrupo ? 'Sí ★' : 'No']] : []),
            ['Último turno', seleccionado?.ultimoTurno ? new Date(seleccionado.ultimoTurno).toLocaleDateString('es-GT') : 'Sin turnos'],
            ['Turnos este mes', seleccionado?.numeroTurnosMes ?? 0],
          ].map(([k, v]) => (
            <div key={k} style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 0', borderBottom: '1px solid #f3f4f6', fontSize: 14 }}>
              <span style={{ color: '#6b7280' }}>{k}</span>
              <span style={{ fontWeight: 500 }}>{v}</span>
            </div>
          ))}
           <div style={{ display: 'flex', gap: 12, marginTop: 24 }}>
            <button onClick={() => {
              const tel = seleccionado?.numeroTelefono || '';
              const parts = tel.match(/^(\+?\d{3})\s*(.*)/);
              const parsed = parts ? { prefijoTelefono: parts[1], numeroTelefono: parts[2] || '' } : { prefijoTelefono: '+502', numeroTelefono: tel };
              setForm({ ...seleccionado, ...parsed }); setVista('editar'); setError(''); setErroresCampos({});
            }}
              style={{ flex: 1, padding: 10, background: '#252733', color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600 }}>
              Editar
            </button>
            <button onClick={() => setConfirmandoReset(true)}
              style={{ flex: 1, padding: 10, background: '#dc2626', color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600 }}>
              Resetear contraseña
            </button>
          </div>

          {confirmandoReset && (
            <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
              <div style={{ background: '#fff', borderRadius: 16, padding: 28, maxWidth: 400, width: '90%', boxShadow: '0 4px 24px rgba(0,0,0,0.15)' }}>
                <h3 style={{ margin: '0 0 8px', fontSize: 18, fontWeight: 700 }}>Resetear contraseña</h3>
                <p style={{ fontSize: 14, color: '#6b7280', marginBottom: 20 }}>
                  Se eliminará la contraseña de <strong>{seleccionado?.nombre} {seleccionado?.apellido}</strong>.
                  El residente deberá crear una nueva al iniciar sesión.
                </p>
                <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
                  <button onClick={() => setConfirmandoReset(false)} disabled={reseteando}
                    style={{ padding: '8px 20px', background: '#f3f4f6', color: '#374151', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600 }}>
                    Cancelar
                  </button>
                  <button onClick={handleResetContrasena} disabled={reseteando}
                    style={{ padding: '8px 20px', background: '#dc2626', color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600, opacity: reseteando ? 0.6 : 1 }}>
                    {reseteando ? 'Reseteando...' : 'Sí, resetear'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
 
  if (vista === 'crear' || vista === 'editar') return (
    <Layout>
      <Toast texto={msg.texto} tipo={msg.tipo} onClose={cerrar} />
      <div style={{ maxWidth: 540, margin: '0 auto' }}>
        <button onClick={() => setVista('lista')} style={{ background: 'none', border: 'none', color: '#2563eb', cursor: 'pointer', fontSize: 14, marginBottom: 20 }}>← Volver</button>
        <div style={{ background: '#fff', borderRadius: 16, padding: 32, boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}>
          <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 6 }}>
            {vista === 'crear' ? 'Agregar Estudiante' : 'Editar Estudiante'}
          </h2>
          {vista === 'crear' && (
            <p style={{ fontSize: 13, color: '#6b7280', marginBottom: 20 }}>
              La contraseña inicial será el número de colegiado. El residente puede cambiarla en su primer inicio de sesión.
            </p>
          )}
          {error && (
            <div style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', padding: '10px 14px', borderRadius: 8, fontSize: 13, marginBottom: 16 }}>
              {error}
            </div>
          )}
          <form onSubmit={handleGuardar}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div>
                <label style={{ fontSize: 12, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 4 }}>Nombre *</label>
                <input style={inputStyle} value={form.nombre} onChange={e => setForm({ ...form, nombre: e.target.value })} required />
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 4 }}>Apellido *</label>
                <input style={inputStyle} value={form.apellido} onChange={e => setForm({ ...form, apellido: e.target.value })} required />
              </div>
            </div>
 
            <label style={{ fontSize: 12, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 4 }}>No. Colegiado</label>
            <input style={inputStyle} placeholder="Opcional" value={form.colegiado} onChange={e => { setForm({ ...form, colegiado: e.target.value }); setErroresCampos({ ...erroresCampos, colegiado: '' }); }} />
            {erroresCampos.colegiado && <span style={{ color: '#DC2626', fontSize: 11, marginTop: -10, display: 'block', marginBottom: 14 }}>{erroresCampos.colegiado}</span>}

            <label style={{ fontSize: 12, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 4 }}>Correo electrónico *</label>
            <input type="email" style={{ ...inputStyle, borderColor: erroresCampos.correoElectronico ? '#DC2626' : '#e5e7eb' }} value={form.correoElectronico} onChange={e => { setForm({ ...form, correoElectronico: e.target.value }); setErroresCampos({ ...erroresCampos, correoElectronico: '' }); }} required />
            {erroresCampos.correoElectronico && <span style={{ color: '#DC2626', fontSize: 11, marginTop: -10, display: 'block', marginBottom: 14 }}>{erroresCampos.correoElectronico}</span>}

            <label style={{ fontSize: 12, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 4 }}>Teléfono</label>
            <div style={{ display: 'flex', gap: 4, marginBottom: 14 }}>
              <select value={form.prefijoTelefono || '+502'} onChange={e => setForm({ ...form, prefijoTelefono: e.target.value })}
                style={{ width: 72, padding: '10px 4px', border: `1px solid ${erroresCampos.numeroTelefono ? '#DC2626' : '#e5e7eb'}`, borderRadius: 8, fontSize: 14, outline: 'none', fontFamily: 'Inter, sans-serif', boxSizing: 'border-box', color: '#111827' }}>
                {PREFIJOS_TEL.map(p => <option key={p} value={p}>{p}</option>)}
              </select>
              <input style={{ flex: 1, ...inputStyle, borderColor: erroresCampos.numeroTelefono ? '#DC2626' : '#e5e7eb', marginBottom: 0 }}
                placeholder="Número" value={form.numeroTelefono} onChange={e => { setForm({ ...form, numeroTelefono: e.target.value.replace(/\D/g, '') }); setErroresCampos({ ...erroresCampos, numeroTelefono: '' }); }} />
            </div>
            {erroresCampos.numeroTelefono && <span style={{ color: '#DC2626', fontSize: 11, marginTop: -10, display: 'block', marginBottom: 14 }}>{erroresCampos.numeroTelefono}</span>}
 
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div>
                <label style={{ fontSize: 12, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 4 }}>Año de residencia *</label>
                <select style={{ ...inputStyle, marginBottom: 0 }} value={form.nivelResidencia}
                  onChange={e => setForm({ ...form, nivelResidencia: Number(e.target.value), esJefeGrupo: false })}>
                  {NIVELES.map(n => <option key={n.v} value={n.v}>{n.l}</option>)}
                </select>
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 4 }}>Estado</label>
                <select style={{ ...inputStyle, marginBottom: 0 }} value={form.estado} onChange={e => setForm({ ...form, estado: e.target.value })}>
                  {ESTADOS.map(e => <option key={e} value={e}>{ESTADO_LABEL[e] || e}</option>)}
                </select>
              </div>
            </div>
 
            {form.nivelResidencia === 3 && (
              <div style={{ marginTop: 14, display: 'flex', alignItems: 'center', gap: 8, padding: '10px 12px', background: '#f9fafb', borderRadius: 8, border: '1px solid #e5e7eb' }}>
                <input type="checkbox" id="esJefe" checked={form.esJefeGrupo}
                  onChange={e => setForm({ ...form, esJefeGrupo: e.target.checked })} />
                <label htmlFor="esJefe" style={{ fontSize: 14, color: '#374151', cursor: 'pointer' }}>
                  ★ Es jefe de grupo (R3)
                </label>
              </div>
            )}
 
            <button type="submit" disabled={loading}
              style={{ width: '100%', marginTop: 22, padding: 12, background: '#252733', color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 700, fontSize: 15, fontFamily: 'Inter, sans-serif' }}>
              {loading ? 'Guardando...' : vista === 'crear' ? 'Agregar Estudiante' : 'Guardar cambios'}
            </button>
          </form>
        </div>
      </div>
    </Layout>
  );
 
  return (
    <Layout>
      <Toast texto={msg.texto} tipo={msg.tipo} onClose={cerrar} />
      <h2 style={{ fontSize: 22, fontWeight: 700, marginBottom: 20 }}>Gestor de Estudiantes</h2>
 
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, color: '#374151' }}>
            <span>Mostrar</span>
            <select value={filasPorPagina}
              onChange={e => { setFilasPorPagina(Number(e.target.value)); setPagina(1); }}
              style={{ padding: '4px 8px', border: '1px solid #e5e7eb', borderRadius: 6, fontSize: 14, outline: 'none' }}>
              {OPCIONES_FILAS.map(n => <option key={n} value={n}>{n}</option>)}
            </select>
            <span>filas por página</span>
          </div>
 
          <div style={{ display: 'flex', gap: 6 }}>
            {[{ v: '', l: 'Todos' }, { v: '1', l: 'R1' }, { v: '2', l: 'R2' }, { v: '3', l: 'R3' }].map(op => {
              const active = filtroNivel === op.v;
              const nc = op.v ? nivelColor(Number(op.v)) : null;
              return (
                <button key={op.v}
                  onClick={() => { setFiltroNivel(op.v); setPagina(1); }}
                  style={{
                    padding: '4px 14px', border: 'none', borderRadius: 20, cursor: 'pointer',
                    fontSize: 12, fontWeight: 600, fontFamily: 'Inter, sans-serif',
                    background: active ? (nc ? nc.bg : '#252733') : '#f3f4f6',
                    color: active ? (nc ? nc.text : '#fff') : '#6b7280',
                    outline: active ? `1.5px solid ${nc ? nc.text : '#252733'}` : 'none',
                    transition: 'all 0.15s',
                  }}>
                  {op.l}
                </button>
              );
            })}
          </div>
        </div>
 
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 14, color: '#374151' }}>Buscar:</span>
          <input value={busqueda}
            onChange={e => { setBusqueda(e.target.value); setPagina(1); }}
            style={{ padding: '7px 12px', border: '1px solid #e5e7eb', borderRadius: 8, fontSize: 14, outline: 'none', width: 200, fontFamily: 'Inter, sans-serif' }}
          />
        </div>
      </div>
 
      <div style={{ background: '#fff', borderRadius: 12, boxShadow: '0 1px 4px rgba(0,0,0,0.06)', overflow: 'hidden', marginBottom: 16 }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
          <thead>
            <tr style={{ background: '#fff' }}>
              {['Nombre', 'No. Colegiado', 'Año', 'Teléfono', 'Estado'].map(h => (
                <th key={h} style={{ padding: '13px 16px', textAlign: 'left', fontWeight: 600, color: '#374151', borderBottom: '1px solid #e5e7eb', fontSize: 13 }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {paginados.map((r) => {
              const nc = nivelColor(r.nivelResidencia);
              const ec = estadoColor(r.estado);
              return (
                <tr key={r.idResidente}
                  style={{ background: '#fff', cursor: 'pointer', transition: 'background 0.1s' }}
                  onClick={() => { setSeleccionado(r); setVista('detalle'); }}
                  onMouseEnter={e => e.currentTarget.style.background = '#f9fafb'}
                  onMouseLeave={e => e.currentTarget.style.background = '#fff'}>
                  <td style={{ padding: '13px 16px', borderBottom: '1px solid #f3f4f6', fontWeight: 500, color: '#111827' }}>
                    {r.nombre} {r.apellido}
                    {r.esJefeGrupo && r.nivelResidencia === 3 && (
                      <span style={{ fontSize: 10, background: '#fef3c7', color: '#92400e', padding: '1px 6px', borderRadius: 8, marginLeft: 6, fontWeight: 700 }}>★ Jefe</span>
                    )}
                  </td>
                  <td style={{ padding: '13px 16px', borderBottom: '1px solid #f3f4f6', color: '#374151' }}>{r.colegiado}</td>
                  <td style={{ padding: '13px 16px', borderBottom: '1px solid #f3f4f6' }}>
                    <span style={{ background: nc.bg, color: nc.text, padding: '3px 10px', borderRadius: 12, fontSize: 12, fontWeight: 700 }}>
                      R{r.nivelResidencia}
                    </span>
                  </td>
                  <td style={{ padding: '13px 16px', borderBottom: '1px solid #f3f4f6', color: '#374151' }}>
                    {r.numeroTelefono || '—'}
                  </td>
                  <td style={{ padding: '13px 16px', borderBottom: '1px solid #f3f4f6' }}>
                    <span style={{ background: ec.bg, color: ec.text, padding: '3px 10px', borderRadius: 12, fontSize: 12, fontWeight: 600 }}>
                      {ESTADO_LABEL[r.estado] || r.estado}
                    </span>
                  </td>
                </tr>
              );
            })}
            {paginados.length === 0 && (
              <tr>
                <td colSpan={5} style={{ padding: 28, color: '#9ca3af', fontSize: 14, textAlign: 'center' }}>
                  No se encontraron residentes.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
 
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <button onClick={() => { setForm(vacioForm); setVista('crear'); setError(''); setErroresCampos({}); }}
          style={{ padding: '10px 22px', background: '#252733', color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontSize: 14, fontFamily: 'Inter, sans-serif' }}>
          + Agregar Estudiante
        </button>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 14, color: '#6b7280' }}>
          <span>{filtrados.length > 0 ? `${(pagina - 1) * filasPorPagina + 1}-${Math.min(pagina * filasPorPagina, filtrados.length)} de ${filtrados.length}` : '0 resultados'}</span>
          <button onClick={() => setPagina(p => Math.max(1, p - 1))} disabled={pagina === 1}
            style={{ width: 28, height: 28, border: '1px solid #e5e7eb', borderRadius: 6, background: pagina === 1 ? '#f9fafb' : '#fff', cursor: pagina === 1 ? 'default' : 'pointer', fontSize: 16, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#374151' }}>
            ‹
          </button>
          <button onClick={() => setPagina(p => Math.min(totalPaginas, p + 1))} disabled={pagina >= totalPaginas}
            style={{ width: 28, height: 28, border: '1px solid #e5e7eb', borderRadius: 6, background: pagina >= totalPaginas ? '#f9fafb' : '#fff', cursor: pagina >= totalPaginas ? 'default' : 'pointer', fontSize: 16, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#374151' }}>
            ›
          </button>
        </div>
      </div>
    </Layout>
  );
}