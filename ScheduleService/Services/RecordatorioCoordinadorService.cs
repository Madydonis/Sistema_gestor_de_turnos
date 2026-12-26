using Microsoft.EntityFrameworkCore;
using ScheduleService.Data;
using System.Net.Http.Json;

namespace ScheduleService.Services
{
    public class RecordatorioCoordinadorService : BackgroundService
    {
        private readonly IServiceProvider _serviceProvider;
        private readonly ILogger<RecordatorioCoordinadorService> _logger;
        private readonly IHttpClientFactory _httpClientFactory;

        public RecordatorioCoordinadorService(IServiceProvider serviceProvider, ILogger<RecordatorioCoordinadorService> logger, IHttpClientFactory httpClientFactory)
        {
            _serviceProvider = serviceProvider;
            _logger = logger;
            _httpClientFactory = httpClientFactory;
        }

        protected override async Task ExecuteAsync(CancellationToken stoppingToken)
        {
            _logger.LogInformation("Servicio de recordatorios al coordinador iniciado.");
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
                        var http = _httpClientFactory.CreateClient();

                        var mesProximo = hoy.AddMonths(1);
                        var hayTurnosMesProximo = await context.Turnos
                            .AnyAsync(t => t.Fecha.Year == mesProximo.Year && t.Fecha.Month == mesProximo.Month, stoppingToken);

                        if (!hayTurnosMesProximo)
                        {
                            var yaNotificadoHoy = await context.NotificacionesCoordinador
                                .AnyAsync(n => n.Tipo == "MES_SIN_TURNOS" && n.Fecha.Date == hoy && n.Origen == "SISTEMA", stoppingToken);

                            if (!yaNotificadoHoy && ahoraGT.Hour >= 8 && ahoraGT.Hour < 9)
                            {
                                var cultura = new System.Globalization.CultureInfo("es-ES");
                                var mesNombre = cultura.TextInfo.ToTitleCase(mesProximo.ToString("MMMM", cultura));
                                await http.PostAsJsonAsync("http://localhost:5003/api/notificaciones/coordinador", new
                                {
                                    idCoordinador = 1,
                                    tipo = "MES_SIN_TURNOS",
                                    mensaje = $"No se han asignado turnos para {mesNombre}. Revisa la planificación.",
                                    origen = "SISTEMA"
                                }, stoppingToken);
                                _logger.LogInformation("Notificado coordinador: mes sin turnos - {Mes}", mesNombre);
                            }
                        }

                        var manana = hoy.AddDays(1);
                        var clasesManana = await context.Clases
                            .Where(c => c.Fecha.HasValue && c.Fecha.Value.Date == manana)
                            .ToListAsync(stoppingToken);

                        foreach (var clase in clasesManana)
                        {
                            if (string.IsNullOrEmpty(clase.Nombre)) continue;
                            var yaNotificado = await context.NotificacionesCoordinador
                                .AnyAsync(n => n.Tipo == "CLASE_MANANA" && n.Mensaje != null && n.Mensaje.Contains(clase.Nombre) && n.Fecha.Date == hoy, stoppingToken);

                            if (!yaNotificado && ahoraGT.Hour >= 8 && ahoraGT.Hour < 9)
                            {
                                await http.PostAsJsonAsync("http://localhost:5003/api/notificaciones/coordinador", new
                                {
                                    idCoordinador = 1,
                                    tipo = "CLASE_MANANA",
                                    mensaje = $"Tienes clase mañana: \"{clase.Nombre}\".",
                                    origen = "SISTEMA"
                                }, stoppingToken);
                                _logger.LogInformation("Notificado coordinador: clase mañana - {Nombre}", clase.Nombre);
                            }
                        }
                    }
                }
                catch (Exception ex)
                {
                    _logger.LogError(ex, "Error en RecordatorioCoordinadorService.");
                }

                await Task.Delay(TimeSpan.FromHours(1), stoppingToken);
            }
        }
    }
}
