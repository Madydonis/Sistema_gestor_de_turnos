using Microsoft.EntityFrameworkCore;
using ScheduleService.Models;

namespace ScheduleService.Data
{
    public class ScheduleDbContext : DbContext
    {
        public ScheduleDbContext(DbContextOptions<ScheduleDbContext> options) : base(options) { }

        public DbSet<Turno> Turnos { get; set; } = null!;
        public DbSet<AsignacionTurnoServicio> AsignacionesTurnoServicio { get; set; } = null!;
        public DbSet<HistorialAsignacion> HistorialAsignaciones { get; set; } = null!;
        public DbSet<Notificacion> Notificaciones { get; set; } = null!;
        public DbSet<Examen> Examenes { get; set; } = null!;
        public DbSet<ResidenteExamen> ResidenteExamenes { get; set; } = null!;
        public DbSet<RegistroBienestar> RegistrosBienestar { get; set; } = null!;
        public DbSet<HistorialAdministrativo> HistorialAdministrativo { get; set; } = null!;
        public DbSet<Clase> Clases { get; set; } = null!;
        public DbSet<AsignacionServicioResidente> AsignacionesServicioResidente { get; set; } = null!;
        public DbSet<NotificacionCoordinador> NotificacionesCoordinador { get; set; } = null!;

        protected override void OnModelCreating(ModelBuilder modelBuilder)  
        {
            modelBuilder.Entity<AsignacionTurnoServicio>()
                .HasKey(a => new { a.IdTurno, a.IdResidente });

            modelBuilder.Entity<ResidenteExamen>()
                .HasKey(re => new { re.IdResidente, re.IdExamen });

            modelBuilder.Entity<Turno>().ToTable(t =>
            {
                t.HasCheckConstraint("CK_Turno_Tipo", "tipo IN ('SEMANA', 'FIN_DE_SEMANA')");
                t.HasCheckConstraint("CK_Turno_Estado", "estado IN ('PROGRAMADO', 'FINALIZADO', 'EN_CURSO', 'CANCELADO')");
            });

            modelBuilder.Entity<HistorialAdministrativo>(entity =>
            {
                entity.ToTable("HistorialAdministrativo");
                entity.HasKey(e => e.IdHistorial);
                entity.Property(e => e.IdCoordinador).HasColumnName("idCoordinador");
                entity.Property(e => e.Accion).HasColumnName("accion");
                entity.Property(e => e.Detalle).HasColumnName("detalle");
                entity.Property(e => e.Fecha).HasColumnName("fecha");
            });

            modelBuilder.Entity<AsignacionServicioResidente>(entity =>
            {
                entity.ToTable("AsignacionServicioResidente");
                entity.HasKey(e => e.IdAsignacion);
                entity.Property(e => e.IdAsignacion).HasColumnName("idAsignacion");
                entity.Property(e => e.IdResidente).HasColumnName("idResidente");
                entity.Property(e => e.IdGrupo).HasColumnName("idGrupo");
                entity.Property(e => e.IdCiclo).HasColumnName("idCiclo");
                entity.Property(e => e.IdServicio).HasColumnName("idServicio");
                entity.Property(e => e.AsignadoPor).HasColumnName("asignado_por");
                entity.Property(e => e.FechaAsignacion).HasColumnName("fecha_asignacion");
            });

            modelBuilder.Entity<NotificacionCoordinador>(entity =>
            {
                entity.ToTable("NotificacionCoordinador");
                entity.HasKey(e => e.IdNotificacion);
                entity.Property(e => e.IdNotificacion).HasColumnName("idNotificacion");
                entity.Property(e => e.IdCoordinador).HasColumnName("idCoordinador");
                entity.Property(e => e.Tipo).HasColumnName("tipo");
                entity.Property(e => e.Mensaje).HasColumnName("mensaje");
                entity.Property(e => e.Leido).HasColumnName("leido");
                entity.Property(e => e.Fecha).HasColumnName("fecha");
                entity.Property(e => e.Origen).HasColumnName("origen");
            });
        }


    }
}