using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace AuthService.Models
{
    [Table("Residente")]
    public class Residente
    {
        [Key]
        [Column("idResidente")]
        public int IdResidente { get; set; }

        [Column("nombre")]
        public string Nombre { get; set; } = string.Empty;

        [Column("apellido")]
        public string Apellido { get; set; } = string.Empty;

        [Column("correo_electronico")]
        public string CorreoElectronico { get; set; } = string.Empty;

        [Column("contrasena")]
        public string? Contrasena { get; set; }

        [Column("colegiado")]
        public string? Colegiado { get; set; }

        [Column("carne_url")]
        public string? CarneUrl { get; set; }

        [Column("nivel_residencia")]
        public int NivelResidencia { get; set; }

        [Column("es_jefe_grupo")]
        public bool EsJefeGrupo { get; set; }

        [Column("estado")]
        public string Estado { get; set; } = "ACTIVO";
    }
}