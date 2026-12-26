import axios from 'axios';

const getToken = () => {
  try {
    const u = JSON.parse(localStorage.getItem('user') || 'null');
    return u?.token || null;
  } catch { return null; }
};

const authInterceptor = (config) => {
  const token = getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
};

const errorInterceptor = (error) => {
  if (error.response?.status === 401) {
    localStorage.removeItem('user');
    window.location.href = '/';
  }
  return Promise.reject(error);
};

const addInterceptors = (instance) => {
  instance.interceptors.request.use(authInterceptor);
  instance.interceptors.response.use(res => res, errorInterceptor);
};

const USERS    = axios.create({ baseURL: process.env.REACT_APP_USERS_API_URL || 'http://localhost:5002/api' });
const SCHEDULE = axios.create({ baseURL: process.env.REACT_APP_SCHEDULE_API_URL || 'http://localhost:5003/api' });
const AUTH     = axios.create({ baseURL: process.env.REACT_APP_AUTH_API_URL || 'http://localhost:5001/api' });
const api = axios.create({
  baseURL: 'http://localhost:5002/api', 
});

addInterceptors(USERS);
addInterceptors(SCHEDULE);
addInterceptors(api);
AUTH.interceptors.request.use(authInterceptor);

export const login        = (d) => AUTH.post('/auth/login', d);
export const registro     = (d) => AUTH.post('/auth/registro', d);
export const verificarCarne = (c) => AUTH.get(`/auth/verificar/${encodeURIComponent(c)}`);
export const resetearContrasena = (idResidente) => AUTH.post(`/auth/resetear-contrasena/${idResidente}`);

export const getGrupos         = ()       => USERS.get('/grupos');
export const getGrupo          = (id)     => USERS.get(`/grupos/${id}`);
export const getCicloActual    = ()       => USERS.get('/grupos/ciclo-actual');

export const configurarMes     = (d)      => USERS.post('/grupos/configurar-mes', d);
export const asignarResidentes = (id, d)  => USERS.post(`/grupos/${id}/asignar-residentes`, d);
export const getPropuesta      = (mes, anio) => USERS.get('/grupos/propuesta-distribucion', { params: { mes, anio } });

export const getResidente      = (id)     => USERS.get(`/residentes/${id}`);
export const getResidentes     = ()      => USERS.get('/residentes');

export const getTurnos             = (params)    => SCHEDULE.get('/turnos', { params });
export const getTurno              = (id)        => SCHEDULE.get(`/turnos/${id}`);
export const getTurnosPorGrupo     = (id)        => SCHEDULE.get(`/turnos/grupo/${id}`);
export const getTurnosPorResidente = (id)        => SCHEDULE.get(`/turnos/residente/${id}`);
export const getCalendario         = (anio, mes) => SCHEDULE.get(`/turnos/calendario/${anio}/${mes}`);

export const generarTurnosMes      = (d)         => SCHEDULE.post('/turnos/generar-mes', d);

export const crearTurno            = (d)         => SCHEDULE.post('/turnos', d);
export const actualizarEstadoTurno = (id, estado)=> SCHEDULE.put(`/turnos/${id}/estado`, { estado });
export const verificarDescanso     = (d)         => SCHEDULE.post('/turnos/verificar-descanso', d);

export const getAsignacionesDeTurno    = (id) => SCHEDULE.get(`/asignacionturno/turno/${id}`);
export const asignarServicio           = (d)  => SCHEDULE.post('/asignacionturno/asignar-servicio', d);
export const asignarServiciosGrupo     = (d)  => SCHEDULE.post('/asignacionturno/asignar-servicios-grupo', d);

export const getHistorial             = (params) => SCHEDULE.get('/historial', { params });
export const getHistorialAsignaciones = (params) => SCHEDULE.get('/historial/asignaciones', { params });
export const archivarMes              = (d)      => SCHEDULE.post('/historial/archivar', d);


export const descargarRolPdf = async (anio, mes) => {
  const res = await SCHEDULE.get(`/rolturno/pdf/${anio}/${mes}`, { responseType: 'blob' });
  const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
  const a   = document.createElement('a');
  a.href    = url;
  a.download = `Rol_Turnos_${mes}_${anio}.pdf`;
  a.click();
  window.URL.revokeObjectURL(url);
};

export const getNotificaciones = (idResidente) =>
  SCHEDULE.get('/notificaciones', { params: { idResidente } });
export const marcarLeida = (id) =>
  SCHEDULE.put(`/notificaciones/${id}/leida`);
export const crearNotificacionResidente = (data) =>
  SCHEDULE.post('/notificaciones/residente', data);

