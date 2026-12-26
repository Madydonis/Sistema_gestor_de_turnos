using Microsoft.AspNetCore.Authorization;
using Microsoft.EntityFrameworkCore;
using UserService.Data;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Tokens;
using System.Text;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddHttpClient();

var userConnStr = (builder.Configuration.GetConnectionString("DefaultConnection") ?? "").Replace("${RDS_PASSWORD}", Environment.GetEnvironmentVariable("RDS_PASSWORD") ?? throw new InvalidOperationException("Falta RDS_PASSWORD"));
builder.Services.AddDbContext<UserDbContext>(options =>
    options.UseSqlServer(userConnStr));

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
    options.AddPolicy("AllowFrontend", policy =>
    {
        policy.WithOrigins("http://localhost:3000")
              .AllowAnyHeader()
              .AllowAnyMethod()
              .AllowCredentials();
    });
    options.AddPolicy("AllowAll", policy =>
        policy.AllowAnyOrigin().AllowAnyMethod().AllowAnyHeader());
});


builder.Services.AddControllers().AddJsonOptions(o =>
{
    o.JsonSerializerOptions.ReferenceHandler = ReferenceHandler.IgnoreCycles;
    o.JsonSerializerOptions.DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull;
});

builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

builder.WebHost.UseUrls("http://0.0.0.0:5002");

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
    var db = scope.ServiceProvider.GetRequiredService<UserDbContext>();
    try
    {
        db.Database.ExecuteSqlRaw(@"
            IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'PlanEstudio')
            CREATE TABLE PlanEstudio (
                idPlanEstudio INT IDENTITY(1,1) PRIMARY KEY,
                idResidente INT NOT NULL,
                fecha DATE NOT NULL,
                horas INT NOT NULL,
                tipo_estudio INT NOT NULL,
                idExamen INT NULL,
                aprobado BIT NOT NULL DEFAULT 0,
                notificacion_activa BIT NOT NULL DEFAULT 0
            )");
    }
    catch (Exception ex)
    {
        Console.WriteLine($"Error creando tabla PlanEstudio: {ex.Message}");
    }
}

app.UseCors("AllowFrontend");
app.UseSwagger();
app.UseSwaggerUI();
app.UseCors("AllowAll");
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();
app.Run();