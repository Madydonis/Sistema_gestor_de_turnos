using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using UserService.Data;
using UserService.Models;
using System.Net.Http.Json;

namespace UserService.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class ResidentesController : ControllerBase
    {
        private readonly UserDbContext _context;
        private readonly IHttpClientFactory _httpClientFactory;
        public ResidentesController(UserDbContext context, IHttpClientFactory httpClientFactory)
        {
            _context = context;
            _httpClientFactory = httpClientFactory;
        }

        [HttpGet]
        public async Task<IActionResult> GetResidentes()
        {
            var residentes = await _context.Residentes
                .OrderBy(r => r.NivelResidencia).ThenBy(r => r.Apellido)
                .ToListAsync();

            var hoy = DateTime.Today;
            var cicloActivo = await _context.Ciclos
                .Where(c => c.FechaInicio <= hoy && c.FechaFin >= hoy)
                .FirstOrDefaultAsync();

            cicloActivo ??= await _context.Ciclos
                .OrderByDescending(c => c.FechaFin)
                .FirstOrDefaultAsync();

            var grupoResidentes = cicloActivo != null
                ? await _context.GrupoResidentes
                    .Include(gr => gr.Grupo)
                    .Where(gr => gr.Activo && gr.Grupo!.IdCiclo == cicloActivo.IdCiclo)
                    .ToListAsync()
                : new List<GrupoResidente>();

            var resultado = residentes.Select(r =>
            {
                var grActivo = grupoResidentes
                    .Where(gr => gr.IdResidente == r.IdResidente)
                    .OrderByDescending(gr => gr.Grupo!.FechaInicio)
                    .FirstOrDefault();

                return new
                {
                    r.IdResidente,
                    r.Nombre,
                    r.Apellido,
                    r.CorreoElectronico,
                    r.NumeroTelefono,
                    r.Colegiado,
                    r.NivelResidencia,
                    r.Estado,
                    r.EsJefeGrupo,
                    r.UltimoTurno,
                    r.NumeroTurnosMes,
                    r.CarneUrl,
                    r.IntensivoAprobado,
                    GrupoActual = grActivo != null ? new
                    {
                        idGrupo = grActivo.IdGrupo,
                        nombre = grActivo.Grupo?.Nombre ?? "",
                        esJefe = grActivo.EsJefe
                    } : null
                };
            });

            return Ok(resultado);
        }

        [HttpGet("{id}")]
        public async Task<ActionResult<Residente>> GetResidente(int id)
        {
            var r = await _context.Residentes.FindAsync(id);
            return r == null ? NotFound() : r;
        }

        [HttpPost]
        public async Task<ActionResult<Residente>> PostResidente(Residente residente)
        {
            _context.Residentes.Add(residente);
            await _context.SaveChangesAsync();
            return CreatedAtAction(nameof(GetResidente), new { id = residente.IdResidente }, residente);
        }

        [HttpPut("{id}")]
        public async Task<IActionResult> PutResidente(int id, Residente residente)
        {
            if (id != residente.IdResidente) return BadRequest();
            _context.Entry(residente).State = EntityState.Modified;
            await _context.SaveChangesAsync();

            return NoContent();
        }

        [HttpPatch("{id}/perfil")]
        public async Task<IActionResult> PatchPerfil(int id, [FromBody] PatchPerfilRequest req)
        {
            var r = await _context.Residentes.FindAsync(id);
            if (r == null) return NotFound();
            if (req.NumeroTelefono != null) r.NumeroTelefono = req.NumeroTelefono;
            if (req.CorreoElectronico != null) r.CorreoElectronico = req.CorreoElectronico;
            await _context.SaveChangesAsync();
            return Ok(new { r.IdResidente, r.Nombre, r.Apellido, r.CorreoElectronico, r.NumeroTelefono, r.Colegiado, r.NivelResidencia, r.Estado });
        }

        [HttpDelete("{id}")]
        public async Task<IActionResult> DeleteResidente(int id)
        {
            var r = await _context.Residentes.FindAsync(id);
            if (r == null) return NotFound();
            r.Estado = "INACTIVO";
            await _context.SaveChangesAsync();
            return NoContent();
        }

        [HttpPost("actualizar-ultimo-turno")]
        public async Task<IActionResult> ActualizarUltimoTurno([FromBody] List<ActualizarUltimoTurnoItem> items)
        {
            foreach (var item in items)
            {
                var residente = await _context.Residentes.FindAsync(item.IdResidente);
                if (residente != null)
                    residente.UltimoTurno = item.UltimoTurno;
            }
            await _context.SaveChangesAsync();
            return Ok(new { message = $"{items.Count} residentes actualizados." });
        }

        public class ActualizarUltimoTurnoItem
        {
            public int IdResidente { get; set; }
            public DateTime UltimoTurno { get; set; }
        }

        public class PatchPerfilRequest
        {
            public string? NumeroTelefono { get; set; }
            public string? CorreoElectronico { get; set; }
        }

        [HttpGet("intensivo-pendientes")]
        public async Task<IActionResult> GetIntensivoPendientes()
        {
            var r1s = await _context.Residentes
                .Where(r => r.NivelResidencia == 1 && r.Estado == "ACTIVO")
                .OrderBy(r => r.Apellido)
                .Select(r => new
                {
                    r.IdResidente,
                    r.Nombre,
                    r.Apellido,
                    r.IntensivoAprobado
                })
                .ToListAsync();
            return Ok(r1s);
        }

        [HttpPost("{idResidente}/aprobar-intensivo")]
        public async Task<IActionResult> AprobarIntensivo(int idResidente)
        {
            var r = await _context.Residentes.FindAsync(idResidente);
            if (r == null) return NotFound();
            r.IntensivoAprobado = true;
            await _context.SaveChangesAsync();
            return Ok(new { r.IdResidente, r.IntensivoAprobado });
        }

        [HttpPost("{idResidente}/revocar-intensivo")]
        public async Task<IActionResult> RevocarIntensivo(int idResidente)
        {
            var r = await _context.Residentes.FindAsync(idResidente);
            if (r == null) return NotFound();
            r.IntensivoAprobado = false;
            await _context.SaveChangesAsync();
            return Ok(new { r.IdResidente, r.IntensivoAprobado });
        }
    }
}