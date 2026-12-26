using System.ComponentModel.DataAnnotations.Schema;

namespace UserService.Models
{
    [Table("Residente")]
    public class Residente
    {
        [Column("idResidente")]
        public int IdResidente { get; set; }

        [Column("nombre")]
        public string Nombre { get; set; } = string.Empty;

        [Column("apellido")]
        public string Apellido { get; set; } = string.Empty;

        [Column("correo_electronico")]
        public string CorreoElectronico { get; set; } = string.Empty;

        [Column("numero_telefono")]
        public string? NumeroTelefono { get; set; }

        [Column("colegiado")]
        public string? Colegiado { get; set; }

        [Column("nivel_residencia")]
        public int NivelResidencia { get; set; }

        [Column("estado")]
        public string Estado { get; set; } = "ACTIVO";

        [Column("es_jefe_grupo")]
        public bool EsJefeGrupo { get; set; }

        [Column("ultimo_turno")]
        public DateTime? UltimoTurno { get; set; }

        [Column("numero_turnos_mes")]
        public int NumeroTurnosMes { get; set; }

        [Column("carne_url")]
        public string? CarneUrl { get; set; }

        [Column("genero")]
        public string? Genero { get; set; }

        [Column("intensivo_aprobado")]
        public bool IntensivoAprobado { get; set; }
    }
}