import { useNavigate, useLocation } from 'react-router-dom';
import { useUser } from '../hooks/useUser';
import NotificacionesPanel from './NotificacionesPanel';

const irPerfil = (rol, navigate, location) => {
  if (rol === 'COORDINADOR' || rol === 'R3_JEFE' || rol === 'RESIDENTE') {
    if (location.pathname === '/perfil-residente') navigate(-1);
    else navigate('/perfil-residente');
  }
};

const Icon = ({ name, active }) => {
  const color = active ? '#cfa955' : '#545457';
  const icons = {
    inicio: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
        <rect x="3" y="3" width="8" height="8" rx="1.5" fill={color} />
        <rect x="13" y="3" width="8" height="8" rx="1.5" fill={color} opacity="0.5" />
        <rect x="3" y="13" width="8" height="8" rx="1.5" fill={color} opacity="0.5" />
        <rect x="13" y="13" width="8" height="8" rx="1.5" fill={color} opacity="0.5" />
      </svg>
    ),
    estudiantes: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="8" r="4" fill={color} />
        <path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" stroke={color} strokeWidth="2" strokeLinecap="round" fill="none" />
      </svg>
    ),
    turnos: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
        <rect x="3" y="4" width="18" height="17" rx="2" stroke={color} strokeWidth="2" fill="none" />
        <path d="M16 2v4M8 2v4M3 10h18" stroke={color} strokeWidth="2" strokeLinecap="round" />
        <path d="M8 14h4M8 18h8" stroke={color} strokeWidth="2" strokeLinecap="round" />
      </svg>
    ),
    
    grupo: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
      </svg>
    ),
    calendario: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
        <rect x="3" y="4" width="18" height="17" rx="2" stroke={color} strokeWidth="2" fill="none" />
        <path d="M16 2v4M8 2v4M3 10h18" stroke={color} strokeWidth="2" strokeLinecap="round" />
        <circle cx="12" cy="16" r="2" fill={color} />
      </svg>
    ),
    historial: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
        <rect x="4" y="2" width="16" height="20" rx="2" stroke={color} strokeWidth="2" fill="none" />
        <path d="M8 7h8M8 11h8M8 15h5" stroke={color} strokeWidth="2" strokeLinecap="round" />
      </svg>
    ),
    estudio: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
        <path d="M12 3L2 9l10 6 10-6-10-6z" stroke={color} strokeWidth="2" strokeLinejoin="round" />
        <path d="M2 15l10 6 10-6" stroke={color} strokeWidth="2" strokeLinejoin="round" />
        <path d="M2 9v6" stroke={color} strokeWidth="2" />
        <path d="M22 9v6" stroke={color} strokeWidth="2" />
      </svg>
    ),
    portal: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
        <path d="M3 12L12 3l9 9" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <path d="M5 10v9a1 1 0 001 1h4v-5h4v5h4a1 1 0 001-1v-9" stroke={color} strokeWidth="2" strokeLinecap="round" fill="none" />
      </svg>
    ),
    bienestar: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
      </svg>
    ),
  };
  return icons[name] || null;
};

const NAV_COORD = [
  { path: '/dashboard', label: 'Inicio', icon: 'inicio' },
  { path: '/residentes', label: 'Gestor de Estudiantes', icon: 'estudiantes' },
  { path: '/turnos', label: 'Gestor de Turnos', icon: 'turnos' },
  { path: '/editor-grupos', label: 'Editor', icon: 'grupo' },
  { path: '/gestion-intensivo', label: 'Intensivo R1', icon: 'estudio' },
  { path: '/calendario', label: 'Calendario', icon: 'calendario' },
  { path: '/historial', label: 'Historial', icon: 'historial' },
];

const NAV_RES = [
  { path: '/portal-residente', label: 'Mi Portal', icon: 'portal' },
  { path: '/calendario', label: 'Calendario', icon: 'calendario' },
  { path: '/grupo-residente', label: 'Grupo', icon: 'grupo' },
  { path: '/estudio-residente', label: 'Estudio', icon: 'estudio' },
  { path: '/bienestar-residente', label: 'Bienestar', icon: 'bienestar' },
  { path: '/historial-residente', label: 'Historial', icon: 'historial' },
];

const SERVICIO_NAV = { path: '/servicio-residente', label: 'Servicio', icon: 'turnos' };

