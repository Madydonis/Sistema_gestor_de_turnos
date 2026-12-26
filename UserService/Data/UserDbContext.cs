using Microsoft.EntityFrameworkCore;
using UserService.Models;

namespace UserService.Data
{
    public class UserDbContext : DbContext
    {
        public UserDbContext(DbContextOptions<UserDbContext> options) : base(options) { }

        public DbSet<Residente> Residentes { get; set; }
        public DbSet<Coordinador> Coordinadores { get; set; }
        public DbSet<Grupo> Grupos { get; set; }
        public DbSet<Ciclo> Ciclos { get; set; }
        public DbSet<GrupoResidente> GrupoResidentes { get; set; }
        public DbSet<Servicio> Servicios { get; set; }
        public DbSet<PlanEstudio> PlanEstudio { get; set; }

        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            modelBuilder.Entity<Ciclo>(entity =>
            {
                entity.HasKey(e => e.IdCiclo);
                entity.ToTable("Ciclo");
                entity.Property(e => e.IdCiclo).HasColumnName("idCiclo");
                entity.Property(e => e.FechaInicio).HasColumnName("fecha_inicio");
                entity.Property(e => e.FechaFin).HasColumnName("fecha_fin");
            });

            modelBuilder.Entity<Grupo>(entity =>
            {
                entity.HasKey(e => e.IdGrupo);
                entity.ToTable("Grupo");
                entity.Property(e => e.IdGrupo).HasColumnName("idGrupo");
                entity.Property(e => e.Nombre).HasColumnName("nombre");
                entity.Property(e => e.FechaInicio).HasColumnName("fecha_inicio");
                entity.Property(e => e.FechaFin).HasColumnName("fecha_fin");
                entity.Property(e => e.IdCiclo).HasColumnName("idCiclo");

                entity.HasOne(g => g.Ciclo)
                    .WithMany()
                    .HasForeignKey(g => g.IdCiclo);
            });

            modelBuilder.Entity<Residente>(entity =>
            {
                entity.HasKey(e => e.IdResidente);
                entity.ToTable("Residente");
                entity.Property(e => e.IdResidente).HasColumnName("idResidente");
                entity.Property(e => e.Nombre).HasColumnName("nombre");
                entity.Property(e => e.Apellido).HasColumnName("apellido");
                entity.Property(e => e.CorreoElectronico).HasColumnName("correo_electronico");
                entity.Property(e => e.NumeroTelefono).HasColumnName("numero_telefono");
                entity.Property(e => e.Colegiado).HasColumnName("colegiado");
                entity.Property(e => e.NivelResidencia).HasColumnName("nivel_residencia");
                entity.Property(e => e.Estado).HasColumnName("estado");
                entity.Property(e => e.EsJefeGrupo).HasColumnName("es_jefe_grupo");
                entity.Property(e => e.UltimoTurno).HasColumnName("ultimo_turno");
                entity.Property(e => e.NumeroTurnosMes).HasColumnName("numero_turnos_mes");
                entity.Property(e => e.CarneUrl).HasColumnName("carne_url");
            });

            modelBuilder.Entity<GrupoResidente>(entity =>
            {
                entity.HasKey(gr => new { gr.IdGrupo, gr.IdResidente, gr.IdCiclo });
                entity.ToTable("GrupoResidente");

                entity.Property(gr => gr.IdGrupo).HasColumnName("idGrupo");
                entity.Property(gr => gr.IdResidente).HasColumnName("idResidente");
                entity.Property(gr => gr.IdCiclo).HasColumnName("idCiclo");
                entity.Property(gr => gr.EsJefe).HasColumnName("es_jefe");
                entity.Property(gr => gr.Activo).HasColumnName("activo");
                entity.Property(gr => gr.ModoAsignacion).HasColumnName("modo_asignacion");

                entity.HasOne(gr => gr.Grupo)
                    .WithMany(g => g.GrupoResidentes)
                    .HasForeignKey(gr => gr.IdGrupo);

                entity.HasOne(gr => gr.Residente)
                    .WithMany()
                    .HasForeignKey(gr => gr.IdResidente);

                entity.HasOne(gr => gr.Ciclo)
                    .WithMany()
                    .HasForeignKey(gr => gr.IdCiclo);
            });

            modelBuilder.Entity<Servicio>(entity =>
            {
                entity.HasKey(e => e.IdServicio);
                entity.ToTable("Servicio");
                entity.Property(e => e.IdServicio).HasColumnName("idServicio");
                entity.Property(e => e.Nombre).HasColumnName("nombre");
                entity.Property(e => e.Descripcion).HasColumnName("descripcion");
                entity.Property(e => e.NivelMinimo).HasColumnName("nivel_minimo");
            });

            modelBuilder.Entity<PlanEstudio>(entity =>
            {
                entity.HasKey(e => e.IdPlanEstudio);
                entity.ToTable("PlanEstudio");
                entity.Property(e => e.IdPlanEstudio).HasColumnName("idPlanEstudio");
                entity.Property(e => e.IdResidente).HasColumnName("idResidente");
                entity.Property(e => e.Fecha).HasColumnName("fecha");
                entity.Property(e => e.Horas).HasColumnName("horas");
                entity.Property(e => e.TipoEstudio).HasColumnName("tipo_estudio");
                entity.Property(e => e.IdExamen).HasColumnName("idExamen");
                entity.Property(e => e.Aprobado).HasColumnName("aprobado");
                entity.Property(e => e.NotificacionActiva).HasColumnName("notificacion_activa");
            });

            base.OnModelCreating(modelBuilder);
        }
    }
}