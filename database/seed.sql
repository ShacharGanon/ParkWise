-- Initial Seed Data

INSERT INTO floors (floor_number, total_capacity) 
VALUES (1, 14)
ON CONFLICT (floor_number) DO UPDATE SET total_capacity = 14;

INSERT INTO parking_spots (floor_id, spot_code, spot_type, status, distance_weight)
VALUES 
    (1, 'A01', 'ACCESSIBLE', 'AVAILABLE', 1.0),
    (1, 'A02', 'ACCESSIBLE', 'AVAILABLE', 1.2),
    (1, 'A03', 'ELECTRIC', 'AVAILABLE', 1.4),
    (1, 'A04', 'ELECTRIC', 'AVAILABLE', 1.6),
    (1, 'A05', 'REGULAR', 'AVAILABLE', 1.8),
    (1, 'A06', 'REGULAR', 'AVAILABLE', 1.1),
    (1, 'A07', 'REGULAR', 'AVAILABLE', 1.3),
    (1, 'A08', 'REGULAR', 'AVAILABLE', 1.5),
    (1, 'A09', 'REGULAR', 'AVAILABLE', 1.7),
    (1, 'A10', 'REGULAR', 'AVAILABLE', 1.9),
    (1, 'A11', 'REGULAR', 'AVAILABLE', 2.1),
    (1, 'A12', 'REGULAR', 'AVAILABLE', 2.3),
    (1, 'A13', 'REGULAR', 'AVAILABLE', 2.5),
    (1, 'A14', 'REGULAR', 'AVAILABLE', 2.7)
ON CONFLICT (spot_code) DO UPDATE SET spot_type = EXCLUDED.spot_type;

INSERT INTO users (full_name, email, password_hash, preferred_vehicle_type)
VALUES ('ישראל ישראלי', 'test@parkwise.com', 'mock_hashed_password', 'REGULAR')
ON CONFLICT (email) DO NOTHING;