export default function Layout({ children }) {
  const navigate = useNavigate();
  const location = useLocation();
  const user = useUser();

  let nav;
  if (user.rol === 'COORDINADOR') {
    nav = NAV_COORD;
  } else if (user.nivelResidencia === 3) {
    const histIdx = NAV_RES.findIndex(n => n.path === '/historial-residente');
    nav = [...NAV_RES.slice(0, histIdx), SERVICIO_NAV, ...NAV_RES.slice(histIdx)];
  } else {
    nav = NAV_RES;
  }

  const cerrarSesion = () => {
    localStorage.removeItem('user');
    navigate('/');
  };

  const nombreCompleto = `${user.nombre || ''} ${user.apellido || ''}`.trim();
  const inicial = user.nombre?.[0]?.toUpperCase() || '?';

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#F5F6FA', fontFamily: 'Inter, sans-serif' }}>

      <div style={{
        width: 218, background: '#e9eaecf8', color: '#fff',
        display: 'flex', flexDirection: 'column', flexShrink: 0,
        position: 'fixed', top: 0, left: 0, bottom: 0, zIndex: 100,
      }}>
        <div style={{ padding: '24px 24px 20px' }}>
          <div style={{ fontSize: 18, fontWeight: 700, color: '#22094b', lineHeight: 1.2 }}>
            Posgrado
          </div>
          <div style={{ fontSize: 18, fontWeight: 800, color: '#f0ba48', lineHeight: 1.2 }}>
            Medicina Interna
          </div>
        </div>

        <nav style={{ flex: 1, paddingTop: 8 }}>
          {nav.map(item => {
            const active = location.pathname === item.path;
            return (
              <div key={item.path}
                onClick={() => navigate(item.path)}
                style={{
                  display: 'flex', alignItems: 'center', gap: 14,
                  padding: '12px 24px', cursor: 'pointer', fontSize: 14,
                  fontWeight: active ? 600 : 400,
                  background: active ? 'rgba(248,215,142,0.15)' : 'transparent',
                  color: active ? '#1e1e1ece' : '#545457',
                  borderLeft: active ? '3px solid #b99249' : '3px solid transparent',
                  transition: 'all 0.15s',
                  userSelect: 'none',
                }}
                onMouseEnter={e => { if (!active) { e.currentTarget.style.color = '#b99249'; e.currentTarget.style.background = 'rgba(255,255,255,0.04)'; } }}
                onMouseLeave={e => { if (!active) { e.currentTarget.style.color = '#545457'; e.currentTarget.style.background = 'transparent'; } }}>
                <Icon name={item.icon} active={active} />
                <span>{item.label}</span>
              </div>
            );
          })}
        </nav>

        <div style={{ padding: '20px 24px' }}>
          <button onClick={cerrarSesion} style={{
            width: '100%', padding: '10px', background: 'rgba(0,0,0,0.03)',
            border: '1px solid #c9cacd', color: '#65666d',
            borderRadius: 8, cursor: 'pointer', fontSize: 13, fontWeight: '600',
            fontFamily: 'Inter, sans-serif', transition: 'all 0.15s',
          }}
            onMouseEnter={e => { e.currentTarget.style.borderColor = '#b99249'; e.currentTarget.style.color = '#b99249'; e.currentTarget.style.background = 'rgba(248,215,142,0.05)'; }}
            onMouseLeave={e => { e.currentTarget.style.borderColor = '#c9cacd'; e.currentTarget.style.color = '#65666d'; e.currentTarget.style.background = 'rgba(0,0,0,0.03)'; }}>
            Cerrar sesión
          </button>
        </div>
      </div>

      <div style={{ flex: 1, marginLeft: 218, display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
        <header style={{
          background: '#fff', height: 64,
          display: 'flex', alignItems: 'center', justifyContent: 'flex-end',
          padding: '0 32px', borderBottom: '1px solid #f0ecea',
          position: 'sticky', top: 0, zIndex: 50,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <NotificacionesPanel />
            <span style={{ fontSize: 14, fontWeight: 500, color: '#374151' }}>{nombreCompleto}</span>
            <div onClick={() => irPerfil(user.rol, navigate, location)} style={{
              width: 40, height: 40, borderRadius: '50%',
              background: '#303C63', color: '#F8D78E',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontWeight: 700, fontSize: 16, flexShrink: 0, cursor: 'pointer',
            }}>
              {inicial}
            </div>
          </div>
        </header>

        <main style={{ flex: 1, padding: '32px 36px', overflowY: 'auto' }}>
          {children}
        </main>
      </div>
    </div>
  );
}