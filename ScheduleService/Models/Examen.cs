using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace ScheduleService.Models
{
    [Table("Examen")]
    public class Examen
    {
        [Key][Column("idExamen")] public int IdExamen { get; set; }
        [Column("titulo")] public string Titulo { get; set; } = string.Empty;
        [Column("descripcion")] public string? Descripcion { get; set; }
        [Column("fecha")] public DateTime Fecha { get; set; }
        [Column("idCoordinador")] public int IdCoordinador { get; set; }
    }
}