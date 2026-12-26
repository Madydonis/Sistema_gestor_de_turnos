using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ScheduleService.Data;
using ScheduleService.Models;
using ScheduleService.Services;

namespace ScheduleService.Controllers
{
    [ApiController]
    [Route("api/serviciosgrupo")]
    public class ServiciosGrupoController : ControllerBase
    {
        private readonly ScheduleDbContext _context;
        private readonly UserServiceClient _userService;
        private readonly ILogger<ServiciosGrupoController> _logger;

        private static readonly string[] Meses = { "", "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
                                                   "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre" };
    private static readonly string[] MesesCorto = { "", "ENE", "FEB", "MAR", "ABR", "MAY", "JUN",
                                                      "JUL", "AGO", "SEP", "OCT", "NOV", "DIC" };

    private static string EtiquetaCiclo(DateTime inicio, DateTime fin)
    {
        var m1 = MesesCorto[inicio.Month];
        var m2 = MesesCorto[fin.Month];
        return $"{m1}-{m2} {inicio.Year}";
    }

        public ServiciosGrupoController(ScheduleDbContext context, UserServiceClient userService, ILogger<ServiciosGrupoController> logger)
        {
            _context = context;
            _userService = userService;
            _logger = logger;
        }

        [HttpGet("grupos-r3/{idResidente}")]
        public async Task<IActionResult> GetGruposR3(int idResidente)
        {
            var grupos = await _userService.GetGruposPorResidenteAsync(idResidente);
            var gruposConCiclo = grupos.Where(g => g.IdCiclo.HasValue).ToList();

            if (!gruposConCiclo.Any())
                return Ok(new List<object>());

            var result = new List<object>();
            foreach (var gj in gruposConCiclo)
            {
                var grupoCompleto = await _userService.GetGrupoAsync(gj.IdGrupo);
                if (grupoCompleto?.GrupoResidentes == null) continue;

                var ciclo = await _userService.GetCicloAsync(gj.IdCiclo!.Value);

                var asignacionesExistentes = await _context.AsignacionesServicioResidente
                    .Where(a => a.IdGrupo == gj.IdGrupo && a.IdCiclo == gj.IdCiclo.Value)
                    .ToListAsync();

                var mes = grupoCompleto.FechaInicio.Month;
                var anio = grupoCompleto.FechaInicio.Year;

                var miembros = grupoCompleto.GrupoResidentes
                    .Where(gr => gr.Activo)
                    .Select(gr =>
                    {
                        var asig = asignacionesExistentes.FirstOrDefault(a => a.IdResidente == gr.IdResidente);
                        return new
                        {
                            gr.IdResidente,
                            gr.EsJefe,
                            Residente = gr.Residente,
                            ServicioAsignado = asig?.IdServicio,
                            IdAsignacion = asig?.IdAsignacion
                        };
                    }).ToList();

                var todosAsignados = miembros.Count == 0 || miembros.All(m => m.ServicioAsignado.HasValue);
                var usuarioEsJefe = grupoCompleto.GrupoResidentes.Any(gr => gr.IdResidente == idResidente && gr.EsJefe && gr.Activo);

                result.Add(new
                {
                    gj.IdGrupo,
                    grupoCompleto.Nombre,
                    grupoCompleto.FechaInicio,
                    grupoCompleto.FechaFin,
                    IdCiclo = gj.IdCiclo,
                    Mes = mes,
                    Anio = anio,
                    MesNombre = Meses[mes],
                    Miembros = miembros,
                    Ciclo = ciclo,
                    TieneAsignacion = todosAsignados,
                    ElEsJefe = usuarioEsJefe
                });
            }

            return Ok(result);
        }

