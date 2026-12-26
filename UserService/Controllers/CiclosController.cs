using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using UserService.Data;
using UserService.Models;

namespace UserService.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class CiclosController : ControllerBase
    {
        private readonly UserDbContext _context;
        private readonly ILogger<CiclosController> _logger;
        private static readonly string[] Meses = { "", "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
                                                   "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre" };

        public CiclosController(UserDbContext context, ILogger<CiclosController> logger)
        {
            _context = context;
            _logger = logger;
        }

        [HttpGet]
        public async Task<IActionResult> GetCiclos()
        {
            var ciclos = await _context.Ciclos.OrderByDescending(c => c.IdCiclo).ToListAsync();
            var meses = new[] { "", "ENE", "FEB", "MAR", "ABR", "MAY", "JUN", "JUL", "AGO", "SEP", "OCT", "NOV", "DIC" };
            var resultado = ciclos.Select(c => new
            {
                c.IdCiclo,
                c.FechaInicio,
                c.FechaFin,
                c.DuracionMeses,
                Etiqueta = $"{meses[c.FechaInicio.Month]}-{meses[c.FechaInicio.AddMonths(c.DuracionMeses - 1).Month]} {c.FechaInicio.Year}"
            });
            return Ok(resultado);
        }

        [HttpGet("{id}")]
        public async Task<IActionResult> GetCiclo(int id)
        {
            var ciclo = await _context.Ciclos.FindAsync(id);
            if (ciclo == null) return NotFound();
            return Ok(ciclo);
        }

        [HttpPost]
        public async Task<IActionResult> PostCiclo([FromBody] CrearCicloRequest request)
        {
            if (!ModelState.IsValid)
                return BadRequest(ModelState);

            if (request.Duracion < 1 || request.Duracion > 12)
                return BadRequest(new { message = "La duración debe ser entre 1 y 12 meses." });

            var fechaInicio = new DateTime(request.Anio, request.MesInicio, 1);
            var fechaFin = fechaInicio.AddMonths(request.Duracion).AddDays(-1);

            var solapado = await _context.Ciclos
                .AnyAsync(c => fechaInicio < c.FechaFin.AddDays(1) && fechaFin > c.FechaInicio.AddDays(-1));
            if (solapado)
                return Conflict(new { message = "Ya existe un ciclo que cubre ese rango de fechas." });

            using var transaction = await _context.Database.BeginTransactionAsync();
            try
            {
                var ciclo = new Ciclo
                {
                    FechaInicio = fechaInicio,
                    FechaFin = fechaFin,
                    DuracionMeses = request.Duracion
                };
                _context.Ciclos.Add(ciclo);
                await _context.SaveChangesAsync();

                var grupos = new List<Grupo>();
                for (int i = 0; i < request.Duracion; i++)
                {
                    int mesActual = request.MesInicio + i;
                    int anioActual = request.Anio;
                    if (mesActual > 12)
                    {
                        mesActual -= 12;
                        anioActual++;
                    }

                    var fechaInicioMes = new DateTime(anioActual, mesActual, 1);
                    var fechaFinMes = fechaInicioMes.AddMonths(1).AddDays(-1);

                    for (int n = 1; n <= 4; n++)
                    {
                        grupos.Add(new Grupo
                        {
                            Nombre = $"Grupo {n} - {Meses[mesActual]} {anioActual}",
                            FechaInicio = fechaInicioMes,
                            FechaFin = fechaFinMes,
                            IdCiclo = ciclo.IdCiclo
                        });
                    }
                }
                _context.Grupos.AddRange(grupos);
                await _context.SaveChangesAsync();

                await transaction.CommitAsync();

                return Ok(new
                {
                    idCiclo = ciclo.IdCiclo,
                    message = $"Ciclo creado: {request.Duracion} mes(es) desde {Meses[request.MesInicio]} {request.Anio}"
                });
            }
            catch (Exception ex)
            {
                await transaction.RollbackAsync();
                _logger.LogError(ex, "Error al crear ciclo y grupos para {MesInicio}/{Anio}, duración {Duracion}",
                    request.MesInicio, request.Anio, request.Duracion);
                return StatusCode(500, new { message = "Error interno al crear el ciclo. Intente nuevamente." });
            }
        }
    }

    public class CrearCicloRequest
    {
        public int MesInicio { get; set; }
        public int Anio { get; set; }
        public int Duracion { get; set; }
    }
}