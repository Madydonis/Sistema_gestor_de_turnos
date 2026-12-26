-- Crear tabla Servicio
IF NOT EXISTS (SELECT * FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_NAME = 'Servicio')
BEGIN
    CREATE TABLE Servicio (
        idServicio INT IDENTITY(1,1) PRIMARY KEY,
        nombre NVARCHAR(200) NOT NULL,
        descripcion NVARCHAR(500) NULL,
        nivel_minimo INT NOT NULL DEFAULT 1
    );

    -- Insertar servicios por defecto
    INSERT INTO Servicio (nombre, descripcion, nivel_minimo) VALUES
        (N'Medicina Interna A', N'Servicio de Medicina Interna - Ala A', 1),
        (N'Medicina Interna B', N'Servicio de Medicina Interna - Ala B', 1),
        (N'Cardiología', N'Servicio de Cardiología', 2),
        (N'Neumología', N'Servicio de Neumología', 2),
        (N'Neurología', N'Servicio de Neurología', 2),
        (N'UCI', N'Unidad de Cuidados Intensivos', 3),
        (N'Emergencia', N'Servicio de Emergencia', 1),
        (N'Pediatría', N'Servicio de Pediatría', 2);
END
