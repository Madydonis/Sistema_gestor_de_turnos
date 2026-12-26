using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace ScheduleService.Models
{
    [Table("RegistroBienestar")]
    public class RegistroBienestar
    {
        [Key][Column("idRegistro")] public int IdRegistro { get; set; }
        [Column("idResidente")] public int IdResidente { get; set; }
        [Column("fecha")] public DateTime Fecha { get; set; }
        [Column("horas_sueno")] public int HorasSueno { get; set; }
        [Column("comidas")] public int Comidas { get; set; }
        [Column("almuerzo")] public string? Almuerzo { get; set; }
        [Column("notas")] public string? Notas { get; set; }
    }
}