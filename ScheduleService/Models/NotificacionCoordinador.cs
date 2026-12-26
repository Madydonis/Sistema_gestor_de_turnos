using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace ScheduleService.Models
{
    [Table("NotificacionCoordinador")]
    public class NotificacionCoordinador
    {
        [Key]
        [Column("idNotificacion")]
        public int IdNotificacion { get; set; }

        [Column("idCoordinador")]
        public int IdCoordinador { get; set; }

        [Column("tipo")]
        public string Tipo { get; set; } = string.Empty;

        [Column("mensaje")]
        public string Mensaje { get; set; } = string.Empty;

        [Column("leido")]
        public bool Leido { get; set; } = false;

        [Column("fecha")]
        public DateTime Fecha { get; set; } = DateTime.Now;

        [Column("origen")]
        public string? Origen { get; set; }
    }
}
