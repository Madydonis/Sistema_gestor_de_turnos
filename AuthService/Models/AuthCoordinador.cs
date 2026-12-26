using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace AuthService.Models
{
    [Table("Coordinador")]
    public class Coordinador
    {
        [Key]
        [Column("idCoordinador")]
        public int IdCoordinador { get; set; }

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
    }
}