using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using UserService.Data;

namespace UserService.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class CoordinadoresController : ControllerBase
    {
        private readonly UserDbContext _context;

        public CoordinadoresController(UserDbContext context)
        {
            _context = context;
        }

        [HttpGet]
        public async Task<IActionResult> GetAll()
            => Ok(await _context.Coordinadores.ToListAsync());

        [HttpGet("{id}")]
        public async Task<IActionResult> GetById(int id)
        {
            var c = await _context.Coordinadores.FindAsync(id);
            return c == null ? NotFound() : Ok(c);
        }
    }
}