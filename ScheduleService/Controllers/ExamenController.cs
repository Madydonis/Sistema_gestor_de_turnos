using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ScheduleService.Data;
using ScheduleService.Models;
using ScheduleService.Services;

namespace ScheduleService.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class ExamenesController : ControllerBase
    {
        private readonly ScheduleDbContext _context;
        private readonly UserServiceClient _user;

        public ExamenesController(ScheduleDbContext context, UserServiceClient user)
        {
            _context = context;
            _user = user;
        }

        [HttpGet]
        public async Task<IActionResult> GetExamenes()
            => Ok(await _context.Examenes.OrderBy(e => e.Fecha).ToListAsync());

        [HttpGet("residente/{idResidente}")]
        public async Task<IActionResult> GetExamenesResidente(int idResidente)
        {
            var examenes = await _context.ResidenteExamenes
                .Where(re => re.IdResidente == idResidente)
                .Include(re => re.Examen)
                .Select(re => new
                {
                    re.Examen!.IdExamen,
                    re.Examen.Titulo,
                    re.Examen.Descripcion,
                    re.Examen.Fecha,
                    re.Visto
                })
                .OrderBy(e => e.Fecha)
                .ToListAsync();

            return Ok(examenes);
        }

        [HttpPut("residente/{idResidente}/examen/{idExamen}/visto")]
        public async Task<IActionResult> MarcarVisto(int idResidente, int idExamen)
        {
            var re = await _context.ResidenteExamenes
                .FirstOrDefaultAsync(x => x.IdResidente == idResidente && x.IdExamen == idExamen);
            if (re == null) return NotFound();
            re.Visto = true;
            await _context.SaveChangesAsync();
            return Ok(new { message = "Marcado como visto." });
        }

        [HttpPost]
        public async Task<IActionResult> PostExamen(Examen examen)
        {
            _context.Examenes.Add(examen);
            await _context.SaveChangesAsync();

            var residentes = await _user.GetResidentesAsync();
            var activos = residentes.Where(r => r.Estado == "ACTIVO").ToList();

            foreach (var res in activos)
            {
                _context.ResidenteExamenes.Add(new ResidenteExamen
                {
                    IdResidente = res.IdResidente,
                    Examen = examen,
                    Visto = false
                });
                _context.Notificaciones.Add(new Notificacion
                {
                    IdResidente = res.IdResidente,
                    Tipo = "EXAMEN_ASIGNADO",
                    Mensaje = $"Nuevo examen: {examen.Titulo} - {examen.Fecha:dd/MM/yyyy}",
                    Leido = false,
                    Fecha = DateTime.Now,
                    Origen = "COORDINADOR"
                });
            }
            await _context.SaveChangesAsync();
            return Ok(examen);
        }

        [HttpPut("{id}")]
        public async Task<IActionResult> PutExamen(int id, [FromBody] Examen examen)
        {
            var db = await _context.Examenes.FindAsync(id);
            if (db == null) return NotFound();
            db.Titulo = examen.Titulo;
            db.Descripcion = examen.Descripcion;
            db.Fecha = examen.Fecha;
            await _context.SaveChangesAsync();
            return Ok(db);
        }

        [HttpDelete("{id}")]
        public async Task<IActionResult> DeleteExamen(int id)
        {
            var db = await _context.Examenes.FindAsync(id);
            if (db == null) return NotFound();
            var rels = _context.ResidenteExamenes.Where(re => re.IdExamen == id);
            _context.ResidenteExamenes.RemoveRange(rels);
            _context.Examenes.Remove(db);
            await _context.SaveChangesAsync();
            return Ok(new { message = "Examen eliminado." });
        }
    }
}