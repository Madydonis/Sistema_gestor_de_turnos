using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace UserService.Models
{
    [Table("Servicio")]
    public class Servicio
    {
        [Key]
        [Column("idServicio")]
        public int IdServicio { get; set; }

        [Column("nombre")]
        public string Nombre { get; set; } = string.Empty;

        [Column("descripcion")]
        public string? Descripcion { get; set; }

        [Column("nivel_minimo")]
        public int NivelMinimo { get; set; }
    }
}
