using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ScheduleService.Data;
using ScheduleService.Models;
using ScheduleService.Services;

namespace ScheduleService.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class AsignacionTurnoController : ControllerBase
    {
        private readonly ScheduleDbContext _context;
        private readonly UserServiceClient _user;
        private readonly ILogger<AsignacionTurnoController> _logger;

        public AsignacionTurnoController(ScheduleDbContext context, UserServiceClient user, ILogger<AsignacionTurnoController> logger)
        {
            _logger = logger;
            _context = context;
            _user = user;
        }

        [HttpGet("turno/{idTurno}")]
        public async Task<IActionResult> GetAsignaciones(int idTurno)
        {
            var asig = await _context.AsignacionesTurnoServicio
                .Where(a => a.IdTurno == idTurno)
                .ToListAsync();

            var idsResidentes = asig.Select(a => a.IdResidente).Distinct().ToList();
            var idsServicios = asig.Where(a => a.IdServicio.HasValue).Select(a => a.IdServicio!.Value).Distinct().ToList();

            var residentesTask = Task.WhenAll(idsResidentes.Select(id => _user.GetResidenteAsync(id)));
            var serviciosTask = Task.WhenAll(idsServicios.Select(id => _user.GetServicioAsync(id)));

            var residentes = (await residentesTask).Where(r => r != null).ToDictionary(r => r!.IdResidente);
            var serviciosDict = (await serviciosTask).Where(s => s != null).ToDictionary(s => s!.IdServicio);

            var result = asig.Select(a => new
            {
                a.IdTurno,
                a.IdResidente,
                a.IdServicio,
                a.AsignadoPor,
                Residente = residentes.GetValueOrDefault(a.IdResidente),
                Servicio = a.IdServicio.HasValue ? serviciosDict.GetValueOrDefault(a.IdServicio.Value) : null
            }).ToList();

            return Ok(result);
        }

        [HttpPost("asignar-servicio")]
        public async Task<IActionResult> AsignarServicio([FromBody] AsignarServicioRequest req)
        {
            var turno = await _context.Turnos.FindAsync(req.IdTurno);
            if (turno == null) return NotFound(new { message = "Turno no encontrado." });

            var residente = await _user.GetResidenteAsync(req.IdResidente);
            if (residente == null) return NotFound(new { message = "Residente no encontrado." });

            var servicio = await _user.GetServicioAsync(req.IdServicio);
            if (servicio == null) return NotFound(new { message = "Servicio no encontrado." });

            if (residente.NivelResidencia < servicio.NivelMinimo)
                return BadRequest(new
                {
                    message = $"R{residente.NivelResidencia} no puede ser asignado a '{servicio.Nombre}' " +
                              $"(requiere mínimo R{servicio.NivelMinimo})."
                });

            var esCoordinador = await _user.EsCoordinadorAsync(req.AsignadoPor);
            if (!esCoordinador)
            {
                var esJefe = await _user.EsJefeDelGrupoAsync(turno.IdGrupo, req.AsignadoPor);
                if (!esJefe) return Forbid();
            }

            var asig = await _context.AsignacionesTurnoServicio
                .FirstOrDefaultAsync(a => a.IdTurno == req.IdTurno && a.IdResidente == req.IdResidente);

            if (asig != null)
            {
                asig.IdServicio = req.IdServicio;
                asig.AsignadoPor = req.AsignadoPor;
                _context.Entry(asig).State = EntityState.Modified;
            }
            else
            {
                _context.AsignacionesTurnoServicio.Add(new AsignacionTurnoServicio
                {
                    IdTurno = req.IdTurno,
                    IdResidente = req.IdResidente,
                    IdServicio = req.IdServicio,
                    AsignadoPor = req.AsignadoPor
                });
            }

            await _context.SaveChangesAsync();

            return Ok(new { message = "Servicio asignado correctamente.", servicio = servicio.Nombre });
        }

        [HttpGet("residente/{idResidente}/actual")]
        public async Task<IActionResult> GetServicioActualResidente(int idResidente)
        {
            var ultimaAsig = await _context.AsignacionesTurnoServicio
                .Include(a => a.Turno)
                .Where(a => a.IdResidente == idResidente && a.IdServicio.HasValue)
                .OrderByDescending(a => a.Turno!.Fecha)
                .FirstOrDefaultAsync();

            if (ultimaAsig == null)
                return Ok(new { idServicio = (int?)null, nombre = "Sin asignar" });

            var svc = await _user.GetServicioAsync(ultimaAsig.IdServicio!.Value);
            return Ok(new
            {
                idServicio = ultimaAsig.IdServicio,
                nombre = svc?.Nombre ?? $"Servicio {ultimaAsig.IdServicio}",
                idTurno = ultimaAsig.IdTurno,
                fecha = ultimaAsig.Turno?.Fecha
            });
        }

        [HttpPost("asignar-servicios-grupo")]
        public async Task<IActionResult> AsignarServiciosGrupo([FromBody] AsignarServiciosGrupoRequest req)
        {
            var turno = await _context.Turnos.FindAsync(req.IdTurno);
            if (turno == null) return NotFound(new { message = "Turno no encontrado." });

            var esCoordinador = await _user.EsCoordinadorAsync(req.AsignadoPor);
            if (!esCoordinador)
            {
                var esJefe = await _user.EsJefeDelGrupoAsync(turno.IdGrupo, req.AsignadoPor);
                if (!esJefe) return Forbid();
            }

            var errores = new List<string>();
            foreach (var item in req.Asignaciones)
            {
                var res = await _user.GetResidenteAsync(item.IdResidente);
                var svc = await _user.GetServicioAsync(item.IdServicio);
                if (res == null || svc == null) continue;

                if (res.NivelResidencia < svc.NivelMinimo)
                {
                    errores.Add($"{res.Nombre}: no puede ir a {svc.Nombre} (nivel insuficiente).");
                    continue;
                }

                var asig = await _context.AsignacionesTurnoServicio
                    .FirstOrDefaultAsync(a => a.IdTurno == req.IdTurno && a.IdResidente == item.IdResidente);
                if (asig != null)
                {
                    asig.IdServicio = item.IdServicio;
                    asig.AsignadoPor = req.AsignadoPor;
                    _context.Entry(asig).State = EntityState.Modified;
                }
                else
                {
                    _context.AsignacionesTurnoServicio.Add(new AsignacionTurnoServicio
                    {
                        IdTurno = req.IdTurno,
                        IdResidente = item.IdResidente,
                        IdServicio = item.IdServicio,
                        AsignadoPor = req.AsignadoPor
                    });
                }

                }

                await _context.SaveChangesAsync();

            if (errores.Any())
                return Ok(new { message = "Servicios guardados con advertencias.", errores });
            return Ok(new { message = "Todos los servicios asignados correctamente." });
        }
    }

    public class AsignarServicioRequest
    {
        public int IdTurno { get; set; }
        public int IdResidente { get; set; }
        public int IdServicio { get; set; }
        public int AsignadoPor { get; set; }
    }

    public class AsignarServiciosGrupoRequest
    {
        public int IdTurno { get; set; }
        public int AsignadoPor { get; set; }
        public List<AsignacionItem> Asignaciones { get; set; } = new();
    }

    public class AsignacionItem
    {
        public int IdResidente { get; set; }
        public int IdServicio { get; set; }
    }
}