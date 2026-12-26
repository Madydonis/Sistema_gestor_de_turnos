import { useState, useEffect } from 'react';
import Layout from '../components/Layout';
import { useUser } from '../hooks/useUser';
import { getTurnosPorResidente, getExamenesResidente } from '../services/api';

const C = {
  dark: '#1e2235', gold: '#C9A227', goldL: '#F8D78E', gray: '#9FA2B4', grayL: '#6B7280', border: '#DFE0EB',
  r1t: '#00B69B', r2t: '#6226EF', r3t: '#EF3826',
};

const meses = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];

const fmt = (f) => {
  const d = new Date(f);
  return `${d.getDate()} ${meses[d.getMonth()]} ${d.getFullYear()}`;
};

export default function HistorialResidente() {
  const user = useUser();
  const [turnos, setTurnos] = useState([]);
  const [examenes, setExamenes] = useState([]);
  const [tab, setTab] = useState('turnos');

  useEffect(() => {
    let cancelled = false;
    const cargar = async () => {
      if (!user.id) return;
      try {
        const [t, e] = await Promise.all([
          getTurnosPorResidente(user.id),
          getExamenesResidente(user.id),
        ]);
        if (!cancelled) { setTurnos(t.data || []); setExamenes(e.data || []); }
      } catch (err) { if (!cancelled) console.error(err); }
    };
    cargar();
    return () => { cancelled = true; };
  }, [user.id]);

  const hoy = new Date(); hoy.setHours(0, 0, 0, 0);
  const pasados = turnos
    .filter(t => new Date(t.fecha) < hoy)
    .sort((a, b) => new Date(b.fecha) - new Date(a.fecha));
  const examenesPasados = examenes
    .filter(e => new Date(e.fecha) < hoy)
    .sort((a, b) => new Date(b.fecha) - new Date(a.fecha));

  const tabStyle = (t) => ({
    padding: '10px 22px', cursor: 'pointer', fontSize: 14, border: 'none', borderRadius: 6,
    fontFamily: 'Inter, sans-serif', fontWeight: tab === t ? 600 : 400,
    background: tab === t ? C.dark : 'transparent',
    color: tab === t ? '#fff' : C.grayL, transition: 'all 0.15s',
  });

  return (
    <Layout>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 22, fontWeight: 700, color: C.dark, margin: 0 }}>Historial</h1>
        <p style={{ fontSize: 13, color: C.grayL, marginTop: 4 }}>Turnos y examenes pasados de {user.nombre} {user.apellido}</p>
      </div>

      <div style={{ display: 'flex', gap: 8, marginBottom: 24, background: '#E5E7EB', padding: 4, borderRadius: 10, width: 'fit-content' }}>
        {['turnos', 'examenes'].map(t => (
          <button key={t} style={tabStyle(t)} onClick={() => setTab(t)}>
            {t === 'turnos' ? 'Turnos pasados' : 'Exámenes pasados'}
          </button>
        ))}
      </div>

      {tab === 'turnos' && (
        <div style={{ background: '#fff', borderRadius: 14, padding: 22, border: `1px solid ${C.border}` }}>
          <h3 style={{ fontSize: 15, fontWeight: 700, color: C.dark, marginBottom: 16 }}>Historial de turnos ({pasados.length})</h3>
          {pasados.length === 0 ? (
            <p style={{ color: C.grayL, fontSize: 13, padding: '24px 0', textAlign: 'center' }}>No hay turnos pasados.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {pasados.map(t => (
                <div key={t.idTurno} style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '12px 16px', borderRadius: 10, background: '#F9FAFB', border: '1px solid #F3F4F6' }}>
                  <div style={{ textAlign: 'center', minWidth: 48 }}>
                    <div style={{ fontSize: 16, fontWeight: 700, color: C.dark, lineHeight: 1.2 }}>{new Date(t.fecha).getDate()}</div>
                    <div style={{ fontSize: 9, color: C.grayL, textTransform: 'uppercase' }}>{meses[new Date(t.fecha).getMonth()].substring(0, 3)}</div>
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 13, fontWeight: 600, color: C.dark }}>{fmt(t.fecha)}</div>
                    <div style={{ fontSize: 12, color: C.grayL, marginTop: 2 }}>
                      {t.horaInicio && t.horaFin ? `${t.horaInicio.substring(0,5)} - ${t.horaFin.substring(0,5)}` : '--:-- --:--'}
                      {t.tipo ? ` · ${t.tipo === 'FIN_DE_SEMANA' ? '24h' : '16h'}` : ''}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <span style={{ padding: '2px 10px', borderRadius: 12, fontSize: 11, fontWeight: 600, background: '#FEE2E2', color: '#DC2626' }}>{t.estado || 'FINALIZADO'}</span>
                    <span style={{ padding: '2px 10px', borderRadius: 12, fontSize: 11, fontWeight: 600, background: '#FEF3C7', color: '#92400E' }}>{t.grupo?.nombre || `Grupo ${t.idGrupo}`}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'examenes' && (
        <div style={{ background: '#fff', borderRadius: 14, padding: 22, border: `1px solid ${C.border}` }}>
          <h3 style={{ fontSize: 15, fontWeight: 700, color: C.dark, marginBottom: 16 }}>Historial de examenes ({examenesPasados.length})</h3>
          {examenesPasados.length === 0 ? (
            <p style={{ color: C.grayL, fontSize: 13, padding: '24px 0', textAlign: 'center' }}>No hay examenes pasados.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {examenesPasados.map(e => (
                <div key={e.idExamen} style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '12px 16px', borderRadius: 10, background: '#F9FAFB', border: '1px solid #F3F4F6' }}>
                  <div style={{ width: 32, height: 32, borderRadius: '50%', background: e.visto ? '#D1FAE5' : '#FEF3C7', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <span style={{ fontSize: 14 }}>{e.visto ? '✓' : '!'}</span>
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 14, fontWeight: 600, color: C.dark }}>{e.titulo || 'Examen'}</div>
                    <div style={{ fontSize: 12, color: C.grayL, marginTop: 2 }}>{fmt(e.fecha)}{e.descripcion ? ` — ${e.descripcion}` : ''}</div>
                  </div>
                  <span style={{ padding: '3px 12px', borderRadius: 20, fontSize: 11, fontWeight: 600, background: e.visto ? '#D1FAE5' : '#FEF3C7', color: e.visto ? '#059669' : '#92400E' }}>
                    {e.visto ? 'Visto' : 'Pendiente'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </Layout>
  );
}
