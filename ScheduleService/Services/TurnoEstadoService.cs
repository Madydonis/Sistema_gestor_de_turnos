using Microsoft.EntityFrameworkCore;
using ScheduleService.Data;
using System.Net.Http.Json;

namespace ScheduleService.Services
{
    public class TurnoEstadoService : BackgroundService
    {
        private readonly IServiceProvider _serviceProvider;
        private readonly ILogger<TurnoEstadoService> _logger;
        private readonly IHttpClientFactory _httpClientFactory;

        public TurnoEstadoService(IServiceProvider serviceProvider, ILogger<TurnoEstadoService> logger, IHttpClientFactory httpClientFactory)
        {
            _serviceProvider = serviceProvider;
            _logger = logger;
            _httpClientFactory = httpClientFactory;
        }

        protected override async Task ExecuteAsync(CancellationToken stoppingToken)
        {
            _logger.LogInformation("Servicio de actualizacion de estados de turnos iniciado.");
            var tz = TimeZoneInfo.FindSystemTimeZoneById("America/Guatemala");

            while (!stoppingToken.IsCancellationRequested)
            {
                try
                {
                    using (var scope = _serviceProvider.CreateScope())
                    {
                        var context = scope.ServiceProvider.GetRequiredService<ScheduleDbContext>();
                        var ahoraGT = TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, tz);
                        var hoy = ahoraGT.Date;

                        var pasados = await context.Turnos
                            .Where(t => t.Fecha.Date < hoy && t.Estado == "PROGRAMADO")
                            .ToListAsync(stoppingToken);
                        foreach (var t in pasados) t.Estado = "FINALIZADO";

                        var enCurso = await context.Turnos
                            .Where(t => t.Fecha.Date == hoy && t.Estado == "PROGRAMADO")
                            .ToListAsync(stoppingToken);
                        foreach (var t in enCurso) t.Estado = "EN_CURSO";

                        var ayer = hoy.AddDays(-1);
                        var terminoAyer = await context.Turnos
                            .Where(t => t.Fecha.Date == ayer && t.Estado == "EN_CURSO")
                            .ToListAsync(stoppingToken);
                        foreach (var t in terminoAyer) t.Estado = "FINALIZADO";

                        if (pasados.Any() || enCurso.Any() || terminoAyer.Any())
                        {
                            await context.SaveChangesAsync(stoppingToken);
                            _logger.LogInformation($"Turnos actualizados: {pasados.Count} FINALIZADOS, {enCurso.Count} EN_CURSO, {terminoAyer.Count} FINALIZADOS (ayer)");
                        }

                        var recienFinalizados = pasados.Concat(terminoAyer).ToList();
                        if (recienFinalizados.Any())
                        {
                            try
                            {
                                var actualizaciones = new List<object>();
                                var httpClient = _httpClientFactory.CreateClient();

                                foreach (var turno in recienFinalizados)
                                {
                                    var ids = await context.AsignacionesTurnoServicio
                                        .Where(a => a.IdTurno == turno.IdTurno)
                                        .Select(a => a.IdResidente)
                                        .ToListAsync(stoppingToken);
                                    foreach (var id in ids)
                                    {
                                        actualizaciones.Add(new { idResidente = id, ultimoTurno = turno.Fecha });

                                        var yaNotificado = await context.Notificaciones
                                            .AnyAsync(n => n.IdResidente == id
                                                && n.Tipo == "BIENESTAR_PENDIENTE"
                                                && n.Mensaje != null
                                                && n.Mensaje.Contains(turno.Fecha.ToString("dd/MM/yyyy")), stoppingToken);

                                        if (!yaNotificado)
                                        {
                                            await httpClient.PostAsJsonAsync(
                                                "http://localhost:5003/api/notificaciones/residente",
                                                new
                                                {
                                                    idResidente = id,
                                                    tipo = "BIENESTAR_PENDIENTE",
                                                    mensaje = $"Tu turno del {turno.Fecha:dd/MM/yyyy} ha terminado. ¿Cómo te sientes?",
                                                    origen = "SISTEMA"
                                                }, stoppingToken);
                                        }
                                    }
                                }

                                if (actualizaciones.Any())
                                {
                                    await httpClient.PostAsJsonAsync(
                                        "http://localhost:5002/api/residentes/actualizar-ultimo-turno",
                                        actualizaciones,
                                        stoppingToken
                                    );
                                    _logger.LogInformation($"Ultimo turno actualizado para {actualizaciones.Select(a => ((dynamic)a).idResidente).Distinct().Count()} residentes.");
                                }
                            }
                            catch (Exception ex)
                            {
                                _logger.LogWarning(ex, "No se pudo actualizar ultimo_turno en UserService.");
                            }
                        }
                    }
                }
                catch (Exception ex)
                {
                    _logger.LogError(ex, "Error al actualizar estados de turnos.");
                }

                await Task.Delay(TimeSpan.FromMinutes(15), stoppingToken);
            }
        }
    }
}