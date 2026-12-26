using Microsoft.EntityFrameworkCore;
using ScheduleService.Data;
using System.Net.Http.Json;

namespace ScheduleService.Services
{
    public class RecordatorioTurnoService : BackgroundService
    {
        private readonly IServiceProvider _serviceProvider;
        private readonly ILogger<RecordatorioTurnoService> _logger;
        private readonly IHttpClientFactory _httpClientFactory;

        public RecordatorioTurnoService(IServiceProvider serviceProvider, ILogger<RecordatorioTurnoService> logger, IHttpClientFactory httpClientFactory)
        {
            _serviceProvider = serviceProvider;
            _logger = logger;
            _httpClientFactory = httpClientFactory;
        }

        protected override async Task ExecuteAsync(CancellationToken stoppingToken)
        {
            _logger.LogInformation("Servicio de recordatorio de turnos iniciado.");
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
                        var manana = hoy.AddDays(1);

                        var turnosManana = await context.Turnos
                            .Where(t => t.Fecha.Date == manana && t.Estado == "PROGRAMADO")
                            .ToListAsync(stoppingToken);

                        var http = _httpClientFactory.CreateClient();

                        if (turnosManana.Any() && ahoraGT.Hour >= 18 && ahoraGT.Hour < 19)
                        {
                            foreach (var turno in turnosManana)
                            {
                                var asignados = await context.AsignacionesTurnoServicio
                                    .Where(a => a.IdTurno == turno.IdTurno)
                                    .Select(a => a.IdResidente)
                                    .ToListAsync(stoppingToken);

                                foreach (var idRes in asignados)
                                {
                                    var fechaTurno = turno.Fecha.ToString("dd/MM/yyyy");
                                    var yaNotificado = await context.Notificaciones
                                        .AnyAsync(n => n.IdResidente == idRes
                                            && n.Tipo == "TURNO_MANANA"
                                            && n.Mensaje != null
                                            && n.Mensaje.Contains(fechaTurno), stoppingToken);

                                    if (!yaNotificado)
                                    {
                                        await http.PostAsJsonAsync(
                                            "http://localhost:5003/api/notificaciones/residente",
                                            new
                                            {
                                                idResidente = idRes,
                                                tipo = "TURNO_MANANA",
                                                mensaje = $"Tienes turno mañana ({turno.Fecha:dd/MM/yyyy}). Descansa bien para rendir al máximo.",
                                                origen = "SISTEMA"
                                            }, stoppingToken);
                                    }
                                }
                            }
                            _logger.LogInformation($"Recordatorios de turno enviados para {turnosManana.Count} turnos de mañana.");
                        }
                    }
                }
                catch (Exception ex)
                {
                    _logger.LogError(ex, "Error en RecordatorioTurnoService.");
                }

                await Task.Delay(TimeSpan.FromHours(1), stoppingToken);
            }
        }
    }
}
