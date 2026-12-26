using Microsoft.AspNetCore.Mvc;
using ScheduleService.Services;

namespace ScheduleService.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class ServiciosController : ControllerBase
    {
        private readonly UserServiceClient _user;

        public ServiciosController(UserServiceClient user)
        {
            _user = user;
        }

        [HttpGet]
        public async Task<IActionResult> GetServicios()
        {
            var servicios = await _user.GetServiciosAsync();
            return Ok(servicios.OrderBy(s => s.NivelMinimo));
        }
    }
}