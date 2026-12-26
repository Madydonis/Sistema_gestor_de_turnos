import React, { useState, useEffect, useCallback, useRef } from 'react';
import Layout from '../components/Layout';
import { Toast, useMensaje } from '../components/Toast';
import {
  getGrupo, getGruposLigeros, getResidentes, getTurnos,
  configurarMes, asignarResidentes, getCicloActual,
  getCiclos, crearCiclo, getTurnosPorResidente, getPropuesta,
  generarTurnosMes, crearHistorial, crearNotificacionResidente
} from '../services/api';

const C = {
  dark: '#252733', gold: '#C9A227', gray: '#9FA2B4', border: '#DFE0EB',
  r1bg: '#E6FAF8', r1t: '#00B69B', r2bg: '#EDE8FD', r2t: '#6226EF', r3bg: '#FDECEB', r3t: '#EF3826',
};
const nCol = (n) => n === 1 ? { bg: C.r1bg, text: C.r1t } : n === 2 ? { bg: C.r2bg, text: C.r2t } : { bg: C.r3bg, text: C.r3t };
const nBadge = (n) => ({ ...nCol(n), padding: '3px 10px', borderRadius: 4, fontWeight: 700, fontSize: 12, display: 'inline-block' });
const gNumFromName = (n) => { const m = (n || '').match(/Grupo\s+(\d+)/i) || ((n || '').match(/(\d+)/)); return m ? parseInt(m[1]) : 1; };
const fmt = (f) => f ? new Date(f).toLocaleDateString('es-GT', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

const calcularInicioRealGrupo = (nombreGrupo, fechaInicioCiclo) => {
  const num = gNumFromName(nombreGrupo);
  const d = new Date(fechaInicioCiclo);
  d.setDate(d.getDate() + (num - 1));
  return d;
};

const MESES = ['', 'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const MESES_CORTO = ['', 'ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC'];
const etiquetaCiclo = (c) => c ? `${MESES_CORTO[new Date(c.fechaInicio || c.inicio).getMonth() + 1]}-${MESES_CORTO[new Date(c.fechaFin || c.fin).getMonth() + 1]} ${new Date(c.fechaInicio || c.inicio).getFullYear()}` : '';

const ordenarMiembros = (ms) => [...ms].sort((a, b) => {
  if (a.esJefe && !b.esJefe) return -1;
  if (!a.esJefe && b.esJefe) return 1;
  const na = a.residente?.nivelResidencia || a.nivelResidencia || 0;
  const nb = b.residente?.nivelResidencia || b.nivelResidencia || 0;
  return nb - na;
});

const IconUser = () => (
  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke={C.gray} strokeWidth="1.5">
    <circle cx="12" cy="8" r="4" /><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" />
  </svg>
);
const IconClose = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
  </svg>
);

const S = {
  tabBar: { display: 'flex', background: '#e5e7eb', borderRadius: '8px 8px 0 0', padding: '4px 4px 0', width: 'fit-content' },
  tab: (a) => ({
    padding: '10px 22px', cursor: 'pointer', fontSize: 14, border: 'none', borderRadius: '4px 4px 0 0',
    fontFamily: 'Inter, sans-serif', background: a ? C.dark : 'transparent', color: a ? '#fff' : '#6B7280', fontWeight: a ? 600 : 400
  }),
  darkCard: { background: C.dark, borderRadius: '0 8px 8px 8px', padding: '28px 32px', marginBottom: 24 },
  inpB: {
    padding: '10px 12px', borderRadius: 8, border: `1px solid ${C.border}`, fontSize: 14,
    fontFamily: 'Inter, sans-serif', boxSizing: 'border-box', outline: 'none', width: '100%'
  },
  btnGold: {
    background: C.gold, color: '#fff', border: 'none', padding: '13px 36px', borderRadius: 28,
    fontSize: 15, fontWeight: 700, cursor: 'pointer', fontFamily: 'Inter, sans-serif'
  },
  tbl: { border: `1px solid ${C.border}`, borderRadius: 8, overflow: 'hidden', width: '100%' },
  th: { textAlign: 'left', padding: '13px 18px', color: C.gray, borderBottom: `1px solid ${C.border}`, fontSize: 13, fontWeight: 600 },
  td: { padding: '13px 18px', color: '#252733', borderBottom: `1px solid ${C.border}`, fontSize: 14 },
  alertCard: { background: '#fff', borderRadius: 14, padding: '18px 20px', boxShadow: '0 1px 4px rgba(0,0,0,0.06)' },
  overlay: {
    position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', display: 'flex',
    alignItems: 'center', justifyContent: 'center', zIndex: 999
  },
  fRow: { display: 'flex', alignItems: 'center', gap: 14, marginBottom: 14 },
  lbl: { color: '#fff', fontSize: 14, fontWeight: 700, whiteSpace: 'nowrap', minWidth: 184 },
};

const selectStyle = (v) => ({
  padding: '11px 14px', borderRadius: 8, border: 'none', fontSize: 14, fontFamily: 'Inter, sans-serif',
  boxSizing: 'border-box', outline: 'none', width: '100%', background: '#fff',
  color: v ? '#252733' : '#9FA2B4', appearance: 'none', WebkitAppearance: 'none', MozAppearance: 'none',
});

const tipoEstilo = (tipo) => {
  if (tipo === 'error') return { background: '#FEF2F2', color: '#DC2626', icon: '✕' };
  if (tipo === 'warning') return { background: '#FEF3C7', color: '#92400E', icon: '⚠' };
  if (tipo === 'ok') return { background: '#F0FDF4', color: '#15803D', icon: '✓' };
  return { background: '#EFF6FF', color: '#1E40AF', icon: null };
};

export default function GestorTurnos() {
  const [tab, setTab] = useState('manual');
  const [grupos, setGrupos] = useState([]);
  const [grupoDetalle, setGD] = useState({});
  const [residentes, setRes] = useState([]);
  const [turnos, setTurnos] = useState([]);
  const [ciclo, setCiclo] = useState(null);
  const [todosCiclos, setTodos] = useState([]);
  const [cicloSel, setCicloSel] = useState(null);
  const [cargandoInicial, setCargando] = useState(true);
  const [loading, setLoad] = useState(false);
  const { msg, mostrar, cerrar } = useMensaje();
  const [dataReady, setDataReady] = useState(false);

  const hoy = new Date();

  const [mGrupo, setMGrupo] = useState('');
  const [mRes, setMRes] = useState('');
  const [rInfo, setRInfo] = useState(null);
  const [miembros, setMiembros] = useState([]);
  const [advResidente, setAdvR] = useState([]);
  const [advGrupo, setAdvG] = useState([]);
  const [esJefe, setEsJefe] = useState(false);
  const [turnosResidente, setTurnosRes] = useState([]);
  const [grupoActualResid, setGrupoActualResid] = useState(null);

  const [aGrupo, setAGrupo] = useState('');
  const [aProp, setAProp] = useState(null);
  const [aMiembros, setAMiembros] = useState([]);

  const [confirmarElim, setConfElim] = useState(null);
  const [confirmarForzar, setConfForzar] = useState(null);
  const [modalCiclo, setModalCiclo] = useState(false);
  const [ncForm, setNCF] = useState({ mes: hoy.getMonth() + 1, anio: hoy.getFullYear(), duracion: 2 });
  const [mesesOcupados, setMOcup] = useState(new Set());
  const [companerosCicloAnt, setCompaneros] = useState({});

  const loadingDetalle = useRef({});

  const cargar = useCallback(async () => {
    setCargando(true); setDataReady(false);
    try {
      const [g, r, c, ciclos] = await Promise.all([
        getGruposLigeros(), getResidentes(), getCicloActual(), getCiclos()
      ]);
      setGrupos(g.data || []);
      setRes(r.data || []);
      setCiclo(c.data);
      setTodos(ciclos.data || []);
      const ocupados = new Set((g.data || []).map(gr => {
        const fi = new Date(gr.fechaInicio);
        return `${fi.getFullYear()}-${fi.getMonth() + 1}`;
      }));
      setMOcup(ocupados);
      getTurnos().then(t => setTurnos(t.data || [])).catch(() => { });
      setDataReady(true);
    } catch { mostrar('Error al cargar datos.', 'error'); }
    finally { setCargando(false); }
  }, [mostrar]);

  useEffect(() => { cargar(); }, [cargar]);

  const cargarDetalle = useCallback(async (id) => {
    const numId = Number(id);
    if (grupoDetalle[numId]) return grupoDetalle[numId];
    if (loadingDetalle.current[numId]) {
      await new Promise(r => setTimeout(r, 300));
      return grupoDetalle[numId] || null;
    }
    loadingDetalle.current[numId] = true;
    try {
      const { data } = await getGrupo(numId);
      setGD(prev => ({ ...prev, [numId]: data }));
      return data;
    } catch { return null; }
    finally { loadingDetalle.current[numId] = false; }
  }, [grupoDetalle]);

  const recargarDetalleForzado = useCallback(async (id) => {
    const numId = Number(id);
    try {
      const { data } = await getGrupo(numId);
      setGD(prev => ({ ...prev, [numId]: data }));
      return data;
    } catch { return null; }
  }, []);

  const actualizarConteoGrupo = (idGrupo, delta) => {
    setGrupos(prev => prev.map(g =>
      g.idGrupo === idGrupo
        ? { ...g, miembrosActivos: Math.max(0, (g.miembrosActivos || 0) + delta) }
        : g
    ));
  };

  const limpiarEstadoManual = () => {
    setMGrupo(''); setMRes(''); setRInfo(null); setMiembros([]);
    setAdvR([]); setAdvG([]); setEsJefe(false);
    setTurnosRes([]); setGrupoActualResid(null);
  };

  const limpiarEstadoAuto = () => {
    setAGrupo(''); setAProp(null); setAMiembros([]); setAdvG([]);
  };

  const cambiarTab = (nuevo) => {
    setTab(nuevo);
    limpiarEstadoManual();
    limpiarEstadoAuto();
    cerrar();
  };

  const ciclosConPendientes = todosCiclos.filter(c => {
    const fin = new Date(c.fechaFin || c.fin || '2099-12-31');
    if (fin < hoy) return false;
    const gs = grupos.filter(g => g.idCiclo === c.idCiclo);
    if (!gs.length) return false;
    return gs.some(g => (g.miembrosActivos === undefined) || g.miembrosActivos < 4);
  });

  const gruposVacios = (() => {
    if (!dataReady || !cicloSel) return [];
    const delCiclo = grupos.filter(g => g.idCiclo === cicloSel.idCiclo);
    const agrupados = {};
    delCiclo.forEach(g => {
      const base = (g.nombre || '').replace(/ - .*/, '').trim();
      if (!agrupados[base]) agrupados[base] = [];
      agrupados[base].push(g);
    });
    return Object.entries(agrupados)
      .filter(([, gs]) => gs.some(g => {
        let miembros = g.MiembrosActivos ?? g.miembrosActivos;
        if (miembros === undefined || miembros === null) {
          const detalle = grupoDetalle[g.idGrupo];
          miembros = detalle?.grupoResidentes?.filter(gr => gr.activo)?.length ?? 0;
        }
        return miembros < 4;
      }))
      .map(([base, gs]) => ({
        ...gs[0], nombreBase: base,
        idsTodosLosMeses: gs.map(g => g.idGrupo)
      }))
      .sort((a, b) => gNumFromName(a.nombreBase) - gNumFromName(b.nombreBase));
  })();

  useEffect(() => {
    if (dataReady && !cicloSel && ciclosConPendientes.length > 0)
      setCicloSel(ciclosConPendientes[0]);
  }, [dataReady, cicloSel, ciclosConPendientes]);

  const calcularAdvGrupo = useCallback((miembrosActivos) => {
    const alertas = [];
    const total = miembrosActivos.length;
    if (total < 4)
      alertas.push({ tipo: 'info', msg: `${total}/4 miembros asignados. Faltan ${4 - total}.` });

    const conteo = { 1: 0, 2: 0, 3: 0 };
    let tieneJefe = false;
    miembrosActivos.forEach(m => {
      const n = m.residente?.nivelResidencia || m.nivelResidencia || 0;
      if (n >= 1 && n <= 3) conteo[n]++;
      if (m.esJefe) tieneJefe = true;
    });

    if (total > 0 && !tieneJefe)
      alertas.push({ tipo: 'error', msg: 'El grupo no tiene jefe designado. Designa un R3 como jefe.' });

    if (conteo[3] >= 3)
      alertas.push({ tipo: 'warning', msg: `El grupo tiene ${conteo[3]} R3. Considere equilibrar.` });
    if (conteo[1] === 0 && total >= 3)
      alertas.push({ tipo: 'info', msg: 'Sin R1 en el grupo. La distribución ideal incluye al menos uno.' });

    const ids = miembrosActivos.map(m => m.idResidente || m.residente?.idResidente).filter(Boolean);
    const yaAgregadas = new Set();
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        const idA = ids[i], idB = ids[j];
        const clave = `${Math.min(idA, idB)}-${Math.max(idA, idB)}`;
        if (companerosCicloAnt[idA]?.has(idB) && !yaAgregadas.has(clave)) {
          yaAgregadas.add(clave);
          const nomA = miembrosActivos.find(m => (m.idResidente || m.residente?.idResidente) === idA)?.residente?.nombre || '';
          const nomB = miembrosActivos.find(m => (m.idResidente || m.residente?.idResidente) === idB)?.residente?.nombre || '';
          if (nomA && nomB)
            alertas.push({ tipo: 'info', msg: `${nomA} y ${nomB} estuvieron juntos en el ciclo anterior.` });
        }
      }
    }
    return alertas;
  }, [companerosCicloAnt]);

  const buscarGrupoActual = useCallback(async (idResidente) => {
    const residenteObj = residentes.find(r => r.idResidente === idResidente);
    if (residenteObj?.grupoActual?.nombre) {
      setGrupoActualResid({ nombre: residenteObj.grupoActual.nombre });
      return { nombre: residenteObj.grupoActual.nombre };
    }

    const gruposOrdenados = [...grupos].sort((a, b) => new Date(b.fechaInicio) - new Date(a.fechaInicio));
    for (const g of gruposOrdenados) {
      const det = grupoDetalle[g.idGrupo];
      if (det?.grupoResidentes?.some(gr => gr.idResidente === idResidente && gr.activo)) {
        setGrupoActualResid(det);
        return det;
      }
    }

    const gruposCicloActual = grupos.filter(g => g.idCiclo === cicloSel?.idCiclo);
    for (const g of gruposCicloActual) {
      const det = await cargarDetalle(g.idGrupo);
      if (det?.grupoResidentes?.some(gr => gr.idResidente === idResidente && gr.activo)) {
        setGrupoActualResid(det);
        return det;
      }
    }
    setGrupoActualResid(null);
    return null;
  }, [grupos, grupoDetalle, cicloSel, cargarDetalle, residentes]);

  const onSelGrupo = async (id) => {
    setAdvG([]); setAdvR([]);
    setMGrupo(String(id)); setMRes(''); setRInfo(null); setEsJefe(false);
    setTurnosRes([]); setGrupoActualResid(null);
    if (!id) { setMiembros([]); return; }
    const data = await recargarDetalleForzado(Number(id));
    const ms = data?.grupoResidentes?.filter(x => x.activo) || [];
    setMiembros(ms);
    setAdvG(calcularAdvGrupo(ms));
  };

  const onSelGrupoAuto = async (id) => {
    setAdvG([]); setAdvR([]);
    setAGrupo(String(id)); setAProp(null);
    if (!id) { setAMiembros([]); return; }
    const data = await recargarDetalleForzado(Number(id));
    const ms = data?.grupoResidentes?.filter(x => x.activo) || [];
    setAMiembros(ms);
    const alertas = [];
    if (ms.length < 4)
      alertas.push({ tipo: 'info', msg: `${ms.length}/4 miembros asignados. La propuesta completará el grupo.` });
    setAdvG(alertas);
  };

  const onSelResidente = async (id) => {
    setMRes(id); setEsJefe(false); setAdvR([]);
    if (!id) { setRInfo(null); setTurnosRes([]); setGrupoActualResid(null); return; }

    const r = residentes.find(x => x.idResidente === Number(id));
    setRInfo(r || null);
    if (!r) return;

    let historial = [];
    try {
      const { data } = await getTurnosPorResidente(Number(id));
      historial = data || [];
      setTurnosRes(historial);
    } catch { setTurnosRes([]); }

    const ultimoTurnoReal = historial.length > 0
      ? historial.sort((a, b) => new Date(b.fecha) - new Date(a.fecha))[0]?.fecha
      : r.ultimoTurno;

    buscarGrupoActual(Number(id));

    const adv = [];

    const grupoObj = mGrupo ? await recargarDetalleForzado(Number(mGrupo)) : null;
    const nombreGrupoCompleto = grupoObj?.nombre
      || grupos.find(g => g.idGrupo === Number(mGrupo))?.nombre
      || gruposVacios.find(g => String(g.idGrupo) === mGrupo)?.nombre
      || gruposVacios.find(g => String(g.idGrupo) === mGrupo)?.nombreBase
      || 'Grupo 1';
    const fechaBase = grupoObj?.fechaInicio || cicloSel?.fechaInicio || cicloSel?.inicio;

    if (fechaBase && ultimoTurnoReal) {
      const fReal = calcularInicioRealGrupo(nombreGrupoCompleto, fechaBase);
      const dias = Math.floor((fReal - new Date(ultimoTurnoReal)) / 86400000);
      if (dias < 3 && dias >= 0)
        adv.push({
          tipo: 'error',
          msg: `VIGEMINACION: ${dias} día(s) de descanso debido a su último turno: ${fmt(ultimoTurnoReal)}. Necesita mínimo 3 días de descanso`
        });
      else if (dias === 3)
        adv.push({
          tipo: 'ok',
          msg: `Descanso justo: ${dias} día(s) desde ${fmt(ultimoTurnoReal)}. Primer turno: ${fmt(fReal)}.`
        });
    }

    if (r.nivelResidencia === 3) {
      const cicloAnt = todosCiclos.find(c => c.idCiclo === (cicloSel?.idCiclo || 0) - 1);
      if (cicloAnt) {
        let fueJefe = false;
        const gruposAnt = grupos.filter(gAnt => gAnt.idCiclo === cicloAnt.idCiclo);
        for (const gAnt of gruposAnt) {
          const detAnt = grupoDetalle[gAnt.idGrupo] || await cargarDetalle(gAnt.idGrupo);
          if (detAnt?.grupoResidentes?.some(gr => gr.idResidente === r.idResidente && gr.esJefe)) {
            fueJefe = true;
            break;
          }
        }
        if (fueJefe)
          adv.push({ tipo: 'warning', msg: `${r.nombre} fue jefe en el ciclo anterior. Considere rotar la jefatura.` });
      }
    }

    if (companerosCicloAnt[r.idResidente]) {
      for (const m of miembros) {
        if (companerosCicloAnt[r.idResidente].has(m.idResidente)) {
          adv.push({ tipo: 'info', msg: `Estuvo con ${m.residente?.nombre || ''} en el ciclo anterior.` });
        }
      }
    }

    const totalConNuevo = miembros.length + 1;
    const tieneJefe = miembros.some(m => m.esJefe);
    const conteoConNuevo = { 1: 0, 2: 0, 3: 0 };
    miembros.forEach(m => {
      const n = m.residente?.nivelResidencia || 0;
      if (n >= 1 && n <= 3) conteoConNuevo[n]++;
    });
    conteoConNuevo[r.nivelResidencia] = (conteoConNuevo[r.nivelResidencia] || 0) + 1;

    if (totalConNuevo === 4 && !tieneJefe && !esJefe)
      adv.push({ tipo: 'error', msg: 'Debe designar un jefe (R3) para completar el grupo.' });

    if (totalConNuevo >= 3 && totalConNuevo <= 5) {
      if (conteoConNuevo[1] === 0)
        adv.push({ tipo: 'info', msg: 'Se recomienda incluir al menos un R1 en el grupo.' });
      if (conteoConNuevo[2] === 0)
        adv.push({ tipo: 'info', msg: 'Se recomienda incluir al menos un R2 en el grupo.' });
      if (conteoConNuevo[3] >= 3)
        adv.push({ tipo: 'warning', msg: `El grupo tendrá ${conteoConNuevo[3]} R3. Considere equilibrar con R1 o R2.` });
    }

    setAdvR(adv);
    setAdvG(calcularAdvGrupo(miembros));
  };

  const generarTurnosCiclo = async () => {
    if (!cicloSel) return;
    const fechaInicio = new Date(cicloSel.fechaInicio || cicloSel.inicio);
    const fechaFin = new Date(cicloSel.fechaFin || cicloSel.fin);
    let mes = fechaInicio.getMonth() + 1;
    let anio = fechaInicio.getFullYear();
    const mesFin = fechaFin.getMonth() + 1;
    const anioFin = fechaFin.getFullYear();

    while (anio < anioFin || (anio === anioFin && mes <= mesFin)) {
      try {
        const res = await generarTurnosMes({ mes, anio });
        const creados = res?.data?.turnosCreados?.length || 0;
        if (creados > 0) mostrar(`${creados} turno(s) generados para ${MESES[mes]} ${anio}.`, 'success');
      } catch (err) {
        const msgErr = err?.response?.data?.message || '';
        if (!msgErr.includes('0')) console.log(`Turnos ${mes}/${anio}:`, msgErr);
      }
      if (mes === 12) { mes = 1; anio++; } else mes++;
    }
  };

  const ejecutarAgregar = async (forzar = false) => {
    setLoad(true);
    try {
      const grupoSelObj = gruposVacios.find(g => String(g.idGrupo) === mGrupo);
      const idsGrupos = grupoSelObj?.idsTodosLosMeses || [Number(mGrupo)];

      const jefeExistente = miembros.find(m => m.esJefe);
      const nuevoEsJefe = esJefe && rInfo?.nivelResidencia === 3;
      const idJefeParaBackend = nuevoEsJefe ? Number(mRes) : (jefeExistente?.idResidente || 0);

      for (const gid of idsGrupos) {
        const det = await recargarDetalleForzado(gid);
        const mActuales = det?.grupoResidentes?.filter(x => x.activo) || [];
        if (mActuales.find(m => m.idResidente === Number(mRes))) continue;

        const nuevos = [...mActuales.map(m => m.idResidente), Number(mRes)];
        await asignarResidentes(gid, {
          idResidentes: nuevos,
          idJefe: idJefeParaBackend,
          idsEnReceso: [],
          forzarAsignacion: forzar,
          modoAsignacion: 'manual'
        });

        const miembrosActualizadosGd = (det?.grupoResidentes || []).filter(m => m.idResidente !== Number(mRes)).map(m => ({
          ...m, esJefe: idJefeParaBackend !== 0 ? m.idResidente === idJefeParaBackend : m.esJefe
        }));
        const nuevoMiembro = {
          idResidente: Number(mRes), esJefe: nuevoEsJefe, activo: true,
          residente: { ...rInfo }
        };
        setGD(prev => ({
          ...prev, [gid]: {
            ...det,
            grupoResidentes: [...miembrosActualizadosGd, nuevoMiembro]
          }
        }));
      }

      const gNomBase = (grupoSelObj?.nombre || '').replace(/ - .*/, '');
      const numG = gNomBase.split(' ').pop() || '1';
      const cLabel = etiquetaCiclo(cicloSel);
      crearNotificacionResidente({
        idResidente: Number(mRes), tipo: nuevoEsJefe ? 'JEFE_ASIGNADO' : 'GRUPO_ASIGNADO',
        mensaje: nuevoEsJefe ? `Has sido designado jefe del grupo ${numG} para el ciclo ${cLabel}.` : `Has sido asignado al grupo ${numG} para el ciclo ${cLabel}.`,
        origen: 'COORDINADOR'
      }).catch(() => {});

      const nuevosMiembros = [...miembros.map(m => ({
        ...m, esJefe: idJefeParaBackend !== 0 ? m.idResidente === idJefeParaBackend : m.esJefe
      })), { idResidente: Number(mRes), esJefe: nuevoEsJefe, activo: true, residente: { ...rInfo } }];
      setMiembros(nuevosMiembros);

      const grupoSelObj2 = gruposVacios.find(g => String(g.idGrupo) === mGrupo);
      (grupoSelObj2?.idsTodosLosMeses || [Number(mGrupo)]).forEach(gid =>
        actualizarConteoGrupo(gid, 1)
      );

      setAdvG(calcularAdvGrupo(nuevosMiembros));

      if (nuevosMiembros.length === 4) {
        generarTurnosCiclo();
      }

      mostrar(`${rInfo?.nombre} ${rInfo?.apellido} agregado correctamente.`, 'success');
      setMRes(''); setRInfo(null); setAdvR([]); setEsJefe(false); setTurnosRes([]); setGrupoActualResid(null);
      setConfForzar(null);

      const usr = JSON.parse(localStorage.getItem('user') || '{}');
      crearHistorial({ accion: 'ASIGNAR_MIEMBRO_MANUAL', detalle: `${rInfo?.nombre || ''} ${rInfo?.apellido || ''} asignado manualmente al grupo.`, idCoordinador: usr.id }).catch(() => {});
      if (nuevoEsJefe)
        crearHistorial({ accion: 'ASIGNAR_JEFE_GRUPO', detalle: `${rInfo?.nombre || ''} ${rInfo?.apellido || ''} designado jefe del grupo ${numG}.`, idCoordinador: usr.id }).catch(() => {});

      if (nuevosMiembros.length >= 4) {
        const gid = Number(mGrupo);
        recargarDetalleForzado(gid).then(det => {
          if (!det?.grupoResidentes) return;
          const grupoBase = (det.nombre || '').replace(/ - .*/, '');
          const ciclo = todosCiclos.find(c => c.idCiclo === det.idCiclo);
          const ms = det.grupoResidentes.filter(gr => gr.activo);
          const modos = new Set(ms.map(gr => gr.modoAsignacion || 'manual'));
          const modoStr = modos.size === 1 ? ([...modos][0] === 'auto' ? 'Automático' : 'Manual') : 'Manual y Automático';
          const resumen = `${grupoBase} completo (${ms.length} miembros) - ${modoStr}`;
          const detalles = ms.map(gr => {
            const res = gr.residente || {};
            return `${res.nombre || ''} ${res.apellido || ''} (${gr.modoAsignacion || 'manual'})`;
          }).join(', ');
          const usr2 = JSON.parse(localStorage.getItem('user') || '{}');
          crearHistorial({ accion: 'CREAR_GRUPO', detalle: `${resumen}|||${detalles}`, idCoordinador: usr2.id }).catch(() => {});
        });
      }

      setTimeout(() => { cargar(); }, 1500);
    } catch (err) { mostrar(err.response?.data?.message || 'Error al agregar.', 'error'); }
    setLoad(false);
  };

  const handleAgregar = async () => {
    if (!mGrupo || !mRes) return;

    const hayVig = advResidente.some(a => a.tipo === 'error' && a.msg.includes('VIGEMINACION'));
    const hayBloqJefe = advResidente.some(a => a.tipo === 'error' && a.msg.includes('Debe designar un jefe'));

    if (hayBloqJefe) { mostrar('Se requiere un R3 para completar el grupo.', 'error'); return; }

    if (miembros.length >= 5) { mostrar('Máximo 5 miembros por grupo.', 'error'); return; }
    if (miembros.find(m => m.idResidente === Number(mRes))) { mostrar('Este residente ya está en el grupo.', 'warning'); return; }

    const grupoSelObj = gruposVacios.find(g => String(g.idGrupo) === mGrupo);
    const idsGruposActuales = new Set(grupoSelObj?.idsTodosLosMeses || [Number(mGrupo)]);

    for (const g of grupos) {
      if (g.idCiclo !== cicloSel?.idCiclo) continue;
      if (idsGruposActuales.has(g.idGrupo)) continue;
      const det = grupoDetalle[g.idGrupo];
      if (det?.grupoResidentes?.some(gr => gr.idResidente === Number(mRes) && gr.activo)) {
        mostrar('Este residente ya está asignado a otro grupo en este ciclo.', 'error');
        return;
      }
    }

    if (hayVig) {
      setConfForzar({
        nombre: `${rInfo?.nombre} ${rInfo?.apellido}`,
        alerta: advResidente.find(a => a.tipo === 'error' && a.msg.includes('VIGEMINACION'))?.msg || ''
      });
      return;
    }

    await ejecutarAgregar(false);
  };

  const handleEliminar = async (idResidente) => {
    setLoad(true);
    try {
      const grupoSelObj = gruposVacios.find(g => String(g.idGrupo) === mGrupo);
      const idsGrupos = grupoSelObj?.idsTodosLosMeses || [Number(mGrupo)];

      let ultimoNuevoIdJefe = 0;
      for (const gid of idsGrupos) {
        const det = await recargarDetalleForzado(gid);
        const mActuales = det?.grupoResidentes?.filter(x => x.activo) || [];
        if (!mActuales.find(m => m.idResidente === idResidente)) continue;

        const resto = mActuales.filter(m => m.idResidente !== idResidente);
        const jefeIdParaEsteGrupo = (() => {
          if (resto.length === 0) return 0;
          const jefePrev = mActuales.find(m => m.esJefe);
          let idJefe = jefePrev?.idResidente;
          if (idJefe === idResidente) {
            idJefe = 0;
          }
          return idJefe || 0;
        })();
        ultimoNuevoIdJefe = jefeIdParaEsteGrupo;
        await asignarResidentes(gid, { idResidentes: resto.map(m => m.idResidente), idJefe: jefeIdParaEsteGrupo, idsEnReceso: [], forzarAsignacion: true, modoAsignacion: 'manual' });

        if (resto.length === 0) {
          await asignarResidentes(gid, { idResidentes: [], idJefe: 0, idsEnReceso: [idResidente], forzarAsignacion: true, modoAsignacion: 'manual' });
        } else {
          await asignarResidentes(gid, {
            idResidentes: resto.map(m => m.idResidente),
            idJefe: jefeIdParaEsteGrupo,
            idsEnReceso: [idResidente],
            forzarAsignacion: true,
            modoAsignacion: 'manual'
          });
        }

        setGD(prev => ({
          ...prev, [gid]: {
            ...det,
            grupoResidentes: (det.grupoResidentes || []).map(m =>
              m.idResidente === idResidente
                ? { ...m, activo: false, esJefe: false }
                : { ...m, esJefe: jefeIdParaEsteGrupo !== 0 ? m.idResidente === jefeIdParaEsteGrupo : m.esJefe }
            )
          }
        }));
      }

      const sinEliminado = miembros.filter(m => m.idResidente !== idResidente);
      const nuevosMiembros = ultimoNuevoIdJefe !== 0
        ? sinEliminado.map(m => ({ ...m, esJefe: m.idResidente === ultimoNuevoIdJefe }))
        : sinEliminado;
      setMiembros(nuevosMiembros);

      const grupoSelObj2 = gruposVacios.find(g => String(g.idGrupo) === mGrupo);
      (grupoSelObj2?.idsTodosLosMeses || [Number(mGrupo)]).forEach(gid =>
        actualizarConteoGrupo(gid, -1)
      );

      setAdvG(calcularAdvGrupo(nuevosMiembros));
      mostrar('Residente eliminado del grupo.', 'success');
      setConfElim(null);

      const usr = JSON.parse(localStorage.getItem('user') || '{}');
      crearHistorial({ accion: 'QUITAR_MIEMBRO_GRUPO', detalle: `${confirmarElim?.nombre || `Residente ${idResidente}`} eliminado del grupo.`, idCoordinador: usr.id }).catch(() => {});
      if (miembros.find(m => m.idResidente === idResidente)?.esJefe)
        crearHistorial({ accion: 'QUITAR_JEFE_GRUPO', detalle: `${confirmarElim?.nombre || `Residente ${idResidente}`} removido como jefe de grupo.`, idCoordinador: usr.id }).catch(() => {});

      setTimeout(() => { cargar(); }, 1500);
    } catch (err) { mostrar('Error al eliminar.', 'error'); }
    setLoad(false);
  };

    const handleGenerarProp = async () => {
    if (!aGrupo) { mostrar('Selecciona un grupo.', 'error'); return; }
    setLoad(true);
    try {
      const detActual = await recargarDetalleForzado(Number(aGrupo));
      const miembrosActualesFrescos = detActual?.grupoResidentes?.filter(x => x.activo) || [];
      setAMiembros(miembrosActualesFrescos);

      const mes = cicloSel ? new Date(cicloSel.fechaInicio || cicloSel.inicio).getMonth() + 1 : hoy.getMonth() + 1;
      const anio = cicloSel ? new Date(cicloSel.fechaInicio || cicloSel.inicio).getFullYear() : hoy.getFullYear();
      const { data } = await getPropuesta(mes, anio);

      const numGrupo = gNumFromName(grupos.find(g => g.idGrupo === Number(aGrupo))?.nombre);
      const propGrupo = data?.propuesta?.find(p => p.numeroGrupo === numGrupo);

      if (!propGrupo || !propGrupo.miembros || propGrupo.miembros.length === 0) {
        mostrar('No hay residentes disponibles para este grupo sin vigeminación.', 'warning');
        setLoad(false); return;
      }

      const idsExistentes = new Set(miembrosActualesFrescos.map(m => m.idResidente));
      const soloNuevos = (propGrupo.miembros || [])
        .filter(m => !idsExistentes.has(m.idResidente))
        .map(m => ({ ...m, esExistente: false, esJefe: m.esJefe || false }));

      if (soloNuevos.length === 0) {
        mostrar('El grupo ya tiene los miembros propuestos.', 'info');
        setLoad(false); return;
      }

      const todos = [
        ...miembrosActualesFrescos.map(m => ({
          idResidente: m.idResidente,
          nombre: m.residente?.nombre || '',
          apellido: m.residente?.apellido || '',
          nivelResidencia: m.residente?.nivelResidencia || 0,
          esJefe: m.esJefe,
          esExistente: true
        })),
        ...soloNuevos
      ];

      if (!todos.some(m => m.esJefe)) {
        const r3 = todos.find(m => m.nivelResidencia === 3);
        if (r3) r3.esJefe = true;
      }

      setAProp({ miembros: todos });
      mostrar(`Propuesta generada: ${soloNuevos.length} residente(s) nuevo(s).`, 'success');

      const totalFinal = todos.length;
      const alertasAuto = [];
      if (totalFinal < 4)
        alertasAuto.push({ tipo: 'info', msg: `Propuesta: ${totalFinal} miembros. Aplica para completar el grupo.` });
      setAdvG(alertasAuto);
    } catch (err) { mostrar('Error al generar propuesta.', 'error'); }
    setLoad(false);
  };

  const handleAplicarProp = async () => {
    if (!aProp || !aGrupo) return;

    const soloNuevos = (aProp.miembros || []).filter(m => !m.esExistente);
    if (soloNuevos.length === 0) { mostrar('No hay miembros nuevos que agregar.', 'info'); return; }

    const totalResultante = aMiembros.length + soloNuevos.length;
    if (totalResultante > 5) {
      mostrar(`La propuesta resultaría en ${totalResultante} miembros. Máximo 5 por grupo.`, 'error');
      return;
    }

    setLoad(true);
    try {
      const grupoSelObj = gruposVacios.find(g => String(g.idGrupo) === aGrupo);
      const idsGrupos = grupoSelObj?.idsTodosLosMeses || [Number(aGrupo)];

      let idJefeGlobal = 0;
      for (const gid of idsGrupos) {
        const det = await recargarDetalleForzado(gid);
        const mActuales = det?.grupoResidentes?.filter(x => x.activo) || [];
        const idsActuales = mActuales.map(m => m.idResidente);
        const idsNuevos = soloNuevos.map(m => m.idResidente);
        const todosIds = [...new Set([...idsActuales, ...idsNuevos])];

        const jefeActual = mActuales.find(m => m.esJefe);
        let idJefe = jefeActual?.idResidente;
        if (!idJefe) {
          const jefeProp = aProp.miembros.find(m => m.esJefe && !m.esExistente);
          idJefe = jefeProp?.idResidente || 0;
        }
        idJefeGlobal = idJefe;

        await asignarResidentes(gid, {
          idResidentes: todosIds,
          idJefe,
          idsEnReceso: [],
          forzarAsignacion: true,
          modoAsignacion: 'auto'
        });

        const miembrosActualizadosGd = (det?.grupoResidentes || []).map(m => ({
          ...m, esJefe: idJefe !== 0 ? m.idResidente === idJefe : m.esJefe
        }));
        const nuevosParaCache = soloNuevos.map(m => ({
          idResidente: m.idResidente, esJefe: m.idResidente === idJefe,
          activo: true, residente: m
        }));
        if (det) {
          setGD(prev => ({
            ...prev, [gid]: {
              ...det,
              grupoResidentes: [...miembrosActualizadosGd, ...nuevosParaCache]
            }
          }));
        }
      }

      const gNomBase = (grupoSelObj?.nombre || '').replace(/ - .*/, '');
      const numG = gNomBase.split(' ').pop() || '1';
      const cLabel = etiquetaCiclo(cicloSel);
      soloNuevos.forEach(m => {
        const esJefe = m.idResidente === idJefeGlobal;
        crearNotificacionResidente({
          idResidente: m.idResidente, tipo: esJefe ? 'JEFE_ASIGNADO' : 'GRUPO_ASIGNADO',
          mensaje: esJefe ? `Has sido designado jefe del grupo ${numG} para el ciclo ${cLabel}.` : `Has sido asignado al grupo ${numG} para el ciclo ${cLabel}.`,
          origen: 'COORDINADOR'
        }).catch(() => {});
      });

      const miembrosActualizados = [
        ...aMiembros.map(m => ({ ...m, esJefe: idJefeGlobal !== 0 ? m.idResidente === idJefeGlobal : m.esJefe })),
        ...soloNuevos.map(m => ({ idResidente: m.idResidente, esJefe: m.idResidente === idJefeGlobal, activo: true, residente: m }))
      ];
      setAMiembros(miembrosActualizados);

      (grupoSelObj?.idsTodosLosMeses || [Number(aGrupo)]).forEach(gid =>
        actualizarConteoGrupo(gid, soloNuevos.length)
      );

      setAdvG(calcularAdvGrupo(miembrosActualizados));
      generarTurnosCiclo();

      if (miembrosActualizados.length >= 4) {
        setAGrupo('');
        setAMiembros([]);
        setMGrupo('');
        setMiembros([]);
        setAdvG([]);
        setAProp(null);
      }

      mostrar('Propuesta aplicada correctamente.', 'success');

      const usr = JSON.parse(localStorage.getItem('user') || '{}');
      crearHistorial({ accion: 'ASIGNAR_MIEMBRO_AUTO', detalle: `Asignación automática: ${soloNuevos.length} residente(s) - ${soloNuevos.map(m => `${m.nombre} ${m.apellido}`).join(', ')}`, idCoordinador: usr.id }).catch(() => {});
      if (idJefeGlobal !== 0) {
        const jefeNuevo = soloNuevos.find(m => m.idResidente === idJefeGlobal) || aProp.miembros.find(m => m.idResidente === idJefeGlobal && !m.esExistente);
        if (jefeNuevo)
          crearHistorial({ accion: 'ASIGNAR_JEFE_GRUPO', detalle: `${jefeNuevo.nombre} ${jefeNuevo.apellido} designado jefe del grupo ${numG}.`, idCoordinador: usr.id }).catch(() => {});
      }

      if (miembrosActualizados.length >= 4) {
        const gid = Number(aGrupo);
        recargarDetalleForzado(gid).then(det => {
          if (!det?.grupoResidentes) return;
          const grupoBase = (det.nombre || '').replace(/ - .*/, '');
          const ms = det.grupoResidentes.filter(gr => gr.activo);
          const modos = new Set(ms.map(gr => gr.modoAsignacion || 'manual'));
          const modoStr = modos.size === 1 ? ([...modos][0] === 'auto' ? 'Automático' : 'Manual') : 'Manual y Automático';
          const resumen = `${grupoBase} completo (${ms.length} miembros) - ${modoStr}`;
          const detalles = ms.map(gr => {
            const res = gr.residente || {};
            return `${res.nombre || ''} ${res.apellido || ''} (${gr.modoAsignacion || 'manual'})`;
          }).join(', ');
          const usr2 = JSON.parse(localStorage.getItem('user') || '{}');
          crearHistorial({ accion: 'CREAR_GRUPO', detalle: `${resumen}|||${detalles}`, idCoordinador: usr2.id }).catch(() => {});
        });
      }

      setTimeout(async () => {
        await cargar();
        if (aGrupo) {
          try {
            const { data } = await getGrupo(Number(aGrupo));
            setGD(prev => ({ ...prev, [Number(aGrupo)]: data }));
            setAMiembros(data.grupoResidentes?.filter(x => x.activo) || []);
          } catch { }
        }
      }, 1500);
    } catch (err) { mostrar(err.response?.data?.message || 'Error al aplicar propuesta.', 'error'); }
    setLoad(false);
  };

  const mesesDisponibles = Array.from({ length: 12 }, (_, i) => i + 1).filter(m => !mesesOcupados.has(`${ncForm.anio}-${m}`));
  const mesValido = mesesDisponibles.includes(ncForm.mes) ? ncForm.mes : (mesesDisponibles[0] || hoy.getMonth() + 1);

  const handleCrearCiclo = async () => {
    if (mesesDisponibles.length === 0) { mostrar('Sin meses disponibles.', 'error'); return; }
    setLoad(true);
    try {
      await crearCiclo({ mesInicio: mesValido, anio: ncForm.anio, duracion: ncForm.duracion });
      mostrar(`Ciclo creado: ${ncForm.duracion} mes(es) desde ${MESES[mesValido]} ${ncForm.anio}.`, 'success');
      setModalCiclo(false);
      await cargar();
      const mesFin = mesValido + ncForm.duracion - 1;
      const anioFin = ncForm.anio + (mesFin > 12 ? 1 : 0);
      const mf = mesFin > 12 ? mesFin - 12 : mesFin;
      const usrC = JSON.parse(localStorage.getItem('user') || '{}');
      crearHistorial({ accion: 'CREAR_CICLO', detalle: `Ciclo ${MESES_CORTO[mesValido]}-${MESES_CORTO[mf]} ${ncForm.anio} (${ncForm.duracion} mes(es))`, idCoordinador: usrC.id }).catch(() => {});
      for (let i = 0; i < ncForm.duracion; i++) {
        let mes = mesValido + i;
        let anio = ncForm.anio;
        if (mes > 12) { mes -= 12; anio++; }
        try {
          const res = await generarTurnosMes({ mes, anio });
          const creados = res?.data?.turnosCreados?.length || 0;
          if (creados > 0) mostrar(`${creados} turno(s) generados para ${MESES[mes]} ${anio}.`, 'success');
        } catch (err) {
          const msgErr = err?.response?.data?.message || '';
          if (!msgErr.includes('0')) console.log(`Turnos ${mes}/${anio}:`, msgErr);
        }
      }
    } catch (err) { mostrar(err.response?.data?.message || 'Error.', 'error'); }
    setLoad(false);
  };

  const todasLasAlertas = [
    ...(tab === 'auto' ? [] : advGrupo),
    ...advResidente
  ];
  const diasRestantes = ciclo ? Math.max(0, Math.ceil((new Date(ciclo.fin) - hoy) / 86400000)) : 0;
  if (diasRestantes <= 5 && diasRestantes > 0 && !todasLasAlertas.some(a => a.msg.includes('Ciclo actual termina')))
    todasLasAlertas.push({ tipo: 'warning', msg: `El ciclo activo termina en ${diasRestantes} día(s).` });

  const grupoSelObj = grupoDetalle[Number(mGrupo)] || grupos.find(g => g.idGrupo === Number(mGrupo));
  const ultimoTurnoReal = turnosResidente.length > 0
    ? turnosResidente.sort((a, b) => new Date(b.fecha) - new Date(a.fecha))[0]?.fecha
    : rInfo?.ultimoTurno;

  const hayBloqueo = advResidente.some(a => a.tipo === 'error' && !a.msg.includes('VIGEMINACION'));
  const hayVigeminacion = advResidente.some(a => a.tipo === 'error' && a.msg.includes('VIGEMINACION'));

  return (
    <Layout>
      <div style={{ padding: '20px 0' }}>
        <h1 style={{ fontSize: 24, fontWeight: 700, color: C.dark, marginBottom: 20 }}>Gestor de Turnos</h1>

        {ciclo && (
          <div style={{
            background: C.dark, borderRadius: 12, padding: '16px 24px', marginBottom: 20,
            display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              <div style={{ background: 'rgba(201,162,39,0.2)', borderRadius: 8, padding: '8px 16px', border: '1px solid rgba(201,162,39,0.4)' }}>
                <div style={{ fontSize: 10, color: C.gray, fontWeight: 600, textTransform: 'uppercase' }}>Ciclo activo</div>
                <div style={{ fontSize: 16, fontWeight: 700, color: C.gold }}>{ciclo.etiqueta}</div>
              </div>
              <div style={{ color: '#fff' }}>
                <div style={{ fontSize: 12, color: C.gray }}>Periodo</div>
                <div style={{ fontSize: 14, fontWeight: 600 }}>{fmt(ciclo.inicio)} — {fmt(ciclo.fin)}</div>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              <button onClick={() => setModalCiclo(true)} style={{
                background: C.gold, color: '#fff', border: 'none',
                padding: '10px 20px', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontSize: 13, fontFamily: 'Inter, sans-serif'
              }}>
                + Nuevo Ciclo
              </button>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: 11, color: C.gray }}>Fin del ciclo</div>
                <div style={{ fontSize: 32, fontWeight: 700, color: diasRestantes <= 7 ? '#F87171' : C.gold }}>{diasRestantes}</div>
                <div style={{ fontSize: 11, color: C.gray }}>días</div>
              </div>
            </div>
          </div>
        )}

        <div style={{ marginBottom: 12, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 13, fontWeight: 600, color: C.dark, whiteSpace: 'nowrap' }}>Ciclo de trabajo:</span>
          {cargandoInicial
            ? <span style={{ fontSize: 13, color: C.gray }}>Cargando...</span>
            : ciclosConPendientes.length === 0
              ? <span style={{ fontSize: 13, color: C.gray, fontWeight: 600 }}>Todos los grupos están completos.</span>
              : <select value={cicloSel?.idCiclo || ''}
                onChange={e => {
                  const c = todosCiclos.find(x => x.idCiclo === Number(e.target.value));
                  setCicloSel(c || null);
                  limpiarEstadoManual(); limpiarEstadoAuto();
                }}
                style={{
                  padding: '8px 12px', border: `1px solid ${C.border}`, borderRadius: 8,
                  fontSize: 13, outline: 'none', minWidth: 260, background: '#fff', color: '#252733'
                }}>
                {ciclosConPendientes.map(c => (
                  <option key={c.idCiclo} value={c.idCiclo} style={{ color: '#252733' }}>
                    {c.etiqueta || `Ciclo ${c.idCiclo}`} ({fmt(c.fechaInicio || c.inicio)} — {fmt(c.fechaFin || c.fin)})
                  </option>
                ))}
              </select>
          }
          {cicloSel && dataReady && (
            <div style={{
              background: '#fff', borderRadius: 8, padding: '6px 14px',
              display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center',
              border: `1px solid ${C.border}`, marginLeft: 'auto'
            }}>
              {['Grupo 1', 'Grupo 2', 'Grupo 3', 'Grupo 4'].map(base => {
                const gs = grupos.filter(g => g.idCiclo === cicloSel.idCiclo && (g.nombre || '').startsWith(base));
                if (!gs.length) return null;
                const det = grupoDetalle[gs[0]?.idGrupo];
                const count = det ? det.grupoResidentes?.filter(x => x.activo).length : (gs[0]?.miembrosActivos ?? 0);
                const ok = Number(count) >= 4;
                return (
                  <span key={base} style={{
                    fontSize: 12, fontWeight: 600, padding: '3px 10px', borderRadius: 6,
                    color: ok ? '#16a34a' : C.gold,
                    background: ok ? '#F0FDF4' : '#FFFBEB',
                    border: `1px solid ${ok ? '#86EFAC' : '#FDE68A'}`
                  }}>
                    {base}: {count}/4
                  </span>
                );
              })}
            </div>
          )}
        </div>

        <Toast texto={msg.texto} tipo={msg.tipo} onClose={cerrar} />

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 20, alignItems: 'start' }}>
          <div style={{ flex: '2 1 500px', minWidth: 0 }}>
            <div style={S.tabBar}>
              {[{ k: 'manual', l: 'Asignar Manualmente' }, { k: 'auto', l: 'Generación automática' }].map(t => (
                <button key={t.k} style={S.tab(tab === t.k)} onClick={() => cambiarTab(t.k)}>{t.l}</button>
              ))}
            </div>

            <div style={S.darkCard}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={S.fRow}>
                  <span style={S.lbl}>Seleccionar Grupo:</span>
                  <select
                    style={selectStyle(!!(tab === 'manual' ? mGrupo : aGrupo))}
                    value={tab === 'manual' ? mGrupo : aGrupo}
                    disabled={cargandoInicial || !cicloSel}
                    onChange={e => tab === 'manual' ? onSelGrupo(e.target.value) : onSelGrupoAuto(e.target.value)}>
                    <option value="">{!cicloSel ? 'Selecciona un ciclo de trabajo' : cargandoInicial ? 'Cargando...' : 'Selecciona un grupo'}</option>
                    {gruposVacios.map(g => (
                      <option key={g.idGrupo} value={String(g.idGrupo)} style={{ color: '#252733' }}>
                        {g.nombreBase}
                      </option>
                    ))}
                  </select>
                </div>

                {tab === 'manual' && (
                  <>
                    <div style={S.fRow}>
                      <span style={S.lbl}>Seleccionar Residente:</span>
                      <select
                        style={selectStyle(!!(mRes && mRes !== ''))}
                        value={mRes}
                        disabled={!cicloSel || !mGrupo}
                        onChange={e => onSelResidente(e.target.value)}>
                        <option value="">Todos los residentes</option>
                        {(() => {
                          const idsOcupados = new Set();
                          if (cicloSel) {
                            grupos
                              .filter(g => g.idCiclo === cicloSel.idCiclo)
                              .forEach(g => (g.grupoResidentes || [])
                                .filter(gr => gr.activo)
                                .forEach(gr => idsOcupados.add(gr.idResidente)));
                          }
                          return residentes
                            .filter(r => r.estado === 'ACTIVO' && !idsOcupados.has(r.idResidente))
                            .map(r => (
                              <option key={r.idResidente} value={r.idResidente} style={{ color: '#252733' }}>
                                R{r.nivelResidencia} — {r.nombre} {r.apellido}
                              </option>
                            ));
                        })()}
                      </select>
                    </div>

                    {rInfo && rInfo.nivelResidencia === 3 && (() => {
                      const yaTieneJefe = miembros.some(m => m.esJefe);
                      return (
                        <div style={{ marginLeft: 184 }}>
                          <label style={{
                            display: 'flex', alignItems: 'center', gap: 6, fontSize: 13,
                            color: yaTieneJefe ? '#9CA3AF' : '#fff',
                            cursor: yaTieneJefe ? 'not-allowed' : 'pointer'
                          }}>
                            <input type="checkbox" checked={yaTieneJefe ? false : esJefe}
                              disabled={yaTieneJefe}
                              onChange={e => {
                                if (yaTieneJefe) return;
                                const nuevoValor = e.target.checked;
                                setEsJefe(nuevoValor);
                                setAdvR(prev => {
                                  const filtradas = prev.filter(a => !a.msg.includes('Debe designar un jefe'));
                                  if (!nuevoValor && miembros.length + 1 === 4 && !miembros.some(m => m.esJefe)) {
                                    return [...filtradas, { tipo: 'error', msg: 'Debe designar un jefe (R3) para completar el grupo.' }];
                                  }
                                  return filtradas;
                                });
                              }} style={{ accentColor: C.gold }} />
                            ★ Designar como Jefe del Grupo
                            {yaTieneJefe && <span style={{ fontSize: 11, color: '#9CA3AF', marginLeft: 4 }}>(el grupo ya tiene jefe)</span>}
                          </label>
                        </div>
                      );
                    })()}

                    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                      {hayBloqueo ? (
                        <button style={{ ...S.btnGold, opacity: 0.5 }} disabled>Asignar al Grupo</button>
                      ) : hayVigeminacion ? (
                        <button style={{ ...S.btnGold, background: '#DC2626', opacity: (!mGrupo || !mRes) ? 0.5 : 1 }}
                          onClick={handleAgregar} disabled={loading || !mGrupo || !mRes}>
                          {loading ? 'Asignando...' : 'Forzar Asignación'}
                        </button>
                      ) : (
                        <button style={{ ...S.btnGold, opacity: (!mGrupo || !mRes) ? 0.5 : 1 }}
                          onClick={handleAgregar} disabled={loading || !mGrupo || !mRes}>
                          {loading ? 'Asignando...' : 'Asignar al Grupo'}
                        </button>
                      )}
                    </div>
                  </>
                )}

                {tab === 'auto' && (
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                    <button style={{ ...S.btnGold, opacity: !cicloSel || !aGrupo ? 0.5 : 1 }}
                      onClick={handleGenerarProp} disabled={loading || !cicloSel || !aGrupo}>
                      {loading ? 'Generando...' : 'Generar Propuesta'}
                    </button>
                    {aProp && (
                      <button style={{ ...S.btnGold, background: '#15803D' }}
                        onClick={handleAplicarProp} disabled={loading}>
                        {loading ? 'Aplicando...' : '✓ Aplicar Propuesta'}
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
            <div style={S.tbl}>
              <div style={{
                padding: '13px 18px', borderBottom: `1px solid ${C.border}`,
                display: 'flex', justifyContent: 'space-between', alignItems: 'center'
              }}>
                <span style={{ fontWeight: 700, fontSize: 15 }}>
                  {tab === 'manual'
                    ? (grupoSelObj ? `Miembros — ${grupoSelObj.nombre?.replace(/ - .*/, '')}` : 'Miembros del Grupo')
                    : (aGrupo ? `Miembros — ${grupos.find(g => g.idGrupo === Number(aGrupo))?.nombre?.replace(/ - .*/, '') || ''}` : 'Miembros del Grupo')}
                </span>
                {(tab === 'manual' ? mGrupo : aGrupo) && (() => {
                  const gObj = tab === 'manual' ? grupoSelObj : grupos.find(g => g.idGrupo === Number(aGrupo));
                  if (!gObj) return null;
                  const fBase = gObj.fechaInicio || cicloSel?.fechaInicio || cicloSel?.inicio;
                  if (!fBase) return null;
                  const fReal = calcularInicioRealGrupo(gObj.nombre || '', fBase);
                  return <span style={{ fontSize: 12, color: C.gray }}>Primer turno: <strong style={{ color: C.dark }}>{fmt(fReal)}</strong></span>;
                })()}
                {tab === 'auto' && aProp && (
                  <span style={{ background: '#EEF2FF', color: '#4338CA', padding: '3px 10px', borderRadius: 12, fontSize: 12, fontWeight: 600 }}>
                    Propuesta pendiente
                  </span>
                )}
              </div>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>{['Residente', 'Nivel', 'Último turno', 'Rol', ''].map(h => <th key={h} style={S.th}>{h}</th>)}</tr>
                </thead>
                <tbody>
                  {(() => {
                    const lista = tab === 'manual' ? miembros : (aProp ? (aProp.miembros || []) : aMiembros);
                    const grupoActivo = tab === 'manual' ? mGrupo : aGrupo;

                    if (!cicloSel) return <tr><td colSpan={5} style={{ ...S.td, textAlign: 'center', color: C.gray }}>Selecciona un ciclo de trabajo.</td></tr>;
                    if (!grupoActivo) return <tr><td colSpan={5} style={{ ...S.td, textAlign: 'center', color: C.gray }}>Selecciona un grupo.</td></tr>;
                    if (lista.length === 0) return <tr><td colSpan={5} style={{ ...S.td, textAlign: 'center', color: C.gray }}>Sin miembros asignados.</td></tr>;

                    return ordenarMiembros(lista).map((item, i) => {
                      const r = item.residente || item;
                      const nc = nCol(r.nivelResidencia);
                      const esJ = item.esJefe || r.esJefe || false;
                      const idR = item.idResidente || r.idResidente;
                      const esNuevo = tab === 'auto' && aProp && !item.esExistente;
                      const ultimoT = turnos.filter(t => t.asignaciones?.some(a => a.idResidente === idR))
                        .sort((a, b) => new Date(b.fecha) - new Date(a.fecha))[0]?.fecha || r.ultimoTurno;
                      return (
                        <tr key={idR || i}
                          style={{ background: esNuevo ? '#F0FDF4' : 'transparent' }}
                          onMouseEnter={e => e.currentTarget.style.background = esNuevo ? '#DCFCE7' : '#F9FAFB'}
                          onMouseLeave={e => e.currentTarget.style.background = esNuevo ? '#F0FDF4' : 'transparent'}>
                          <td style={S.td}>{r.nombre} {r.apellido}</td>
                          <td style={S.td}><span style={{ background: nc.bg, color: nc.text, padding: '3px 10px', borderRadius: 4, fontWeight: 700, fontSize: 12 }}>R{r.nivelResidencia}</span></td>
                          <td style={{ ...S.td, color: C.gray, fontSize: 13 }}>{ultimoT ? fmt(ultimoT) : '—'}</td>
                          <td style={S.td}>{esJ ? <span style={{ fontSize: 11, background: '#FFFBEB', color: '#92400E', padding: '2px 8px', borderRadius: 6, fontWeight: 700 }}>★ Jefe</span> : 'Miembro'}</td>
                          <td style={S.td}>
                            {tab === 'manual' && !esNuevo && (
                              <button onClick={() => setConfElim({ idResidente: idR, nombre: `${r.nombre} ${r.apellido}` })}
                                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#DC2626', padding: '2px 6px' }}>
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#DC2626" strokeWidth="2" strokeLinecap="round">
                                  <polyline points="3 6 5 6 21 6" />
                                  <path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" />
                                </svg>
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    });
                  })()}
                </tbody>
              </table>
            </div>
          </div>
          <div style={{ flex: '1 1 280px', minWidth: 0 }}>
            {cicloSel && (tab === 'manual' ? mGrupo : aGrupo) && (
              <div style={S.alertCard}>
                <h3 style={{ fontSize: 15, fontWeight: 700, margin: '0 0 12px 0' }}>Alertas</h3>
                {todasLasAlertas.length === 0
                  ? <div style={{ fontSize: 13, color: '#16a34a' }}>✓ Sin alertas activas.</div>
                  : todasLasAlertas.map((a, i) => {
                    const estilo = tipoEstilo(a.tipo);
                    return (
                      <div key={i} style={{
                        display: 'flex', gap: 8, padding: '8px 10px', borderRadius: 8,
                        marginBottom: i < todasLasAlertas.length - 1 ? 8 : 0,
                        background: estilo.background
                      }}>
                        {estilo.icon && <span style={{ fontSize: 14, flexShrink: 0, color: estilo.color }}>{estilo.icon}</span>}
                        <span style={{ fontSize: 13, color: estilo.color, lineHeight: 1.4 }}>
                          {a.msg.startsWith('VIGEMINACION:')
                            ? <><strong>VIGEMINACION:</strong>{a.msg.slice(13)}</>
                            : a.msg}
                        </span>
                      </div>
                    );
                  })}
              </div>
            )}

            {tab === 'manual' && cicloSel && (
              <div style={{
                background: rInfo && mGrupo ? '#fff' : '#F9FAFB', borderRadius: 12,
                border: `1px solid ${C.border}`, padding: 22, marginTop: 16
              }}>
                {!mGrupo
                  ? <div style={{ textAlign: 'center', paddingTop: 8 }}>
                    <IconUser />
                    <p style={{ color: C.gray, fontSize: 14, marginTop: 8 }}>Selecciona un grupo primero.</p>
                  </div>
                  : !rInfo
                    ? <div style={{ textAlign: 'center', paddingTop: 8 }}>
                      <IconUser />
                      <p style={{ color: C.gray, fontSize: 14, marginTop: 8 }}>Selecciona un residente.</p>
                    </div>
                    : <>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
                        <div>
                          <p style={{ fontSize: 11, color: C.gray, marginBottom: 4 }}>Información del Residente</p>
                          <h3 style={{ fontSize: 15, fontWeight: 700, color: C.dark, margin: 0 }}>{rInfo.nombre} {rInfo.apellido}</h3>
                        </div>
                        <span style={nBadge(rInfo.nivelResidencia)}>R{rInfo.nivelResidencia}</span>
                      </div>
                      <hr style={{ borderColor: '#E5E7EB', marginBottom: 12 }} />
                      {[
                        ['Año', `R${rInfo.nivelResidencia}`],
                        ['Grupo Actual', (() => {
                          if (grupoActualResid?.nombre) return grupoActualResid.nombre.replace(/ - .*/, '');
                          const rActualizado = residentes.find(r => r.idResidente === rInfo.idResidente);
                          if (rActualizado?.grupoActual?.nombre) return rActualizado.grupoActual.nombre.replace(/ - .*/, '');
                          return '—';
                        })()],
                        ['Turnos Totales', turnosResidente.length || 0],
                        ['Último Turno', fmt(ultimoTurnoReal)],
                        ['Estado', rInfo.estado],
                      ].map(([k, v]) => (
                        <div key={k} style={{ display: 'flex', justifyContent: 'space-between', padding: '7px 0', borderBottom: '1px solid #F3F4F6', fontSize: 13 }}>
                          <span style={{ color: C.gray }}>{k}</span>
                          <span style={{ fontWeight: 600, color: C.dark }}>{v}</span>
                        </div>
                      ))}
                    </>
                }
              </div>
            )}
          </div>
        </div>
        {modalCiclo && (
          <div style={S.overlay}>
            <div style={{ background: '#fff', borderRadius: 16, padding: 32, width: 480, boxShadow: '0 8px 32px rgba(0,0,0,0.18)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                <h3 style={{ fontSize: 18, fontWeight: 700 }}>Nuevo Ciclo</h3>
                <button onClick={() => setModalCiclo(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#6B7280' }}><IconClose /></button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div>
                  <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Mes de inicio:</label>
                  {mesesDisponibles.length === 0
                    ? <p style={{ color: '#DC2626', fontSize: 13 }}>Sin meses disponibles para {ncForm.anio}.</p>
                    : <select value={mesValido}
                      onChange={e => setNCF({ ...ncForm, mes: Number(e.target.value) })}
                      style={{ ...S.inpB, color: '#252733' }}>
                      {mesesDisponibles.map(m => <option key={m} value={m} style={{ color: '#252733' }}>{MESES[m]}</option>)}
                    </select>
                  }
                </div>
                <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                  <label style={{ fontSize: 13, fontWeight: 600 }}>Año:</label>
                  <input type="number" value={ncForm.anio}
                    onChange={e => { const na = Number(e.target.value); const d = Array.from({ length: 12 }, (_, i) => i + 1).filter(m => !mesesOcupados.has(`${na}-${m}`)); setNCF({ ...ncForm, anio: na, mes: d[0] || 1 }); }}
                    style={{ ...S.inpB, width: 100, color: '#252733' }} />
                </div>
                <div>
                  <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 4 }}>Duración:</label>
                  <select value={ncForm.duracion} onChange={e => setNCF({ ...ncForm, duracion: Number(e.target.value) })} style={{ ...S.inpB, color: '#252733' }}>
                    {[1, 2, 3, 4, 5, 6].map(n => <option key={n} value={n} style={{ color: '#252733' }}>{n} mes(es){n === 2 ? ' (estándar)' : ''}</option>)}
                  </select>
                </div>
                <div style={{ background: '#F0FDF4', border: '1px solid #BBF7D0', borderRadius: 8, padding: '10px 14px' }}>
                  <div style={{ fontSize: 11, color: '#15803D', fontWeight: 600 }}>
                    Vista previa: {(() => { try { const i = new Date(ncForm.anio, mesValido - 1, 1); const f = new Date(ncForm.anio, mesValido - 1 + ncForm.duracion, 0); return `${fmt(i)} — ${fmt(f)}`; } catch { return '—'; } })()}
                  </div>
                  <div style={{ fontSize: 11, color: '#6B7280', marginTop: 4 }}>{ncForm.duracion * 4} grupos en total.</div>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
                <button onClick={() => setModalCiclo(false)} style={{ flex: 1, padding: 11, background: '#F3F4F6', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600 }}>Cancelar</button>
                <button onClick={handleCrearCiclo} disabled={loading || mesesDisponibles.length === 0}
                  style={{ flex: 1, padding: 11, background: C.dark, color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 700, opacity: mesesDisponibles.length === 0 ? 0.5 : 1 }}>
                  {loading ? 'Creando...' : 'Crear Ciclo'}
                </button>
              </div>
            </div>
          </div>
        )}

        {confirmarElim && (
          <div style={S.overlay}>
            <div style={{ background: '#fff', borderRadius: 16, padding: 32, width: 420, boxShadow: '0 8px 32px rgba(0,0,0,0.18)', textAlign: 'center' }}>
              <div style={{ marginBottom: 12 }}>
                <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#DC2626" strokeWidth="2" strokeLinecap="round">
                  <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
                  <line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" />
                </svg>
              </div>
              <h3 style={{ fontSize: 18, fontWeight: 700, marginBottom: 8 }}>¿Eliminar a {confirmarElim.nombre}?</h3>
              <p style={{ color: '#6B7280', fontSize: 14, marginBottom: 24 }}>Se eliminará de todos los meses del ciclo. Esta acción no se puede deshacer.</p>
              <div style={{ display: 'flex', gap: 10 }}>
                <button onClick={() => setConfElim(null)} style={{ flex: 1, padding: 11, background: '#F3F4F6', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600 }}>Cancelar</button>
                <button onClick={() => handleEliminar(confirmarElim.idResidente)} disabled={loading}
                  style={{ flex: 1, padding: 11, background: '#DC2626', color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 700 }}>
                  {loading ? 'Eliminando...' : 'Confirmar'}
                </button>
              </div>
            </div>
          </div>
        )}

        {confirmarForzar && (
          <div style={S.overlay}>
            <div style={{ background: '#fff', borderRadius: 16, padding: 32, width: 460, boxShadow: '0 8px 32px rgba(0,0,0,0.18)', textAlign: 'center' }}>
              <div style={{ marginBottom: 12 }}>
                <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#DC2626" strokeWidth="2" strokeLinecap="round">
                  <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
                  <line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" />
                </svg>
              </div>
              <h3 style={{ fontSize: 18, fontWeight: 700, marginBottom: 8, color: '#DC2626' }}>Vigeminación detectada</h3>
              <p style={{ color: '#6B7280', fontSize: 13, marginBottom: 8, lineHeight: 1.5 }}>{confirmarForzar.alerta}</p>
              <p style={{ color: '#374151', fontSize: 14, marginBottom: 24, fontWeight: 600 }}>
                ¿Desea asignar a <strong>{confirmarForzar.nombre}</strong> de todas formas?
              </p>
              <div style={{ display: 'flex', gap: 10 }}>
                <button onClick={() => setConfForzar(null)} style={{ flex: 1, padding: 11, background: '#F3F4F6', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600 }}>Cancelar</button>
                <button onClick={() => ejecutarAgregar(true)} disabled={loading}
                  style={{ flex: 1, padding: 11, background: '#DC2626', color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 700 }}>
                  {loading ? 'Asignando...' : 'Sí, forzar asignación'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}