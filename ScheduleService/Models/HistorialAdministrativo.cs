using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace ScheduleService.Models
{
    [Table("HistorialAdministrativo")]
    public class HistorialAdministrativo
    {
        [Key]
        [Column("idHistorial")]
        public int IdHistorial { get; set; }

        [Column("idCoordinador")]
        public int IdCoordinador { get; set; }

        [Column("accion")]
        public string Accion { get; set; } = string.Empty;

        [Column("detalle")]
        public string? Detalle { get; set; }

        [Column("fecha")]
        public DateTime Fecha { get; set; } = DateTime.Now;
    }
}