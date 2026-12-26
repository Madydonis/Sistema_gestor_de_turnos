using System.Net.Http.Json;
using ScheduleService.Models.DTOs;

namespace ScheduleService.Services
{
    public class UserServiceClient
    {
        private readonly HttpClient _http;
        private const string BASE = "http://localhost:5002/api";

        public UserServiceClient(HttpClient http) => _http = http;

        public async Task<ResidenteDto?> GetResidenteAsync(int id)
        {
            var r = await _http.GetAsync($"{BASE}/residentes/{id}");
            if (!r.IsSuccessStatusCode) return null;
            return await r.Content.ReadFromJsonAsync<ResidenteDto>();
        }

        public async Task<List<ResidenteDto>> GetResidentesAsync()
        {
            var r = await _http.GetAsync($"{BASE}/residentes");
            if (!r.IsSuccessStatusCode) return new();
            return await r.Content.ReadFromJsonAsync<List<ResidenteDto>>() ?? new();
        }

        public async Task<ServicioDto?> GetServicioAsync(int id)
        {
            var r = await _http.GetAsync($"{BASE}/servicios/{id}");
            if (!r.IsSuccessStatusCode) return null;
            return await r.Content.ReadFromJsonAsync<ServicioDto>();
        }

        public async Task<List<ServicioDto>> GetServiciosAsync()
        {
            var r = await _http.GetAsync($"{BASE}/servicios");
            if (!r.IsSuccessStatusCode) return new();
            return await r.Content.ReadFromJsonAsync<List<ServicioDto>>() ?? new();
        }

        public async Task<bool> EsCoordinadorAsync(int id)
        {
            var r = await _http.GetAsync($"{BASE}/coordinadores/{id}");
            return r.IsSuccessStatusCode;
        }

        public async Task<List<CoordinadorDto>> GetCoordinadoresAsync()
        {
            var r = await _http.GetAsync($"{BASE}/coordinadores");
            if (!r.IsSuccessStatusCode) return new();
            return await r.Content.ReadFromJsonAsync<List<CoordinadorDto>>() ?? new();
        }

        public async Task<GrupoDto?> GetGrupoAsync(int id)
        {
            var r = await _http.GetAsync($"{BASE}/grupos/{id}");
            if (!r.IsSuccessStatusCode) return null;
            return await r.Content.ReadFromJsonAsync<GrupoDto>();
        }

        public async Task<List<GrupoDto>> GetGruposAsync(int? mes = null, int? anio = null, int? idCiclo = null)
        {
            var url = $"{BASE}/grupos";
            var p = new List<string>();
            if (mes.HasValue) p.Add($"mes={mes}");
            if (anio.HasValue) p.Add($"anio={anio}");
            if (idCiclo.HasValue) p.Add($"idCiclo={idCiclo}");
            if (p.Any()) url += "?" + string.Join("&", p);
            var r = await _http.GetAsync(url);
            if (!r.IsSuccessStatusCode) return new();
            return await r.Content.ReadFromJsonAsync<List<GrupoDto>>() ?? new();
        }

        public async Task<List<GrupoLigeroDto>> GetGruposLigerosAsync(int? mes = null, int? anio = null)
        {
            var url = $"{BASE}/grupos/ligeros";
            var p = new List<string>();
            if (mes.HasValue) p.Add($"mes={mes}");
            if (anio.HasValue) p.Add($"anio={anio}");
            if (p.Any()) url += "?" + string.Join("&", p);
            var r = await _http.GetAsync(url);
            if (!r.IsSuccessStatusCode) return new();
            return await r.Content.ReadFromJsonAsync<List<GrupoLigeroDto>>() ?? new();
        }

        public async Task<bool> EsJefeDelGrupoAsync(int idGrupo, int idResidente)
        {
            var g = await GetGrupoAsync(idGrupo);
            return g?.GrupoResidentes?.Any(gr =>
                gr.IdResidente == idResidente && gr.EsJefe && gr.Activo) ?? false;
        }

        public async Task<List<GrupoPorResidenteInfo>> GetGruposPorResidenteAsync(int idResidente)
        {
            var r = await _http.GetAsync($"{BASE}/grupos/por-residente/{idResidente}");
            if (!r.IsSuccessStatusCode) return new();
            return await r.Content.ReadFromJsonAsync<List<GrupoPorResidenteInfo>>() ?? new();
        }

        public async Task<CicloDto?> GetCicloAsync(int id)
        {
            var r = await _http.GetAsync($"{BASE}/ciclos/{id}");
            if (!r.IsSuccessStatusCode) return null;
            return await r.Content.ReadFromJsonAsync<CicloDto>();
        }

        public class GrupoPorResidenteInfo
        {
            public int IdGrupo { get; set; }
            public string Nombre { get; set; } = string.Empty;
            public int? IdCiclo { get; set; }
            public bool EsJefe { get; set; }
        }

        public class CicloDto
        {
            public int IdCiclo { get; set; }
            public DateTime FechaInicio { get; set; }
            public DateTime FechaFin { get; set; }
            public int DuracionMeses { get; set; }
        }

        public class GrupoLigeroDto
        {
            public int IdGrupo { get; set; }
            public string Nombre { get; set; } = string.Empty;
            public DateTime FechaInicio { get; set; }
            public DateTime FechaFin { get; set; }
            public int? IdCiclo { get; set; }
            public int MiembrosActivos { get; set; }
            public List<GrupoResidenteLigeroDto>? GrupoResidentes { get; set; }
        }

        public class GrupoResidenteLigeroDto
        {
            public int IdResidente { get; set; }
            public bool EsJefe { get; set; }
            public bool Activo { get; set; }
        }
    }
}