import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useUser } from '../hooks/useUser';

const C = { dark:'#252733', gold:'#C9A227', gray:'#9FA2B4', border:'#DFE0EB' };
const nCol=(n)=>n===1?{bg:'#E6FAF8',text:'#00B69B'}:n===2?{bg:'#EDE8FD',text:'#6226EF'}:{bg:'#FDECEB',text:'#EF3826'};
const fmt=(f)=>new Date(f).toLocaleDateString('es-GT',{day:'numeric',month:'short',year:'numeric'});

function serviciosPermitidos(nivel, servicios) {
  if (nivel === 1) return servicios.filter(s => s.nivelMinimo <= 1);
  if (nivel === 2) return servicios;
  return servicios;
}

export default function DashboardR3(){
  const navigate = useNavigate();
  const user = useUser();
  useEffect(() => { navigate('/portal-residente', { replace: true }); }, [navigate]);
  return null;
}