        [HttpPost("asignar")]
        public async Task<IActionResult> AsignarServiciosGrupo([FromBody] AsignarServiciosCicloRequest req)
        {
            var gruposCiclo = await _userService.GetGruposAsync(idCiclo: req.IdCiclo);
            if (gruposCiclo == null || !gruposCiclo.Any())
                return NotFound(new { message = "No se encontraron grupos para este ciclo." });

            var esJefe = false;
            foreach (var g in gruposCiclo)
            {
                if (await _userService.EsJefeDelGrupoAsync(g.IdGrupo, req.AsignadoPor))
                {
                    esJefe = true;
                    break;
                }
            }
            var esCoord = await _userService.EsCoordinadorAsync(req.AsignadoPor);

            if (!esJefe && !esCoord)
                return Forbid();

            var ciclo = await _userService.GetCicloAsync(req.IdCiclo);
            var etiquetaCiclo = ciclo != null ? EtiquetaCiclo(ciclo.FechaInicio, ciclo.FechaFin) : $"Ciclo {req.IdCiclo}";

            var errors = new List<string>();

            var svcIds = req.Asignaciones.Select(a => a.IdServicio).ToList();
            var dupSvc = svcIds.GroupBy(id => id).Where(g => g.Count() > 1).Select(g => g.Key).ToList();
            if (dupSvc.Any())
            {
                foreach (var dup in dupSvc)
                {
                    var s = await _userService.GetServicioAsync(dup);
                    errors.Add($"El servicio '{s?.Nombre ?? $"ID {dup}"}' no puede asignarse a más de un residente en el mismo grupo.");
                }
                return BadRequest(new { message = "No se puede repetir servicios en el mismo grupo.", errors });
            }

            foreach (var item in req.Asignaciones)
            {
                var residente = await _userService.GetResidenteAsync(item.IdResidente);
                var servicio = await _userService.GetServicioAsync(item.IdServicio);

                if (residente == null) { errors.Add($"Residente {item.IdResidente} no encontrado."); continue; }
                if (servicio == null) { errors.Add($"Servicio {item.IdServicio} no encontrado."); continue; }

                if (residente.NivelResidencia < servicio.NivelMinimo)
                {
                    if (!(servicio.IdServicio == 4 && residente.IntensivoAprobado))
                    {
                        errors.Add($"{residente.Nombre} {residente.Apellido}: no puede asignarse a '{servicio.Nombre}' (requiere R{servicio.NivelMinimo}, es R{residente.NivelResidencia}).");
                        continue;
                    }
                }

                foreach (var g in gruposCiclo)
                {
                    var existente = await _context.AsignacionesServicioResidente
                        .FirstOrDefaultAsync(a => a.IdResidente == item.IdResidente
                                               && a.IdGrupo == g.IdGrupo
                                               && a.IdCiclo == req.IdCiclo);

                    if (existente != null)
                    {
                        existente.IdServicio = item.IdServicio;
                        existente.AsignadoPor = req.AsignadoPor;
                        existente.FechaAsignacion = DateTime.Now;
                        _context.Entry(existente).State = EntityState.Modified;
                    }
                    else
                    {
                        _context.AsignacionesServicioResidente.Add(new AsignacionServicioResidente
                        {
                            IdResidente = item.IdResidente,
                            IdGrupo = g.IdGrupo,
                            IdCiclo = req.IdCiclo,
                            IdServicio = item.IdServicio,
                            AsignadoPor = req.AsignadoPor,
                            FechaAsignacion = DateTime.Now
                        });
                    }

                    var turnosDelGrupo = await _context.Turnos
                        .Where(t => t.IdGrupo == g.IdGrupo)
                        .Include(t => t.Asignaciones)
                        .ToListAsync();

                    foreach (var turno in turnosDelGrupo)
                    {
                        if (turno.Asignaciones == null) continue;
                        var asignacionTurno = turno.Asignaciones
                            .FirstOrDefault(a => a.IdResidente == item.IdResidente);
                        if (asignacionTurno != null)
                        {
                            asignacionTurno.IdServicio = item.IdServicio;
                            _context.Entry(asignacionTurno).State = EntityState.Modified;
                        }
                    }
                }

                var notisViejas = await _context.Notificaciones
                    .Where(n => n.IdResidente == item.IdResidente && n.Tipo == "SERVICIO_CICLO" && !n.Leido)
                    .ToListAsync();
                _context.Notificaciones.RemoveRange(notisViejas);

                _context.Notificaciones.Add(new Notificacion
                {
                    IdResidente = item.IdResidente,
                    Tipo = "SERVICIO_CICLO",
                    Mensaje = $"Tu servicio para tus turnos de {etiquetaCiclo} es: {servicio.Nombre}.",
                    Leido = false,
                    Fecha = DateTime.Now,
                    Origen = "R3_JEFE"
                });
            }

            await _context.SaveChangesAsync();

            if (errors.Any())
                return Ok(new { message = "Servicios guardados con advertencias.", errors });

            var asignador = await _userService.GetResidenteAsync(req.AsignadoPor);
            var nombreAsignador = asignador != null ? $"{asignador.Nombre} {asignador.Apellido}" : $"ID {req.AsignadoPor}";

            var coordinadores = await _userService.GetCoordinadoresAsync();
            foreach (var coord in coordinadores)
            {
                _context.NotificacionesCoordinador.Add(new NotificacionCoordinador
                {
                    IdCoordinador = coord.IdCoordinador,
                    Tipo = "SERVICIOS_ASIGNADOS_GRUPO",
                    Mensaje = $"Se establecieron servicios para el ciclo {etiquetaCiclo} por {nombreAsignador}.",
                    Leido = false,
                    Fecha = DateTime.Now,
                    Origen = "R3_JEFE"
                });
            }
            await _context.SaveChangesAsync();

            return Ok(new { message = "Servicios asignados correctamente." });
        }

