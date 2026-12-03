DROP TABLE IF EXISTS invitados;
DROP TABLE IF EXISTS mesas;

CREATE TABLE mesas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    numero TEXT NOT NULL,
    zona TEXT NOT NULL,
    capacidad INTEGER DEFAULT 10
);

CREATE TABLE invitados (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre_completo TEXT NOT NULL,
    documento TEXT,
    mesa_id INTEGER NOT NULL,
    asistio INTEGER DEFAULT 0,
    FOREIGN KEY (mesa_id) REFERENCES mesas(id)
);

CREATE INDEX idx_invitados_nombre ON invitados(nombre_completo);
CREATE INDEX idx_invitados_documento ON invitados(documento);

-- Datos de prueba
INSERT INTO mesas (id, numero, zona, capacidad) VALUES
(1, 'Mesa 01', 'Frente a la pista de baile', 10),
(2, 'Mesa 02', 'Zona Jardín / Lounge', 10),
(3, 'Mesa Principal', 'Junto a la mesa de honor', 12);

INSERT INTO invitados (nombre_completo, documento, mesa_id) VALUES
('María Fernanda Gómez', '1065123456', 1),
('Carlos Andrés Gómez', '77123456', 1),
('Sofía Martínez', '1065987654', 1),
('Valentina Ruiz', '1065456789', 2),
('Juan Sebastián Pérez', '1065321654', 3);