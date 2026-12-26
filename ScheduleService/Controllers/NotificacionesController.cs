using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ScheduleService.Data;
using ScheduleService.Models;

namespace ScheduleService.Controllers
{
    [ApiController]
    [Route("api/notificaciones")]
    public class NotificacionesController : ControllerBase
    {
        private readonly ScheduleDbContext _context;
        private readonly ILogger<NotificacionesController> _logger;

        public NotificacionesController(ScheduleDbContext context, ILogger<NotificacionesController> logger)
        {
            _context = context;
            _logger = logger;
        }

        [HttpGet]
        public async Task<IActionResult> ObtenerNotificacionesResidente([FromQuery] int idResidente)
        {
            var notis = await _context.Notificaciones
                .Where(n => n.IdResidente == idResidente)
                .OrderByDescending(n => n.Fecha)
                .Select(n => new
                {
                    n.IdNotificacion,
                    n.Tipo,
                    n.Mensaje,
                    n.Leido,
                    Fecha = n.Fecha.ToString("yyyy-MM-dd HH:mm"),
                    n.Origen
                })
                .ToListAsync();
            return Ok(notis);
        }

        [HttpPut("{id}/leida")]
        public async Task<IActionResult> MarcarLeida(int id)
        {
            var noti = await _context.Notificaciones.FindAsync(id);
            if (noti is null) return NotFound();
            noti.Leido = true;
            await _context.SaveChangesAsync();
            return Ok(new { message = "Notificación marcada como leída." });
        }

        [HttpPost("residente")]
        public async Task<IActionResult> CrearNotificacionResidente([FromBody] CrearNotificacionRequest req)
        {
            _context.Notificaciones.Add(new Notificacion
            {
                IdResidente = req.IdResidente,
                Tipo = req.Tipo,
                Mensaje = req.Mensaje,
                Leido = false,
                Fecha = DateTime.Now,
                Origen = req.Origen ?? "SISTEMA"
            });
            await _context.SaveChangesAsync();
            return Ok(new { message = "Notificación creada." });
        }

        [HttpPost("coordinador")]
        public async Task<IActionResult> CrearNotificacionCoordinador([FromBody] CrearNotificacionCoordinadorRequest req)
        {
            _context.NotificacionesCoordinador.Add(new NotificacionCoordinador
            {
                IdCoordinador = req.IdCoordinador,
                Tipo = req.Tipo,
                Mensaje = req.Mensaje,
                Leido = false,
                Fecha = DateTime.Now,
                Origen = req.Origen ?? "SISTEMA"
            });
            await _context.SaveChangesAsync();
            return Ok(new { message = "Notificación de coordinador creada." });
        }
    }

    public class CrearNotificacionRequest
    {
        public int IdResidente { get; set; }
        public string Tipo { get; set; } = "";
        public string Mensaje { get; set; } = "";
        public string? Origen { get; set; }
    }

    public class CrearNotificacionCoordinadorRequest
    {
        public int IdCoordinador { get; set; }
        public string Tipo { get; set; } = "";
        public string Mensaje { get; set; } = "";
        public string? Origen { get; set; }
    }
}
