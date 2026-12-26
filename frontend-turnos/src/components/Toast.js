import { useState, useCallback, useRef, useEffect } from 'react';

const TOAST = {
  success: { bg: '#F0FDF4', border: '#86EFAC', color: '#166534', icon: '✓' },
  error:   { bg: '#FEF2F2', border: '#FCA5A5', color: '#991B1B', icon: '✕' },
  warning: { bg: '#FFFBEB', border: '#FDE68A', color: '#92400E', icon: '⚠' },
  info:    { bg: '#EFF6FF', border: '#BFDBFE', color: '#1E40AF', icon: 'ℹ' },
};

const IconX = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
    <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
  </svg>
);

export function Toast({ texto, tipo, onClose }) {
  if (!texto) return null;
  const s = TOAST[tipo] || TOAST.info;
  return (
    <div style={{
      position: 'fixed', top: 20, right: 20, zIndex: 10000,
      display: 'flex', alignItems: 'flex-start', gap: 10,
      padding: '12px 14px', borderRadius: 10, maxWidth: 380,
      background: s.bg, border: `1px solid ${s.border}`,
      color: s.color, boxShadow: '0 4px 16px rgba(0,0,0,0.10)',
      fontSize: 13, lineHeight: 1.45
    }}>
      <span style={{ fontSize: 15, flexShrink: 0 }}>{s.icon}</span>
      <span style={{ flex: 1 }}>{texto}</span>
      <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: s.color, opacity: 0.6 }}>
        <IconX />
      </button>
    </div>
  );
}

export function useMensaje() {
  const [msg, setMsg] = useState({ texto: '', tipo: 'info' });
  const timerRef = useRef(null);
  const mostrar = useCallback((texto, tipo = 'info') => {
    clearTimeout(timerRef.current);
    setMsg({ texto, tipo });
    timerRef.current = setTimeout(() => setMsg({ texto: '', tipo: 'info' }), 4500);
  }, []);
  const cerrar = useCallback(() => {
    clearTimeout(timerRef.current);
    setMsg({ texto: '', tipo: 'info' });
  }, []);

  useEffect(() => {
    return () => clearTimeout(timerRef.current);
  }, []);

  return { msg, mostrar, cerrar };
}
