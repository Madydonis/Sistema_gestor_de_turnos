import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { getNotificaciones, marcarLeida, getNotificacionesCoordinador, marcarNotificacionCoordinadorLeida } from '../services/api';
import { useUser } from '../hooks/useUser';

const RUTAS_RESIDENTE = {
  BIENESTAR_PENDIENTE: '/bienestar-residente',
  EXAMEN_ASIGNADO: '/estudio-residente',
  GRUPO_ASIGNADO: '/grupo-residente',
  JEFE_ASIGNADO: '/grupo-residente',
  SERVICIO_CICLO: '/portal-residente',
};

const RUTAS_R3 = {
  ...RUTAS_RESIDENTE,
  SERVICIO_CICLO: '/servicio-residente',
  RECORDATORIO_SERVICIO: '/servicio-residente',
};

const RUTAS_COORDINADOR = {
  MES_SIN_TURNOS: '/turnos',
  CLASE_MANANA: '/dashboard',
  SERVICIOS_ASIGNADOS_GRUPO: '/dashboard',
};

export default function NotificacionesPanel() {
  const navigate = useNavigate();
  const user = useUser();
  const [notis, setNotis] = useState([]);
  const [abierto, setAbierto] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!user.id) return;
    let cancel = false;
    const fn = user.rol === 'COORDINADOR' ? getNotificacionesCoordinador : getNotificaciones;
    const fetchNotis = async () => {
      try { const { data } = await fn(user.id); if (!cancel) setNotis(data); }
      catch { }
    };
    fetchNotis();
    const int = setInterval(fetchNotis, 15000);
    return () => { cancel = true; clearInterval(int); };
  }, [user.id, user.rol]);

  useEffect(() => {
    const cerrar = (e) => { if (ref.current && !ref.current.contains(e.target)) setAbierto(false); };
    document.addEventListener('mousedown', cerrar);
    return () => document.removeEventListener('mousedown', cerrar);
  }, []);

  const noLeidas = notis.filter(n => !n.leido).length;

  const marcar = async (id) => {
    if (user.rol === 'COORDINADOR') await marcarNotificacionCoordinadorLeida(id);
    else await marcarLeida(id);
    setNotis(prev => prev.map(n => n.idNotificacion === id ? { ...n, leido: true } : n));
  };

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button onClick={() => setAbierto(!abierto)} style={{
        background: 'none', border: 'none', cursor: 'pointer', position: 'relative',
        display: 'flex', alignItems: 'center', padding: 6, borderRadius: 8, color: '#6b7280',
      }}
        onMouseEnter={e => e.currentTarget.style.background = '#f3f4f6'}
        onMouseLeave={e => e.currentTarget.style.background = 'none'}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
        {noLeidas > 0 && (
          <span style={{
            position: 'absolute', top: 0, right: 0,
            background: '#dc2626', color: '#fff', fontSize: 10,
            minWidth: 16, height: 16, borderRadius: 8,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontWeight: 700, padding: '0 3px',
          }}>{noLeidas > 9 ? '9+' : noLeidas}</span>
        )}
      </button>

      {abierto && (
        <div style={{
          position: 'absolute', right: 0, top: '100%', marginTop: 8,
          width: 340, maxHeight: 400, overflowY: 'auto',
          background: '#fff', borderRadius: 12,
          boxShadow: '0 4px 24px rgba(0,0,0,0.12)',
          border: '1px solid #e5e7eb', zIndex: 200,
        }}>
          <div style={{ padding: '14px 16px', borderBottom: '1px solid #f0ecea', fontWeight: 600, fontSize: 14, color: '#1e2235' }}>
            Notificaciones {noLeidas > 0 && <span style={{ color: '#6b7280', fontWeight: 400 }}>({noLeidas} sin leer)</span>}
          </div>
          {notis.length === 0 ? (
            <div style={{ padding: 24, textAlign: 'center', color: '#9ca3af', fontSize: 13 }}>
              No hay notificaciones
            </div>
          ) : (
            notis.map(n => (
              <div key={n.idNotificacion} onClick={() => {                     if (!n.leido) marcar(n.idNotificacion).catch(() => {}); setAbierto(false); const rutas = user.rol === 'COORDINADOR' ? RUTAS_COORDINADOR : user.rol === 'R3_JEFE' ? RUTAS_R3 : RUTAS_RESIDENTE; const ruta = rutas[n.tipo]; if (ruta) navigate(ruta); }}
                style={{
                  padding: '12px 16px', cursor: 'pointer', fontSize: 13,
                  borderBottom: '1px solid #f3f4f6',
                  background: n.leido ? '#fff' : '#fffbeb',
                  transition: 'background 0.15s',
                }}
                onMouseEnter={e => e.currentTarget.style.background = '#f9fafb'}
                onMouseLeave={e => e.currentTarget.style.background = n.leido ? '#fff' : '#fffbeb'}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <span style={{ fontWeight: n.leido ? 400 : 600, color: '#1e2235', flex: 1 }}>{n.mensaje}</span>
                  {!n.leido && <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#dc2626', flexShrink: 0, marginTop: 4 }} />}
                </div>
                <span style={{ fontSize: 11, color: '#9ca3af', marginTop: 4, display: 'block' }}>{n.fecha}</span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
