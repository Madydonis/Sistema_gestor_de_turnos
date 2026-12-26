using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using AuthService.Data;
using AuthService.Models;
using Microsoft.IdentityModel.Tokens;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;

namespace AuthService.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class AuthController : ControllerBase
    {
        private readonly AuthDbContext _context;
        private readonly IConfiguration _config;
        public AuthController(AuthDbContext context, IConfiguration config) { _context = context; _config = config; }

        private string GenerateJwt(int id, string nombre, string apellido, string rol, int? nivelResidencia, bool? esJefe)
        {
            var jwtKeyStr = _config["Jwt:Key"] ?? Environment.GetEnvironmentVariable("JWT_KEY") ?? throw new InvalidOperationException("JWT_KEY not configured");
            var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKeyStr));
            var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);
            var claims = new List<Claim>
            {
                new(ClaimTypes.NameIdentifier, id.ToString()),
                new(ClaimTypes.Name, $"{nombre} {apellido}"),
                new(ClaimTypes.Role, rol),
                new("id", id.ToString()),
                new("rol", rol),
            };
            if (nivelResidencia.HasValue)
                claims.Add(new Claim("nivelResidencia", nivelResidencia.Value.ToString()));
            return new JwtSecurityTokenHandler().WriteToken(new JwtSecurityToken(
                issuer: _config["Jwt:Issuer"],
                audience: _config["Jwt:Audience"],
                claims: claims,
                expires: DateTime.Now.AddMinutes(double.Parse(_config["Jwt:ExpireMinutes"] ?? "480")),
                signingCredentials: creds
            ));
        }

        [HttpPost("login")]
        [AllowAnonymous]
        public async Task<IActionResult> Login([FromBody] LoginRequest request)
        {
            var carne = request.CarneUrl?.Trim();
            var pass = request.Contrasena?.Trim();

            if (string.IsNullOrEmpty(carne) || string.IsNullOrEmpty(pass))
                return BadRequest(new { message = "Carné y contraseña son requeridos." });

            var coordinador = await _context.Coordinadores
                .FirstOrDefaultAsync(c =>
                    (c.CarneUrl != null && c.CarneUrl.Trim() == carne) ||
                    (c.CarneUrl == null && c.Colegiado == carne));

            if (coordinador != null)
            {
                if (string.IsNullOrEmpty(coordinador.Contrasena))
                    return Ok(new { primerIngreso = true, carneUrl = carne, message = "Primer ingreso. Crea tu contraseña." });

                bool passwordValido;
                if (coordinador.Contrasena?.StartsWith("$2") == true)
                    passwordValido = BCrypt.Net.BCrypt.Verify(pass, coordinador.Contrasena);
                else
                    passwordValido = coordinador.Contrasena?.Trim() == pass;

                if (!passwordValido)
                    return Unauthorized(new { message = "Carné o contraseña incorrectos." });

                var token = GenerateJwt(coordinador.IdCoordinador, coordinador.Nombre, coordinador.Apellido, "COORDINADOR", null, null);
                return Ok(new LoginResponse
                {
                    Id = coordinador.IdCoordinador,
                    Nombre = coordinador.Nombre,
                    Apellido = coordinador.Apellido,
                    Rol = "COORDINADOR",
                    Colegiado = coordinador.Colegiado ?? "",
                    CarneUrl = coordinador.CarneUrl ?? "",
                    Token = token
                });
            }

            var residente = await _context.Residentes
                .FirstOrDefaultAsync(r =>
                    (r.CarneUrl != null && r.CarneUrl.Trim() == carne) ||
                    (r.CarneUrl == null && r.Colegiado == carne));

            if (residente == null)
                return Unauthorized(new { message = "Carné o contraseña incorrectos." });

            if (string.IsNullOrEmpty(residente.Contrasena))
                return Ok(new { primerIngreso = true, carneUrl = carne, message = "Primer ingreso. Crea tu contraseña." });

            bool resPasswordValido;
            if (residente.Contrasena.StartsWith("$2"))
                resPasswordValido = BCrypt.Net.BCrypt.Verify(pass, residente.Contrasena);
            else
                resPasswordValido = residente.Contrasena.Trim() == pass;

            if (!resPasswordValido)
                return Unauthorized(new { message = "Carné o contraseña incorrectos." });

            string rol = residente.NivelResidencia == 3 && residente.EsJefeGrupo ? "R3_JEFE" : "RESIDENTE";
            var tokenRes = GenerateJwt(residente.IdResidente, residente.Nombre, residente.Apellido, rol, residente.NivelResidencia, residente.EsJefeGrupo);

            return Ok(new LoginResponse
            {
                Id = residente.IdResidente,
                Nombre = residente.Nombre,
                Apellido = residente.Apellido,
                Rol = rol,
                NivelResidencia = residente.NivelResidencia,
                Colegiado = residente.Colegiado ?? "",
                CarneUrl = residente.CarneUrl ?? "",
                EsJefeGrupo = residente.EsJefeGrupo,
                Token = tokenRes
            });
        }

        [HttpPost("registro")]
        [AllowAnonymous]
        public async Task<IActionResult> Registro([FromBody] RegistroRequest request)
        {
            var carne = request.CarneUrl?.Trim();

            if (string.IsNullOrEmpty(carne) || string.IsNullOrEmpty(request.Contrasena))
                return BadRequest(new { message = "Carné y contraseña son requeridos." });

            if (request.Contrasena.Length < 6)
                return BadRequest(new { message = "La contraseña debe tener al menos 6 caracteres." });
            if (!request.Contrasena.Any(char.IsUpper))
                return BadRequest(new { message = "La contraseña debe contener al menos una mayúscula." });
            if (!request.Contrasena.Any(char.IsLower))
                return BadRequest(new { message = "La contraseña debe contener al menos una minúscula." });
            if (!request.Contrasena.Any(char.IsDigit))
                return BadRequest(new { message = "La contraseña debe contener al menos un número." });

            var coordinadorReg = await _context.Coordinadores
                .FirstOrDefaultAsync(c =>
                    (c.CarneUrl != null && c.CarneUrl.Trim() == carne) ||
                    (c.CarneUrl == null && c.Colegiado == carne));

            if (coordinadorReg != null)
            {
                if (!string.IsNullOrEmpty(coordinadorReg.Contrasena))
                    return Conflict(new { message = "La cuenta ya tiene contraseña." });

                coordinadorReg.Contrasena = BCrypt.Net.BCrypt.HashPassword(request.Contrasena);
                await _context.SaveChangesAsync();
                return Ok(new { message = "Contraseña creada exitosamente. Ya puedes iniciar sesión." });
            }

            var residente = await _context.Residentes
                .FirstOrDefaultAsync(r =>
                    (r.CarneUrl != null && r.CarneUrl.Trim() == carne) ||
                    (r.CarneUrl == null && r.Colegiado == carne));

            if (residente == null)
                return NotFound(new { message = "El carné no está registrado. Contacte al coordinador." });

            if (!string.IsNullOrEmpty(residente.Contrasena))
                return Conflict(new { message = "La cuenta ya tiene contraseña." });

            residente.Contrasena = BCrypt.Net.BCrypt.HashPassword(request.Contrasena);
            await _context.SaveChangesAsync();

            return Ok(new { message = "Contraseña creada exitosamente. Ya puedes iniciar sesión." });
        }

        [HttpGet("verificar/{carneUrl}")]
        [AllowAnonymous]
        public async Task<IActionResult> Verificar(string carneUrl)
        {
            var coordinador = await _context.Coordinadores
                .FirstOrDefaultAsync(c => c.CarneUrl == carneUrl || c.Colegiado == carneUrl);
            if (coordinador != null)
                return Ok(new { existe = true, tieneContrasena = coordinador.Contrasena != null });

            var residente = await _context.Residentes
                .FirstOrDefaultAsync(r => r.CarneUrl == carneUrl || r.Colegiado == carneUrl);
            if (residente != null)
                return Ok(new { existe = true, tieneContrasena = residente.Contrasena != null });

            return NotFound(new { existe = false });
        }

        [HttpPost("resetear-contrasena/{idResidente}")]
        [Authorize(Roles = "COORDINADOR")]
        public async Task<IActionResult> ResetearContrasena(int idResidente)
        {
            var residente = await _context.Residentes.FindAsync(idResidente);
            if (residente == null)
                return NotFound(new { message = "Residente no encontrado." });

            residente.Contrasena = null;
            await _context.SaveChangesAsync();

            return Ok(new { message = "Contraseña reseteada. El residente deberá crear una nueva al iniciar sesión." });
        }

        [HttpPut("actualizar-jefe/{idResidente}")]
        [Authorize(Policy = "SoloInterno")]
        public async Task<IActionResult> ActualizarJefe(int idResidente, [FromBody] ActualizarJefeRequest request)
        {
            var residente = await _context.Residentes.FindAsync(idResidente);
            if (residente == null)
                return NotFound(new { message = "Residente no encontrado." });

            residente.EsJefeGrupo = request.EsJefeGrupo;
            await _context.SaveChangesAsync();

            return Ok(new { message = "Estado de jefe actualizado.", esJefeGrupo = residente.EsJefeGrupo });
        }
    }

    public class ActualizarJefeRequest
    {
        public bool EsJefeGrupo { get; set; }
    }

    public class LoginRequest
    {
        public string CarneUrl { get; set; } = string.Empty;
        public string Contrasena { get; set; } = string.Empty;
    }

    public class RegistroRequest
    {
        public string CarneUrl { get; set; } = string.Empty;
        public string Contrasena { get; set; } = string.Empty;
    }

    public class LoginResponse
    {
        public int Id { get; set; }
        public string Nombre { get; set; } = string.Empty;
        public string Apellido { get; set; } = string.Empty;
        public string Rol { get; set; } = string.Empty;
        public string Colegiado { get; set; } = string.Empty;
        public string CarneUrl { get; set; } = string.Empty;
        public int? NivelResidencia { get; set; }
        public bool? EsJefeGrupo { get; set; }
        public string? Token { get; set; }
    }
}