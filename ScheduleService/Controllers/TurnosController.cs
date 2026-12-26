using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ScheduleService.Data;
using ScheduleService.Models;
using System.Text.RegularExpressions;

namespace ScheduleService.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class TurnosController : ControllerBase
    {
        private readonly ScheduleDbContext _context;
        private readonly IHttpClientFactory _httpClientFactory;
        private readonly string _userServiceBaseUrl;
        private readonly ILogger<TurnosController> _logger;

        public TurnosController(ScheduleDbContext context, IHttpClientFactory httpClientFactory, IConfiguration configuration, ILogger<TurnosController> logger)
        {
            _context = context;
            _httpClientFactory = httpClientFactory;
            _userServiceBaseUrl = configuration["ServiceUrls:UserService"] ?? "http://localhost:5002";
            _logger = logger;
        }

        private HttpClient GetUserClient() => _httpClientFactory.CreateClient();

        
        [HttpGet]
        public async Task<IActionResult> GetTurnos(
            [FromQuery] int? mes, [FromQuery] int? anio,
            [FromQuery] int? idGrupo, [FromQuery] string? estado)
        {
            var query = _context.Turnos.Include(t => t.Asignaciones).AsQueryable();
            if (mes.HasValue && anio.HasValue)
                query = query.Where(t => t.Fecha.Month == mes.Value && t.Fecha.Year == anio.Value);
            if (idGrupo.HasValue)
                query = query.Where(t => t.IdGrupo == idGrupo.Value);
            if (!string.IsNullOrEmpty(estado))
                query = query.Where(t => t.Estado == estado);

            var turnos = await query.OrderByDescending(t => t.Fecha).ToListAsync();

            var client = GetUserClient();
            var residentesDict = new Dictionary<int, ResidenteInfo>();
            var serviciosDict = new Dictionary<int, string>();
            var gruposDict = new Dictionary<int, GrupoCompletoInfo>();

            try { var resp = await client.GetAsync($"{_userServiceBaseUrl}/api/residentes"); if (resp.IsSuccessStatusCode) { var list = await resp.Content.ReadFromJsonAsync<List<ResidenteInfo>>(); if (list != null) foreach (var r in list) residentesDict[r.IdResidente] = r; } } catch (Exception ex) { _logger.LogWarning(ex, "Error al obtener residentes de UserService"); }
            try { var resp = await client.GetAsync($"{_userServiceBaseUrl}/api/servicios"); if (resp.IsSuccessStatusCode) { var list = await resp.Content.ReadFromJsonAsync<List<ServicioInfo>>(); if (list != null) foreach (var s in list) serviciosDict[s.IdServicio] = s.Nombre; } } catch (Exception ex) { _logger.LogWarning(ex, "Error al obtener servicios de UserService"); }
            try { var resp = await client.GetAsync($"{_userServiceBaseUrl}/api/grupos/ligeros"); if (resp.IsSuccessStatusCode) { var list = await resp.Content.ReadFromJsonAsync<List<GrupoCompletoInfo>>(); if (list != null) foreach (var g in list) gruposDict[g.IdGrupo] = g; } } catch (Exception ex) { _logger.LogWarning(ex, "Error al obtener grupos de UserService"); }

            var result = new List<object>();
            foreach (var t in turnos)
            {
                var gInfo = gruposDict.GetValueOrDefault(t.IdGrupo, new GrupoCompletoInfo { IdGrupo = t.IdGrupo, Nombre = $"Grupo {t.IdGrupo}" });
                var asignaciones = new List<object>();
                var jefeIds = new HashSet<int>();
                if (gInfo?.GrupoResidentes != null)
                    foreach (var gr in gInfo.GrupoResidentes.Where(gr => gr.EsJefe))
                        jefeIds.Add(gr.IdResidente);
                if (t.Asignaciones != null)
                    foreach (var a in t.Asignaciones)
                    {
                        var rInfo = residentesDict.GetValueOrDefault(a.IdResidente);
                        asignaciones.Add(new
                        {
                            a.IdResidente,
                            a.IdServicio,
                            Residente = new { nombre = rInfo?.Nombre ?? $"ID {a.IdResidente}", apellido = rInfo?.Apellido ?? "", nivelResidencia = rInfo?.NivelResidencia ?? 1, esJefe = jefeIds.Contains(a.IdResidente), genero = rInfo?.Genero },
                            Servicio = new { nombre = a.IdServicio.HasValue ? serviciosDict.GetValueOrDefault(a.IdServicio.Value, $"Servicio {a.IdServicio}") : "Sin asignar" }
                        });
                    }

                result.Add(new
                {
                    t.IdTurno,
                    t.Fecha,
                    t.HoraInicio,
                    t.HoraFin,
                    t.Tipo,
                    t.GeneradoAutomatico,
                    t.Estado,
                    t.IdGrupo,
                    Grupo = new { nombre = gInfo!.Nombre, idCiclo = gInfo.IdCiclo },
                    Asignaciones = asignaciones
                });
            }
            return Ok(result);
        }

       
        [HttpGet("residente/{idResidente}")]
        public async Task<IActionResult> GetTurnosPorResidente(int idResidente)
        {
            var gruposDict = new Dictionary<int, GrupoCompletoInfo>();
            try
            {
                var resp = await GetUserClient().GetAsync($"{_userServiceBaseUrl}/api/grupos/ligeros");
                if (resp.IsSuccessStatusCode)
                {
                    var grupos = await resp.Content.ReadFromJsonAsync<List<GrupoCompletoInfo>>();
                    if (grupos != null) foreach (var g in grupos) gruposDict[g.IdGrupo] = g;
                }
            }
            catch (Exception ex) { _logger.LogWarning(ex, "Error al obtener grupo del residente {IdResidente}", idResidente); }

            var turnos = await _context.Turnos
                .Include(t => t.Asignaciones)
                .Where(t => t.Asignaciones != null && t.Asignaciones.Any(a => a.IdResidente == idResidente))
                .OrderByDescending(t => t.Fecha)
                .ToListAsync();

            var infoServicios = new Dictionary<int, string>();
            try { var r = await GetUserClient().GetAsync($"{_userServiceBaseUrl}/api/servicios"); if (r.IsSuccessStatusCode) { var list = await r.Content.ReadFromJsonAsync<List<ServicioInfo>>(); if (list != null) foreach (var s in list) infoServicios[s.IdServicio] = s.Nombre; } } catch (Exception ex) { _logger.LogWarning(ex, "Error al obtener servicios para residente"); }

            return Ok(turnos.Select(t => new
            {
                t.IdTurno,
                t.Fecha,
                t.HoraInicio,
                t.HoraFin,
                t.Tipo,
                t.Estado,
                Grupo = new { nombre = gruposDict.GetValueOrDefault(t.IdGrupo)?.Nombre ?? $"Grupo {t.IdGrupo}", idCiclo = gruposDict.GetValueOrDefault(t.IdGrupo)?.IdCiclo },
                Servicio = t.Asignaciones?.FirstOrDefault(a => a.IdResidente == idResidente)?.IdServicio is int idSvc && infoServicios.GetValueOrDefault(idSvc) is string nomSvc ? new { nombre = nomSvc } : null
            }));
        }

        
        [HttpGet("calendario/{anio}/{mes}")]
        public async Task<IActionResult> GetCalendario(int anio, int mes)
        {
            var hoy = DateTime.Today;
            var pasados = await _context.Turnos
                .Where(t => t.Fecha.Date < hoy && t.Estado == "PROGRAMADO")
                .ToListAsync();
            foreach (var t in pasados) t.Estado = "FINALIZADO";
            var futuros = await _context.Turnos
                .Where(t => t.Fecha.Date >= hoy && t.Estado == "FINALIZADO")
                .ToListAsync();
            foreach (var t in futuros) t.Estado = "PROGRAMADO";
            if (pasados.Any() || futuros.Any()) await _context.SaveChangesAsync();

            var turnos = await _context.Turnos
                .Where(t => t.Fecha.Year == anio && t.Fecha.Month == mes)
                .Include(t => t.Asignaciones)
                .OrderBy(t => t.Fecha)
                .ToListAsync();

            var client = GetUserClient();
            var infoGrupos = new Dictionary<int, GrupoCalendarioInfo>();
            var infoResidentes = new Dictionary<int, ResidenteCalendarioInfo>();

            try { var r = await client.GetAsync($"{_userServiceBaseUrl}/api/grupos/ligeros?anio={anio}&mes={mes}"); if (r.IsSuccessStatusCode) { var list = await r.Content.ReadFromJsonAsync<List<GrupoCalendarioInfo>>(); if (list != null) foreach (var g in list) infoGrupos[g.IdGrupo] = g; } } catch (Exception ex) { _logger.LogWarning(ex, "Error al obtener grupos para calendario"); }
            try { var r = await client.GetAsync($"{_userServiceBaseUrl}/api/residentes"); if (r.IsSuccessStatusCode) { var list = await r.Content.ReadFromJsonAsync<List<ResidenteCalendarioInfo>>(); if (list != null) foreach (var res in list) infoResidentes[res.IdResidente] = res; } } catch (Exception ex) { _logger.LogWarning(ex, "Error al obtener residentes para calendario"); }

            var infoServicios = new Dictionary<int, string>();
            try { var r = await client.GetAsync($"{_userServiceBaseUrl}/api/servicios"); if (r.IsSuccessStatusCode) { var list = await r.Content.ReadFromJsonAsync<List<ServicioInfo>>(); if (list != null) foreach (var s in list) infoServicios[s.IdServicio] = s.Nombre; } } catch (Exception ex) { _logger.LogWarning(ex, "Error al obtener servicios para calendario"); }

            var calendario = turnos.GroupBy(t => t.Fecha.Date).Select(g => new
            {
                Fecha = g.Key,
                Turnos = g.Select(t =>
                {
                    var gInfo = infoGrupos.GetValueOrDefault(t.IdGrupo);
                    var jefeIds = new HashSet<int>();
                    if (gInfo?.GrupoResidentes != null)
                        foreach (var gr in gInfo.GrupoResidentes.Where(gr => gr.EsJefe))
                            jefeIds.Add(gr.IdResidente);
                    var asigs = new List<object>();
                    if (t.Asignaciones != null)
                        foreach (var a in t.Asignaciones)
                        {
                            var ri = infoResidentes.GetValueOrDefault(a.IdResidente);
                            var svcNombre = a.IdServicio.HasValue ? infoServicios.GetValueOrDefault(a.IdServicio.Value) : null;
                            asigs.Add(new { a.IdResidente, a.IdServicio, Servicio = svcNombre != null ? new { nombre = svcNombre } : null, Residente = new { nombre = ri?.Nombre ?? $"ID {a.IdResidente}", apellido = ri?.Apellido ?? "", nivelResidencia = ri?.NivelResidencia ?? 1, esJefe = jefeIds.Contains(a.IdResidente) } });
                        }
                    return new { t.IdTurno, t.IdGrupo, Grupo = new { nombre = gInfo?.Nombre ?? $"Grupo {t.IdGrupo}", idCiclo = gInfo?.IdCiclo }, t.Tipo, t.Estado, t.HoraInicio, t.HoraFin, Asignaciones = asigs };
                }).ToList()
            }).ToList();

            return Ok(calendario);
        }

        
        [HttpGet("historial")]
        public async Task<IActionResult> GetHistorial([FromQuery] string? accion, [FromQuery] int? limite)
        {
            var query = _context.HistorialAdministrativo.AsQueryable();
            if (!string.IsNullOrEmpty(accion))
                query = query.Where(h => h.Accion == accion);
            var result = await query.OrderByDescending(h => h.Fecha).Take(limite ?? 500).ToListAsync();
            return Ok(result);
        }


        [HttpPost("historial")]
        public async Task<IActionResult> CrearHistorial([FromBody] CrearHistorialRequest req)
        {
            if (string.IsNullOrWhiteSpace(req.Accion) || string.IsNullOrWhiteSpace(req.Detalle))
                return BadRequest(new { message = "Accion y Detalle son requeridos." });

            var historial = new HistorialAdministrativo
            {
                IdCoordinador = req.IdCoordinador ?? 1,
                Accion = req.Accion,
                Detalle = req.Detalle,
                Fecha = DateTime.Now
            };
            _context.HistorialAdministrativo.Add(historial);
            await _context.SaveChangesAsync();
            return Ok(new { message = "Registrado.", idHistorial = historial.IdHistorial });
        }

        
        [HttpPost("generar-por-ciclo")]
        public async Task<IActionResult> GenerarTurnosPorCiclo([FromBody] GenerarPorCicloRequest req)
        {
            var client = GetUserClient();
            var cicloResponse = await client.GetAsync($"{_userServiceBaseUrl}/api/ciclos/{req.IdCiclo}");
            if (!cicloResponse.IsSuccessStatusCode) return BadRequest(new { message = "Ciclo no encontrado." });
            var ciclo = await cicloResponse.Content.ReadFromJsonAsync<CicloInfo>();
            if (ciclo == null) return BadRequest(new { message = "Ciclo no encontrado." });

            var fecha = ciclo.FechaInicio;
            var mesesGenerados = new List<int>();
            while (fecha <= ciclo.FechaFin)
            {
                var resultado = await GenerarTurnosMes(new GenerarTurnosMesRequest { Mes = fecha.Month, Anio = fecha.Year });
                if (resultado is OkObjectResult) mesesGenerados.Add(fecha.Month);
                fecha = fecha.AddMonths(1);
            }
            return Ok(new { message = $"Turnos generados para los meses: {string.Join(", ", mesesGenerados)}", mesesGenerados });
        }


        [HttpPost("generar-mes")]
        public async Task<IActionResult> GenerarTurnosMes([FromBody] GenerarTurnosMesRequest req)
        {
            var client = GetUserClient();

            var gruposResponse = await client.GetAsync(
                $"http://localhost:5002/api/grupos?mes={req.Mes}&anio={req.Anio}");

            if (!gruposResponse.IsSuccessStatusCode)
                return BadRequest(new { message = $"No se pudieron obtener los grupos del mes {req.Mes}/{req.Anio}." });

            var grupos = await gruposResponse.Content.ReadFromJsonAsync<List<GrupoCompletoInfo>>();

            if (grupos == null || grupos.Count == 0)
                return BadRequest(new { message = $"No hay grupos registrados para {req.Mes}/{req.Anio}." });

            
            var residentesPorGrupo = new Dictionary<int, List<int>>();
            foreach (var grupo in grupos)
            {
                var residentesResponse = await client.GetAsync(
                    $"http://localhost:5002/api/grupos/{grupo.IdGrupo}/residentes-activos");

                if (residentesResponse.IsSuccessStatusCode)
                {
                    var residentes = await residentesResponse.Content.ReadFromJsonAsync<List<ResidenteActivoInfo>>();
                    if (residentes != null)
                    {
                        residentesPorGrupo[grupo.IdGrupo] = residentes
                            .Where(r => r.Activo)
                            .Select(r => r.IdResidente)
                            .ToList();
                        _logger.LogInformation("Grupo {IdGrupo}: {Count} residentes activos", grupo.IdGrupo, residentesPorGrupo[grupo.IdGrupo].Count);
                    }
                }
                else
                {
                    _logger.LogWarning("Error al obtener residentes del grupo {IdGrupo}: {StatusCode}", grupo.IdGrupo, residentesResponse.StatusCode);
                    residentesPorGrupo[grupo.IdGrupo] = new List<int>();
                }
            }

            var gruposPorNumero = new Dictionary<int, int>();
            foreach (var g in grupos)
            {
                var match = System.Text.RegularExpressions.Regex.Match(g.Nombre ?? "", @"Grupo\s+(\d+)");
                if (match.Success)
                {
                    var num = int.Parse(match.Groups[1].Value);
                    if (!gruposPorNumero.ContainsKey(num))
                        gruposPorNumero[num] = g.IdGrupo;
                }
            }

            var turnosCreados = new List<int>();
            var diasEnMes = DateTime.DaysInMonth(req.Anio, req.Mes);

            for (int dia = 1; dia <= diasEnMes; dia++)
            {
                var fecha = new DateTime(req.Anio, req.Mes, dia);
                var esFinSemana = fecha.DayOfWeek == DayOfWeek.Saturday || fecha.DayOfWeek == DayOfWeek.Sunday;
                var posicion = ((dia - 1) % 4) + 1;

                if (!gruposPorNumero.TryGetValue(posicion, out var idGrupo))
                    continue;

                var existe = await _context.Turnos
                    .AnyAsync(t => t.Fecha.Date == fecha.Date && t.IdGrupo == idGrupo);
                if (existe) continue;

                var turno = new Turno
                {
                    Fecha = fecha,
                    HoraInicio = esFinSemana ? "07:00" : "15:00",
                    HoraFin = "07:00",
                    Tipo = esFinSemana ? "FIN_DE_SEMANA" : "SEMANA",
                    GeneradoAutomatico = true,
                    Estado = fecha < DateTime.Today ? "FINALIZADO" : "PROGRAMADO",
                    IdGrupo = idGrupo
                };

                _context.Turnos.Add(turno);
                await _context.SaveChangesAsync();
                turnosCreados.Add(turno.IdTurno);

                
                if (residentesPorGrupo.TryGetValue(idGrupo, out var residentesIds) && residentesIds.Any())
                {
                    foreach (var idResidente in residentesIds)
                    {
                        var yaExiste = await _context.AsignacionesTurnoServicio
                            .AnyAsync(a => a.IdTurno == turno.IdTurno && a.IdResidente == idResidente);
                        if (!yaExiste)
                        {
                            _context.AsignacionesTurnoServicio.Add(new AsignacionTurnoServicio
                            {
                                IdTurno = turno.IdTurno,
                                IdResidente = idResidente,
                                IdServicio = null,
                                AsignadoPor = 1
                            });
                        }
                    }
                    _logger.LogInformation("Turno {IdTurno}: asignados {Count} residentes", turno.IdTurno, residentesIds.Count);
                }
                else
                {
                    _logger.LogInformation("Grupo {IdGrupo} aun no tiene residentes asignados", idGrupo);
                }
            }

            await _context.SaveChangesAsync();

            return Ok(new
            {
                message = $"Se generaron {turnosCreados.Count} turno(s) para {req.Mes}/{req.Anio}.",
                turnosCreados,
                gruposConResidentes = residentesPorGrupo.Count(g => g.Value.Any())
            });
        }


        [HttpPost("generar-grupo")]
        public async Task<IActionResult> GenerarTurnosGrupo([FromBody] GenerarTurnosGrupoRequest req)
        {
            if (req.Residentes == null || !req.Residentes.Any())
                return BadRequest(new { message = "El grupo no tiene residentes." });

            var client = GetUserClient();
            var grupoResponse = await client.GetAsync($"{_userServiceBaseUrl}/api/grupos/{req.IdGrupo}");
            if (!grupoResponse.IsSuccessStatusCode) return BadRequest(new { message = "No se pudo obtener información del grupo." });
            var grupo = await grupoResponse.Content.ReadFromJsonAsync<GrupoCompletoInfo>();
            if (grupo == null) return BadRequest(new { message = "Grupo no encontrado." });

            var matchGrupo = Regex.Match(grupo.Nombre ?? "", @"Grupo\s+(\d+)");
            if (!matchGrupo.Success) return BadRequest(new { message = "No se pudo identificar el número del grupo." });

            var numeroGrupo = int.Parse(matchGrupo.Groups[1].Value);
            var diasEnMes = DateTime.DaysInMonth(req.Anio, req.Mes);
            var turnosCreados = 0;

            for (int dia = 1; dia <= diasEnMes; dia++)
            {
                var fecha = new DateTime(req.Anio, req.Mes, dia);
                if (((dia - 1) % 4) + 1 != numeroGrupo) continue;

                var esFinSemana = fecha.DayOfWeek is DayOfWeek.Saturday or DayOfWeek.Sunday;
                var turnoExistente = await _context.Turnos.Include(t => t.Asignaciones)
                    .FirstOrDefaultAsync(t => t.Fecha.Date == fecha.Date && t.IdGrupo == req.IdGrupo);

                if (turnoExistente == null)
                {
                    turnoExistente = new Turno
                    {
                        Fecha = fecha,
                        HoraInicio = esFinSemana ? "07:00" : "15:00",
                        HoraFin = "07:00",
                        Tipo = esFinSemana ? "FIN_DE_SEMANA" : "SEMANA",
                        GeneradoAutomatico = true,
                        Estado = fecha < DateTime.Today ? "FINALIZADO" : "PROGRAMADO",
                        IdGrupo = req.IdGrupo
                    };
                    _context.Turnos.Add(turnoExistente);
                    await _context.SaveChangesAsync();
                    turnosCreados++;
                }

                var asignacionesExistentes = await _context.AsignacionesTurnoServicio
                    .Where(a => a.IdTurno == turnoExistente.IdTurno).Select(a => a.IdResidente).ToListAsync();

                foreach (var idRes in req.Residentes)
                    if (!asignacionesExistentes.Contains(idRes))
                        _context.AsignacionesTurnoServicio.Add(new AsignacionTurnoServicio { IdTurno = turnoExistente.IdTurno, IdResidente = idRes, IdServicio = null, AsignadoPor = 1 });

                foreach (var idViejo in asignacionesExistentes.Where(id => !req.Residentes.Contains(id)))
                {
                    var asig = await _context.AsignacionesTurnoServicio.FirstOrDefaultAsync(a => a.IdTurno == turnoExistente.IdTurno && a.IdResidente == idViejo);
                    if (asig != null) _context.AsignacionesTurnoServicio.Remove(asig);
                }
                await _context.SaveChangesAsync();
            }
            return Ok(new { message = $"Turnos generados para grupo {req.IdGrupo}", turnosCreados });
        }

        
        [HttpDelete("{idTurno}/residente/{idResidente}")]
        public async Task<IActionResult> QuitarResidenteDeTurno(int idTurno, int idResidente, [FromQuery] string motivo = "")
        {
            var turno = await _context.Turnos.FindAsync(idTurno);
            if (turno == null) return NotFound(new { message = "Turno no encontrado." });
            if (turno.Estado == "FINALIZADO") return BadRequest(new { message = "No se puede modificar un turno finalizado." });

            var asignacion = await _context.AsignacionesTurnoServicio
                .FirstOrDefaultAsync(a => a.IdTurno == idTurno && a.IdResidente == idResidente);
            if (asignacion == null) return NotFound(new { message = "El residente no está asignado a este turno." });

            _context.AsignacionesTurnoServicio.Remove(asignacion);

            _context.HistorialAdministrativo.Add(new HistorialAdministrativo
            {
                IdCoordinador = 1,
                Accion = "QUITAR_RESIDENTE_TURNO",
                Detalle = $"Residente {idResidente} quitado del turno del {turno.Fecha:dd/MM/yyyy}. Motivo: {motivo}",
                Fecha = DateTime.Now
            });
            await _context.SaveChangesAsync();
            return Ok(new { message = "Residente quitado del turno exitosamente." });
        }


        [HttpPost("{idTurno}/residente/{idResidente}/mover")]
        public async Task<IActionResult> MoverResidenteATurno(int idTurno, int idResidente, [FromBody] MoverResidenteRequest req)
        {
            var turnoOrigen = await _context.Turnos.FindAsync(idTurno);
            if (turnoOrigen == null) return NotFound(new { message = "Turno origen no encontrado." });
            if (turnoOrigen.Estado == "FINALIZADO") return BadRequest(new { message = "No se puede modificar un turno finalizado." });

            var asignacionActual = await _context.AsignacionesTurnoServicio
                .FirstOrDefaultAsync(a => a.IdTurno == idTurno && a.IdResidente == idResidente);
            if (asignacionActual == null) return NotFound(new { message = "El residente no está en este turno." });

            var turnoDestino = await _context.Turnos
                .FirstOrDefaultAsync(t => t.Fecha.Date == req.NuevaFecha.Date && t.IdGrupo == turnoOrigen.IdGrupo);

            if (turnoDestino == null)
            {
                var esFinSemana = req.NuevaFecha.DayOfWeek is DayOfWeek.Saturday or DayOfWeek.Sunday;
                turnoDestino = new Turno
                {
                    Fecha = req.NuevaFecha.Date,
                    HoraInicio = esFinSemana ? "07:00" : "15:00",
                    HoraFin = "07:00",
                    Tipo = esFinSemana ? "FIN_DE_SEMANA" : "SEMANA",
                    GeneradoAutomatico = false,
                    Estado = "PROGRAMADO",
                    IdGrupo = turnoOrigen.IdGrupo
                };
                _context.Turnos.Add(turnoDestino);
                await _context.SaveChangesAsync();
            }

            if (await _context.AsignacionesTurnoServicio.AnyAsync(a => a.IdTurno == turnoDestino.IdTurno && a.IdResidente == idResidente))
                return BadRequest(new { message = "El residente ya tiene turno en esa fecha." });

            _context.AsignacionesTurnoServicio.Remove(asignacionActual);
            _context.AsignacionesTurnoServicio.Add(new AsignacionTurnoServicio
            {
                IdTurno = turnoDestino.IdTurno,
                IdResidente = idResidente,
                IdServicio = null,
                AsignadoPor = req.IdCoordinador ?? 1
            });

            _context.HistorialAdministrativo.Add(new HistorialAdministrativo
            {
                IdCoordinador = req.IdCoordinador ?? 1,
                Accion = "CAMBIO_FECHA_TURNO",
                Detalle = $"Residente {idResidente} movido del {turnoOrigen.Fecha:dd/MM/yyyy} al {req.NuevaFecha:dd/MM/yyyy}. Motivo: {req.Motivo}",
                Fecha = DateTime.Now
            });
            await _context.SaveChangesAsync();
            return Ok(new { message = "Residente movido exitosamente.", nuevoIdTurno = turnoDestino.IdTurno });
        }

        
        [HttpPut("{id}/cancelar")]
        public async Task<IActionResult> CancelarTurno(int id, [FromBody] CancelarTurnoRequest req)
        {
            var turno = await _context.Turnos.FindAsync(id);
            if (turno == null) return NotFound(new { message = "Turno no encontrado." });
            if (turno.Estado == "FINALIZADO") return BadRequest(new { message = "No se puede cancelar un turno ya finalizado." });
            turno.Estado = "CANCELADO";

            _context.HistorialAdministrativo.Add(new HistorialAdministrativo
            {
                IdCoordinador = req.IdCoordinador ?? 1,
                Accion = "CANCELACION_TURNO",
                Detalle = $"Turno del {turno.Fecha:dd/MM/yyyy} cancelado. Motivo: {req.Motivo}",
                Fecha = DateTime.Now
            });
            await _context.SaveChangesAsync();
            return Ok(new { message = "Turno cancelado exitosamente." });
        }

        
        [HttpPut("{id}")]
        public async Task<IActionResult> EditarTurno(int id, [FromBody] EditarTurnoRequest req)
        {
            var turno = await _context.Turnos.FindAsync(id);
            if (turno == null) return NotFound(new { message = "Turno no encontrado." });
            if (turno.Estado == "FINALIZADO") return BadRequest(new { message = "No se puede modificar un turno finalizado." });

            var fechaOriginal = turno.Fecha;
            turno.Fecha = req.Fecha.Date;
            if (req.Estado != null) turno.Estado = req.Estado;

            _context.HistorialAdministrativo.Add(new HistorialAdministrativo
            {
                IdCoordinador = req.IdCoordinador ?? 1,
                Accion = "CAMBIO_FECHA_TURNO",
                Detalle = $"Turno cambiado del {fechaOriginal:dd/MM/yyyy} al {req.Fecha:dd/MM/yyyy}. Motivo: {req.Motivo}",
                Fecha = DateTime.Now
            });
            await _context.SaveChangesAsync();
            return Ok(new { message = "Turno actualizado exitosamente." });
        }

        
        [HttpPut("{id}/estado")]
        public async Task<IActionResult> UpdateEstado(int id, [FromBody] UpdateEstadoRequest req)
        {
            var turno = await _context.Turnos.FindAsync(id);
            if (turno == null) return NotFound(new { message = "Turno no encontrado." });
            turno.Estado = req.Estado;
            await _context.SaveChangesAsync();
            return Ok(new { message = "Estado actualizado.", estado = turno.Estado });
        }

        
        [HttpPost("verificar-descanso")]
        public async Task<IActionResult> VerificarDescanso([FromBody] VerificarDescansoRequest req)
        {
            var ultimoTurno = await _context.Turnos
                .Where(t => t.Asignaciones != null && t.Asignaciones.Any(a => a.IdResidente == req.IdResidente))
                .OrderByDescending(t => t.Fecha).FirstOrDefaultAsync();
            if (ultimoTurno == null) return Ok(new { cumpleDescanso = true, diasDescanso = 999, message = "Sin turnos previos." });
            var dias = (req.FechaNuevoTurno.Date - ultimoTurno.Fecha.Date).Days;
            return Ok(new { cumpleDescanso = dias >= 3, diasDescanso = dias, ultimoTurno = ultimoTurno.Fecha, message = dias >= 3 ? "Cumple con el descanso mínimo." : $"Solo {dias} día(s) de descanso. Mínimo: 3." });
        }

        
        [HttpPost]
        public async Task<IActionResult> CreateTurno([FromBody] CreateTurnoRequest req)
        {
            var conflicto = await _context.Turnos.AnyAsync(t => t.Fecha.Date == req.Fecha.Date && t.IdGrupo != req.IdGrupo);
            if (conflicto) return BadRequest(new { message = "Ya hay un turno de otro grupo en esa fecha." });
            var turno = new Turno { Fecha = req.Fecha.Date, HoraInicio = req.HoraInicio, HoraFin = req.HoraFin, Tipo = req.Tipo, GeneradoAutomatico = req.GeneradoAutomatico, Estado = req.Estado ?? "PROGRAMADO", IdGrupo = req.IdGrupo };
            _context.Turnos.Add(turno);
            await _context.SaveChangesAsync();
            return Ok(new { message = "Turno creado exitosamente.", idTurno = turno.IdTurno });
        }

        
        public class ResidenteActivoInfo { public int IdResidente { get; set; } public bool Activo { get; set; } public bool EsJefe { get; set; } }
    }

   

    public class CancelarTurnoRequest { public string Motivo { get; set; } = string.Empty; public int? IdCoordinador { get; set; } }
    public class EditarTurnoRequest { public DateTime Fecha { get; set; } public string Motivo { get; set; } = string.Empty; public string? Estado { get; set; } public int? IdCoordinador { get; set; } }
    public class UpdateEstadoRequest { public string Estado { get; set; } = string.Empty; }
    public class VerificarDescansoRequest { public int IdResidente { get; set; } public DateTime FechaNuevoTurno { get; set; } }
    public class CreateTurnoRequest { public DateTime Fecha { get; set; } public string HoraInicio { get; set; } = string.Empty; public string HoraFin { get; set; } = string.Empty; public string Tipo { get; set; } = string.Empty; public bool GeneradoAutomatico { get; set; } = false; public string? Estado { get; set; } public int IdGrupo { get; set; } public int? IdCoordinador { get; set; } }
    public class GenerarTurnosMesRequest { public int Mes { get; set; } public int Anio { get; set; } public Dictionary<int, List<int>>? ResidentesPorGrupo { get; set; } }
    public class GenerarTurnosGrupoRequest { public int Mes { get; set; } public int Anio { get; set; } public int IdGrupo { get; set; } public List<int> Residentes { get; set; } = new(); }
    public class GenerarPorCicloRequest { public int IdCiclo { get; set; } }
    public class MoverResidenteRequest { public DateTime NuevaFecha { get; set; } public string Motivo { get; set; } = string.Empty; public int? IdCoordinador { get; set; } }
    public class CrearHistorialRequest { public string Accion { get; set; } = string.Empty; public string Detalle { get; set; } = string.Empty; public int? IdCoordinador { get; set; } }
    public class GrupoCompletoInfo { public int IdGrupo { get; set; } public string Nombre { get; set; } = string.Empty; public int? IdCiclo { get; set; } public List<GrupoResidenteInfo>? GrupoResidentes { get; set; } }
    public class GrupoResidenteInfo { public int IdResidente { get; set; } public bool EsJefe { get; set; } }
    public class GrupoLigeroInfo { public int IdGrupo { get; set; } public int? IdCiclo { get; set; } }
    public class GrupoCalendarioInfo { public int IdGrupo { get; set; } public string Nombre { get; set; } = string.Empty; public int? IdCiclo { get; set; } public List<GrupoResidenteInfo>? GrupoResidentes { get; set; } }
    public class ResidenteInfo { public int IdResidente { get; set; } public string Nombre { get; set; } = string.Empty; public string Apellido { get; set; } = string.Empty; public int NivelResidencia { get; set; } public bool EsJefeGrupo { get; set; } public string? Genero { get; set; } }
    public class ResidenteCalendarioInfo { public int IdResidente { get; set; } public string Nombre { get; set; } = string.Empty; public string Apellido { get; set; } = string.Empty; public int NivelResidencia { get; set; } }
    public class ServicioInfo { public int IdServicio { get; set; } public string Nombre { get; set; } = string.Empty; }
    public class CicloInfo { public int IdCiclo { get; set; } public DateTime FechaInicio { get; set; } public DateTime FechaFin { get; set; } }
}