using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ScheduleService.Data;
using ScheduleService.Models;

namespace ScheduleService.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class ClasesController : ControllerBase
    {
        private readonly ScheduleDbContext _context;

        public ClasesController(ScheduleDbContext context)
        {
            _context = context;
        }

        [HttpGet]
        public async Task<IActionResult> GetClases()
            => Ok(await _context.Clases.Where(c => c.Activa).OrderBy(c => c.Fecha).ToListAsync());

        [HttpGet("{id}")]
        public async Task<IActionResult> GetClase(int id)
        {
            var c = await _context.Clases.FindAsync(id);
            if (c == null) return NotFound();
            return Ok(c);
        }

        [HttpPost]
        public async Task<IActionResult> PostClase(Clase clase)
        {
            if (clase.TodoElDia) { clase.HoraInicio = null; clase.HoraFin = null; }
            _context.Clases.Add(clase);
            await _context.SaveChangesAsync();
            return Ok(clase);
        }

        [HttpPut("{id}")]
        public async Task<IActionResult> PutClase(int id, [FromBody] Clase clase)
        {
            var db = await _context.Clases.FindAsync(id);
            if (db == null) return NotFound();
            db.Nombre = clase.Nombre;
            db.Descripcion = clase.Descripcion;
            db.Fecha = clase.Fecha;
            db.FechaFin = clase.FechaFin;
            db.HoraInicio = clase.TodoElDia ? null : clase.HoraInicio;
            db.HoraFin = clase.TodoElDia ? null : clase.HoraFin;
            db.Recurrencia = clase.Recurrencia;
            db.TodoElDia = clase.TodoElDia;
            db.Periodicidad = clase.Recurrencia switch
            {
                "WEEKLY" => "SEMANAL",
                "BIWEEKLY" => "QUINCENAL",
                "MONTHLY" => "MENSUAL",
                _ => "SEMANAL"
            };
            await _context.SaveChangesAsync();
            return Ok(db);
        }

        [HttpDelete("{id}")]
        public async Task<IActionResult> DeleteClase(int id)
        {
            var db = await _context.Clases.FindAsync(id);
            if (db == null) return NotFound();
            db.Activa = false;
            await _context.SaveChangesAsync();
            return Ok(new { message = "Clase desactivada." });
        }
    }
}
