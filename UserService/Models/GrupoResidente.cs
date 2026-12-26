using System.ComponentModel.DataAnnotations.Schema;

namespace UserService.Models
{
    [Table("GrupoResidente")]
    public class GrupoResidente
    {
        public int IdGrupo { get; set; }
        public int IdResidente { get; set; }
        public int IdCiclo { get; set; }
        public bool EsJefe { get; set; }
        public bool Activo { get; set; }

        public Grupo? Grupo { get; set; }
        public Residente? Residente { get; set; }
        public Ciclo? Ciclo { get; set; }

        public string? ModoAsignacion { get; set; }
    }
}