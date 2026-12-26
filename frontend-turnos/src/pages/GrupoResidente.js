import { useState, useEffect } from 'react';
import Layout from '../components/Layout';
import { Toast, useMensaje } from '../components/Toast';
import { useUser } from '../hooks/useUser';
import { getCiclos, getCicloActual, getGruposPorResidente, getGrupo, getResidentes, getServicioActualResidente } from '../services/api';

const C = {
  dark: '#1e2235', gold: '#C9A227', goldL: '#F8D78E', gray: '#9FA2B4', grayL: '#6B7280', border: '#DFE0EB',
  r1bg: '#E6FAF8', r1t: '#00B69B', r2bg: '#EDE8FD', r2t: '#6226EF', r3bg: '#FDECEB', r3t: '#EF3826',
};

const getBadge = (n) => n === 3 ? { bg: C.r3bg, text: C.r3t } : n === 2 ? { bg: C.r2bg, text: C.r2t } : { bg: C.r1bg, text: C.r1t };

const fmt = (f) => {
  if (!f) return '—';
  const d = new Date(f);
  return d.toLocaleDateString('es-GT', { day: 'numeric', month: 'long', year: 'numeric' });
};

const limpiarNombre = (n) => (n || '').replace(/ - .*/, '').trim();

export default function GrupoResidente() {
  const user = useUser();
  const [loading, setLoading] = useState(true);
  const [cicloActual, setCicloActual] = useState(null);
  const [grupoInfo, setGrupoInfo] = useState(null);
  const [miembros, setMiembros] = useState([]);
  const [servicios, setServicios] = useState({});
  const [historial, setHistorial] = useState([]);
  const { msg, mostrar, cerrar } = useMensaje();

  useEffect(() => {
    let cancelled = false;
    const cargar = async () => {
      if (!user.id || cancelled) return;
      setLoading(true);
      try {
        const [cA, gpr, ciclos, resis] = await Promise.all([
          getCicloActual(),
          getGruposPorResidente(user.id),
          getCiclos(),
          getResidentes(),
        ]);

        if (cancelled) return;
        const cActual = cA.data || null;
        setCicloActual(cActual);

        const todos = gpr.data || [];

        const act = cActual ? todos.find(g => g.idCiclo === cActual.idCiclo) : null;
        if (act && !cancelled) {
          setGrupoInfo(act);
          const det = await getGrupo(act.idGrupo);
          if (cancelled) return;
          const ms = det.data?.grupoResidentes?.filter(m => m.activo) || [];
          setMiembros(ms);

          const svcs = {};
          await Promise.all(ms.map(async (m) => {
            try {
              const r = await getServicioActualResidente(m.idResidente);
              svcs[m.idResidente] = r.data?.nombre || 'Sin asignar';
            } catch { svcs[m.idResidente] = 'Sin asignar'; }
          }));
          if (!cancelled) setServicios(svcs);
        } else {
          setGrupoInfo(null);
          setMiembros([]);
        }

        const grpPorCiclo = {};
        todos.forEach(g => {
          if (cActual && g.idCiclo === cActual.idCiclo) return;
          if (!grpPorCiclo[g.idCiclo]) grpPorCiclo[g.idCiclo] = [];
          grpPorCiclo[g.idCiclo].push(g);
        });

        const histEntries = [];
        for (const [idCic, grps] of Object.entries(grpPorCiclo)) {
          if (cancelled) return;
          const ciclo = (ciclos.data || []).find(c => c.idCiclo === Number(idCic));
          if (!ciclo || new Date(ciclo.fechaFin) >= new Date()) continue;
          histEntries.push({ idCiclo: Number(idCic), ciclo: ciclo || { fechaInicio: '', fechaFin: '' }, grupo: grps[0] });
        }

        const idGrupos = [...new Set(histEntries.map(h => h.grupo.idGrupo))];
        const detGrupos = {};
        const results = await Promise.all(idGrupos.map(id => getGrupo(id).catch(() => null)));
        results.forEach((det, i) => { if (det?.data) detGrupos[idGrupos[i]] = det.data; });

        histEntries.forEach(h => {
          const det = detGrupos[h.grupo.idGrupo];
          h.companeros = (det?.grupoResidentes || [])
            .filter(m => m.activo && m.idResidente !== user.id)
            .map(m => ({ ...m, residente: m.residente || {} }));
        });

        if (!cancelled) setHistorial(histEntries.sort((a, b) => b.idCiclo - a.idCiclo));
      } catch (err) {
        if (!cancelled) {
          console.error(err);
          mostrar('Error al cargar datos del grupo.', 'error');
        }
      }
      if (!cancelled) setLoading(false);
    };
    cargar();
    return () => { cancelled = true; };
  }, [user.id]);

  const yo = miembros.find(m => m.idResidente === user.id);
  const companeros = miembros.filter(m => m.idResidente !== user.id)
    .sort((a, b) => {
      if (a.esJefe !== b.esJefe) return a.esJefe ? -1 : 1;
      return (b.residente?.nivelResidencia || 1) - (a.residente?.nivelResidencia || 1);
    });

  if (loading) return <Layout><div style={{ textAlign: 'center', padding: 48, color: C.grayL }}>Cargando...</div></Layout>;

  return (
    <Layout>
      <Toast texto={msg.texto} tipo={msg.tipo} onClose={cerrar} />

      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 22, fontWeight: 700, color: C.dark, margin: 0 }}>Mi Grupo</h1>
      </div>

      <div style={{ background: '#fff', borderRadius: 14, padding: 22, border: `1px solid ${C.border}`, marginBottom: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
          <div>
            <h3 style={{ fontSize: 15, fontWeight: 700, color: C.dark, margin: 0 }}>
              {grupoInfo ? limpiarNombre(grupoInfo.nombre) : 'Sin grupo asignado'}
            </h3>
            {cicloActual && (
              <p style={{ fontSize: 12, color: C.grayL, marginTop: 4 }}>
                {cicloActual.etiqueta || `Ciclo ${cicloActual.idCiclo}`}
                {cicloActual.fechaInicio && cicloActual.fechaFin ? ` (${fmt(cicloActual.fechaInicio)} — ${fmt(cicloActual.fechaFin)})` : ''}
              </p>
            )}
          </div>
          {yo && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ padding: '3px 10px', borderRadius: 20, fontSize: 12, fontWeight: 700, background: getBadge(user.nivelResidencia || 1).bg, color: getBadge(user.nivelResidencia || 1).text }}>R{user.nivelResidencia || 1}</span>
              {yo.esJefe && <span style={{ padding: '3px 10px', borderRadius: 20, fontSize: 11, fontWeight: 700, background: '#FEF3C7', color: '#92400E' }}>Jefe de grupo</span>}
            </div>
          )}
        </div>

        {!grupoInfo && <p style={{ color: C.grayL, fontSize: 13 }}>No tienes un grupo asignado en el ciclo actual.</p>}

        {companeros.length > 0 && (
          <>
            <h4 style={{ fontSize: 13, fontWeight: 700, color: C.grayL, marginBottom: 10 }}>Compañeros ({companeros.length})</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {companeros.map(m => {
                const b = getBadge(m.residente?.nivelResidencia || 1);
                return (
                  <div key={m.idResidente} style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '10px 14px', borderRadius: 10, background: '#F9FAFB', border: '1px solid #F3F4F6' }}>
                    <div style={{ width: 36, height: 36, borderRadius: '50%', background: b.bg, color: b.text, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 12, flexShrink: 0 }}>
                      {(m.residente?.nombre?.[0] || '?').toUpperCase()}
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 13, fontWeight: 600, color: C.dark }}>
                        {m.residente?.nombre} {m.residente?.apellido}
                        {m.esJefe && <span style={{ marginLeft: 6, fontSize: 10, background: '#FEF3C7', color: '#92400E', padding: '1px 6px', borderRadius: 4, fontWeight: 700 }}>Jefe</span>}
                      </div>
                      <div style={{ fontSize: 12, color: C.grayL, marginTop: 1 }}>
                        <span style={{ padding: '1px 6px', borderRadius: 4, fontSize: 10, fontWeight: 700, background: b.bg, color: b.text, marginRight: 6 }}>R{m.residente?.nivelResidencia || 1}</span>
                        {servicios[m.idResidente] || 'Cargando...'}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {historial.length > 0 && (
        <div style={{ background: '#fff', borderRadius: 14, padding: 22, border: `1px solid ${C.border}` }}>
          <h3 style={{ fontSize: 15, fontWeight: 700, color: C.dark, marginBottom: 16 }}>
            Historial de grupos <span style={{ fontSize: 12, fontWeight: 400, color: C.grayL }}>({historial.length} ciclos)</span>
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {historial.map(h => (
              <div key={h.idCiclo} style={{ borderRadius: 10, background: '#F9FAFB', border: '1px solid #F3F4F6', overflow: 'hidden' }}>
                <div style={{ padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span style={{ fontWeight: 700, fontSize: 14, color: C.dark }}>
                      {h.ciclo?.etiqueta || `Ciclo ${h.idCiclo}`}
                    </span>
                    <span style={{ padding: '2px 10px', borderRadius: 12, fontSize: 11, fontWeight: 600, background: '#FEF3C7', color: '#92400E' }}>
                      {limpiarNombre(h.grupo.nombre)}
                    </span>
                  </div>
                  {h.ciclo?.fechaInicio && h.ciclo?.fechaFin && (
                    <span style={{ fontSize: 11, color: C.grayL }}>
                      {fmt(h.ciclo.fechaInicio)} — {fmt(h.ciclo.fechaFin)}
                    </span>
                  )}
                </div>
                {h.companeros.length > 0 && (
                  <div style={{ padding: '0 16px 10px 16px' }}>
                    <div style={{ fontSize: 11, fontWeight: 600, color: C.grayL, marginBottom: 6 }}>Compañeros:</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                      {h.companeros.map(c => (
                        <span key={c.idResidente} style={{ fontSize: 12, padding: '4px 10px', borderRadius: 6, background: '#fff', border: '1px solid #E5E7EB', color: '#374151', fontWeight: 500 }}>
                          {c.residente?.nombre} {c.residente?.apellido}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </Layout>
  );
}
