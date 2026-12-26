using Microsoft.EntityFrameworkCore;
using ScheduleService.Data;
using System.Linq;

namespace ScheduleService.Services
{
    public class RecordatorioServicioService : BackgroundService
    {
        private readonly IServiceProvider _serviceProvider;
        private readonly ILogger<RecordatorioServicioService> _logger;

        public RecordatorioServicioService(IServiceProvider serviceProvider, ILogger<RecordatorioServicioService> logger)
        {
            _serviceProvider = serviceProvider;
            _logger = logger;
        }

        protected override async Task ExecuteAsync(CancellationToken stoppingToken)
        {
            _logger.LogInformation("Servicio de recordatorio de servicios iniciado.");
            var tz = TimeZoneInfo.FindSystemTimeZoneById("America/Guatemala");

            while (!stoppingToken.IsCancellationRequested)
            {
                try
                {
                    using (var scope = _serviceProvider.CreateScope())
                    {
                        var context = scope.ServiceProvider.GetRequiredService<ScheduleDbContext>();
                        var userClient = scope.ServiceProvider.GetRequiredService<UserServiceClient>();

                        var ahoraGT = TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, tz);
                        var hoy = ahoraGT.Date;
                        var dentroDeUnaSemana = hoy.AddDays(7);

                        var grupos = await userClient.GetGruposLigerosAsync();
                        if (grupos == null || grupos.Count == 0)
                        {
                            await Task.Delay(TimeSpan.FromHours(1), stoppingToken);
                            continue;
                        }

                        foreach (var grupo in grupos)
                        {
                            if (grupo.FechaInicio.Date != dentroDeUnaSemana) continue;
                            if (grupo.GrupoResidentes == null || grupo.GrupoResidentes.Count == 0) continue;

                            var jefe = grupo.GrupoResidentes.FirstOrDefault(r => r.EsJefe && r.Activo);
                            if (jefe == null) continue;

                            var yaAsignado = await context.AsignacionesServicioResidente
                                .AnyAsync(a => a.IdGrupo == grupo.IdGrupo
                                            && a.IdCiclo == (grupo.IdCiclo ?? 0), stoppingToken);
                            if (yaAsignado) continue;

                            var yaNotificado = await context.Notificaciones
                                .AnyAsync(n => n.IdResidente == jefe.IdResidente
                                            && n.Tipo == "RECORDATORIO_SERVICIO"
                                            && n.Mensaje.Contains(grupo.Nombre)
                                            && n.Fecha.Date == hoy, stoppingToken);
                            if (yaNotificado) continue;

                            if (ahoraGT.Hour >= 8 && ahoraGT.Hour < 9)
                            {
                                var numGrupo = (grupo.Nombre ?? "").Split(' ').ElementAtOrDefault(1) ?? grupo.Nombre;
                                context.Notificaciones.Add(new Models.Notificacion
                                {
                                    IdResidente = jefe.IdResidente,
                                    Tipo = "RECORDATORIO_SERVICIO",
                                    Mensaje = $"El grupo {numGrupo} inicia el {grupo.FechaInicio:dd/MM/yyyy}. Recuerda asignar los servicios de tu grupo.",
                                    Leido = false,
                                    Fecha = DateTime.UtcNow.AddHours(-6),
                                    Origen = "SISTEMA"
                                });
                                await context.SaveChangesAsync(stoppingToken);
                                _logger.LogInformation("Recordatorio enviado al jefe {IdResidente} del grupo {IdGrupo} ({Nombre})",
                                    jefe.IdResidente, grupo.IdGrupo, grupo.Nombre);
                            }
                        }
                    }
                }
                catch (Exception ex)
                {
                    _logger.LogError(ex, "Error al procesar recordatorios de servicios.");
                }

                await Task.Delay(TimeSpan.FromHours(1), stoppingToken);
            }
        }
    }
}
