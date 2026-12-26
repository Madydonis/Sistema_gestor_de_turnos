using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using UserService.Data;
using UserService.Models;

namespace UserService.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class EstudioController : ControllerBase
    {
        private readonly UserDbContext _context;
        private readonly ILogger<EstudioController> _logger;

        public EstudioController(UserDbContext context, ILogger<EstudioController> logger)
        {
            _context = context;
            _logger = logger;
        }

        [HttpPost("guardar")]
        public async Task<IActionResult> GuardarPlan([FromBody] GuardarPlanRequest request)
        {
            var existentes = await _context.PlanEstudio
                .Where(p => p.IdResidente == request.IdResidente && p.IdExamen == request.IdExamen)
                .ToListAsync();
            _context.PlanEstudio.RemoveRange(existentes);

            if (request.Entries != null)
            {
                foreach (var entry in request.Entries)
                {
                    _context.PlanEstudio.Add(new PlanEstudio
                    {
                        IdResidente = request.IdResidente,
                        Fecha = entry.Fecha,
                        Horas = entry.Horas,
                        TipoEstudio = entry.TipoEstudio,
                        IdExamen = request.IdExamen,
                        Aprobado = true,
                        NotificacionActiva = request.NotificacionActiva
                    });
                }
            }

            await _context.SaveChangesAsync();
            return Ok(new { message = "Plan de estudio guardado." });
        }

        [HttpGet("plan/{idResidente}")]
        public async Task<IActionResult> GetPlan(int idResidente)
        {
            var plan = await _context.PlanEstudio
                .Where(p => p.IdResidente == idResidente && p.Aprobado)
                .OrderBy(p => p.Fecha)
                .ToListAsync();
            return Ok(plan);
        }

        [HttpPut("notificacion/{idResidente}")]
        public async Task<IActionResult> ToggleNotificacion(int idResidente, [FromBody] ToggleNotifRequest request)
        {
            var plan = await _context.PlanEstudio
                .Where(p => p.IdResidente == idResidente && p.Aprobado)
                .ToListAsync();
            foreach (var p in plan)
                p.NotificacionActiva = request.Activa;
            await _context.SaveChangesAsync();
            return Ok(new { notificacionActiva = request.Activa });
        }

        [HttpGet("notificacion/{idResidente}")]
        public async Task<IActionResult> GetNotificacion(int idResidente)
        {
            var activa = await _context.PlanEstudio
                .Where(p => p.IdResidente == idResidente && p.Aprobado)
                .Select(p => p.NotificacionActiva)
                .FirstOrDefaultAsync();
            return Ok(new { notificacionActiva = activa });
        }
    }

    public class GuardarPlanRequest
    {
        public int IdResidente { get; set; }
        public int? IdExamen { get; set; }
        public bool NotificacionActiva { get; set; }
        public List<PlanEntry>? Entries { get; set; }
    }

    public class PlanEntry
    {
        public DateTime Fecha { get; set; }
        public int Horas { get; set; }
        public int TipoEstudio { get; set; }
    }

    public class ToggleNotifRequest
    {
        public bool Activa { get; set; }
    }
}
