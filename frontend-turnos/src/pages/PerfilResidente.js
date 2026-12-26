import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import { Toast, useMensaje } from '../components/Toast';
import { useUser } from '../hooks/useUser';
import { getResidente, actualizarPerfil } from '../services/api';

const C = {
  dark: '#1e2235', gold: '#C9A227', goldL: '#F8D78E', gray: '#9FA2B4', grayL: '#6B7280', border: '#DFE0EB',
  r1bg: '#E6FAF8', r1t: '#00B69B', r2bg: '#EDE8FD', r2t: '#6226EF', r3bg: '#FDECEB', r3t: '#EF3826',
};

const getBadge = (n) => n === 3 ? { bg: C.r3bg, text: C.r3t } : n === 2 ? { bg: C.r2bg, text: C.r2t } : { bg: C.r1bg, text: C.r1t };

export default function PerfilResidente() {
  const user = useUser();
  const navigate = useNavigate();
  const [residente, setResidente] = useState(null);
  const [editando, setEditando] = useState(false);
  const [form, setForm] = useState({ correoElectronico: '', numeroTelefono: '' });
  const [guardando, setGuardando] = useState(false);
  const { msg, mostrar, cerrar } = useMensaje();

  const esCoordinador = user.rol === 'COORDINADOR';

  useEffect(() => {
    if (!user.id || esCoordinador) return;
    const cargar = async () => {
      try {
        const { data } = await getResidente(user.id);
        setResidente(data);
        setForm({ correoElectronico: data.correoElectronico || '', numeroTelefono: data.numeroTelefono || '' });
      } catch { mostrar('Error al cargar perfil.', 'error'); }
    };
    cargar();
  }, [user.id]);

  useEffect(() => {
    if (esCoordinador && user.id) {
      setForm({ correoElectronico: user.correoElectronico || '', numeroTelefono: user.numeroTelefono || '' });
    }
  }, [esCoordinador, user.id]);

  const handleGuardar = async () => {
    if (!form.correoElectronico || !form.numeroTelefono) {
      mostrar('Completa todos los campos.', 'error');
      return;
    }
    setGuardando(true);
    try {
      if (esCoordinador) {
        const stored = JSON.parse(localStorage.getItem('user') || '{}');
        stored.correoElectronico = form.correoElectronico;
        stored.numeroTelefono = form.numeroTelefono;
        localStorage.setItem('user', JSON.stringify(stored));
        setEditando(false);
        mostrar('Perfil actualizado (solo almacenamiento local).', 'success');
      } else {
        const { data } = await actualizarPerfil(user.id, {
          correoElectronico: form.correoElectronico,
          numeroTelefono: form.numeroTelefono,
        });
        setResidente(data);
        const stored = JSON.parse(localStorage.getItem('user') || '{}');
        if (data.correoElectronico) stored.correoElectronico = data.correoElectronico;
        localStorage.setItem('user', JSON.stringify(stored));
        setEditando(false);
        mostrar('Perfil actualizado.', 'success');
      }
    } catch { mostrar('Error al actualizar.', 'error'); }
    setGuardando(false);
  };

  const r = esCoordinador ? user : (residente || user);
  const badge = getBadge(r.nivelResidencia || 1);

  return (
    <Layout>
      <Toast texto={msg.texto} tipo={msg.tipo} onClose={cerrar} />

      <div style={{ maxWidth: 560, margin: '0 auto' }}>
        <div style={{ background: '#fff', borderRadius: 16, padding: '32px 28px', border: `1px solid ${C.border}` }}>
          <div style={{ textAlign: 'center', marginBottom: 24 }}>
            <div style={{ width: 80, height: 80, borderRadius: '50%', background: C.dark, color: C.goldL, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 32, margin: '0 auto 12px' }}>
              {(r.nombre?.[0] || '?').toUpperCase()}
            </div>
            <h1 style={{ fontSize: 20, fontWeight: 700, color: C.dark, margin: 0 }}>{r.nombre} {r.apellido}</h1>
            {esCoordinador
              ? <span style={{ padding: '3px 12px', borderRadius: 20, fontSize: 12, fontWeight: 700, background: '#FEF3C7', color: '#92400E', display: 'inline-block', marginTop: 6 }}>Coordinador</span>
              : <span style={{ padding: '3px 12px', borderRadius: 20, fontSize: 12, fontWeight: 700, background: badge.bg, color: badge.text, display: 'inline-block', marginTop: 6 }}>R{r.nivelResidencia || 1}</span>
            }
          </div>

          <div style={{ borderTop: `1px solid ${C.border}`, paddingTop: 20 }}>
            {!editando ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div>
                  <label style={{ fontSize: 11, fontWeight: 600, color: C.grayL, textTransform: 'uppercase' }}>Correo electrónico</label>
                  <p style={{ fontSize: 14, color: C.dark, margin: '4px 0 0' }}>{r.correoElectronico || '—'}</p>
                </div>
                <div>
                  <label style={{ fontSize: 11, fontWeight: 600, color: C.grayL, textTransform: 'uppercase' }}>Teléfono</label>
                  <p style={{ fontSize: 14, color: C.dark, margin: '4px 0 0' }}>{r.numeroTelefono || '—'}</p>
                </div>
                {!esCoordinador && (<>
                  <div>
                    <label style={{ fontSize: 11, fontWeight: 600, color: C.grayL, textTransform: 'uppercase' }}>Colegiado</label>
                    <p style={{ fontSize: 14, color: C.dark, margin: '4px 0 0' }}>{r.colegiado || '—'}</p>
                  </div>
                  <div>
                    <label style={{ fontSize: 11, fontWeight: 600, color: C.grayL, textTransform: 'uppercase' }}>Estado</label>
                    <p style={{ fontSize: 14, color: C.dark, margin: '4px 0 0' }}>{r.estado || 'ACTIVO'}</p>
                  </div>
                </>)}
                <button onClick={() => setEditando(true)}
                  style={{ marginTop: 8, padding: '12px 20px', background: C.dark, color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontSize: 14, fontFamily: 'Inter, sans-serif' }}>
                  Editar perfil
                </button>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 4 }}>Correo electrónico</label>
                  <input type="email" value={form.correoElectronico} onChange={e => setForm({ ...form, correoElectronico: e.target.value })}
                    style={{ width: '100%', padding: '10px 14px', border: `1px solid ${C.border}`, borderRadius: 8, fontSize: 14, outline: 'none', fontFamily: 'Inter, sans-serif', boxSizing: 'border-box' }} />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 4 }}>Teléfono</label>
                  <input type="text" value={form.numeroTelefono} onChange={e => setForm({ ...form, numeroTelefono: e.target.value })}
                    style={{ width: '100%', padding: '10px 14px', border: `1px solid ${C.border}`, borderRadius: 8, fontSize: 14, outline: 'none', fontFamily: 'Inter, sans-serif', boxSizing: 'border-box' }} />
                </div>
                <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
                  <button onClick={() => { setEditando(false); setForm({ correoElectronico: r.correoElectronico || '', numeroTelefono: r.numeroTelefono || '' }); }}
                    style={{ flex: 1, padding: '11px', borderRadius: 8, border: `1px solid ${C.border}`, background: 'transparent', cursor: 'pointer', fontWeight: 600, fontSize: 14, color: C.grayL, fontFamily: 'Inter, sans-serif' }}>
                    Cancelar
                  </button>
                  <button onClick={handleGuardar} disabled={guardando}
                    style={{ flex: 1, padding: '11px', borderRadius: 8, border: 'none', background: C.dark, color: '#fff', cursor: 'pointer', fontWeight: 700, fontSize: 14, fontFamily: 'Inter, sans-serif', opacity: guardando ? 0.6 : 1 }}>
                    {guardando ? 'Guardando...' : 'Guardar'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </Layout>
  );
}
