using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace ScheduleService.Models
{
    [Table("Clase")]
    public class Clase
    {
        [Key][Column("idClase")] public int IdClase { get; set; }
        [Column("nombre")] public string Nombre { get; set; } = string.Empty;
        [Column("descripcion")] public string? Descripcion { get; set; }
        [Column("fecha")] public DateTime? Fecha { get; set; }
        [Column("fecha_fin")] public DateTime? FechaFin { get; set; }
        [Column("periodicidad")] public string Periodicidad { get; set; } = "SEMANAL";
        [Column("recurrencia")] public string Recurrencia { get; set; } = "NONE";
        [Column("hora_inicio")] public string? HoraInicio { get; set; }
        [Column("hora_fin")] public string? HoraFin { get; set; }
        [Column("todo_el_dia")] public bool TodoElDia { get; set; } = true;
        [Column("activa")] public bool Activa { get; set; } = true;
        [Column("idCoordinador")] public int IdCoordinador { get; set; }
    }
}
