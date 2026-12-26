using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using UserService.Data;
using UserService.Models;
using System.Net.Http.Json;
using System.Text.RegularExpressions;

namespace UserService.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class GruposController : ControllerBase
    {
        private readonly UserDbContext _context;
        private readonly IHttpClientFactory _httpClientFactory;
        private readonly ILogger<GruposController> _logger;
        private static readonly string[] Meses = { "", "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
                                                   "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre" };

        public GruposController(UserDbContext context, IHttpClientFactory httpClientFactory, ILogger<GruposController> logger)
        {
            _logger = logger;
            _context = context;
            _httpClientFactory = httpClientFactory;
        }

        
        [HttpGet]
        public async Task<IActionResult> GetGrupos(
            [FromQuery] int? mes,
            [FromQuery] int? anio,
            [FromQuery] int? idCiclo)
        {
            if (!mes.HasValue && !anio.HasValue && !idCiclo.HasValue)
                return BadRequest(new { message = "Se requiere al menos un filtro: mes+anio o idCiclo." });

            _context.Database.SetCommandTimeout(15);
            var query = _context.Grupos
                .AsNoTracking()
                .Include(g => g.GrupoResidentes!.Where(gr => gr.Activo))
                    .ThenInclude(gr => gr.Residente)
                .AsQueryable();

            if (mes.HasValue && anio.HasValue)
                query = query.Where(g =>
                    g.FechaInicio.Month == mes.Value &&
                    g.FechaInicio.Year == anio.Value);

            if (idCiclo.HasValue)
                query = query.Where(g => g.IdCiclo == idCiclo.Value);

            return Ok(await query.OrderBy(g => g.FechaInicio).ToListAsync());
        }

        
        [HttpGet("{id}")]
        public async Task<IActionResult> GetGrupo(int id)
        {
            _context.Database.SetCommandTimeout(30);
            var g = await _context.Grupos
                .AsNoTracking()
                .Include(g => g.GrupoResidentes!.Where(gr => gr.Activo))
                    .ThenInclude(gr => gr.Residente)
                .FirstOrDefaultAsync(g => g.IdGrupo == id);
            return g == null ? NotFound() : Ok(g);
        }

        
        [HttpGet("{id}/residentes")]
        public async Task<IActionResult> GetResidentesDelGrupo(int id)
        {
            var grupo = await _context.Grupos
                .Include(g => g.GrupoResidentes!)
                    .ThenInclude(gr => gr.Residente)
                .FirstOrDefaultAsync(g => g.IdGrupo == id);

            if (grupo == null) return NotFound();

            var residentes = (grupo.GrupoResidentes ?? Enumerable.Empty<GrupoResidente>())
                .Where(gr => gr.Activo)
                .Select(gr => new
                {
                    gr.IdResidente,
                    gr.Activo,
                    gr.EsJefe,
                    Residente = new
                    {
                        Nombre = gr.Residente!.Nombre,
                        Apellido = gr.Residente!.Apellido,
                        NivelResidencia = gr.Residente!.NivelResidencia
                    }
                })
                .ToList();

            return Ok(new { IdGrupo = id, Residentes = residentes });
        }


        [HttpGet("{id}/residentes-activos")]
        public async Task<IActionResult> GetResidentesActivos(int id)
        {
            var grupo = await _context.Grupos
                .Include(g => g.GrupoResidentes!)
                    .ThenInclude(gr => gr.Residente)
                .FirstOrDefaultAsync(g => g.IdGrupo == id);

            if (grupo == null)
                return NotFound();

            var residentes = (grupo.GrupoResidentes ?? Enumerable.Empty<GrupoResidente>())
                .Where(gr => gr.Activo)
                .Select(gr => new
                {
                    gr.IdResidente,
                    gr.Activo,
                    gr.EsJefe,
                    Nombre = gr.Residente!.Nombre,
                    Apellido = gr.Residente!.Apellido,
                    NivelResidencia = gr.Residente!.NivelResidencia
                })
                .ToList();

            return Ok(residentes);
        }


        [HttpGet("ligeros")]
        public async Task<IActionResult> GetGruposLigeros(
            [FromQuery] int? mes,
            [FromQuery] int? anio)
        {
            var query = _context.Grupos.AsQueryable();
            if (mes.HasValue && anio.HasValue)
                query = query.Where(g =>
                    g.FechaInicio.Month == mes.Value &&
                    g.FechaInicio.Year == anio.Value);

            var grupos = await query
                .Select(g => new {
                    g.IdGrupo,
                    g.Nombre,
                    g.FechaInicio,
                    g.FechaFin,
                    g.IdCiclo,
                    MiembrosActivos = g.GrupoResidentes!.Count(gr => gr.Activo),
                    GrupoResidentes = g.GrupoResidentes!.Where(gr => gr.Activo).Select(gr => new {
                        gr.IdResidente,
                        gr.EsJefe,
                        gr.Activo
                    }).ToList()
                })
                .OrderBy(g => g.FechaInicio)
                .ToListAsync();
            return Ok(grupos);
        }

        
        [HttpGet("por-residente/{idResidente}")]
        public async Task<IActionResult> GetGruposPorResidente(int idResidente, [FromQuery] int? idCiclo)
        {
            var query = _context.GrupoResidentes
                .Include(gr => gr.Grupo)
                .Where(gr => gr.IdResidente == idResidente && gr.Activo);

            if (idCiclo.HasValue)
                query = query.Where(gr => gr.Grupo!.IdCiclo == idCiclo.Value);

            var resultado = await query
                .Select(gr => new {
                    gr.IdGrupo,
                    Nombre = gr.Grupo!.Nombre,
                    IdCiclo = gr.Grupo!.IdCiclo,
                    gr.EsJefe
                })
                .ToListAsync();

            return Ok(resultado);
        }

        
        [HttpGet("ciclo-actual")]
        public async Task<IActionResult> GetCicloActual()
        {
            var hoy = DateTime.Today;
            var mesInicio = ((hoy.Month - 1) / 2) * 2 + 1;
            var inicio = new DateTime(hoy.Year, mesInicio, 1);
            var fin = inicio.AddMonths(2).AddDays(-1);
            var meses = new[] { "ENE", "FEB", "MAR", "ABR", "MAY", "JUN", "JUL", "AGO", "SEP", "OCT", "NOV", "DIC" };

            var ciclo = await _context.Ciclos
                .FirstOrDefaultAsync(c => c.FechaInicio <= inicio && c.FechaFin >= fin);

            return Ok(new
            {
                idCiclo = ciclo?.IdCiclo ?? 0,
                inicio,
                fin,
                etiqueta = $"{meses[mesInicio - 1]}-{meses[mesInicio]} {hoy.Year}",
                mesInicioNum = mesInicio,
                anio = hoy.Year
            });
        }

        
        [HttpPost("configurar-mes")]
        public async Task<IActionResult> ConfigurarMes([FromBody] ConfigurarMesRequest req)
        {
            var fechaInicio = new DateTime(req.Anio, req.Mes, 1);
            var fechaFin = fechaInicio.AddMonths(1).AddDays(-1);

            var yaExisten = await _context.Grupos
                .Where(g => g.FechaInicio.Month == req.Mes && g.FechaInicio.Year == req.Anio)
                .ToListAsync();

            if (yaExisten.Count >= 4)
                return Conflict(new { message = $"Ya existen grupos para {req.Mes}/{req.Anio}." });

            var ciclo = await _context.Ciclos
                .FirstOrDefaultAsync(c => c.FechaInicio <= fechaInicio && c.FechaFin >= fechaFin);

            using var tx = await _context.Database.BeginTransactionAsync();
            try
            {
                var creados = new List<object>();
                for (int n = 1; n <= 4; n++)
                {
                    var grupo = new Grupo
                    {
                        Nombre = $"Grupo {n} - {Meses[req.Mes]} {req.Anio}",
                        FechaInicio = fechaInicio,
                        FechaFin = fechaFin,
                        IdCiclo = ciclo?.IdCiclo
                    };
                    _context.Grupos.Add(grupo);
                    await _context.SaveChangesAsync();
                    creados.Add(new { grupo.IdGrupo, grupo.Nombre });
                }
                await tx.CommitAsync();
                return Ok(new { message = $"4 grupos creados para {req.Mes}/{req.Anio}.", grupos = creados });
            }
            catch (Exception ex)
            {
                await tx.RollbackAsync();
                return StatusCode(500, new { message = "Error al configurar mes.", detalle = ex.Message });
            }
        }

        
        [HttpPost("{idGrupo}/asignar-residentes")]
        public async Task<IActionResult> AsignarResidentes(int idGrupo, [FromBody] AsignarResidentesRequest req)
        {
            var grupo = await _context.Grupos.FindAsync(idGrupo);
            if (grupo == null) return NotFound(new { message = "Grupo no encontrado." });

            if (req.IdResidentes.Count > 5)
                return BadRequest(new { message = "Máximo 5 miembros por grupo." });

            var idCiclo = grupo.IdCiclo ?? 1;

            if (req.IdResidentes.Count == 0)
            {
                var activos = await _context.GrupoResidentes
                    .Where(gr => gr.IdGrupo == idGrupo && gr.IdCiclo == idCiclo && gr.Activo)
                    .ToListAsync();
                foreach (var gr in activos)
                {
                    gr.Activo = false;
                    gr.EsJefe = false;
                    _context.Entry(gr).State = EntityState.Modified;
                }
                await _context.SaveChangesAsync();
                return Ok(new { message = "Grupo vaciado correctamente." });
            }

            if (req.IdJefe != 0)
            {
                var jefe = await _context.Residentes.FindAsync(req.IdJefe);
                if (jefe == null || jefe.NivelResidencia != 3)
                    return BadRequest(new { message = "El jefe designado debe ser un residente R3." });
            }

            if (req.IdResidentes.Count >= 4 && req.IdJefe == 0)
            {
                return BadRequest(new { message = "Un grupo con 4 o más miembros debe tener un jefe designado (R3)." });
            }

            var todosLosRegistros = await _context.GrupoResidentes
                .Where(gr => gr.IdGrupo == idGrupo)
                .ToListAsync();

            var idsEnReceso = req.IdsEnReceso ?? new List<int>();

            using var tx = await _context.Database.BeginTransactionAsync();
            try
            {
                if (idsEnReceso.Any())
                {
                    var enReceso = await _context.GrupoResidentes
                        .Where(gr => gr.IdGrupo == idGrupo && gr.IdCiclo == idCiclo && idsEnReceso.Contains(gr.IdResidente))
                        .ToListAsync();
                    foreach (var gr in enReceso)
                    {
                        gr.Activo = false;
                        gr.EsJefe = false;
                        _context.Entry(gr).State = EntityState.Modified;
                    }
                    await _context.SaveChangesAsync();
                }

                var viejosJefesIds = todosLosRegistros.Where(r => r.EsJefe).Select(r => r.IdResidente).ToList();

                foreach (var reg in todosLosRegistros.Where(r => r.EsJefe))
                {
                    reg.EsJefe = false;
                    _context.Entry(reg).State = EntityState.Modified;
                }

                foreach (var registro in todosLosRegistros.Where(r => r.Activo && !req.IdResidentes.Contains(r.IdResidente)))
                {
                    registro.Activo = false;
                    _context.Entry(registro).State = EntityState.Modified;
                }

                foreach (var idRes in req.IdResidentes)
                {
                    var existente = todosLosRegistros.FirstOrDefault(r => r.IdResidente == idRes);
                    if (existente != null)
                    {
                        existente.Activo = true;
                        existente.EsJefe = (req.IdJefe != 0 && idRes == req.IdJefe);
                        existente.IdCiclo = idCiclo;
                        existente.ModoAsignacion = existente.ModoAsignacion ?? req.ModoAsignacion ?? "manual";
                        _context.Entry(existente).State = EntityState.Modified;
                    }
                    else
                    {
                        _context.GrupoResidentes.Add(new GrupoResidente
                        {
                            IdGrupo = idGrupo,
                            IdResidente = idRes,
                            IdCiclo = idCiclo,
                            EsJefe = (req.IdJefe != 0 && idRes == req.IdJefe),
                            Activo = true,
                            ModoAsignacion = req.ModoAsignacion ?? "manual"
                        });
                    }
                }

                await _context.SaveChangesAsync();

                await tx.CommitAsync();

                var authClient = _httpClientFactory.CreateClient();
                var authServiceUrl = "http://localhost:5001";

                foreach (var idViejoJefe in viejosJefesIds)
                {
                    if (idViejoJefe == req.IdJefe) continue;
                    var sigueSiendoJefe = await _context.GrupoResidentes
                        .AnyAsync(gr => gr.IdResidente == idViejoJefe && gr.EsJefe && gr.Activo);
                    if (!sigueSiendoJefe)
                    {
                        var residenteViejo = await _context.Residentes.FindAsync(idViejoJefe);
                        if (residenteViejo != null && residenteViejo.EsJefeGrupo)
                        {
                            residenteViejo.EsJefeGrupo = false;
                            await _context.SaveChangesAsync();
                        }
                        try
                        {
                            await authClient.PutAsJsonAsync($"{authServiceUrl}/api/auth/actualizar-jefe/{idViejoJefe}", new { esJefeGrupo = false });
                        }
                        catch (Exception ex)
                        {
                            _logger.LogError(ex, "Error al sincronizar EsJefeGrupo con AuthService para ex jefe {Id}", idViejoJefe);
                        }
                    }
                }

                if (req.IdJefe != 0)
                {
                    var nuevoJefeResidente = await _context.Residentes.FindAsync(req.IdJefe);
                    if (nuevoJefeResidente != null && !nuevoJefeResidente.EsJefeGrupo)
                    {
                        nuevoJefeResidente.EsJefeGrupo = true;
                        await _context.SaveChangesAsync();
                    }
                    try
                    {
                        await authClient.PutAsJsonAsync($"{authServiceUrl}/api/auth/actualizar-jefe/{req.IdJefe}", new { esJefeGrupo = true });
                    }
                    catch (Exception ex)
                    {
                        _logger.LogError(ex, "Error al sincronizar EsJefeGrupo con AuthService para nuevo jefe {Id}", req.IdJefe);
                    }
                }

                var miembrosActivosFinal = await _context.GrupoResidentes
                    .Where(gr => gr.IdGrupo == idGrupo && gr.Activo)
                    .Select(gr => gr.IdResidente)
                    .ToListAsync();

                if (miembrosActivosFinal.Count > 0)
                {
                    var cicloCompleto = await _context.Ciclos.FindAsync(idCiclo);
                    if (cicloCompleto != null)
                    {
                        var client = _httpClientFactory.CreateClient();
                        var scheduleServiceUrl = "http://localhost:5003";

                        var requestPayload = new
                        {
                            Mes = grupo.FechaInicio.Month,
                            Anio = grupo.FechaInicio.Year,
                            IdGrupo = idGrupo,
                            Residentes = miembrosActivosFinal
                        };

                        try
                        {
                            var response = await client.PostAsJsonAsync(
                                $"{scheduleServiceUrl}/api/turnos/generar-grupo", requestPayload);

                            if (response.IsSuccessStatusCode)
                                _logger.LogInformation("Turnos generados para grupo {IdGrupo}", idGrupo);
                            else
                            {
                                var error = await response.Content.ReadAsStringAsync();
                                _logger.LogError("Error al generar turnos para grupo {IdGrupo}: {StatusCode} - {Error}", idGrupo, response.StatusCode, error);
                            }
                        }
                        catch (Exception ex)
                        {
                            _logger.LogError(ex, "Excepción al generar turnos para grupo {IdGrupo}", idGrupo);
                        }
                    }
                }

                return Ok(new
                {
                    message = "Residentes asignados correctamente.",
                    idGrupo,
                    residentesAsignados = req.IdResidentes.Count,
                    jefe = req.IdJefe
                });
            }
            catch (Exception ex)
            {
                await tx.RollbackAsync();
                return StatusCode(500, new { message = "Error al asignar residentes.", detalle = ex.Message });
            }
        }

        
        [HttpGet("propuesta-inteligente/{idGrupo}")]
        public async Task<IActionResult> GetPropuestaInteligente(int idGrupo)
        {
            var grupo = await _context.Grupos.FindAsync(idGrupo);
            if (grupo == null) return NotFound(new { message = "Grupo no encontrado." });

            var idCiclo = grupo.IdCiclo ?? 1;
            var fechaInicioGrupo = grupo.FechaInicio;

            var idsAsignados = await _context.GrupoResidentes
                .Where(gr => gr.IdCiclo == idCiclo && gr.Activo && gr.IdGrupo != idGrupo)
                .Select(gr => gr.IdResidente)
                .Distinct()
                .ToListAsync();

            var miembrosActuales = await _context.GrupoResidentes
                .Where(gr => gr.IdGrupo == idGrupo && gr.Activo)
                .ToListAsync();

            var idsMiembrosActuales = miembrosActuales.Select(m => m.IdResidente).ToList();

            var numGrupo = int.Parse((grupo.Nombre ?? "1").Split(' ').ElementAtOrDefault(1) ?? "1");
            var cicloAnterior = await _context.Ciclos.FirstOrDefaultAsync(c => c.IdCiclo == idCiclo - 1);

            var idsMismoGrupoAnterior = new HashSet<int>();
            if (cicloAnterior != null)
            {
                var gruposCicloAnterior = await _context.Grupos
                    .Where(g => g.IdCiclo == cicloAnterior.IdCiclo && g.Nombre.Contains(numGrupo.ToString()))
                    .Select(g => g.IdGrupo)
                    .ToListAsync();

                idsMismoGrupoAnterior = (await _context.GrupoResidentes
                    .Where(gr => gruposCicloAnterior.Contains(gr.IdGrupo) && gr.Activo)
                    .Select(gr => gr.IdResidente)
                    .Distinct()
                    .ToListAsync())
                    .ToHashSet();
            }

            var disponibles = await _context.Residentes
                .Where(r => r.Estado == "ACTIVO" && !idsAsignados.Contains(r.IdResidente))
                .ToListAsync();

            var diasDescanso = new Dictionary<int, int>();
            foreach (var r in disponibles)
            {
                diasDescanso[r.IdResidente] = r.UltimoTurno.HasValue
                    ? (fechaInicioGrupo - r.UltimoTurno.Value).Days
                    : 999;
            }

            var vecesJefe = await _context.GrupoResidentes
                .Where(gr => gr.EsJefe)
                .GroupBy(gr => gr.IdResidente)
                .Select(g => new { IdResidente = g.Key, Veces = g.Count() })
                .ToDictionaryAsync(x => x.IdResidente, x => x.Veces);

            var puntuados = disponibles.Select(r =>
            {
                int p = 0;
                if (r.NivelResidencia == 3) p += vecesJefe.GetValueOrDefault(r.IdResidente, 0) * 2;
                if (idsMismoGrupoAnterior.Contains(r.IdResidente)) p += 5;
                var d = diasDescanso.GetValueOrDefault(r.IdResidente, 999);
                if (d < 3) p += 100;
                else if (d < 5) p += 20;
                return new { Residente = r, Puntuacion = p, Dias = d };
            }).ToList();

            var propuesta = new List<object>();
            var usados = new HashSet<int>(idsMiembrosActuales);

            var jefe = puntuados
                .Where(x => x.Residente.NivelResidencia == 3 && !usados.Contains(x.Residente.IdResidente) && x.Dias >= 3)
                .OrderBy(x => x.Puntuacion).ThenBy(_ => Guid.NewGuid())
                .FirstOrDefault();
            if (jefe != null) { propuesta.Add(new { jefe.Residente.IdResidente, jefe.Residente.Nombre, jefe.Residente.Apellido, jefe.Residente.NivelResidencia, EsJefe = true, DiasDescanso = jefe.Dias }); usados.Add(jefe.Residente.IdResidente); }

            var r2 = puntuados
                .Where(x => x.Residente.NivelResidencia == 2 && !usados.Contains(x.Residente.IdResidente) && x.Dias >= 3)
                .OrderBy(x => x.Puntuacion).ThenBy(_ => Guid.NewGuid())
                .FirstOrDefault();
            if (r2 != null) { propuesta.Add(new { r2.Residente.IdResidente, r2.Residente.Nombre, r2.Residente.Apellido, r2.Residente.NivelResidencia, EsJefe = false, DiasDescanso = r2.Dias }); usados.Add(r2.Residente.IdResidente); }

            var r1 = puntuados
                .Where(x => x.Residente.NivelResidencia == 1 && !usados.Contains(x.Residente.IdResidente) && x.Dias >= 3)
                .OrderBy(x => x.Puntuacion).ThenBy(_ => Guid.NewGuid())
                .FirstOrDefault();
            if (r1 != null) { propuesta.Add(new { r1.Residente.IdResidente, r1.Residente.Nombre, r1.Residente.Apellido, r1.Residente.NivelResidencia, EsJefe = false, DiasDescanso = r1.Dias }); usados.Add(r1.Residente.IdResidente); }

            if (propuesta.Count < 4)
            {
                var cuarto = puntuados
                    .Where(x => !usados.Contains(x.Residente.IdResidente) && x.Dias >= 3)
                    .OrderBy(x => x.Puntuacion).ThenBy(_ => Guid.NewGuid())
                    .FirstOrDefault();
                if (cuarto != null)
                    propuesta.Add(new { cuarto.Residente.IdResidente, cuarto.Residente.Nombre, cuarto.Residente.Apellido, cuarto.Residente.NivelResidencia, EsJefe = false, DiasDescanso = cuarto.Dias });
            }

            return Ok(new { idGrupo, nombreGrupo = grupo.Nombre, miembrosActuales = idsMiembrosActuales.Count, propuesta, totalPropuestos = propuesta.Count });
        }

        
        [HttpGet("propuesta-distribucion")]
        public async Task<IActionResult> GetPropuestaDistribucion([FromQuery] int mes, [FromQuery] int anio)
        {
            var fechaInicioCiclo = new DateTime(anio, mes, 1);
            var residentes = await _context.Residentes.Where(r => r.Estado == "ACTIVO").ToListAsync();
            var cicloActual = await _context.Ciclos.FirstOrDefaultAsync(c => c.FechaInicio <= fechaInicioCiclo && c.FechaFin >= fechaInicioCiclo);
            var idCicloActual = cicloActual?.IdCiclo ?? 1;

            bool esTransicionCiclo = cicloActual != null && fechaInicioCiclo == cicloActual.FechaInicio;
            int minDescanso = esTransicionCiclo ? 3 : 4;

            var idsYaAsignados = await _context.GrupoResidentes
                .Where(gr => gr.IdCiclo == idCicloActual && gr.Activo)
                .Select(gr => gr.IdResidente).Distinct().ToListAsync();

            var disponibles = residentes.Where(r => !idsYaAsignados.Contains(r.IdResidente)).ToList();

            var httpClient = _httpClientFactory.CreateClient();
            var ultimoTurnoDict = new Dictionary<int, DateTime?>();
            foreach (var r in disponibles)
            {
                try
                {
                    var resp = await httpClient.GetAsync($"http://localhost:5003/api/turnos/residente/{r.IdResidente}");
                    if (resp.IsSuccessStatusCode)
                    {
                        var turnos = await resp.Content.ReadFromJsonAsync<List<TurnoResumenDto>>();
                        ultimoTurnoDict[r.IdResidente] = turnos?.OrderByDescending(t => t.Fecha).FirstOrDefault()?.Fecha;
                    }
                    else
                        ultimoTurnoDict[r.IdResidente] = null;
                }
                catch { ultimoTurnoDict[r.IdResidente] = null; }
            }

            var gruposPendientes = await _context.Grupos
                .Where(g => g.IdCiclo == idCicloActual && g.FechaInicio.Month == mes)
                .Select(g => new { g.IdGrupo, g.Nombre, g.FechaInicio, MiembrosActivos = _context.GrupoResidentes.Count(gr => gr.IdGrupo == g.IdGrupo && gr.Activo) })
                .Where(g => g.MiembrosActivos < 4)
                .OrderBy(g => g.Nombre)
                .ToListAsync();

            int numGrupos = gruposPendientes.Count;
            if (numGrupos == 0) return Ok(new { mes, anio, propuesta = new List<object>() });

            int totalResidentes = disponibles.Count;
            int tamanoBase = totalResidentes / numGrupos;
            int resto = totalResidentes % numGrupos;
            int[] tamanos = new int[numGrupos];
            for (int i = 0; i < numGrupos; i++)
            {
                tamanos[i] = tamanoBase + (i < resto ? 1 : 0);
                if (tamanos[i] > 5) tamanos[i] = 5;
                if (tamanos[i] < 1) tamanos[i] = 1;
            }

            int desplazamiento = idCicloActual % numGrupos;
            int[] indicesRotados = Enumerable.Range(0, numGrupos).Select(idx => (idx + desplazamiento) % numGrupos).ToArray();
            var gruposConTamano = gruposPendientes.Select((g, idx) => new { Grupo = g, TamanoObjetivo = tamanos[indicesRotados[idx]] }).OrderBy(x => NumeroGrupo(x.Grupo.Nombre)).ToList();

            int NumeroGrupo(string nombre) { var m = Regex.Match(nombre, @"Grupo\s+(\d+)"); return m.Success ? int.Parse(m.Groups[1].Value) : 1; }
            bool PuedeIr(int id, DateTime fecha) { var u = ultimoTurnoDict.GetValueOrDefault(id); return u == null || (fecha.Date - u.Value.Date).Days >= minDescanso; }
            int DiasDescanso(int id, DateTime fecha) { var u = ultimoTurnoDict.GetValueOrDefault(id); return u == null ? 999 : (fecha.Date - u.Value.Date).Days; }
            object CrearMiembro(Residente r, bool esJefe, DateTime fecha, Dictionary<int, int>? vj = null) => new { r.IdResidente, r.Nombre, r.Apellido, r.NivelResidencia, EsJefe = esJefe, DiasDescanso = DiasDescanso(r.IdResidente, fecha), VecesJefe = esJefe && vj != null ? vj.GetValueOrDefault(r.IdResidente, 0) : 0 };

            var vecesJefe = await _context.GrupoResidentes.Where(gr => gr.EsJefe).GroupBy(gr => gr.IdResidente).Select(g => new { IdResidente = g.Key, Veces = g.Count() }).ToDictionaryAsync(x => x.IdResidente, x => x.Veces);
            var histGrupos = await _context.GrupoResidentes.GroupBy(gr => new { gr.IdGrupo, gr.IdCiclo }).ToListAsync();
            var coApariciones = new Dictionary<string, int>();
            foreach (var g in histGrupos)
            {
                var ids = g.Select(gr => gr.IdResidente).Distinct().OrderBy(x => x).ToList();
                for (int i = 0; i < ids.Count; i++)
                    for (int j = i + 1; j < ids.Count; j++)
                    {
                        var key = $"{ids[i]}-{ids[j]}";
                        coApariciones[key] = coApariciones.GetValueOrDefault(key, 0) + 1;
                    }
            }

            int CoApar(int a, int b) => coApariciones.GetValueOrDefault($"{Math.Min(a, b)}-{Math.Max(a, b)}", 0);

            int CoAparConjunto(int candidato, List<int> idsEnGrupo)
            {
                if (idsEnGrupo.Count == 0) return 0;
                return idsEnGrupo.Sum(id => CoApar(candidato, id));
            }

            var asignados = new HashSet<int>();
            var propuesta = new List<object>();
            var nivelesPorGrupo = new Dictionary<int, int[]>();

            foreach (var item in gruposConTamano)
            {
                int numG = NumeroGrupo(item.Grupo.Nombre);
                DateTime fechaReal = fechaInicioCiclo.AddDays(numG - 1);

                var existentes = await _context.GrupoResidentes
                    .Where(gr => gr.IdGrupo == item.Grupo.IdGrupo && gr.Activo)
                    .Include(gr => gr.Residente)
                    .ToListAsync();

                var idsMiembrosG = existentes.Select(e => e.IdResidente).ToList();

                foreach (var e in existentes) asignados.Add(e.IdResidente);

                bool tieneJefe = existentes.Any(e => e.EsJefe);
                int r3Count = existentes.Count(e => e.Residente?.NivelResidencia == 3);
                bool tieneR2 = existentes.Any(e => e.Residente?.NivelResidencia == 2);
                bool tieneR1 = existentes.Any(e => e.Residente?.NivelResidencia == 1);

                var candidatos = disponibles.Where(r => !asignados.Contains(r.IdResidente) && PuedeIr(r.IdResidente, fechaReal)).ToList();

                var cR3 = candidatos.Where(r => r.NivelResidencia == 3).ToList();
                var cR2 = candidatos.Where(r => r.NivelResidencia == 2).ToList();
                var cR1 = candidatos.Where(r => r.NivelResidencia == 1).ToList();

                var miembrosG = new List<object>();

                int maxNuevos = Math.Max(0, Math.Min(item.TamanoObjetivo, 5) - existentes.Count);

                if (!tieneJefe && miembrosG.Count < maxNuevos)
                {
                    var jefe = cR3.OrderBy(r => vecesJefe.GetValueOrDefault(r.IdResidente, 0))
                        .ThenByDescending(r => DiasDescanso(r.IdResidente, fechaReal))
                        .FirstOrDefault();
                    if (jefe != null) { miembrosG.Add(CrearMiembro(jefe, true, fechaReal, vecesJefe)); asignados.Add(jefe.IdResidente); idsMiembrosG.Add(jefe.IdResidente); cR3.Remove(jefe); }
                }

                if (r3Count < 2 && miembrosG.Count < maxNuevos)
                {
                    var r3b = tieneJefe
                        ? cR3.OrderBy(r => CoAparConjunto(r.IdResidente, idsMiembrosG)).ThenByDescending(r => DiasDescanso(r.IdResidente, fechaReal)).FirstOrDefault()
                        : cR3.FirstOrDefault();
                    if (r3b != null) { miembrosG.Add(CrearMiembro(r3b, false, fechaReal)); asignados.Add(r3b.IdResidente); idsMiembrosG.Add(r3b.IdResidente); }
                }

                if (!tieneR2 && miembrosG.Count < maxNuevos)
                {
                    var r2 = tieneJefe
                        ? cR2.OrderBy(r => CoAparConjunto(r.IdResidente, idsMiembrosG)).ThenByDescending(r => DiasDescanso(r.IdResidente, fechaReal)).FirstOrDefault()
                        : cR2.FirstOrDefault();
                    if (r2 != null) { miembrosG.Add(CrearMiembro(r2, false, fechaReal)); asignados.Add(r2.IdResidente); idsMiembrosG.Add(r2.IdResidente); }
                }

                if (!tieneR1 && miembrosG.Count < maxNuevos)
                {
                    var r1 = tieneJefe
                        ? cR1.OrderBy(r => CoAparConjunto(r.IdResidente, idsMiembrosG)).ThenByDescending(r => DiasDescanso(r.IdResidente, fechaReal)).FirstOrDefault()
                        : cR1.FirstOrDefault();
                    if (r1 != null) { miembrosG.Add(CrearMiembro(r1, false, fechaReal)); asignados.Add(r1.IdResidente); idsMiembrosG.Add(r1.IdResidente); }
                }

                while (miembrosG.Count < maxNuevos)
                {
                    var restantes = candidatos.Where(r => !asignados.Contains(r.IdResidente)).ToList();
                    if (restantes.Count == 0) break;

                    var nivelesCompletos = new HashSet<int>(existentes.Select(e => e.Residente?.NivelResidencia ?? 0));
                    foreach (var m in miembrosG)
                    {
                        var prop = m.GetType().GetProperty("NivelResidencia");
                        if (prop != null) nivelesCompletos.Add((int)prop.GetValue(m)!);
                    }
                    bool faltaR1 = !nivelesCompletos.Contains(1);
                    bool faltaR2 = !nivelesCompletos.Contains(2);

                    var extra = restantes
                        .OrderByDescending(r => faltaR1 && r.NivelResidencia == 1 ? 100 : faltaR2 && r.NivelResidencia == 2 ? 50 : 0)
                        .ThenBy(r => CoAparConjunto(r.IdResidente, idsMiembrosG))
                        .ThenByDescending(r => DiasDescanso(r.IdResidente, fechaReal))
                        .FirstOrDefault();

                    if (extra == null) break;
                    miembrosG.Add(CrearMiembro(extra, false, fechaReal));
                    asignados.Add(extra.IdResidente);
                    idsMiembrosG.Add(extra.IdResidente);
                }

                propuesta.Add(new { NumeroGrupo = numG, Nombre = $"Grupo {numG}", FechaRealPrimerTurno = fechaReal.ToString("yyyy-MM-dd"), Miembros = miembrosG });
            }

            return Ok(new { mes, anio, propuesta });
        }

       

        public class ConfigurarMesRequest
        {
            public int Mes { get; set; }
            public int Anio { get; set; }
        }

        public class AsignarResidentesRequest
        {
            public List<int> IdResidentes { get; set; } = new();
            public int IdJefe { get; set; }
            public List<int>? IdsEnReceso { get; set; }
            public bool ForzarAsignacion { get; set; } = false;
            public string? ModoAsignacion { get; set; }

        }

        public class TurnoResumenDto
        {
            public int IdTurno { get; set; }
            public DateTime Fecha { get; set; }
            public string Estado { get; set; } = string.Empty;
        }
    }
}