        [HttpGet("grupo/{idGrupo}/servicios")]
        public async Task<IActionResult> GetServiciosGrupo(int idGrupo)
        {
            var grupo = await _userService.GetGrupoAsync(idGrupo);
            if (grupo == null)
                return NotFound(new { message = "Grupo no encontrado." });

            var idCiclo = grupo.IdCiclo ?? 0;
            var asignaciones = await _context.AsignacionesServicioResidente
                .Where(a => a.IdGrupo == idGrupo && a.IdCiclo == idCiclo)
                .ToListAsync();

            var servicios = await _userService.GetServiciosAsync();
            var serviciosDict = servicios.ToDictionary(s => s.IdServicio);

            var result = asignaciones.Select(a => new
            {
                a.IdAsignacion,
                a.IdResidente,
                a.IdServicio,
                ServicioNombre = a.IdServicio > 0 && serviciosDict.ContainsKey(a.IdServicio)
                    ? serviciosDict[a.IdServicio].Nombre
                    : "Desconocido",
                a.FechaAsignacion
            }).ToList();

            return Ok(result);
        }

        [HttpGet("coordinador/{idCoordinador}/notificaciones")]
        public async Task<IActionResult> GetNotificacionesCoordinador(int idCoordinador)
        {
            var notis = await _context.NotificacionesCoordinador
                .Where(n => n.IdCoordinador == idCoordinador)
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

        [HttpPut("coordinador/notificacion/{id}/leida")]
        public async Task<IActionResult> MarcarNotificacionLeida(int id)
        {
            var noti = await _context.NotificacionesCoordinador.FindAsync(id);
            if (noti == null) return NotFound();
            noti.Leido = true;
            await _context.SaveChangesAsync();
            return Ok(new { message = "Marcada como leída." });
        }
    }

    public class AsignarServiciosCicloRequest
    {
        public int IdGrupo { get; set; }
        public int IdCiclo { get; set; }
        public int AsignadoPor { get; set; }
        public List<AsignacionServicioItem> Asignaciones { get; set; } = new();
    }

    public class AsignacionServicioItem
    {
        public int IdResidente { get; set; }
        public int IdServicio { get; set; }
    }
}
