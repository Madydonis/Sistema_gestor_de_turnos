using Microsoft.AspNetCore.Authorization;
using Microsoft.EntityFrameworkCore;
using ScheduleService.Data;
using ScheduleService.Services;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Tokens;
using System.Text;

var builder = WebApplication.CreateBuilder(args);

var jwtKey = builder.Configuration["Jwt:Key"] ?? Environment.GetEnvironmentVariable("JWT_KEY") ?? throw new InvalidOperationException("JWT_KEY not configured in appsettings or environment variables");
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = builder.Configuration["Jwt:Issuer"],
            ValidAudience = builder.Configuration["Jwt:Audience"],
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey))
        };
    });

builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowAll", policy =>
        policy.AllowAnyOrigin().AllowAnyMethod().AllowAnyHeader());
});

builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();
builder.Services.AddHttpClient();

var schedConnStr = (builder.Configuration.GetConnectionString("DefaultConnection") ?? "").Replace("${RDS_PASSWORD}", Environment.GetEnvironmentVariable("RDS_PASSWORD") ?? throw new InvalidOperationException("Falta RDS_PASSWORD"));
builder.Services.AddDbContext<ScheduleDbContext>(options =>
    options.UseSqlServer(schedConnStr));

builder.Services.AddHttpClient<UserServiceClient>();

builder.Services.AddHostedService<TurnoEstadoService>();
builder.Services.AddHostedService<RecordatorioServicioService>();
builder.Services.AddHostedService<RecordatorioCoordinadorService>();
builder.Services.AddHostedService<RecordatorioTurnoService>();

var internalKey = Environment.GetEnvironmentVariable("INTERNAL_API_KEY")
    ?? throw new InvalidOperationException("Falta INTERNAL_API_KEY");

bool EsInterno(AuthorizationHandlerContext c) =>
    c.Resource is HttpContext h && h.Request.Headers["X-Internal-Key"] == internalKey;

builder.Services.AddAuthorization(o =>
{
    o.FallbackPolicy = new AuthorizationPolicyBuilder()
        .RequireAssertion(c => c.User.Identity?.IsAuthenticated == true || EsInterno(c))
        .Build();
    o.AddPolicy("SoloInterno", p => p.RequireAssertion(EsInterno));
});
builder.Services.ConfigureHttpClientDefaults(b =>
    b.ConfigureHttpClient(c => c.DefaultRequestHeaders.Add("X-Internal-Key", internalKey)));

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    var ctx = scope.ServiceProvider.GetRequiredService<ScheduleDbContext>();
    try
    {
        ctx.Database.ExecuteSqlRaw(@"
            IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'AsignacionServicioResidente')
            CREATE TABLE AsignacionServicioResidente (
                idAsignacion INT IDENTITY(1,1) PRIMARY KEY,
                idResidente INT NOT NULL,
                idGrupo INT NOT NULL,
                idCiclo INT NOT NULL,
                idServicio INT NOT NULL,
                asignado_por INT NOT NULL,
                fecha_asignacion DATETIME NOT NULL DEFAULT GETDATE()
            );

            IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'NotificacionCoordinador')
            CREATE TABLE NotificacionCoordinador (
                idNotificacion INT IDENTITY(1,1) PRIMARY KEY,
                idCoordinador INT NOT NULL,
                tipo NVARCHAR(100) NOT NULL,
                mensaje NVARCHAR(MAX) NOT NULL,
                leido BIT NOT NULL DEFAULT 0,
                fecha DATETIME NOT NULL DEFAULT GETDATE(),
                origen NVARCHAR(50)
            );");
    }
    catch (Exception ex)
    {
        var logger = scope.ServiceProvider.GetRequiredService<ILogger<Program>>();
        logger.LogWarning(ex, "No se pudieron crear tablas faltantes (probablemente ya existen).");
    }
}

app.UseCors("AllowAll");

app.UseSwagger();
app.UseSwaggerUI();

app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();
app.Run();