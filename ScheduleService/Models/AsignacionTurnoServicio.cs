using System.ComponentModel.DataAnnotations.Schema;

namespace ScheduleService.Models
{
    [Table("AsignacionTurnoServicio")]
    public class AsignacionTurnoServicio
    {
        [Column("idTurno")]
        public int IdTurno { get; set; }

        [Column("idResidente")]
        public int IdResidente { get; set; }

        [Column("idServicio")]
        public int? IdServicio { get; set; }

        [Column("asignado_por")]
        public int AsignadoPor { get; set; }

        [ForeignKey("IdTurno")]
        public virtual Turno? Turno { get; set; }
    }
}