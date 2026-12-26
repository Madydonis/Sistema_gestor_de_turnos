using System.ComponentModel.DataAnnotations.Schema;

namespace UserService.Models
{
    [Table("PlanEstudio")]
    public class PlanEstudio
    {
        [Column("idPlanEstudio")]
        public int IdPlanEstudio { get; set; }

        [Column("idResidente")]
        public int IdResidente { get; set; }

        [Column("fecha")]
        public DateTime Fecha { get; set; }

        [Column("horas")]
        public int Horas { get; set; }

        [Column("tipo_estudio")]
        public int TipoEstudio { get; set; }

        [Column("idExamen")]
        public int? IdExamen { get; set; }

        [Column("aprobado")]
        public bool Aprobado { get; set; }

        [Column("notificacion_activa")]
        public bool NotificacionActiva { get; set; }
    }
}
