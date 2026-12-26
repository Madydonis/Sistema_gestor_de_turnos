using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace ScheduleService.Models
{
    [Table("HistorialAsignaciones")]
    public class HistorialAsignacion
    {
        [Key]
        [Column("idHistorialAsignacion")]
        public int IdHistorialAsignacion { get; set; }

        [Column("idGrupo")]
        public int IdGrupo { get; set; }

        [Column("nombreGrupo")]
        public string NombreGrupo { get; set; } = string.Empty;

        [Column("idResidente")]
        public int IdResidente { get; set; }

        [Column("nombreResidente")]
        public string NombreResidente { get; set; } = string.Empty;

        [Column("nivelResidencia")]
        public int NivelResidencia { get; set; }

        [Column("esJefe")]
        public bool EsJefe { get; set; }

        [Column("fechaTurno")]
        public DateTime FechaTurno { get; set; }

        [Column("horaInicio")]
        public string HoraInicio { get; set; } = string.Empty;

        [Column("horaFin")]
        public string HoraFin { get; set; } = string.Empty;

        [Column("tipo")]
        public string Tipo { get; set; } = string.Empty;

        [Column("idServicio")]
        public int? IdServicio { get; set; }

        [Column("nombreServicio")]
        public string? NombreServicio { get; set; }

        [Column("idCiclo")]
        public int IdCiclo { get; set; }

        [Column("fechaInicioGrupo")]
        public DateTime FechaInicioGrupo { get; set; }

        [Column("fechaFinGrupo")]
        public DateTime? FechaFinGrupo { get; set; }

        [Column("fechaArchivado")]
        public DateTime FechaArchivado { get; set; }

        [Column("idCoordinador")]
        public int IdCoordinador { get; set; }
    }
}