export const getServicios = () => USERS.get('/servicios');

export const getExamenesResidente = (idResidente) =>
  SCHEDULE.get(`/examenes/residente/${idResidente}`);
export const getExamenes = () =>
  SCHEDULE.get('/examenes');
export const crearExamen = (data) =>
  SCHEDULE.post('/examenes', data);
export const editarExamen = (id, data) =>
  SCHEDULE.put(`/examenes/${id}`, data);
export const eliminarExamen = (id) =>
  SCHEDULE.delete(`/examenes/${id}`);
export const marcarExamenVisto = (idResidente, idExamen) =>
  SCHEDULE.put(`/examenes/residente/${idResidente}/examen/${idExamen}/visto`);

export const getClases = () =>
  SCHEDULE.get('/clases');
export const crearClase = (data) =>
  SCHEDULE.post('/clases', data);
export const editarClase = (id, data) =>
  SCHEDULE.put(`/clases/${id}`, data);
export const eliminarClase = (id) =>
  SCHEDULE.delete(`/clases/${id}`);

export const getBienestar = (idResidente) =>
  SCHEDULE.get(`/bienestar/residente/${idResidente}`);
export const registrarBienestar = (data) =>
  SCHEDULE.post('/bienestar', data);

export const crearResidente = (data)    => USERS.post('/residentes', data);
export const editarResidente = (id, data) => USERS.put(`/residentes/${id}`, data);

export const asignarServicioEnTurno = (data) =>
  SCHEDULE.post('/asignacionturno/asignar-servicio', data);

export const actualizarPerfil = (id, data) =>
  USERS.patch(`/residentes/${id}/perfil`, data);

export const getCiclos = () => USERS.get('/ciclos');
export const crearCiclo = (data) => USERS.post('/ciclos', data);

export const getGruposLigeros = (params) => USERS.get('/grupos/ligeros', { params });

export const getPropuestaInteligente = (idGrupo) =>
  api.get(`/grupos/propuesta-inteligente/${idGrupo}`);


export const cancelarTurno = (id, motivo) => SCHEDULE.put(`/turnos/${id}/cancelar`, { motivo });
export const quitarResidenteDeTurno = (idTurno, idResidente, motivo) =>
    SCHEDULE.delete(`/turnos/${idTurno}/residente/${idResidente}?motivo=${encodeURIComponent(motivo)}`);

export const editarTurno = (id, datos) => SCHEDULE.put(`/turnos/${id}`, datos);
export const moverResidenteATurno = (idTurno, idResidente, datos) =>
    SCHEDULE.post(`/turnos/${idTurno}/residente/${idResidente}/mover`, datos);

export const getGruposPorResidente = (idResidente, idCiclo) =>
    USERS.get(`/grupos/por-residente/${idResidente}${idCiclo ? `?idCiclo=${idCiclo}` : ''}`);

export const getServicioActualResidente = (idResidente) =>
    SCHEDULE.get(`/asignacionturno/residente/${idResidente}/actual`);

export const crearHistorial = (datos) =>
    SCHEDULE.post('/turnos/historial', datos);

export const getGruposR3 = (idResidente) =>
    SCHEDULE.get(`/serviciosgrupo/grupos-r3/${idResidente}`);

export const asignarServiciosGrupoR3 = (data) =>
    SCHEDULE.post('/serviciosgrupo/asignar', data);

export const getServiciosGrupo = (idGrupo) =>
    SCHEDULE.get(`/serviciosgrupo/grupo/${idGrupo}/servicios`);

export const getNotificacionesCoordinador = (idCoordinador) =>
    SCHEDULE.get(`/serviciosgrupo/coordinador/${idCoordinador}/notificaciones`);

export const marcarNotificacionCoordinadorLeida = (id) =>
    SCHEDULE.put(`/serviciosgrupo/coordinador/notificacion/${id}/leida`);

export const guardarPlanEstudio = (data) => USERS.post('/estudio/guardar', data);
export const getPlanEstudio = (idResidente) => USERS.get(`/estudio/plan/${idResidente}`);
export const toggleNotificacionEstudio = (idResidente, activa) =>
    USERS.put(`/estudio/notificacion/${idResidente}`, { activa });
export const getNotificacionEstudio = (idResidente) =>
    USERS.get(`/estudio/notificacion/${idResidente}`);

export const getIntensivoPendientes = () =>
    USERS.get('/residentes/intensivo-pendientes');

export const aprobarIntensivo = (idResidente) =>
    USERS.post(`/residentes/${idResidente}/aprobar-intensivo`);

export const revocarIntensivo = (idResidente) =>
    USERS.post(`/residentes/${idResidente}/revocar-intensivo`);