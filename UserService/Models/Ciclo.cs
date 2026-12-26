using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace UserService.Models
{
    [Table("Ciclo")]
    public class Ciclo
    {
        [Key]
        [Column("idCiclo")]
        public int IdCiclo { get; set; }

        [Column("fecha_inicio")]
        public DateTime FechaInicio { get; set; }

        [Column("fecha_fin")]
        public DateTime FechaFin { get; set; }

        [Column("duracion_meses")]
        public int DuracionMeses { get; set; }
    }
}