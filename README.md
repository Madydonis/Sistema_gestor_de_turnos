# Sistema de gestión de turnos y descansos médicos

Aplicación web para organizar los turnos y descansos de los residentes del Posgrado de Medicina Interna del Sanatorio Hermano Pedro (Guatemala), basada en microservicios.

Proyecto de práctica profesional de Ingeniería en Informática y Sistemas, Universidad Rafael Landívar (2026).

## El problema

La asignación de turnos se hacía de forma manual y el control del descanso dependía de la revisión humana. El sistema convierte esas reglas en validaciones automáticas y deja registro de los cambios.

## Funcionalidades

**Coordinador**
- Gestión de residentes, ciclos y grupos.
- Propuesta automática de grupos según nivel, descanso, rotación de jefatura y compañeros previos.
- Generación mensual de turnos y edición con motivo registrado.
- Aprobación de residentes R1 para el servicio de Intensivo.
- Historial administrativo y rol mensual en PDF.

**Residente jefe de grupo (R3)**
- Asignación de servicios médicos a su grupo, con control por nivel.

**Residentes**
- Calendario y consulta de turnos, grupo y servicio.
- Registro de bienestar con estadísticas y alertas.
- Plan de estudio y exámenes.
- Notificaciones internas.

## Reglas de negocio destacadas

- Descanso mínimo de 3 días antes de asignar a un grupo. El coordinador puede forzar la excepción, y queda registrada.
- Los grupos de 4 o más integrantes requieren un jefe R3.
- Turnos de lunes a viernes de 15:00 a 07:00, y de fin de semana de 07:00 a 07:00.
- Estados automáticos: programado, en curso y finalizado.

## Arquitectura

```mermaid
flowchart LR
    F[Frontend React] --> A[AuthService :5001]
    F --> U[UserService :5002]
    F --> S[ScheduleService :5003]
    U <--> S
    U --> A
    A --> DA[(AuthServiceDB)]
    U --> DU[(UserServiceDB)]
    S --> DS[(ScheduleServiceDB)]
```

| Servicio | Responsabilidad |
|---|---|
| AuthService | Inicio de sesión, contraseñas y emisión de tokens |
| UserService | Residentes, coordinadores, ciclos, grupos y estudio |
| ScheduleService | Turnos, servicios, bienestar, notificaciones y PDF |

## Tecnologías

- **Backend:** .NET 8, ASP.NET Core, Entity Framework Core 8, servicios en segundo plano
- **Base de datos:** SQL Server
- **Frontend:** React 19, React Router 7, Axios
- **Seguridad:** JWT y BCrypt
- **Otros:** QuestPDF, Swagger
- **Despliegue original:** AWS EC2 y RDS, con Nginx

## Estructura

```
AuthService/       Autenticación
UserService/       Usuarios y grupos
ScheduleService/   Turnos y procesos automáticos
frontend-turnos/   Interfaz web
docs/              Diagramas de arquitectura y modelo de datos
```

## Ejecución local

Requisitos: .NET 8 SDK, Node.js y SQL Server.

> El repositorio todavía no incluye un script que cree la base de datos completa, por lo que una instalación desde cero requiere crear las tablas a partir de los modelos.

Variables de entorno de cada servicio (PowerShell):

```powershell
$env:Jwt__Key = "clave-aleatoria-de-al-menos-32-caracteres"
$env:INTERNAL_API_KEY = "otra-clave-aleatoria"
$env:RDS_PASSWORD = "contraseña-de-la-base"   # obligatoria; con autenticación de Windows puede ser cualquier texto
$env:ConnectionStrings__DefaultConnection = "Server=localhost\SQLEXPRESS;Database=AuthServiceDB;Trusted_Connection=True;TrustServerCertificate=True;"
```

Las dos claves deben ser iguales en los tres servicios. La base de datos cambia según el servicio.

```powershell
dotnet run --project AuthService      # una terminal por servicio
dotnet run --project UserService
dotnet run --project ScheduleService
cd frontend-turnos; npm install; npm start
```

## Resultados de la evaluación

Medidos en 2026 sobre el despliegue original en AWS, antes de los cambios de seguridad de la versión publicada:

- Pruebas de lectura con 50 y 100 usuarios concurrentes: 0 % de errores.
- Prueba de estrés con 200 usuarios: 36 % de errores, concentrados sobre todo en el servicio de turnos.
- Encuesta a 19 usuarios: promedio de 4.61 sobre 5 en usabilidad y satisfacción.

## Estado y mejoras pendientes

El despliegue en la nube está apagado. El proyecto se publica sin el historial original para proteger credenciales.

- [ ] Permisos por rol y por usuario en toda la API.
- [ ] Verificación de identidad en el primer ingreso.
- [ ] Sincronización de usuarios nuevos entre UserService y AuthService.
- [ ] Umbral de sueño configurable (hoy fijo en 6 horas).
- [ ] URLs de servicios configurables por entorno.
- [ ] Script o migraciones de la base de datos.
- [ ] Pruebas automatizadas.

## Autora

Mady Sarahí Donis Barrera
