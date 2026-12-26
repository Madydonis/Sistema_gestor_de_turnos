namespace ScheduleService.Models.DTOs
{
    public class GrupoDto
    {
        public int IdGrupo { get; set; }
        public string Nombre { get; set; } = string.Empty;
        public DateTime FechaInicio { get; set; }
        public DateTime FechaFin { get; set; }
        public int? IdCiclo { get; set; }
        public List<GrupoResidenteDto>? GrupoResidentes { get; set; }
    }
}