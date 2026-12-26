-- Crear tabla Clase
IF NOT EXISTS (SELECT * FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_NAME = 'Clase')
BEGIN
    CREATE TABLE Clase (
        idClase INT IDENTITY(1,1) PRIMARY KEY,
        nombre NVARCHAR(200) NOT NULL,
        descripcion NVARCHAR(500) NULL,
        fecha DATETIME NOT NULL,
        periodicidad NVARCHAR(20) NOT NULL DEFAULT 'SEMANAL',
        activa BIT NOT NULL DEFAULT 1,
        idCoordinador INT NOT NULL
    );
END
