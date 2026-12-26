using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ScheduleService.Data;
using ScheduleService.Models;
using ScheduleService.Services;

namespace ScheduleService.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class HistorialController : ControllerBase
    {
        private readonly ScheduleDbContext _context;
        private readonly UserServiceClient _user;

        public HistorialController(ScheduleDbContext context, UserServiceClient user)
        {
            _context = context;
            _user = user;
        }

        [HttpGet]
        public async Task<IActionResult> GetHistorial(
            [FromQuery] DateTime? desde,
            [FromQuery] DateTime? hasta)
        {
            var q = _context.HistorialAdministrativo.AsQueryable();
            if (desde.HasValue) q = q.Where(h => h.Fecha >= desde.Value);
            if (hasta.HasValue) q = q.Where(h => h.Fecha <= hasta.Value.AddDays(1));
            return Ok(await q.OrderByDescending(h => h.Fecha).ToListAsync());
        }

        [HttpGet("asignaciones")]
        public async Task<IActionResult> GetHistorialAsignaciones(
            [FromQuery] int? mes, [FromQuery] int? anio,
            [FromQuery] int? idCiclo, [FromQuery] int? idGrupo,
            [FromQuery] int? idResidente, [FromQuery] string? nombreGrupo)
        {
            var q = _context.HistorialAsignaciones.AsQueryable();
            if (mes.HasValue && anio.HasValue)
                q = q.Where(h => h.FechaTurno.Month == mes && h.FechaTurno.Year == anio);
            if (idCiclo.HasValue) q = q.Where(h => h.IdCiclo == idCiclo);
            if (idGrupo.HasValue) q = q.Where(h => h.IdGrupo == idGrupo);
            if (idResidente.HasValue) q = q.Where(h => h.IdResidente == idResidente);
            if (!string.IsNullOrEmpty(nombreGrupo)) q = q.Where(h => h.NombreGrupo == nombreGrupo);

            var datos = await q.OrderByDescending(h => h.FechaTurno).ToListAsync();

            var agrupado = datos
                .GroupBy(h => new { h.IdGrupo, h.NombreGrupo, h.FechaTurno, h.HoraInicio, h.HoraFin, h.Tipo, h.IdCiclo })
                .Select(g => new
                {
                    g.Key.IdGrupo,
                    g.Key.NombreGrupo,
                    g.Key.FechaTurno,
                    g.Key.HoraInicio,
                    g.Key.HoraFin,
                    g.Key.Tipo,
                    g.Key.IdCiclo,
                    Residentes = g.Select(h => new
                    {
                        h.IdResidente,
                        h.NombreResidente,
                        h.NivelResidencia,
                        h.EsJefe,
                        h.IdServicio,
                        h.NombreServicio
                    }).ToList()
                })
                .OrderByDescending(g => g.FechaTurno)
                .ToList();

            return Ok(agrupado);
        }

        [HttpPost("archivar")]
        public async Task<IActionResult> ArchivarMes([FromBody] ArchivarMesRequest req)
        {
            var grupos = await _user.GetGruposAsync(req.Mes, req.Anio);
            if (!grupos.Any())
                return NotFound(new { message = "No hay grupos para ese mes." });

            var idsGrupos = grupos.Select(g => g.IdGrupo).ToList();
            var turnos = await _context.Turnos
                .Where(t => idsGrupos.Contains(t.IdGrupo) && t.Estado == "FINALIZADO")
                .Include(t => t.Asignaciones)
                .ToListAsync();

            if (!turnos.Any())
                return Ok(new { message = "No hay turnos FINALIZADO para archivar." });

            using var tx = await _context.Database.BeginTransactionAsync();
            try
            {
                int archivados = 0;
                foreach (var turno in turnos)
                {
                    var grupo = grupos.First(g => g.IdGrupo == turno.IdGrupo);
                    var miembros = grupo.GrupoResidentes ?? new();

                    foreach (var asig in turno.Asignaciones ?? new List<AsignacionTurnoServicio>())
                    {
                        var yaCargado = await _context.HistorialAsignaciones
                            .AnyAsync(h => h.IdGrupo == turno.IdGrupo
                                       && h.IdResidente == asig.IdResidente
                                       && h.FechaTurno == turno.Fecha);
                        if (yaCargado) continue;

                        var gr = miembros.FirstOrDefault(m => m.IdResidente == asig.IdResidente);
                        var res = gr?.Residente;
                        var servicio = asig.IdServicio.HasValue ? await _user.GetServicioAsync(asig.IdServicio.Value) : null;

                        _context.HistorialAsignaciones.Add(new HistorialAsignacion
                        {
                            IdGrupo = turno.IdGrupo,
                            NombreGrupo = grupo.Nombre,
                            IdResidente = asig.IdResidente,
                            NombreResidente = res != null ? $"{res.Nombre} {res.Apellido}" : "Desconocido",
                            NivelResidencia = res?.NivelResidencia ?? 0,
                            EsJefe = gr?.EsJefe ?? false,
                            FechaTurno = turno.Fecha,
                            HoraInicio = turno.HoraInicio,
                            HoraFin = turno.HoraFin,
                            Tipo = turno.Tipo,
                            IdServicio = asig.IdServicio,
                            NombreServicio = servicio?.Nombre,
                            IdCiclo = grupo.IdCiclo ?? 1,
                            FechaInicioGrupo = grupo.FechaInicio,
                            FechaFinGrupo = grupo.FechaFin,
                            FechaArchivado = DateTime.Now,
                            IdCoordinador = req.IdCoordinador
                        });
                        archivados++;
                    }
                }
                await _context.SaveChangesAsync();
                await tx.CommitAsync();

                _context.HistorialAdministrativo.Add(new HistorialAdministrativo
                {
                    IdCoordinador = req.IdCoordinador,
                    Accion = $"Archivado de turnos — {req.Mes}/{req.Anio}",
                    Detalle = $"{archivados} registros archivados.",
                    Fecha = DateTime.Now
                });
                await _context.SaveChangesAsync();

                return Ok(new { message = $"{archivados} registros archivados.", archivados });
            }
            catch (Exception ex)
            {
                await tx.RollbackAsync();
                return StatusCode(500, new { message = "Error al archivar.", detalle = ex.Message });
            }
        }

        [HttpPost("admin")]
        public async Task<IActionResult> PostHistorial([FromBody] HistorialAdministrativo h)
        {
            h.Fecha = DateTime.Now;
            _context.HistorialAdministrativo.Add(h);
            await _context.SaveChangesAsync();
            return Ok(h);
        }
    }


    public class ArchivarMesRequest
    {
        public int Mes { get; set; }
        public int Anio { get; set; }
        public int IdCoordinador { get; set; }
    }
}