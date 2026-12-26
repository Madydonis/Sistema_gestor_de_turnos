using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace ScheduleService.Models
{
    [Table("AsignacionServicioResidente")]
    public class AsignacionServicioResidente
    {
        [Key]
        [Column("idAsignacion")]
        public int IdAsignacion { get; set; }

        [Column("idResidente")]
        public int IdResidente { get; set; }

        [Column("idGrupo")]
        public int IdGrupo { get; set; }

        [Column("idCiclo")]
        public int IdCiclo { get; set; }

        [Column("idServicio")]
        public int IdServicio { get; set; }

        [Column("asignado_por")]
        public int AsignadoPor { get; set; }

        [Column("fecha_asignacion")]
        public DateTime FechaAsignacion { get; set; } = DateTime.Now;
    }
}
