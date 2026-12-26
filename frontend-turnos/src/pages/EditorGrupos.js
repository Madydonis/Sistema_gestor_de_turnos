import React, { useState, useEffect, useCallback } from 'react';
import Layout from '../components/Layout';
import { Toast, useMensaje } from '../components/Toast';
import { useUser } from '../hooks/useUser';
import {
  getCiclos, getCicloActual, getResidentes,
  getCalendario, getTurnosPorResidente, getGruposLigeros, getGrupo,
  asignarResidentes, quitarResidenteDeTurno, moverResidenteATurno,
  getGruposPorResidente, crearHistorial, crearNotificacionResidente,
} from '../services/api';

const C = {
  dark: '#252733', gold: '#C9A227', gray: '#9FA2B4', border: '#DFE0EB',
  r1bg: '#E6FAF8', r1t: '#00B69B', r2bg: '#EDE8FD', r2t: '#6226EF', r3bg: '#FDECEB', r3t: '#EF3826',
};
const MESES = ['', 'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const MESES_CORTO = ['', 'ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC'];
const DIAS_SEMANA = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const fmt = (f) => f ? new Date(f).toLocaleDateString('es-GT', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
const etiquetaCiclo = (c) => c ? `${MESES_CORTO[new Date(c.fechaInicio || c.inicio).getMonth() + 1]}-${MESES_CORTO[new Date(c.fechaFin || c.fin).getMonth() + 1]} ${new Date(c.fechaInicio || c.inicio).getFullYear()}` : '';
const fmtDate = (d) => { const dt = new Date(d); return `${dt.getFullYear()}-${String(dt.getMonth()+1).padStart(2,'0')}-${String(dt.getDate()).padStart(2,'0')}`; };

const calcularPrimerTurno = (nombreGrupo, fechaInicioCiclo) => {
  if (!nombreGrupo || !fechaInicioCiclo) return null;
  const match = (nombreGrupo || '').match(/Grupo\s+(\d+)/i);
  const num = match ? parseInt(match[1]) : 1;
  const d = new Date(fechaInicioCiclo);
  d.setDate(d.getDate() + (num - 1));
  return d;
};

const getBadgeColors = (nivel) =>
  nivel === 1 ? { bg: C.r1bg, text: C.r1t } : nivel === 2 ? { bg: C.r2bg, text: C.r2t } : { bg: C.r3bg, text: C.r3t };

const ordenarMiembros = (ms) => [...ms].sort((a, b) => {
  const aJ = (a.esJefe) ? 1 : 0;
  const bJ = (b.esJefe) ? 1 : 0;
  if (aJ !== bJ) return bJ - aJ;
  const na = a.residente?.nivelResidencia || a.nivelResidencia || 0;
  const nb = b.residente?.nivelResidencia || b.nivelResidencia || 0;
  return nb - na;
});

const IconTrash = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><polyline points="3 6 5 6 21 6" /><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" /></svg>;
const IconSwap = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M7 16V4m0 0L3 8m4-4l4 4M17 8v12m0 0l4-4m-4 4l-4-4" /></svg>;
const IconEdit = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" /></svg>;


export default function EditorGrupos() {
  const user = useUser();
  const userId = user.id || 1;

  const [tab, setTab] = useState('editor');
  const [ciclos, setCiclos] = useState([]);
  const [residentes, setResidentes] = useState([]);
  const [loading, setLoading] = useState(false);
  const { msg, mostrar, cerrar } = useMensaje();

  const [residenteSel, setResidenteSel] = useState(null);
  const [calendario, setCalendario] = useState([]);
  const [turnosResidente, setTurnosResidente] = useState([]);
  const [mesActual, setMesActual] = useState(new Date().getMonth() + 1);
  const [anioActual, setAnioActual] = useState(new Date().getFullYear());
  const [accion, setAccion] = useState(null);
  const [turnoSeleccionado, setTurnoSeleccionado] = useState(null);
  const [nuevaFecha, setNuevaFecha] = useState('');
  const [motivo, setMotivo] = useState('');
  const [confirmarVisible, setConfirmarVisible] = useState(false);

  const [cicloSelMiembros, setCicloSelMiembros] = useState(null);
  const [gruposCiclo, setGruposCiclo] = useState([]);
  const [detallesGrupos, setDetallesGrupos] = useState({});
  const [cargandoMiembros, setCargandoMiembros] = useState(false);

  const [residenteACambiar, setResidenteACambiar] = useState(null);
  const [grupoSelMiembros, setGrupoSelMiembros] = useState(null);
  const [miembrosGrupoActual, setMiembrosGrupoActual] = useState([]);
  const [residenteNuevo, setResidenteNuevo] = useState('');
  const [motivoMiembro, setMotivoMiembro] = useState('');
  const [advertenciasCambio, setAdvertenciasCambio] = useState([]);
  const [bloqueoCambio, setBloqueoCambio] = useState(false);
  const [nuevoJefeDesignado, setNuevoJefeDesignado] = useState('');
  const [confirmarMiembroVisible, setConfirmarMiembroVisible] = useState(false);
  const [accionCambio, setAccionCambio] = useState('intercambio');
  const [grupoDestinoCambio, setGrupoDestinoCambio] = useState('');

  const hoy = new Date();
  const esMesPasado = new Date(anioActual, mesActual - 1, 1) < new Date(hoy.getFullYear(), hoy.getMonth(), 1);
  const cicloDelMes = ciclos.find(c => {
    const i = new Date(c.fechaInicio || c.inicio);
    const f = new Date(c.fechaFin || c.fin || '2099-12-31');
    const m = new Date(anioActual, mesActual - 1, 1);
    return m >= i && m <= f;
  });

  const cargarCiclos = useCallback(async () => {
    try {
      const [r, a] = await Promise.all([getCiclos(), getCicloActual()]);
      const todos = r.data || [];
      if (a.data && !todos.find(c => c.idCiclo === a.data.idCiclo)) todos.push(a.data);
      setCiclos(todos);
    } catch { mostrar('Error al cargar ciclos.', 'error'); }
  }, [mostrar]);

  const cargarResidentes = useCallback(async () => {
    try { const { data } = await getResidentes(); setResidentes(data || []); }
    catch { mostrar('Error al cargar residentes.', 'error'); }
  }, [mostrar]);

  useEffect(() => { cargarCiclos(); cargarResidentes(); }, [cargarCiclos, cargarResidentes]);

  const cargarCalendario = useCallback(async () => {
    if (!anioActual || !mesActual) return;
    setLoading(true);
    try { const { data } = await getCalendario(anioActual, mesActual); setCalendario(data || []); }
    catch { setCalendario([]); }
    setLoading(false);
  }, [anioActual, mesActual]);

  const cargarTurnosResidente = useCallback(async (id) => {
    if (!id) { setTurnosResidente([]); return; }
    try { const { data } = await getTurnosPorResidente(id); setTurnosResidente(data || []); }
    catch { setTurnosResidente([]); }
  }, []);

  useEffect(() => { cargarCalendario(); }, [cargarCalendario]);
  useEffect(() => { if (residenteSel) cargarTurnosResidente(residenteSel.idResidente); }, [residenteSel, cargarTurnosResidente]);

  const mesAnterior = () => mesActual === 1 ? (setMesActual(12), setAnioActual(a => a - 1)) : setMesActual(m => m - 1);
  const mesSiguiente = () => mesActual === 12 ? (setMesActual(1), setAnioActual(a => a + 1)) : setMesActual(m => m + 1);

  const turnosDelDia = (fecha) => {
    const s = fmtDate(fecha);
    return calendario.find(c => fmtDate(c.fecha) === s)?.turnos || [];
  };
  const tieneTurnoResidente = (fecha) => {
    if (!residenteSel) return false;
    const s = fmtDate(fecha);
    return turnosResidente.some(t => fmtDate(t.fecha) === s);
  };
  const seleccionarTurno = (fecha) => {
    if (!residenteSel) return;
    const ts = turnosDelDia(fecha);
    const tRes = ts.find(t => t.asignaciones?.some(a => a.idResidente === residenteSel.idResidente));
    if (tRes) { setTurnoSeleccionado({ ...tRes, fecha }); setNuevaFecha(fmtDate(tRes.fecha || fecha)); setAccion(null); setMotivo(''); setConfirmarVisible(false); }
    else if (ts.length > 0) mostrar('Este residente no tiene turno asignado en esta fecha.', 'info');
  };
  const ejecutarAccion = async () => {
    if (!turnoSeleccionado || !accion || !motivo.trim()) { mostrar('Complete todos los campos.', 'error'); return; }
    setLoading(true);
    try {
      const coordId = userId;
      if (accion === 'eliminar') {
        await quitarResidenteDeTurno(turnoSeleccionado.idTurno, residenteSel.idResidente, motivo);
        mostrar(`${residenteSel.nombre} quitado del turno del ${fmt(turnoSeleccionado.fecha)}.`, 'success');
      } else {
        if (!nuevaFecha) { mostrar('Selecciona la nueva fecha.', 'error'); setLoading(false); return; }
        const r = await moverResidenteATurno(turnoSeleccionado.idTurno, residenteSel.idResidente, { nuevaFecha, motivo, idCoordinador: coordId });
        mostrar(r?.data?.advertencia ? `Turno cambiado. ⚠ ${r.data.advertencia}` : `Turno de ${residenteSel.nombre} movido al ${fmt(nuevaFecha)}.`, r?.data?.advertencia ? 'warning' : 'success');
      }
      setConfirmarVisible(false); setAccion(null); setTurnoSeleccionado(null);
      cargarCalendario(); cargarTurnosResidente(residenteSel.idResidente);
    } catch (err) { mostrar(err.response?.data?.message || 'Error al ejecutar la acción.', 'error'); }
    setLoading(false);
  };

  const cargarGruposCiclo = useCallback(async (idCiclo) => {
    if (!idCiclo) { setGruposCiclo([]); setDetallesGrupos({}); return; }
    setCargandoMiembros(true);
    try {
      const { data: ligeros } = await getGruposLigeros();
      const delCiclo = (ligeros || []).filter(g => g.idCiclo === idCiclo);
      const porBase = {};
      delCiclo.forEach(g => {
        const base = (g.nombre || '').replace(/ - .*/, '').trim();
        if (!porBase[base] || new Date(g.fechaInicio) < new Date(porBase[base].fechaInicio))
          porBase[base] = g;
      });
      const primeros = Object.values(porBase).sort((a, b) => {
        const na = (a.nombre || '').match(/Grupo\s+(\d+)/i)?.[1] || 0;
        const nb = (b.nombre || '').match(/Grupo\s+(\d+)/i)?.[1] || 0;
        return parseInt(na) - parseInt(nb);
      });
      setGruposCiclo(primeros);
      const dets = {};
      await Promise.all(primeros.map(async g => {
        try { const { data } = await getGrupo(g.idGrupo); dets[g.idGrupo] = data; }
        catch { dets[g.idGrupo] = null; }
      }));
      setDetallesGrupos(dets);
    } catch { mostrar('Error al cargar grupos.', 'error'); }
    setCargandoMiembros(false);
  }, [mostrar]);

  useEffect(() => {
    if (cicloSelMiembros) cargarGruposCiclo(cicloSelMiembros.idCiclo);
    else { setGruposCiclo([]); setDetallesGrupos({}); }
  }, [cicloSelMiembros, cargarGruposCiclo]);

  const iniciarCambioMiembro = (miembro, grupo, accion = 'intercambio') => {
    const det = detallesGrupos[grupo.idGrupo];
    setGrupoSelMiembros(grupo);
    setMiembrosGrupoActual(det?.grupoResidentes?.filter(m => m.activo) || []);
    setResidenteACambiar(accion === 'agregar' ? null : miembro);
    setResidenteNuevo(''); setMotivoMiembro(''); setNuevoJefeDesignado('');
    setGrupoDestinoCambio(''); setAdvertenciasCambio([]); setBloqueoCambio(false);
    setConfirmarMiembroVisible(true);
    setAccionCambio(accion);
  };



  useEffect(() => {
    if (!residenteNuevo || !grupoSelMiembros || accionCambio === 'quitar') { setAdvertenciasCambio([]); setBloqueoCambio(false); return; }
    const nuevo = residentes.find(r => r.idResidente === Number(residenteNuevo));
    if (!nuevo) return;
    const adv = [];
    let bloqueo = false;
    const fBase = cicloSelMiembros?.fechaInicio || cicloSelMiembros?.inicio;
    if (fBase) {
      const pt = calcularPrimerTurno(grupoSelMiembros.nombre, fBase);
      if (pt && nuevo.ultimoTurno) {
        const dias = Math.floor((pt - new Date(nuevo.ultimoTurno)) / 86400000);
        if (dias < 3 && dias >= 0) adv.push({ tipo: 'error', msg: `${nuevo.nombre}: ${dias} día(s) de descanso. Último turno: ${fmt(nuevo.ultimoTurno)}.` });
        else if (dias === 3) adv.push({ tipo: 'warning', msg: `${nuevo.nombre}: descanso justo (3 días). Primer turno: ${fmt(pt)}.` });
      }
    }
    if (accionCambio === 'intercambio' && residenteACambiar) {
      const sinElQueSale = miembrosGrupoActual.filter(m => m.idResidente !== residenteACambiar.idResidente);
      const jefeActual = miembrosGrupoActual.find(m => m.esJefe);
      const salEsJefe = Number(jefeActual?.idResidente) === Number(residenteACambiar.idResidente);
      const hayOtroR3 = sinElQueSale.some(m => (m.residente?.nivelResidencia || 0) === 3);
      const nuevoEsR3 = nuevo.nivelResidencia === 3;
      if (salEsJefe && !nuevoJefeDesignado) {
        if (!nuevoEsR3 && !hayOtroR3) { adv.push({ tipo: 'error', msg: 'No hay R3 disponible. Selecciona un nuevo jefe.' }); bloqueo = true; }
        else adv.push({ tipo: 'warning', msg: 'Sale el jefe. Designa el nuevo jefe en el selector.' });
      }
    }
    setAdvertenciasCambio(adv);
    setBloqueoCambio(bloqueo);
  }, [residenteNuevo, nuevoJefeDesignado, residenteACambiar, grupoSelMiembros, miembrosGrupoActual, residentes, cicloSelMiembros, accionCambio]);

  const cambioValido = () => {
    if (!motivoMiembro.trim() || bloqueoCambio) return false;
    if (accionCambio === 'intercambio') {
      if (!residenteNuevo) return false;
      const jefeActual = miembrosGrupoActual.find(m => m.esJefe);
      const salEsJefe = Number(jefeActual?.idResidente) === Number(residenteACambiar?.idResidente);
      if (salEsJefe && !nuevoJefeDesignado) {
        const sinEl = miembrosGrupoActual.filter(m => m.idResidente !== residenteACambiar.idResidente && (m.residente?.nivelResidencia || 0) === 3);
        const nuevoEsR3 = residentes.find(r => r.idResidente === Number(residenteNuevo))?.nivelResidencia === 3;
        if (sinEl.length === 0 && !nuevoEsR3) return false;
      }
      return true;
    }
    if (accionCambio === 'agregar') return !!residenteNuevo;
    if (accionCambio === 'cambiar_grupo') return !!grupoDestinoCambio;
    if (accionCambio === 'quitar') return true;
    return false;
  };

  const ejecutarCambioMiembro = async () => {
    if (!cambioValido()) { mostrar('Complete todos los campos requeridos.', 'error'); return; }
    setLoading(true);
    try {
      const grupoBaseNombre = grupoSelMiembros.nombre?.replace(/ - .*/, '').trim();
      const { data: ligeros } = await getGruposLigeros();
      const todosCiclo = (ligeros || []).filter(g => g.idCiclo === cicloSelMiembros?.idCiclo);
      const gruposDestino = todosCiclo.filter(g => (g.nombre || '').replace(/ - .*/, '').trim() === grupoBaseNombre);

      if (accionCambio === 'intercambio') {
        const jefeActual = miembrosGrupoActual.find(m => m.esJefe);
        const salEsJefe = Number(jefeActual?.idResidente) === Number(residenteACambiar.idResidente);
        const nuevoJefeId = nuevoJefeDesignado ? Number(nuevoJefeDesignado) : salEsJefe ? 0 : (jefeActual?.idResidente || 0);

        const respGruposNuevo = await getGruposPorResidente(Number(residenteNuevo), cicloSelMiembros?.idCiclo);
        const gruposDelNuevo = respGruposNuevo.data || [];
        const grupoOrigenInfo = gruposDelNuevo[0];
        const grupoOrigenNombre = grupoOrigenInfo
          ? (todosCiclo.find(g => g.idGrupo === grupoOrigenInfo.idGrupo)?.nombre || '').replace(/ - .*/, '').trim()
          : null;
        const gruposOrigen = grupoOrigenNombre
          ? todosCiclo.filter(g => (g.nombre || '').replace(/ - .*/, '').trim() === grupoOrigenNombre)
          : [];

        const idsDestino = [
          ...miembrosGrupoActual.filter(m => m.idResidente !== residenteACambiar.idResidente).map(m => m.idResidente),
          Number(residenteNuevo)
        ];
        for (const g of gruposDestino) {
          await asignarResidentes(g.idGrupo, { idResidentes: idsDestino, idJefe: nuevoJefeId, idsEnReceso: [], forzarAsignacion: true, modoAsignacion: 'manual' });
        }

        if (gruposOrigen.length > 0) {
          const detOrigenData = await getGrupo(gruposOrigen[0].idGrupo);
          const msOrigen = detOrigenData.data?.grupoResidentes?.filter(m => m.activo) || [];
          const idsOrigen = msOrigen.filter(m => m.idResidente !== Number(residenteNuevo)).map(m => m.idResidente);
          idsOrigen.push(residenteACambiar.idResidente);

          const jefeOrigenActual = msOrigen.find(m => m.esJefe);
          const saleJefeOrigen = Number(jefeOrigenActual?.idResidente) === Number(residenteNuevo);
          let nuevoJefeOrigenId = jefeOrigenActual?.idResidente || 0;
          if (saleJefeOrigen) {
            const otroR3 = msOrigen.find(m => m.idResidente !== Number(residenteNuevo) && (m.residente?.nivelResidencia || 0) === 3);
            const resACambiarEsR3 = residentes.find(r => r.idResidente === residenteACambiar.idResidente)?.nivelResidencia === 3;
            nuevoJefeOrigenId = (resACambiarEsR3 && !otroR3) ? residenteACambiar.idResidente : (otroR3?.idResidente || 0);
          }

          for (const g of gruposOrigen) {
            await asignarResidentes(g.idGrupo, { idResidentes: idsOrigen, idJefe: nuevoJefeOrigenId, idsEnReceso: [Number(residenteNuevo)], forzarAsignacion: true, modoAsignacion: 'manual' });
          }
        }

        const nuevoRes = residentes.find(r => r.idResidente === Number(residenteNuevo));
        await crearHistorial({ accion: 'CAMBIO_MIEMBRO_GRUPO', detalle: `${residenteACambiar.residente?.nombre} ${residenteACambiar.residente?.apellido} (${grupoBaseNombre}) ↔ ${nuevoRes?.nombre} ${nuevoRes?.apellido}${grupoOrigenNombre ? ` (${grupoOrigenNombre})` : ''}. Motivo: ${motivoMiembro}`, idCoordinador: userId });
        if (nuevoJefeDesignado) {
          const nuevoJefeRes = residentes.find(r => r.idResidente === Number(nuevoJefeDesignado));
          await crearHistorial({ accion: 'ASIGNAR_JEFE_GRUPO', detalle: `${nuevoJefeRes?.nombre} ${nuevoJefeRes?.apellido} designado jefe de ${grupoBaseNombre}.`, idCoordinador: userId });
        } else if (salEsJefe) {
          await crearHistorial({ accion: 'QUITAR_JEFE_GRUPO', detalle: `${residenteACambiar.residente?.nombre} ${residenteACambiar.residente?.apellido} removido como jefe de ${grupoBaseNombre}.`, idCoordinador: userId });
        }
        mostrar('Miembros intercambiados correctamente.', 'success');

      } else if (accionCambio === 'quitar') {
        const jefeActual = miembrosGrupoActual.find(m => m.esJefe);
        const saleJefe = Number(jefeActual?.idResidente) === Number(residenteACambiar.idResidente);
        const nuevoJefeId = nuevoJefeDesignado ? Number(nuevoJefeDesignado) : (saleJefe ? 0 : (jefeActual?.idResidente || 0));
        const idsDestino = miembrosGrupoActual.filter(m => m.idResidente !== residenteACambiar.idResidente).map(m => m.idResidente);

        for (const g of gruposDestino) {
          await asignarResidentes(g.idGrupo, { idResidentes: idsDestino, idJefe: nuevoJefeId, idsEnReceso: [], forzarAsignacion: true, modoAsignacion: 'manual' });
        }

        await crearHistorial({ accion: 'QUITAR_MIEMBRO_GRUPO', detalle: `${residenteACambiar.residente?.nombre} ${residenteACambiar.residente?.apellido} quitado de ${grupoBaseNombre}. Motivo: ${motivoMiembro}`, idCoordinador: userId });
        if (nuevoJefeDesignado) {
          const nuevoJefeRes = residentes.find(r => r.idResidente === Number(nuevoJefeDesignado));
          await crearHistorial({ accion: 'ASIGNAR_JEFE_GRUPO', detalle: `${nuevoJefeRes?.nombre} ${nuevoJefeRes?.apellido} designado jefe de ${grupoBaseNombre}.`, idCoordinador: userId });
        } else if (saleJefe) {
          await crearHistorial({ accion: 'QUITAR_JEFE_GRUPO', detalle: `${residenteACambiar.residente?.nombre} ${residenteACambiar.residente?.apellido} removido como jefe de ${grupoBaseNombre}.`, idCoordinador: userId });
        }
        mostrar('Miembro quitado del grupo.', 'success');

      } else if (accionCambio === 'agregar') {
        const jefeActual = miembrosGrupoActual.find(m => m.esJefe);
        const nuevoJefeId = jefeActual?.idResidente || 0;
        const idsDestino = [...miembrosGrupoActual.map(m => m.idResidente), Number(residenteNuevo)];

        for (const g of gruposDestino) {
          await asignarResidentes(g.idGrupo, { idResidentes: idsDestino, idJefe: nuevoJefeId, idsEnReceso: [], forzarAsignacion: true, modoAsignacion: 'manual' });
        }

        const nuevoRes = residentes.find(r => r.idResidente === Number(residenteNuevo));
        await crearHistorial({ accion: 'AGREGAR_MIEMBRO_GRUPO', detalle: `${nuevoRes?.nombre} ${nuevoRes?.apellido} agregado a ${grupoBaseNombre}. Motivo: ${motivoMiembro}`, idCoordinador: userId });
        if (nuevoJefeId === Number(residenteNuevo))
          await crearHistorial({ accion: 'ASIGNAR_JEFE_GRUPO', detalle: `${nuevoRes?.nombre} ${nuevoRes?.apellido} designado jefe de ${grupoBaseNombre}.`, idCoordinador: userId });
        const numG = grupoBaseNombre.split(' ').pop() || '1';
        const cLabel = etiquetaCiclo(cicloSelMiembros);
        crearNotificacionResidente({
          idResidente: Number(residenteNuevo), tipo: nuevoJefeId === Number(residenteNuevo) ? 'JEFE_ASIGNADO' : 'GRUPO_ASIGNADO',
          mensaje: nuevoJefeId === Number(residenteNuevo) ? `Has sido designado jefe del grupo ${numG} para el ciclo ${cLabel}.` : `Has sido asignado al grupo ${numG} para el ciclo ${cLabel}.`,
          origen: 'COORDINADOR'
        }).catch(() => {});
        mostrar('Miembro agregado al grupo.', 'success');

      } else if (accionCambio === 'cambiar_grupo') {
        const jefeActual = miembrosGrupoActual.find(m => m.esJefe);
        const saleJefe = Number(jefeActual?.idResidente) === Number(residenteACambiar.idResidente);
        const nuevoJefeId = nuevoJefeDesignado ? Number(nuevoJefeDesignado) : (saleJefe ? 0 : (jefeActual?.idResidente || 0));
        const idsActual = miembrosGrupoActual.filter(m => m.idResidente !== residenteACambiar.idResidente).map(m => m.idResidente);

        for (const g of gruposDestino) {
          await asignarResidentes(g.idGrupo, { idResidentes: idsActual, idJefe: nuevoJefeId, idsEnReceso: [], forzarAsignacion: true, modoAsignacion: 'manual' });
        }

        const grupoDest = gruposCiclo.find(g => g.idGrupo === Number(grupoDestinoCambio));
        if (grupoDest) {
          const destBaseNombre = (grupoDest.nombre || '').replace(/ - .*/, '').trim();
          const gruposDestCambio = todosCiclo.filter(g => (g.nombre || '').replace(/ - .*/, '').trim() === destBaseNombre);
          const detDest = await getGrupo(gruposDestCambio[0].idGrupo);
          const msDest = detDest.data?.grupoResidentes?.filter(m => m.activo) || [];
          const idsDest = [...msDest.map(m => m.idResidente), residenteACambiar.idResidente];
          const jefeDest = msDest.find(m => m.esJefe);

          for (const g of gruposDestCambio) {
            await asignarResidentes(g.idGrupo, { idResidentes: idsDest, idJefe: jefeDest?.idResidente || 0, idsEnReceso: [], forzarAsignacion: true, modoAsignacion: 'manual' });
          }

          await crearHistorial({ accion: 'CAMBIAR_GRUPO', detalle: `${residenteACambiar.residente?.nombre} ${residenteACambiar.residente?.apellido} de ${grupoBaseNombre} → ${destBaseNombre}. Motivo: ${motivoMiembro}`, idCoordinador: userId });
          if (nuevoJefeDesignado) {
            const nuevoJefeRes = residentes.find(r => r.idResidente === Number(nuevoJefeDesignado));
            await crearHistorial({ accion: 'ASIGNAR_JEFE_GRUPO', detalle: `${nuevoJefeRes?.nombre} ${nuevoJefeRes?.apellido} designado jefe de ${grupoBaseNombre}.`, idCoordinador: userId });
          } else if (saleJefe) {
            await crearHistorial({ accion: 'QUITAR_JEFE_GRUPO', detalle: `${residenteACambiar.residente?.nombre} ${residenteACambiar.residente?.apellido} removido como jefe de ${grupoBaseNombre}.`, idCoordinador: userId });
          }
          mostrar('Miembro cambiado de grupo.', 'success');
        } else {
          mostrar('Grupo destino no encontrado.', 'error');
        }
      }

      setConfirmarMiembroVisible(false);
      await cargarGruposCiclo(cicloSelMiembros?.idCiclo);
      await cargarResidentes();
      cargarCalendario();
      if (residenteSel) cargarTurnosResidente(residenteSel.idResidente);
    } catch (err) {
      console.error(err);
      mostrar(err.response?.data?.message || 'Error al cambiar miembro.', 'error');
    }
    setLoading(false);
  };

  const jefeActualModal = miembrosGrupoActual.find(m => m.esJefe);
  const salEsJefeModal = accionCambio !== 'agregar' && residenteACambiar && Number(jefeActualModal?.idResidente) === Number(residenteACambiar?.idResidente);
  const r3SinElQueSale = miembrosGrupoActual.filter(m => m.idResidente !== residenteACambiar?.idResidente && (m.residente?.nivelResidencia || 0) === 3);
  const primerTurnoDestino = grupoSelMiembros ? calcularPrimerTurno(grupoSelMiembros.nombre, cicloSelMiembros?.fechaInicio || cicloSelMiembros?.inicio) : null;

  const diasEnMes = new Date(anioActual, mesActual, 0).getDate();
  const primerDia = new Date(anioActual, mesActual - 1, 1).getDay();
  const primerDiaLunes = primerDia === 0 ? 6 : primerDia - 1;
  const diasCal = [];
  for (let i = 0; i < primerDiaLunes; i++) diasCal.push(null);
  for (let d = 1; d <= diasEnMes; d++) diasCal.push(new Date(anioActual, mesActual - 1, d));

  const advStyle = (tipo) => ({
    padding: '8px 10px', borderRadius: 6, marginBottom: 6, fontSize: 12,
    background: tipo === 'error' ? 'rgba(220,38,38,0.15)' : tipo === 'warning' ? 'rgba(248,215,142,0.12)' : 'rgba(191,219,254,0.1)',
    border: `1px solid ${tipo === 'error' ? 'rgba(252,165,165,0.4)' : tipo === 'warning' ? 'rgba(248,215,142,0.3)' : 'rgba(191,219,254,0.3)'}`,
    color: tipo === 'error' ? '#FCA5A5' : tipo === 'warning' ? '#F8D78E' : '#BFDBFE',
  });

  return (
    <Layout>
      <Toast texto={msg.texto} tipo={msg.tipo} onClose={cerrar} />
      <div style={{ padding: '8px 0' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 20 }}>
          <h1 style={{ fontSize: 22, fontWeight: 700, color: C.dark, margin: 0 }}>Editor</h1>
        </div>

        <div style={{ display: 'flex', gap: 8, marginBottom: 24, background: '#e5e7eb', padding: 4, borderRadius: 8, width: 'fit-content' }}>
          {[{ k: 'editor', l: 'Editor de turno' }, { k: 'miembros', l: 'Editor de Grupos' }].map(t => (
            <button key={t.k} onClick={() => { setTab(t.k); cerrar(); }} style={{ padding: '10px 22px', cursor: 'pointer', fontSize: 14, border: 'none', borderRadius: 4, fontFamily: 'Inter, sans-serif', background: tab === t.k ? C.dark : 'transparent', color: tab === t.k ? '#fff' : '#6B7280', fontWeight: tab === t.k ? 600 : 400 }}>{t.l}</button>
          ))}
        </div>

        {tab === 'editor' && (<>
          <div style={{ display: 'flex', gap: 16, marginBottom: 24, flexWrap: 'wrap', alignItems: 'center' }}>
            <div>
              <label style={{ fontSize: 12, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 4 }}>Mes</label>
              <select value={mesActual} onChange={e => setMesActual(Number(e.target.value))} style={{ padding: '8px 12px', border: `1px solid ${C.border}`, borderRadius: 8, fontSize: 13, outline: 'none', minWidth: 120, fontFamily: 'Inter, sans-serif' }}>
                {MESES.slice(1).map((m, i) => <option key={i + 1} value={i + 1}>{m}</option>)}
              </select>
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 4 }}>Año</label>
              <input type="number" value={anioActual} onChange={e => setAnioActual(Number(e.target.value))} style={{ padding: '8px 12px', border: `1px solid ${C.border}`, borderRadius: 8, fontSize: 13, outline: 'none', width: 75, fontFamily: 'Inter, sans-serif' }} />
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 4 }}>Residente</label>
              <select value={residenteSel?.idResidente || ''}
                onChange={e => { const r = residentes.find(x => x.idResidente === Number(e.target.value)); setResidenteSel(r || null); setTurnoSeleccionado(null); setAccion(null); setConfirmarVisible(false); }}
                style={{ padding: '8px 12px', border: `1px solid ${C.border}`, borderRadius: 8, fontSize: 13, outline: 'none', minWidth: 260, fontFamily: 'Inter, sans-serif' }}>
                <option value="">Todos los residentes</option>
                {residentes.map(r => <option key={r.idResidente} value={r.idResidente}>{r.nombre} {r.apellido}</option>)}
              </select>
            </div>
            {cicloDelMes && (
              <span style={{ background: '#FEF3C7', borderRadius: 20, padding: '4px 12px', fontSize: 12, color: C.gold, fontWeight: 600 }}>
                {cicloDelMes.etiqueta || `Ciclo ${cicloDelMes.idCiclo}`}
              </span>
            )}
          </div>
          <div style={{ display: 'flex', gap: 20, alignItems: 'flex-start', flexWrap: 'wrap' }}>
            <div style={{ background: '#fff', borderRadius: 12, border: `1px solid ${C.border}`, padding: '16px 20px', flex: '1 1 460px', maxWidth: '53%', position: 'relative' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <button onClick={mesAnterior} style={{ background: 'none', border: `1px solid ${C.border}`, borderRadius: 6, padding: '3px 10px', cursor: 'pointer', fontSize: 13 }}>←</button>
                <h3 style={{ fontSize: 15, fontWeight: 700, margin: 0 }}>{MESES[mesActual]} {anioActual}</h3>
                <button onClick={mesSiguiente} style={{ background: 'none', border: `1px solid ${C.border}`, borderRadius: 6, padding: '3px 10px', cursor: 'pointer', fontSize: 13 }}>→</button>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7,1fr)', gap: 4, marginBottom: 6 }}>
                {DIAS_SEMANA.map((d, i) => <div key={i} style={{ textAlign: 'center', fontSize: 11, fontWeight: 600, color: C.gray }}>{d}</div>)}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7,1fr)', gap: 4 }}>
                {diasCal.map((fecha, i) => {
                  if (!fecha) return <div key={`e-${i}`} />;
                  const esTRes = tieneTurnoResidente(fecha);
                  const tsDia = turnosDelDia(fecha);
                  const esHoy = new Date().toDateString() === fecha.toDateString();
                  const sel = turnoSeleccionado && new Date(turnoSeleccionado.fecha).toDateString() === fecha.toDateString();
                  const todosRes = tsDia.flatMap(t => t.asignaciones || []).map(a => a.residente).filter(Boolean);
                  const visibles = residenteSel
                    ? tsDia.flatMap(t => (t.asignaciones || []).filter(a => a.idResidente === residenteSel.idResidente)).map(a => a.residente).filter(Boolean)
                    : todosRes;
                  const tooltip = visibles.map(r => `${r.nombre} ${r.apellido} (R${r.nivelResidencia})`).join(', ');
                  return (
                    <div key={fecha.toISOString()} onClick={() => seleccionarTurno(fecha)} title={tooltip} style={{ textAlign: 'center', padding: '8px 2px 5px', borderRadius: 6, cursor: tsDia.length > 0 ? 'pointer' : 'default', background: sel ? C.dark : esTRes ? '#D4EBF8' : tsDia.length > 0 ? '#F3F4F6' : 'transparent', color: sel ? '#fff' : esHoy ? '#DC2626' : C.dark, fontWeight: esTRes ? 700 : 400, fontSize: 14, border: esHoy ? '2px solid #DC2626' : sel ? `2px solid ${C.dark}` : '2px solid transparent', opacity: esMesPasado ? 0.5 : 1, transition: 'all 0.12s' }}>
                      <div style={{ lineHeight: 1.4 }}>{fecha.getDate()}</div>
                      {esTRes && <div style={{ width: 5, height: 5, borderRadius: '50%', background: '#D4EBF8', margin: '2px auto 0' }} />}
                    </div>
                  );
                })}
              </div>
            </div>
            {residenteSel && (
              <div style={{ background: C.dark, borderRadius: 12, padding: 22, flex: '1 1 380px', maxWidth: '44%', color: '#fff' }}>
                <h3 style={{ fontSize: 14, fontWeight: 700, marginBottom: 12, color: '#F8D78E' }}>{esMesPasado ? 'Detalle de turno' : 'Editar turno'}</h3>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16, background: 'rgba(255,255,255,0.04)', padding: '10px 12px', borderRadius: 8 }}>
                  <span style={{ padding: '2px 9px', borderRadius: 12, fontSize: 11, fontWeight: 700, background: getBadgeColors(residenteSel.nivelResidencia).bg, color: getBadgeColors(residenteSel.nivelResidencia).text }}>R{residenteSel.nivelResidencia}</span>
                  <span style={{ fontSize: 13, fontWeight: 600 }}>{residenteSel.nombre} {residenteSel.apellido}</span>
                </div>
                {residenteSel.grupoActual?.nombre && (
                  <div style={{ fontSize: 12, color: '#BFDBFE', marginBottom: 14, padding: '6px 10px', background: 'rgba(191,219,254,0.08)', borderRadius: 6 }}>
                    Grupo actual: <strong style={{ color: '#fff' }}>{residenteSel.grupoActual.nombre.replace(/ - .*/, '')}</strong>
                  </div>
                )}
                {turnoSeleccionado ? (<>
                  <p style={{ fontSize: 13, color: '#BFDBFE', marginBottom: 8 }}>Turno: <strong style={{ color: '#fff' }}>{fmt(turnoSeleccionado.fecha)}</strong> {turnoSeleccionado.estado && <span style={{ fontSize: 11, padding: '2px 6px', borderRadius: 4, background: turnoSeleccionado.estado === 'FINALIZADO' ? 'rgba(220,38,38,0.2)' : 'rgba(248,215,142,0.15)', color: turnoSeleccionado.estado === 'FINALIZADO' ? '#FCA5A5' : '#F8D78E' }}>{(turnoSeleccionado.estado || '').replace(/_/g, ' ')}</span>}</p>

                  {!esMesPasado && turnoSeleccionado.estado !== 'EN_CURSO' && turnoSeleccionado.estado !== 'FINALIZADO' && new Date(turnoSeleccionado.fecha) >= new Date(new Date().setHours(0,0,0,0)) && (
                    <>
                      <div style={{ display: 'flex', gap: 10, marginBottom: 16 }}>
                        <button onClick={() => { setAccion('eliminar'); setConfirmarVisible(true); }} style={{ flex: 1, padding: '10px 14px', borderRadius: 8, border: '1px solid #FCA5A5', background: 'rgba(220,38,38,0.1)', color: '#FCA5A5', cursor: 'pointer', fontWeight: 600, fontSize: 13, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, fontFamily: 'Inter, sans-serif' }}><IconTrash /> Quitar de turno</button>
                        <button onClick={() => { setAccion('cambiar'); setConfirmarVisible(true); }} style={{ flex: 1, padding: '10px 14px', borderRadius: 8, border: '1px solid #BFDBFE', background: 'rgba(191,219,254,0.1)', color: '#BFDBFE', cursor: 'pointer', fontWeight: 600, fontSize: 13, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, fontFamily: 'Inter, sans-serif' }}><IconSwap /> Cambiar fecha</button>
                      </div>
                      {confirmarVisible && (
                        <div style={{ background: 'rgba(255,255,255,0.06)', borderRadius: 8, padding: 14, border: '1px solid rgba(255,255,255,0.08)' }}>
                          {accion === 'cambiar' && <div style={{ marginBottom: 12 }}><label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4, color: '#BFDBFE' }}>Nueva fecha:</label><input type="date" value={nuevaFecha} onChange={e => setNuevaFecha(e.target.value)} style={{ padding: '8px 12px', border: '1px solid rgba(191,219,254,0.3)', borderRadius: 8, fontSize: 13, outline: 'none', width: '100%', fontFamily: 'Inter, sans-serif', background: 'rgba(255,255,255,0.1)', color: '#fff' }} /></div>}
                          <div style={{ marginBottom: 14 }}><label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4, color: '#BFDBFE' }}>Motivo:</label><textarea value={motivo} onChange={e => setMotivo(e.target.value)} placeholder="Ej: Intercambio de guardia..." rows={2} style={{ padding: '8px 12px', border: '1px solid rgba(191,219,254,0.3)', borderRadius: 8, fontSize: 13, outline: 'none', width: '100%', resize: 'vertical', fontFamily: 'Inter, sans-serif', background: 'rgba(255,255,255,0.1)', color: '#fff' }} /></div>
                          <div style={{ display: 'flex', gap: 10 }}>
                            <button onClick={() => { setConfirmarVisible(false); setAccion(null); }} style={{ flex: 1, padding: '9px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.2)', background: 'transparent', color: '#BFDBFE', cursor: 'pointer', fontWeight: 600, fontSize: 13 }}>Cancelar</button>
                            <button onClick={ejecutarAccion} disabled={loading || !motivo.trim()} style={{ flex: 1, padding: '9px', borderRadius: 8, border: 'none', background: accion === 'eliminar' ? '#DC2626' : '#F8D78E', color: accion === 'eliminar' ? '#fff' : C.dark, cursor: 'pointer', fontWeight: 600, fontSize: 13, opacity: loading || !motivo.trim() ? 0.5 : 1 }}>{loading ? 'Procesando…' : 'Confirmar'}</button>
                          </div>
                        </div>
                      )}
                    </>
                  )}
                  {esMesPasado && <p style={{ color: '#93C5FD', fontSize: 12 }}>Turno pasado — solo visualizacion.</p>}
                  {!esMesPasado && turnoSeleccionado.estado === 'EN_CURSO' && <p style={{ color: '#F8D78E', fontSize: 12 }}>Turno en curso — solo visualizacion.</p>}
                </>) : <p style={{ fontSize: 13, color: '#BFDBFE' }}>Selecciona un dia para ver el detalle del turno.</p>}
              </div>
            )}
          </div>

        </>)}

        {tab === 'miembros' && (<>
          <div style={{ display: 'flex', gap: 16, marginBottom: 24, alignItems: 'center' }}>
            <div>
              <label style={{ fontSize: 12, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 4 }}>Ciclo</label>
              <select value={cicloSelMiembros?.idCiclo || ''} onChange={e => { const c = ciclos.find(x => x.idCiclo === Number(e.target.value)); setCicloSelMiembros(c || null); }} style={{ padding: '8px 12px', border: `1px solid ${C.border}`, borderRadius: 8, fontSize: 13, outline: 'none', minWidth: 200, fontFamily: 'Inter, sans-serif' }}>
                <option value="">Selecciona un ciclo</option>
                {ciclos.map(c => <option key={c.idCiclo} value={c.idCiclo}>{c.etiqueta || `Ciclo ${c.idCiclo}`}</option>)}
              </select>
            </div>
          </div>

          {cicloSelMiembros && (
            cargandoMiembros
              ? <div style={{ padding: 24, textAlign: 'center', color: C.gray }}>Cargando grupos...</div>
              : <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 16 }}>
                {gruposCiclo.map(grupo => {
                  const det = detallesGrupos[grupo.idGrupo];
                  const miembros = det?.grupoResidentes?.filter(m => m.activo) || [];
                  const fBase = cicloSelMiembros?.fechaInicio || cicloSelMiembros?.inicio;
                  const primerT = fBase ? calcularPrimerTurno(grupo.nombre, fBase) : null;
                  return (
                    <div key={grupo.idGrupo} style={{ background: '#fff', borderRadius: 12, border: `1px solid ${C.border}`, overflow: 'hidden' }}>
                      <div style={{ background: C.dark, padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <span style={{ fontWeight: 700, fontSize: 14, color: '#fff' }}>{grupo.nombre?.replace(/ - .*/, '')}</span>
                          {primerT && <span style={{ fontSize: 11, color: C.gray, marginLeft: 8 }}>· Primer turno: {fmt(primerT)}</span>}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <span style={{ fontSize: 12, fontWeight: 600, color: miembros.length >= 4 ? '#86EFAC' : '#FDE68A' }}>{miembros.length}/4</span>
                        </div>
                      </div>
                      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                        <tbody>
                          {miembros.length === 0
                            ? <tr><td colSpan={3} style={{ padding: '16px', textAlign: 'center', color: C.gray, fontSize: 13 }}>Sin miembros</td></tr>
                            : ordenarMiembros(miembros).map(m => (
                              <tr key={m.idResidente} style={{ borderBottom: '1px solid #F3F4F6' }}
                                onMouseEnter={e => e.currentTarget.style.background = '#F9FAFB'}
                                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                                <td style={{ padding: '10px 12px', fontSize: 13, fontWeight: m.esJefe ? 700 : 400 }}>
                                  {m.residente?.nombre} {m.residente?.apellido}
                                  {m.esJefe && <span style={{ fontSize: 10, background: '#FFFBEB', color: '#92400E', padding: '2px 6px', borderRadius: 6, fontWeight: 700, marginLeft: 6 }}>★ Jefe</span>}
                                </td>
                                <td style={{ padding: '10px 6px', width: 44 }}>
                                  <span style={{ padding: '2px 7px', borderRadius: 4, fontSize: 10, fontWeight: 700, background: getBadgeColors(m.residente?.nivelResidencia).bg, color: getBadgeColors(m.residente?.nivelResidencia).text }}>R{m.residente?.nivelResidencia}</span>
                                </td>
                                <td style={{ padding: '10px 6px', width: 70, textAlign: 'right' }}>
                                  <div style={{ display: 'flex', gap: 2, justifyContent: 'flex-end' }}>
                                    <button title="Intercambiar o agregar miembro"
                                      onClick={() => iniciarCambioMiembro(m, grupo, 'intercambio')}
                                      style={{
                                        padding: '5px 6px', borderRadius: 6, cursor: 'pointer',
                                        border: 'none', background: 'transparent', color: '#6B7280',
                                        transition: 'all 0.15s',
                                      }}>
                                      <IconEdit />
                                    </button>
                                    <button title="Quitar del grupo"
                                      onClick={() => iniciarCambioMiembro(m, grupo, 'quitar')}
                                      style={{
                                        padding: '5px 6px', borderRadius: 6, cursor: 'pointer',
                                        border: 'none', background: 'transparent', color: '#DC2626',
                                        transition: 'all 0.15s',
                                      }}>
                                      <IconTrash />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))}
                        </tbody>
                      </table>
                      {miembros.length < 5 && (
                      <div style={{ padding: '8px 12px', borderTop: `1px solid ${C.border}`, textAlign: 'center' }}>
                        <button onClick={() => iniciarCambioMiembro(null, grupo, 'agregar')}
                          style={{ padding: '6px 16px', borderRadius: 6, cursor: 'pointer', border: `1px dashed ${C.gray}`, background: 'transparent', color: C.gray, fontSize: 13, fontFamily: 'Inter, sans-serif', transition: 'all 0.15s' }}>
                          + Agregar miembro
                        </button>
                      </div>
                    )}
                    </div>
                  );
                })}
              </div>
          )}
        </>)}

        {confirmarMiembroVisible && (
          <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 999 }}>
            <div style={{ background: '#303C63', borderRadius: 16, padding: 28, width: 640, maxHeight: '88vh', overflowY: 'auto', boxShadow: '0 8px 32px rgba(0,0,0,0.3)', color: '#fff' }}>

              {accionCambio === 'quitar' && residenteACambiar && (<>
                <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 6, color: '#FCA5A5' }}>
                  Quitar del grupo a <span style={{ color: '#fff' }}>{residenteACambiar.residente?.nombre} {residenteACambiar.residente?.apellido}</span>
                </h3>
                <p style={{ fontSize: 12, color: '#93C5FD', marginBottom: 18 }}>
                  {grupoSelMiembros?.nombre?.replace(/ - .*/, '')}{primerTurnoDestino ? <> · Inicio {fmt(primerTurnoDestino)}</> : ''}
                  {residenteACambiar.esJefe ? <span style={{ marginLeft: 8, fontSize: 11, background: '#FFFBEB', color: '#92400E', padding: '2px 6px', borderRadius: 6, fontWeight: 700 }}>★ Jefe</span> : ''}
                </p>

                {salEsJefeModal && (
                  <div style={{ marginBottom: 14, background: 'rgba(248,215,142,0.12)', borderRadius: 8, padding: 12, border: '1px solid rgba(248,215,142,0.25)' }}>
                    <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4, color: '#F8D78E' }}>★ Designar nuevo jefe:</label>
                    <select value={nuevoJefeDesignado} onChange={e => setNuevoJefeDesignado(e.target.value)}
                      style={{ padding: '8px 12px', border: '1px solid rgba(248,215,142,0.3)', borderRadius: 8, fontSize: 13, outline: 'none', width: '100%', fontFamily: 'Inter, sans-serif', background: 'rgba(255,255,255,0.1)', color: '#fff' }}>
                      <option value="" style={{ color: '#9CA3AF' }}>Selecciona un R3 como nuevo jefe</option>
                      {r3SinElQueSale.map(r3 => <option key={r3.idResidente} value={r3.idResidente} style={{ color: '#252733' }}>{r3.residente?.nombre} {r3.residente?.apellido}</option>)}
                    </select>
                  </div>
                )}

                <div style={{ marginBottom: 16 }}>
                  <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4, color: '#BFDBFE' }}>Motivo:</label>
                  <textarea value={motivoMiembro} onChange={e => setMotivoMiembro(e.target.value)} placeholder="Ej: Rotación de servicios..." rows={2} style={{ padding: '8px 12px', border: '1px solid rgba(191,219,254,0.3)', borderRadius: 8, fontSize: 13, outline: 'none', width: '100%', resize: 'vertical', fontFamily: 'Inter, sans-serif', background: 'rgba(255,255,255,0.1)', color: '#fff' }} />
                </div>

                <div style={{ display: 'flex', gap: 10 }}>
                  <button onClick={() => setConfirmarMiembroVisible(false)} style={{ flex: 1, padding: '10px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.2)', background: 'transparent', color: '#BFDBFE', cursor: 'pointer', fontWeight: 600, fontSize: 13 }}>Cancelar</button>
                  <button onClick={ejecutarCambioMiembro} disabled={loading || !cambioValido()} style={{ flex: 1, padding: '10px', borderRadius: 8, border: 'none', background: '#DC2626', color: '#fff', cursor: 'pointer', fontWeight: 700, fontSize: 13, opacity: (loading || !cambioValido()) ? 0.5 : 1 }}>{loading ? 'Procesando…' : 'Quitar del grupo'}</button>
                </div>
              </>)}

              {accionCambio !== 'quitar' && (<>
                <div style={{ display: 'flex', gap: 0, marginBottom: 18, background: 'rgba(255,255,255,0.06)', borderRadius: 8, padding: 3, width: 'fit-content' }}>
                  <button onClick={() => { setAccionCambio('agregar'); setResidenteNuevo(''); setNuevoJefeDesignado(''); }}
                    style={{ padding: '7px 18px', borderRadius: 6, border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 600, fontFamily: 'Inter, sans-serif', background: accionCambio === 'agregar' ? '#86EFAC' : 'transparent', color: accionCambio === 'agregar' ? '#14532D' : 'rgba(255,255,255,0.6)', transition: 'all 0.15s' }}>
                    Agregar
                  </button>
                  <button onClick={() => { if (residenteACambiar) setAccionCambio('intercambio'); }}
                    style={{ padding: '7px 18px', borderRadius: 6, border: 'none', cursor: residenteACambiar ? 'pointer' : 'not-allowed', fontSize: 13, fontWeight: 600, fontFamily: 'Inter, sans-serif', background: accionCambio === 'intercambio' ? '#F8D78E' : 'transparent', color: accionCambio === 'intercambio' ? '#303C63' : residenteACambiar ? 'rgba(255,255,255,0.6)' : 'rgba(255,255,255,0.25)', transition: 'all 0.15s' }}>
                    Intercambiar
                  </button>
                  <button onClick={() => { if (residenteACambiar) setAccionCambio('cambiar_grupo'); }}
                    style={{ padding: '7px 18px', borderRadius: 6, border: 'none', cursor: residenteACambiar ? 'pointer' : 'not-allowed', fontSize: 13, fontWeight: 600, fontFamily: 'Inter, sans-serif', background: accionCambio === 'cambiar_grupo' ? '#93C5FD' : 'transparent', color: accionCambio === 'cambiar_grupo' ? '#1E3A5F' : residenteACambiar ? 'rgba(255,255,255,0.6)' : 'rgba(255,255,255,0.25)', transition: 'all 0.15s' }}>
                    Cambiar de grupo
                  </button>
                </div>

                {accionCambio === 'intercambio' && residenteACambiar && (<>
                  <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 6, color: '#F8D78E' }}>
                    Intercambiar a <span style={{ color: '#fff' }}>{residenteACambiar.residente?.nombre} {residenteACambiar.residente?.apellido}</span>
                  </h3>
                  <p style={{ fontSize: 12, color: '#93C5FD', marginBottom: 18 }}>
                    {grupoSelMiembros?.nombre?.replace(/ - .*/, '')}{primerTurnoDestino ? <> · Inicio {fmt(primerTurnoDestino)}</> : ''}
                    {residenteACambiar.esJefe ? <span style={{ marginLeft: 8, fontSize: 11, background: '#FFFBEB', color: '#92400E', padding: '2px 6px', borderRadius: 6, fontWeight: 700 }}>★ Jefe</span> : ''}
                  </p>

                  <div style={{ marginBottom: 14 }}>
                    <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4, color: '#BFDBFE' }}>Intercambiar con:</label>
                    <select value={residenteNuevo} onChange={e => { setResidenteNuevo(e.target.value); setNuevoJefeDesignado(''); }}
                      style={{ padding: '8px 12px', border: '1px solid rgba(191,219,254,0.3)', borderRadius: 8, fontSize: 13, outline: 'none', width: '100%', fontFamily: 'Inter, sans-serif', background: 'rgba(255,255,255,0.1)', color: '#fff' }}>
                      <option value="" style={{ color: '#9CA3AF' }}>Selecciona un residente</option>
                      {[...residentes]
                        .filter(r => r.idResidente !== residenteACambiar.idResidente && !miembrosGrupoActual.some(m => m.idResidente === r.idResidente) && r.grupoActual?.nombre)
                        .sort((a, b) => { if (b.nivelResidencia !== a.nivelResidencia) return b.nivelResidencia - a.nivelResidencia; return a.nombre.localeCompare(b.nombre); })
                        .map(r => (
                          <option key={r.idResidente} value={r.idResidente} style={{ color: '#252733' }}>
                            R{r.nivelResidencia} — {r.nombre} {r.apellido}
                            {r.grupoActual?.nombre ? ` (${r.grupoActual.nombre.replace(/ - .*/, '')})` : ' (sin grupo)'}
                          </option>
                        ))}
                    </select>
                  </div>

                  {salEsJefeModal && (
                    <div style={{ marginBottom: 14, background: 'rgba(248,215,142,0.12)', borderRadius: 8, padding: 12, border: '1px solid rgba(248,215,142,0.25)' }}>
                      <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4, color: '#F8D78E' }}>★ Designar nuevo jefe:</label>
                      <select value={nuevoJefeDesignado} onChange={e => setNuevoJefeDesignado(e.target.value)}
                        style={{ padding: '8px 12px', border: '1px solid rgba(248,215,142,0.3)', borderRadius: 8, fontSize: 13, outline: 'none', width: '100%', fontFamily: 'Inter, sans-serif', background: 'rgba(255,255,255,0.1)', color: '#fff' }}>
                        <option value="" style={{ color: '#9CA3AF' }}>Selecciona un R3 como nuevo jefe</option>
                        {[
                          ...r3SinElQueSale,
                          ...(residentes.find(r => r.idResidente === Number(residenteNuevo))?.nivelResidencia === 3
                            ? [{ idResidente: Number(residenteNuevo), residente: residentes.find(r => r.idResidente === Number(residenteNuevo)) }]
                            : [])
                        ].map(r3 => <option key={r3.idResidente} value={r3.idResidente} style={{ color: '#252733' }}>{r3.residente?.nombre} {r3.residente?.apellido}</option>)}
                      </select>
                    </div>
                  )}

                  {advertenciasCambio.length > 0 && <div style={{ marginBottom: 14 }}>{advertenciasCambio.map((a, i) => <div key={i} style={advStyle(a.tipo)}>{a.msg}</div>)}</div>}

                  {residenteNuevo && (() => {
                    const nuevoRes = residentes.find(r => r.idResidente === Number(residenteNuevo));
                    if (!nuevoRes) return null;
                    const idJefeFinal = nuevoJefeDesignado ? Number(nuevoJefeDesignado) : (miembrosGrupoActual.find(m => m.esJefe && m.idResidente !== residenteACambiar.idResidente)?.idResidente || null);
                    const rawPreview = [
                      ...miembrosGrupoActual.filter(m => m.idResidente !== residenteACambiar.idResidente).map(m => ({ ...m, esJefe: m.idResidente === idJefeFinal })),
                      { idResidente: nuevoRes.idResidente, esJefe: idJefeFinal === nuevoRes.idResidente, activo: true, residente: nuevoRes, esNuevo: true }
                    ];
                    const preview = ordenarMiembros(rawPreview);
                    return (
                      <div style={{ background: '#E5E7EB', borderRadius: 8, padding: 14, marginBottom: 14 }}>
                        <div style={{ fontSize: 12, fontWeight: 600, color: '#374151', marginBottom: 8 }}>Vista previa — {grupoSelMiembros?.nombre?.replace(/ - .*/, '')}</div>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, color: '#252733' }}>
                          <thead><tr>{['Residente', 'Nivel', 'Rol'].map(h => <th key={h} style={{ textAlign: 'left', padding: '6px 8px', color: '#6B7280', fontSize: 11, fontWeight: 600 }}>{h}</th>)}</tr></thead>
                          <tbody>
                            {preview.map(m => {
                              const esN = m.esNuevo || m.idResidente === nuevoRes.idResidente;
                              return <tr key={m.idResidente} style={{ background: esN ? '#DCFCE7' : 'transparent' }}>
                                <td style={{ padding: '6px 8px' }}>{m.residente?.nombre} {m.residente?.apellido}{esN && <span style={{ fontSize: 10, color: '#15803D', fontWeight: 600, marginLeft: 4 }}>(nuevo)</span>}</td>
                                <td style={{ padding: '6px 8px' }}><span style={{ padding: '2px 8px', borderRadius: 4, fontSize: 10, fontWeight: 700, background: getBadgeColors(m.residente?.nivelResidencia).bg, color: getBadgeColors(m.residente?.nivelResidencia).text }}>R{m.residente?.nivelResidencia}</span></td>
                                <td style={{ padding: '6px 8px' }}>{m.esJefe ? <span style={{ fontSize: 10, background: '#FFFBEB', color: '#92400E', padding: '2px 6px', borderRadius: 6, fontWeight: 700 }}>★ Jefe</span> : 'Miembro'}</td>
                              </tr>;
                            })}
                          </tbody>
                        </table>
                      </div>
                    );
                  })()}

                  <div style={{ marginBottom: 16 }}>
                    <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4, color: '#BFDBFE' }}>Motivo del cambio:</label>
                    <textarea value={motivoMiembro} onChange={e => setMotivoMiembro(e.target.value)} placeholder="Ej: Rotación de servicios, balance de carga..." rows={2} style={{ padding: '8px 12px', border: '1px solid rgba(191,219,254,0.3)', borderRadius: 8, fontSize: 13, outline: 'none', width: '100%', resize: 'vertical', fontFamily: 'Inter, sans-serif', background: 'rgba(255,255,255,0.1)', color: '#fff' }} />
                  </div>

                  <div style={{ display: 'flex', gap: 10 }}>
                    <button onClick={() => setConfirmarMiembroVisible(false)} style={{ flex: 1, padding: '10px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.2)', background: 'transparent', color: '#BFDBFE', cursor: 'pointer', fontWeight: 600, fontSize: 13 }}>Cancelar</button>
                    <button onClick={ejecutarCambioMiembro} disabled={loading || !cambioValido()} style={{ flex: 1, padding: '10px', borderRadius: 8, border: 'none', background: '#F8D78E', color: '#303C63', cursor: 'pointer', fontWeight: 700, fontSize: 13, opacity: (loading || !cambioValido()) ? 0.5 : 1 }}>{loading ? 'Procesando…' : 'Confirmar intercambio'}</button>
                  </div>
                </>)}

                {accionCambio === 'agregar' && (<>
                  <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 6, color: '#86EFAC' }}>
                    Agregar miembro al grupo <span style={{ color: '#fff' }}>{grupoSelMiembros?.nombre?.replace(/ - .*/, '')}</span>
                  </h3>
                  <p style={{ fontSize: 12, color: '#93C5FD', marginBottom: 18 }}>
                    Selecciona un residente para agregar a este grupo.
                  </p>

                  <div style={{ marginBottom: 14 }}>
                    <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4, color: '#BFDBFE' }}>Residente a agregar:</label>
                    <select value={residenteNuevo} onChange={e => { setResidenteNuevo(e.target.value); setNuevoJefeDesignado(''); }}
                      style={{ padding: '8px 12px', border: '1px solid rgba(191,219,254,0.3)', borderRadius: 8, fontSize: 13, outline: 'none', width: '100%', fontFamily: 'Inter, sans-serif', background: 'rgba(255,255,255,0.1)', color: '#fff' }}>
                      <option value="" style={{ color: '#9CA3AF' }}>Selecciona un residente</option>
                      {(() => {
                        const ocupados = new Set();
                        gruposCiclo.forEach(g => { const d = detallesGrupos[g.idGrupo]; d?.grupoResidentes?.filter(m => m.activo).forEach(m => ocupados.add(m.idResidente)); });
                        return [...residentes].filter(r => !ocupados.has(r.idResidente));
                      })().sort((a, b) => { if (b.nivelResidencia !== a.nivelResidencia) return b.nivelResidencia - a.nivelResidencia; return a.nombre.localeCompare(b.nombre); })
                        .map(r => (
                          <option key={r.idResidente} value={r.idResidente} style={{ color: '#252733' }}>
                            R{r.nivelResidencia} — {r.nombre} {r.apellido}
                          </option>
                        ))}
                    </select>
                  </div>

                  {residenteNuevo && residentes.find(r => r.idResidente === Number(residenteNuevo))?.nivelResidencia === 3 && (
                    <div style={{ marginBottom: 14, background: 'rgba(248,215,142,0.12)', borderRadius: 8, padding: 12, border: '1px solid rgba(248,215,142,0.25)' }}>
                      <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4, color: '#F8D78E' }}>★ Designar como jefe:</label>
                      <select value={nuevoJefeDesignado} onChange={e => setNuevoJefeDesignado(e.target.value)}
                        style={{ padding: '8px 12px', border: '1px solid rgba(248,215,142,0.3)', borderRadius: 8, fontSize: 13, outline: 'none', width: '100%', fontFamily: 'Inter, sans-serif', background: 'rgba(255,255,255,0.1)', color: '#fff' }}>
                        <option value="" style={{ color: '#9CA3AF' }}>No, mantener jefe actual</option>
                        {[{ idResidente: Number(residenteNuevo), residente: residentes.find(r => r.idResidente === Number(residenteNuevo)) }].map(r3 => (
                          <option key={r3.idResidente} value={r3.idResidente} style={{ color: '#252733' }}>{r3.residente?.nombre} {r3.residente?.apellido} (nuevo jefe)</option>
                        ))}
                      </select>
                    </div>
                  )}

                  {advertenciasCambio.length > 0 && <div style={{ marginBottom: 14 }}>{advertenciasCambio.map((a, i) => <div key={i} style={advStyle(a.tipo)}>{a.msg}</div>)}</div>}

                  {residenteNuevo && (() => {
                    const nuevoRes = residentes.find(r => r.idResidente === Number(residenteNuevo));
                    if (!nuevoRes) return null;
                    const idJefeFinal = nuevoJefeDesignado ? Number(nuevoJefeDesignado) : (miembrosGrupoActual.find(m => m.esJefe)?.idResidente || null);
                    const rawPreview = [
                      ...miembrosGrupoActual.map(m => ({ ...m, esJefe: m.idResidente === idJefeFinal })),
                      { idResidente: nuevoRes.idResidente, esJefe: idJefeFinal === nuevoRes.idResidente, activo: true, residente: nuevoRes, esNuevo: true }
                    ];
                    const preview = ordenarMiembros(rawPreview);
                    return (
                      <div style={{ background: '#E5E7EB', borderRadius: 8, padding: 14, marginBottom: 14 }}>
                        <div style={{ fontSize: 12, fontWeight: 600, color: '#374151', marginBottom: 8 }}>Vista previa — {grupoSelMiembros?.nombre?.replace(/ - .*/, '')}</div>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, color: '#252733' }}>
                          <thead><tr>{['Residente', 'Nivel', 'Rol'].map(h => <th key={h} style={{ textAlign: 'left', padding: '6px 8px', color: '#6B7280', fontSize: 11, fontWeight: 600 }}>{h}</th>)}</tr></thead>
                          <tbody>
                            {preview.map(m => {
                              const esN = m.esNuevo || m.idResidente === nuevoRes.idResidente;
                              return <tr key={m.idResidente} style={{ background: esN ? '#DCFCE7' : 'transparent' }}>
                                <td style={{ padding: '6px 8px' }}>{m.residente?.nombre} {m.residente?.apellido}{esN && <span style={{ fontSize: 10, color: '#15803D', fontWeight: 600, marginLeft: 4 }}>(nuevo)</span>}</td>
                                <td style={{ padding: '6px 8px' }}><span style={{ padding: '2px 8px', borderRadius: 4, fontSize: 10, fontWeight: 700, background: getBadgeColors(m.residente?.nivelResidencia).bg, color: getBadgeColors(m.residente?.nivelResidencia).text }}>R{m.residente?.nivelResidencia}</span></td>
                                <td style={{ padding: '6px 8px' }}>{m.esJefe ? <span style={{ fontSize: 10, background: '#FFFBEB', color: '#92400E', padding: '2px 6px', borderRadius: 6, fontWeight: 700 }}>★ Jefe</span> : 'Miembro'}</td>
                              </tr>;
                            })}
                          </tbody>
                        </table>
                      </div>
                    );
                  })()}

                  <div style={{ marginBottom: 16 }}>
                    <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4, color: '#BFDBFE' }}>Motivo:</label>
                    <textarea value={motivoMiembro} onChange={e => setMotivoMiembro(e.target.value)} placeholder="Ej: Rotación de servicios, balance de carga..." rows={2} style={{ padding: '8px 12px', border: '1px solid rgba(191,219,254,0.3)', borderRadius: 8, fontSize: 13, outline: 'none', width: '100%', resize: 'vertical', fontFamily: 'Inter, sans-serif', background: 'rgba(255,255,255,0.1)', color: '#fff' }} />
                  </div>

                  <div style={{ display: 'flex', gap: 10 }}>
                    <button onClick={() => setConfirmarMiembroVisible(false)} style={{ flex: 1, padding: '10px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.2)', background: 'transparent', color: '#BFDBFE', cursor: 'pointer', fontWeight: 600, fontSize: 13 }}>Cancelar</button>
                    <button onClick={ejecutarCambioMiembro} disabled={loading || !cambioValido()} style={{ flex: 1, padding: '10px', borderRadius: 8, border: 'none', background: '#86EFAC', color: '#14532D', cursor: 'pointer', fontWeight: 700, fontSize: 13, opacity: (loading || !cambioValido()) ? 0.5 : 1 }}>{loading ? 'Procesando…' : 'Agregar al grupo'}</button>
                  </div>
                </>)}

                {accionCambio === 'cambiar_grupo' && residenteACambiar && (<>
                  <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 6, color: '#93C5FD' }}>
                    Cambiar a <span style={{ color: '#fff' }}>{residenteACambiar.residente?.nombre} {residenteACambiar.residente?.apellido}</span> de grupo
                  </h3>
                  <p style={{ fontSize: 12, color: '#93C5FD', marginBottom: 18 }}>
                    Actualmente en: <strong style={{ color: '#fff' }}>{grupoSelMiembros?.nombre?.replace(/ - .*/, '')}</strong>
                    {primerTurnoDestino ? <> · Inicio {fmt(primerTurnoDestino)}</> : ''}
                  </p>

                  <div style={{ marginBottom: 14 }}>
                    <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4, color: '#BFDBFE' }}>Grupo destino:</label>
                    <select value={grupoDestinoCambio} onChange={e => setGrupoDestinoCambio(e.target.value)}
                      style={{ padding: '8px 12px', border: '1px solid rgba(191,219,254,0.3)', borderRadius: 8, fontSize: 13, outline: 'none', width: '100%', fontFamily: 'Inter, sans-serif', background: 'rgba(255,255,255,0.1)', color: '#fff' }}>
                      <option value="" style={{ color: '#9CA3AF' }}>Selecciona un grupo destino</option>
                      {gruposCiclo
                        .filter(g => g.idGrupo !== grupoSelMiembros?.idGrupo)
                        .filter(g => {
                          const det = detallesGrupos[g.idGrupo];
                          const ms = det?.grupoResidentes?.filter(m => m.activo) || [];
                          return ms.length < 5;
                        })
                        .map(g => {
                          const det = detallesGrupos[g.idGrupo];
                          const ms = det?.grupoResidentes?.filter(m => m.activo) || [];
                          return <option key={g.idGrupo} value={g.idGrupo} style={{ color: '#252733' }}>
                            {g.nombre?.replace(/ - .*/, '')} ({ms.length}/4)
                          </option>;
                        })}
                    </select>
                  </div>

                  {salEsJefeModal && (
                    <div style={{ marginBottom: 14, background: 'rgba(248,215,142,0.12)', borderRadius: 8, padding: 12, border: '1px solid rgba(248,215,142,0.25)' }}>
                      <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4, color: '#F8D78E' }}>★ Designar nuevo jefe:</label>
                      <select value={nuevoJefeDesignado} onChange={e => setNuevoJefeDesignado(e.target.value)}
                        style={{ padding: '8px 12px', border: '1px solid rgba(248,215,142,0.3)', borderRadius: 8, fontSize: 13, outline: 'none', width: '100%', fontFamily: 'Inter, sans-serif', background: 'rgba(255,255,255,0.1)', color: '#fff' }}>
                        <option value="" style={{ color: '#9CA3AF' }}>Selecciona un R3 como nuevo jefe</option>
                        {r3SinElQueSale.map(r3 => <option key={r3.idResidente} value={r3.idResidente} style={{ color: '#252733' }}>{r3.residente?.nombre} {r3.residente?.apellido}</option>)}
                      </select>
                    </div>
                  )}

                  <div style={{ marginBottom: 16 }}>
                    <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4, color: '#BFDBFE' }}>Motivo del cambio:</label>
                    <textarea value={motivoMiembro} onChange={e => setMotivoMiembro(e.target.value)} placeholder="Ej: Rotación de servicios, balance de carga..." rows={2} style={{ padding: '8px 12px', border: '1px solid rgba(191,219,254,0.3)', borderRadius: 8, fontSize: 13, outline: 'none', width: '100%', resize: 'vertical', fontFamily: 'Inter, sans-serif', background: 'rgba(255,255,255,0.1)', color: '#fff' }} />
                  </div>

                  <div style={{ display: 'flex', gap: 10 }}>
                    <button onClick={() => setConfirmarMiembroVisible(false)} style={{ flex: 1, padding: '10px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.2)', background: 'transparent', color: '#BFDBFE', cursor: 'pointer', fontWeight: 600, fontSize: 13 }}>Cancelar</button>
                    <button onClick={ejecutarCambioMiembro} disabled={loading || !cambioValido()} style={{ flex: 1, padding: '10px', borderRadius: 8, border: 'none', background: '#3B82F6', color: '#fff', cursor: 'pointer', fontWeight: 700, fontSize: 13, opacity: (loading || !cambioValido()) ? 0.5 : 1 }}>{loading ? 'Procesando…' : 'Cambiar de grupo'}</button>
                  </div>
                </>)}
              </>)}
            </div>
          </div>
        )}

      </div>
    </Layout>
  );
}