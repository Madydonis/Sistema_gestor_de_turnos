import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { login, registro, verificarCarne } from '../services/api';

export default function Login() {
  const navigate = useNavigate();
  const [vista, setVista] = useState('login');
  const [form, setForm] = useState({ carneUrl: '', contrasena: '', confirmar: '' });
  const [error, setError] = useState('');
  const [errorPw, setErrorPw] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const [carneValido, setCarneValido] = useState(null);
  const [tieneContrasena, setTieneContrasena] = useState(null);
  const [verificando, setVerificando] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const timeoutRef = useRef(null);

  const EyeIcon = () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
  const EyeOffIcon = () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
      <line x1="1" y1="1" x2="23" y2="23" />
    </svg>
  );

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true); setError('');
    try {
      const { data } = await login({ carneUrl: form.carneUrl, contrasena: form.contrasena });

      if (data.primerIngreso) {
        setVista('registro');
        setForm(prev => ({ ...prev, contrasena: '', confirmar: '' }));
        setSuccess('Primer ingreso detectado. Crea tu contraseña ahora.');
        setLoading(false);
        return;
      }

      localStorage.setItem('user', JSON.stringify(data));
      if (data.rol === 'COORDINADOR') navigate('/dashboard');
      else navigate('/portal-residente');
    } catch {
      setError('Carné o contraseña incorrectos.');
    } finally { setLoading(false); }
  };

  const handleRegistro = async (e) => {
    e.preventDefault();
    setErrorPw('');
    if (form.contrasena !== form.confirmar) { setErrorPw('Las contraseñas no coinciden.'); return; }
    if (form.contrasena.length < 6) { setErrorPw('La contraseña debe tener al menos 6 caracteres.'); return; }
    if (!/[A-Z]/.test(form.contrasena)) { setErrorPw('La contraseña debe contener al menos una mayúscula.'); return; }
    if (!/[a-z]/.test(form.contrasena)) { setErrorPw('La contraseña debe contener al menos una minúscula.'); return; }
    if (!/[0-9]/.test(form.contrasena)) { setErrorPw('La contraseña debe contener al menos un número.'); return; }
    setLoading(true); setError('');
    try {
      await registro({ carneUrl: form.carneUrl, contrasena: form.contrasena });
      setVista('login');
      setForm({ carneUrl: form.carneUrl, contrasena: '', confirmar: '' });
      setSuccess('Contraseña creada con seguridad BCrypt. Ya puedes iniciar sesión.');
    } catch (err) {
      setError(err.response?.data?.message || 'Error al registrarse.');
    } finally { setLoading(false); }
  };

  useEffect(() => {
    if (!localStorage.getItem('user')) {
      setVista('login');
      setForm({ carneUrl: '', contrasena: '', confirmar: '' });
      setError('');
      setErrorPw('');
      setSuccess('');
      setCarneValido(null);
      setTieneContrasena(null);
      setVerificando(false);
    }
    return () => { if (timeoutRef.current) clearTimeout(timeoutRef.current); };
  }, []);

  const handleCarneChange = (value) => {
    setForm(prev => ({ ...prev, carneUrl: value }));
    setCarneValido(null);
    setTieneContrasena(null);
    setErrorPw('');
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    if (!value.trim()) { setVerificando(false); setVista('login'); setSuccess(''); return; }
    setVerificando(true);
    timeoutRef.current = setTimeout(async () => {
      try {
        const { data } = await verificarCarne(value.trim());
        setCarneValido(data.existe);
        setTieneContrasena(data.tieneContrasena);
        if (data.existe && !data.tieneContrasena) {
          setVista('registro');
          setForm(prev => ({ ...prev, contrasena: '', confirmar: '' }));
          setErrorPw('');
          setSuccess('Primer ingreso. Crea tu contraseña ahora.');
        }
      } catch { setCarneValido(false); setTieneContrasena(null); }
      setVerificando(false);
    }, 500);
  };

  const inp = { width: '100%', padding: '11px 14px', border: '1px solid #e5e7eb', borderRadius: 8, fontSize: 14, outline: 'none', marginBottom: 14, fontFamily: 'Inter, sans-serif', boxSizing: 'border-box' };
  const btn = { width: '100%', padding: 12, background: '#1e2235', color: '#fff', border: 'none', borderRadius: 8, fontSize: 15, fontWeight: 600, cursor: 'pointer', marginTop: 4, fontFamily: 'Inter, sans-serif' };

  return (
    <div style={{ minHeight: '100vh', background: '#f5f5f5', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'Inter, sans-serif' }}>
      <div style={{ background: '#fff', borderRadius: 16, padding: 40, width: 400, boxShadow: '0 4px 24px rgba(0,0,0,0.08)' }}>
        <style>{`input[type="password"]::-ms-reveal,input[type="password"]::-ms-clear{display:none}input[type="password"]::-webkit-credentials-auto-fill-button{visibility:hidden;display:none}`}</style>
        <div style={{ textAlign: 'center', marginBottom: 28 }}>
          <div style={{ fontSize: 13, color: '#c9a227', fontWeight: 700, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 6 }}>Sanatorio Hermano Pedro</div>
          <div style={{ fontSize: 22, fontWeight: 700, color: '#1e2235' }}>Sistema de Turnos</div>
          <div style={{ fontSize: 13, color: '#6b7280', marginTop: 4 }}>Posgrado de Medicina Interna — URL</div>
        </div>

        <div style={{ display: 'flex', marginBottom: 24, background: '#f3f4f6', borderRadius: 8, padding: 4 }}>
          {['login', 'registro'].map(v => (
              <button key={v} type="button" onClick={() => { setVista(v); setError(''); setErrorPw(''); setSuccess(''); setForm({ carneUrl: '', contrasena: '', confirmar: '' }); setCarneValido(null); setTieneContrasena(null); setVerificando(false); }}
              style={{ flex: 1, padding: '8px 0', border: 'none', borderRadius: 6, cursor: 'pointer', fontSize: 13, fontWeight: 600, background: vista === v ? '#fff' : 'transparent', color: vista === v ? '#1e2235' : '#6b7280', boxShadow: vista === v ? '0 1px 3px rgba(0,0,0,0.1)' : 'none', transition: 'all 0.2s' }}>
              {v === 'login' ? 'Iniciar sesión' : 'Registrarse'}
            </button>
          ))}
        </div>

        {error && <div style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', padding: '10px 14px', borderRadius: 8, fontSize: 13, marginBottom: 16 }}>{error}</div>}
        {success && <div style={{ background: '#F0FDF4', border: '1px solid #86EFAC', color: '#166534', padding: '10px 14px', borderRadius: 8, fontSize: 13, marginBottom: 16 }}>{success}</div>}

        <form onSubmit={vista === 'login' ? handleLogin : handleRegistro} autoComplete="off">
          
          <input type="text" style={{ display: 'none' }} autoComplete="off" tabIndex={-1} />
          <input type="password" style={{ display: 'none' }} autoComplete="new-password" tabIndex={-1} />
          <label style={{ fontSize: 12, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 4 }}>Carné universitario</label>
          <div style={{ position: 'relative' }}>
            <input style={inp} placeholder="Ej: EST1234567 o COL-001" value={form.carneUrl} onChange={e => handleCarneChange(e.target.value)} autoComplete="off" required />
            {form.carneUrl.trim() && (
              <span style={{ position: 'absolute', right: 12, top: 11, fontSize: 11, fontWeight: 700, color: verificando ? '#92400E' : carneValido && tieneContrasena ? '#15803D' : carneValido && !tieneContrasena ? '#C9A227' : '#DC2626' }}>
                {verificando ? 'Verificando...' : carneValido && tieneContrasena ? 'Registrado' : carneValido && !tieneContrasena ? 'Sin contraseña' : 'No registrado'}
              </span>
            )}
          </div>

          <label style={{ fontSize: 12, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 4 }}>Contraseña</label>
          <div style={{ position: 'relative' }}>
            <input type={showPassword ? 'text' : 'password'} style={{ ...inp, paddingRight: 40 }} placeholder="Tu contraseña" value={form.contrasena} onChange={e => setForm({ ...form, contrasena: e.target.value })} autoComplete="new-password" required />
            <button type="button" onClick={() => setShowPassword(!showPassword)} style={{ position: 'absolute', right: 10, top: 9, background: 'none', border: 'none', cursor: 'pointer', color: '#6b7280', padding: 0, display: 'flex' }}>
              {showPassword ? <EyeOffIcon /> : <EyeIcon />}
            </button>
          </div>

          {vista === 'registro' && (
            <>
              <label style={{ fontSize: 12, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 4 }}>Confirmar contraseña</label>
              <div style={{ position: 'relative' }}>
                <input type={showConfirm ? 'text' : 'password'} style={{ ...inp, paddingRight: 40 }} placeholder="Repite tu contraseña" value={form.confirmar} onChange={e => setForm({ ...form, confirmar: e.target.value })} autoComplete="new-password" required />
                <button type="button" onClick={() => setShowConfirm(!showConfirm)} style={{ position: 'absolute', right: 10, top: 9, background: 'none', border: 'none', cursor: 'pointer', color: '#6b7280', padding: 0, display: 'flex' }}>
                  {showConfirm ? <EyeOffIcon /> : <EyeIcon />}
                </button>
              </div>
              {errorPw && <p style={{ fontSize: 12, color: '#DC2626', margin: '-10px 0 14px' }}>{errorPw}</p>}
            </>
          )}

          {carneValido === false && vista === 'login' && (
            <p style={{ fontSize: 12, color: '#DC2626', margin: '-10px 0 14px' }}>El carné no está registrado. Contacte al coordinador.</p>
          )}
          <button type="submit" style={btn} disabled={loading || (vista === 'login' && carneValido === false)}>
            {loading ? 'Cargando...' : vista === 'login' ? 'Ingresar' : 'Crear cuenta'}
          </button>
        </form>

        {vista === 'registro' && (
          <p style={{ fontSize: 12, color: '#6b7280', textAlign: 'center', marginTop: 16, lineHeight: 1.5 }}>
            Tu carné universitario debe estar registrado por el Coordinador.<br />
            <span style={{ color: '#c9a227', fontWeight: 600 }}>Contraseña cifrada con BCrypt</span>
          </p>
        )}
      </div>
    </div>
  );
}