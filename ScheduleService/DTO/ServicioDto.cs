namespace ScheduleService.Models.DTOs
{
    public class ServicioDto
    {
        public int IdServicio { get; set; }
        public string Nombre { get; set; } = string.Empty;
        public string? Descripcion { get; set; }
        public int NivelMinimo { get; set; }
    }
}