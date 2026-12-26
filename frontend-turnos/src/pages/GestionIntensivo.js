import { useState, useEffect } from 'react';
import Layout from '../components/Layout';
import { Toast, useMensaje } from '../components/Toast';
import { getIntensivoPendientes, aprobarIntensivo, revocarIntensivo } from '../services/api';

const colors = {
  approved: { bg: '#E6FAF8', text: '#00B69B' },
  pending: { bg: '#FDECEB', text: '#EF3826' },
  border: '#DFE0EB',
};

export default function GestionIntensivo() {
  const [r1s, setR1s] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingId, setLoadingId] = useState(null);
  const [confirmRevocar, setConfirmRevocar] = useState(null);
  const { msg, mostrar, cerrar } = useMensaje();

  const cargar = async () => {
    setLoading(true);
    try {
      const res = await getIntensivoPendientes();
      setR1s(res.data || []);
    } catch (e) { console.error(e); }
    setLoading(false);
  };

  useEffect(() => { cargar(); }, []);

  const handleToggle = async (r) => {
    if (loadingId) return;
    if (r.intensivoAprobado) { setConfirmRevocar(r); return; }
    setLoadingId(r.idResidente);
    try {
      await aprobarIntensivo(r.idResidente);
      mostrar(`Intensivo aprobado para ${r.nombre} ${r.apellido}`, 'success');
      cargar();
    } catch (e) {
      mostrar('Error al actualizar', 'error');
      console.error(e);
    } finally {
      setLoadingId(null);
    }
  };

  const confirmarRevocar = async () => {
    if (!confirmRevocar || loadingId) return;
    setLoadingId(confirmRevocar.idResidente);
    setConfirmRevocar(null);
    try {
      await revocarIntensivo(confirmRevocar.idResidente);
      mostrar(`Aprobación revocada para ${confirmRevocar.nombre} ${confirmRevocar.apellido}`, 'success');
      cargar();
    } catch (e) {
      mostrar('Error al actualizar', 'error');
      console.error(e);
    } finally {
      setLoadingId(null);
    }
  };

  return (
    <Layout>
      <div style={{ maxWidth: 800, margin: '0 auto' }}>
        <h2 style={{ color: '#252733', marginBottom: 20 }}>Aprobación de Intensivo para R1</h2>

        <Toast texto={msg.texto} tipo={msg.tipo} onClose={cerrar} />

        {loading ? (
          <p style={{ color: '#9FA2B4' }}>Cargando...</p>
        ) : r1s.length === 0 ? (
          <p style={{ color: '#9FA2B4' }}>No hay residentes R1 activos.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {r1s.map((r) => {
              const ok = r.intensivoAprobado;
              return (
                <div key={r.idResidente}
                  style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    padding: '14px 20px', borderRadius: 10, border: `1px solid ${colors.border}`,
                    background: ok ? colors.approved.bg : '#fff',
                  }}>
                  <div>
                    <strong style={{ color: '#252733' }}>{r.nombre} {r.apellido}</strong>
                    <span style={{ marginLeft: 12, fontSize: 12, padding: '2px 10px', borderRadius: 12,
                      background: ok ? colors.approved.bg : colors.pending.bg,
                      color: ok ? colors.approved.text : colors.pending.text,
                    }}>
                      {ok ? 'Aprobado' : 'Pendiente'}
                    </span>
                  </div>
                  <button onClick={() => handleToggle(r)} disabled={loadingId === r.idResidente}
                    style={{
                      padding: '8px 20px', borderRadius: 8, border: 'none', cursor: loadingId === r.idResidente ? 'not-allowed' : 'pointer',
                      background: ok ? '#FDECEB' : '#C9A227',
                      color: ok ? '#EF3826' : '#fff',
                      fontWeight: 600, fontSize: 13, opacity: loadingId === r.idResidente ? 0.6 : 1,
                    }}>
                    {loadingId === r.idResidente ? 'Guardando...' : ok ? 'Revocar' : 'Aprobar'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {confirmRevocar && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div style={{ background: '#fff', borderRadius: 14, padding: 28, maxWidth: 400, width: '90%', boxShadow: '0 8px 30px rgba(0,0,0,0.15)' }}>
            <h3 style={{ margin: '0 0 8px', color: '#252733' }}>¿Revocar aprobación?</h3>
            <p style={{ color: '#6B7280', fontSize: 14, margin: '0 0 20px' }}>
              ¿Estás seguro de revocar el intensivo para <strong>{confirmRevocar.nombre} {confirmRevocar.apellido}</strong>?
            </p>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button onClick={() => setConfirmRevocar(null)}
                style={{ padding: '8px 20px', borderRadius: 8, border: '1px solid #DFE0EB', background: '#fff', color: '#252733', cursor: 'pointer', fontWeight: 600, fontSize: 13 }}>
                Cancelar
              </button>
              <button onClick={confirmarRevocar}
                style={{ padding: '8px 20px', borderRadius: 8, border: 'none', background: '#EF3826', color: '#fff', cursor: 'pointer', fontWeight: 600, fontSize: 13 }}>
                Sí, revocar
              </button>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}