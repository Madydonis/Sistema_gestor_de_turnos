-- Crear tabla AsignacionServicioResidente (asignación de servicio por ciclo-grupo)
IF NOT EXISTS (SELECT * FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_NAME = 'AsignacionServicioResidente')
BEGIN
    CREATE TABLE AsignacionServicioResidente (
        idAsignacion INT IDENTITY(1,1) PRIMARY KEY,
        idResidente INT NOT NULL,
        idGrupo INT NOT NULL,
        idCiclo INT NOT NULL,
        idServicio INT NOT NULL,
        asignado_por INT NOT NULL,
        fecha_asignacion DATETIME NOT NULL DEFAULT GETDATE()
    );
END

-- Crear tabla NotificacionCoordinador
IF NOT EXISTS (SELECT * FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_NAME = 'NotificacionCoordinador')
BEGIN
    CREATE TABLE NotificacionCoordinador (
        idNotificacion INT IDENTITY(1,1) PRIMARY KEY,
        idCoordinador INT NOT NULL,
        tipo NVARCHAR(50) NOT NULL DEFAULT '',
        mensaje NVARCHAR(500) NOT NULL DEFAULT '',
        leido BIT NOT NULL DEFAULT 0,
        fecha DATETIME NOT NULL DEFAULT GETDATE(),
        origen NVARCHAR(100) NULL
    );
END
