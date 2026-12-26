using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ScheduleService.Data;
using ScheduleService.Models;

namespace ScheduleService.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class BienestarController : ControllerBase
    {
        private readonly ScheduleDbContext _context;
        public BienestarController(ScheduleDbContext context) { _context = context; }

        [HttpGet("residente/{idResidente}")]
        public async Task<IActionResult> GetBienestar(int idResidente)
            => Ok(await _context.RegistrosBienestar
                .Where(r => r.IdResidente == idResidente)
                .OrderByDescending(r => r.Fecha)
                .ToListAsync());

        [HttpPost]
        public async Task<IActionResult> PostBienestar(RegistroBienestar registro)
        {
            _context.RegistrosBienestar.Add(registro);
            await _context.SaveChangesAsync();

            return Ok(registro);
        }
    }
}