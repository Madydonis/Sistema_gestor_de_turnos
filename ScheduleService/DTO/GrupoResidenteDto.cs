namespace ScheduleService.Models.DTOs
{
    public class GrupoResidenteDto
    {
        public int IdGrupo { get; set; }
        public int IdResidente { get; set; }
        public int IdCiclo { get; set; }
        public bool EsJefe { get; set; }
        public bool Activo { get; set; }
        public ResidenteDto? Residente { get; set; }
    }
}