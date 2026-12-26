using System.ComponentModel.DataAnnotations.Schema;

namespace UserService.Models
{
    [Table("Grupo")]
    public class Grupo
    {
        [Column("idGrupo")]
        public int IdGrupo { get; set; }

        [Column("nombre")]
        public string Nombre { get; set; } = string.Empty;

        [Column("fecha_inicio")]
        public DateTime FechaInicio { get; set; }

        [Column("fecha_fin")]
        public DateTime FechaFin { get; set; }

        [Column("idCiclo")]
        public int? IdCiclo { get; set; }

        public Ciclo? Ciclo { get; set; }

        public ICollection<GrupoResidente>? GrupoResidentes { get; set; }
    }
}