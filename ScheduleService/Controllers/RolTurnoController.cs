using System.Net.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;
using ScheduleService.Data;
using ScheduleService.Services;
using ScheduleService.Models.DTOs;

namespace ScheduleService.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class RolTurnoController : ControllerBase
    {
        private readonly ScheduleDbContext _context;
        private readonly UserServiceClient _user;

        public RolTurnoController(ScheduleDbContext context, UserServiceClient user)
        {
            _context = context;
            _user = user;
        }

        private static readonly string[] DIAS_SEMANA = { "D", "L", "M", "M", "J", "V", "S" };
        private static readonly string[] MESES_ES = {
            "","ENERO","FEBRERO","MARZO","ABRIL","MAYO","JUNIO",
            "JULIO","AGOSTO","SEPTIEMBRE","OCTUBRE","NOVIEMBRE","DICIEMBRE"
        };

        private string Trato(string nombre, string? genero)
        {
            if (genero == "F") return "Dra.";
            if (genero == "M") return "Dr.";
            if (string.IsNullOrEmpty(nombre)) return "Dr(a).";
            return nombre.Trim().EndsWith("a") || nombre.Trim().EndsWith("á") ? "Dra." : "Dr.";
        }

        [HttpGet("pdf/{anio}/{mes}")]
        public async Task<IActionResult> GenerarRolPdf(int anio, int mes)
        {
            QuestPDF.Settings.License = LicenseType.Community;

            int diasMes = DateTime.DaysInMonth(anio, mes);

            List<GrupoDto> grupos;
            try
            {
                grupos = await _user.GetGruposAsync(mes, anio);
            }
            catch (HttpRequestException)
            {
                return StatusCode(503, new { message = "El servicio de usuarios no está disponible. Verifique que UserService esté ejecutándose en el puerto 5002." });
            }

            var turnos = await _context.Turnos
                .Where(t => t.Fecha.Month == mes && t.Fecha.Year == anio)
                .OrderBy(t => t.Fecha)
                .ToListAsync();

            var turnosPorGrupo = turnos
                .GroupBy(t => t.IdGrupo)
                .ToDictionary(g => g.Key, g => g.Select(t => t.Fecha.Day).ToHashSet());

            var enReceso = grupos
                .SelectMany(g => g.GrupoResidentes?.Where(gr => !gr.Activo)
                    ?? new List<GrupoResidenteDto>())
                .Select(gr => $"{gr.Residente?.Nombre} {gr.Residente?.Apellido}".Trim())
                .Where(n => !string.IsNullOrWhiteSpace(n))
                .Distinct()
                .ToList();

            var pdf = Document.Create(container =>
            {
                container.Page(page =>
                {
                    page.Size(PageSizes.A4.Landscape());
                    page.Margin(10);
                    page.DefaultTextStyle(x => x.FontSize(7).FontFamily("Arial"));

                    page.Content().Column(col =>
                    {
                        col.Item().AlignCenter().Text("UNIVERSIDAD RAFAEL LANDÍVAR")
                            .FontSize(10).Bold().FontColor("#000000");
                        col.Item().AlignCenter().Text("MEDICINA INTERNA")
                            .FontSize(9).Bold().FontColor("#000000");
                        col.Item().AlignCenter()
                            .Text($"ROL DE TURNOS {MESES_ES[mes]} {anio} SANATORIO HERMANO PEDRO")
                            .FontSize(9).Bold().FontColor("#000000");
                        col.Item().Height(14);

                        col.Item().AlignCenter().Table(table =>
                        {
                            table.ColumnsDefinition(cd =>
                            {
                                cd.ConstantColumn(130);
                                for (int d = 1; d <= diasMes; d++) cd.ConstantColumn(21);
                            });

                            table.Cell().Border(0.3f).BorderColor("#BBBBBB").Background("#303C63").Padding(2).AlignCenter()
                                .Text("NOMBRE").FontColor("#FFFFFF").Bold().FontSize(6);
                            for (int d = 1; d <= diasMes; d++)
                                table.Cell().Border(0.3f).BorderColor("#BBBBBB").Background("#303C63").Padding(1).AlignCenter()
                                    .Text(d.ToString()).FontColor("#FFFFFF").FontSize(6);

                            table.Cell().Border(0.3f).BorderColor("#BBBBBB").Background("#303C63").Padding(2).AlignCenter()
                                .Text("").FontColor("#FFFFFF");
                            for (int d = 1; d <= diasMes; d++)
                            {
                                var dia = new DateTime(anio, mes, d).DayOfWeek;
                                var letra = DIAS_SEMANA[(int)dia];
                                var finde = dia == DayOfWeek.Saturday || dia == DayOfWeek.Sunday;
                                table.Cell().Border(0.3f).BorderColor("#BBBBBB").Background("#303C63").Padding(1).AlignCenter()
                                    .Text(letra).FontColor("#FFFFFF").FontSize(6);
                            }

                            foreach (var grupo in grupos)
                            {
                                var miembros = grupo.GrupoResidentes?
                                    .OrderByDescending(gr => gr.EsJefe)
                                    .ThenByDescending(gr => gr.Residente?.NivelResidencia)
                                    .ToList() ?? new List<GrupoResidenteDto>();
                                var diasG = turnosPorGrupo.GetValueOrDefault(grupo.IdGrupo, new HashSet<int>());

                                foreach (var gr in miembros)
                                {
                                    var r = gr.Residente;
                                    if (r == null) continue;

                                    var nombreCompleto = $"{Trato(r.Nombre, null)} {r.Nombre} {r.Apellido} (R{r.NivelResidencia})";
                                    if (gr.EsJefe) nombreCompleto = $"★ {nombreCompleto}";

                                    var nameStyle = table.Cell().Padding(2)
                                        .Text(nombreCompleto).FontSize(6).FontColor("#000000");
                                    if (gr.EsJefe) nameStyle.Bold();

                                    for (int d = 1; d <= diasMes; d++)
                                    {
                                        var finde = new DateTime(anio, mes, d).DayOfWeek == DayOfWeek.Saturday ||
                                                    new DateTime(anio, mes, d).DayOfWeek == DayOfWeek.Sunday;
                                        var tieneTurno = diasG.Contains(d);
                                        string celda; string bg; string colorTexto;

                                        if (!gr.Activo) { celda = "R"; bg = "#e0e0e0"; colorTexto = "#666666"; }
                                        else if (tieneTurno) { celda = "X"; bg = "#FEF3C7"; colorTexto = "#92400E"; }
                                        else { celda = ""; bg = finde ? "#e8e8e8" : "#ffffff"; colorTexto = "#000000"; }

                                        table.Cell().Border(0.3f).BorderColor("#BBBBBB").Background(bg).Padding(1).AlignCenter()
                                            .Text(celda).FontColor(colorTexto).Bold().FontSize(6);
                                    }
                                }

                                table.Cell().ColumnSpan((uint)(diasMes + 1))
                                    .Border(0.3f).BorderColor("#BBBBBB").Background("#303C63").Height(1);
                            }
                        });

                        col.Item().Height(4);
                        if (enReceso.Any())
                            col.Item().Text($"RESIDENTE RECESO ANUAL: {string.Join(" / ", enReceso)}")
                                .FontSize(7).FontColor("#000000");
                    });
                });
            });

            var pdfBytes = pdf.GeneratePdf();
            return File(pdfBytes, "application/pdf", $"Rol_Turnos_{MESES_ES[mes]}_{anio}.pdf");
        }
    }
}