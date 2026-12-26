using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace ScheduleService.Models
{
    [Table("Turno")]
    public class Turno
    {
        [Key]
        [Column("idTurno")]
        public int IdTurno { get; set; }

        [Column("fecha")]
        public DateTime Fecha { get; set; }

        [Column("hora_inicio")]
        [MaxLength(5)]
        public string HoraInicio { get; set; } = string.Empty;

        [Column("hora_fin")]
        [MaxLength(5)]
        public string HoraFin { get; set; } = string.Empty;

        [Column("tipo")]
        [MaxLength(20)]
        public string Tipo { get; set; } = string.Empty;

        [Column("generado_automatico")]
        public bool GeneradoAutomatico { get; set; } = false;

        [Column("estado")]
        [MaxLength(20)]
        public string Estado { get; set; } = "PROGRAMADO";

        [Column("idGrupo")]
        public int IdGrupo { get; set; }

        public virtual ICollection<AsignacionTurnoServicio>? Asignaciones { get; set; }
    }
}