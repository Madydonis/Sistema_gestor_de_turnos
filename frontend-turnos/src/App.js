import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Login from './pages/Login';
import Inicio from './pages/Inicio';
import GestorResidentes from './pages/GestorResidentes';
import GestorTurnos from './pages/GestorTurnos';
import Calendario from './pages/Calendario';
import Historial from './pages/Historial';
import DashboardResidente from './pages/DashboardResidente';
import DashboardR3 from './pages/DashboardR3';
import EditorGrupos from './pages/EditorGrupos';
import GrupoResidente from './pages/GrupoResidente';
import EstudioResidente from './pages/EstudioResidente';
import HistorialResidente from './pages/HistorialResidente';
import BienestarResidente from './pages/BienestarResidente';

import ServicioResidente from './pages/ServicioResidente';
import GestionIntensivo from './pages/GestionIntensivo';
import PerfilResidente from './pages/PerfilResidente';

function PrivateRoute({ children, roles }) {
  let user;
  try { user = JSON.parse(localStorage.getItem('user') || 'null'); } catch { user = null; }
  if (!user) return <Navigate to="/" />;
  if (roles && !roles.includes(user.rol)) return <Navigate to="/" />;
  return children;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Login />} />
        <Route path="/dashboard" element={
          <PrivateRoute roles={['COORDINADOR']}>
            <Inicio />
          </PrivateRoute>
        } />
        <Route path="/residentes" element={
          <PrivateRoute roles={['COORDINADOR']}>
            <GestorResidentes />
          </PrivateRoute>
        } />
        <Route path="/turnos" element={
          <PrivateRoute roles={['COORDINADOR']}>
            <GestorTurnos />
          </PrivateRoute>
        } />
        <Route path="/calendario" element={
          <PrivateRoute roles={['COORDINADOR', 'R3_JEFE', 'RESIDENTE']}>
            <Calendario />
          </PrivateRoute>
        } />
        <Route path="/historial" element={
          <PrivateRoute roles={['COORDINADOR']}>
            <Historial />
          </PrivateRoute>
        } />
        <Route path="/portal-residente" element={
          <PrivateRoute roles={['R3_JEFE', 'RESIDENTE']}>
            <DashboardResidente />
          </PrivateRoute>
        } />
        <Route path="/portal-r3" element={
          <PrivateRoute roles={['R3_JEFE']}>
            <Navigate to="/portal-residente" replace />
          </PrivateRoute>
        } />
        <Route path="/grupo-residente" element={
          <PrivateRoute roles={['R3_JEFE', 'RESIDENTE']}>
            <GrupoResidente />
          </PrivateRoute>
        } />
        <Route path="/estudio-residente" element={
          <PrivateRoute roles={['R3_JEFE', 'RESIDENTE']}>
            <EstudioResidente />
          </PrivateRoute>
        } />
        <Route path="/bienestar-residente" element={
          <PrivateRoute roles={['R3_JEFE', 'RESIDENTE']}>
            <BienestarResidente />
          </PrivateRoute>
        } />
        <Route path="/historial-residente" element={
          <PrivateRoute roles={['R3_JEFE', 'RESIDENTE']}>
            <HistorialResidente />
          </PrivateRoute>
        } />
        <Route path="/servicio-residente" element={
          <PrivateRoute roles={['R3_JEFE', 'RESIDENTE']}>
            <ServicioResidente />
          </PrivateRoute>
        } />
        <Route path="/perfil-residente" element={
          <PrivateRoute roles={['COORDINADOR', 'R3_JEFE', 'RESIDENTE']}>
            <PerfilResidente />
          </PrivateRoute>
        } />
        <Route path="/editor-grupos" element={
          <PrivateRoute roles={['COORDINADOR']}>
            <EditorGrupos />
          </PrivateRoute>
        } />
        <Route path="/gestion-intensivo" element={
          <PrivateRoute roles={['COORDINADOR']}>
            <GestionIntensivo />
          </PrivateRoute>
        } />
      </Routes>
    </BrowserRouter>
  );
}