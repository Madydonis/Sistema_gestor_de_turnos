namespace ScheduleService.Models.DTOs
{
    public class ResidenteDto
    {
        public int IdResidente { get; set; }
        public string Nombre { get; set; } = string.Empty;
        public string Apellido { get; set; } = string.Empty;
        public int NivelResidencia { get; set; }
        public string Estado { get; set; } = string.Empty;
        public bool EsJefeGrupo { get; set; }
        public DateTime? UltimoTurno { get; set; }
        public int NumeroTurnosMes { get; set; }
        public string? Genero { get; set; }
        public bool IntensivoAprobado { get; set; }
    }
}