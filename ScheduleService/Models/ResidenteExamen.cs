using System.ComponentModel.DataAnnotations.Schema;

namespace ScheduleService.Models
{
    [Table("ResidenteExamen")]
    public class ResidenteExamen
    {
        [Column("idResidente")]
        public int IdResidente { get; set; }

        [Column("idExamen")]
        public int IdExamen { get; set; }

        [Column("visto")]
        public bool Visto { get; set; }

        [ForeignKey("IdExamen")]
        public Examen? Examen { get; set; }
    }
}