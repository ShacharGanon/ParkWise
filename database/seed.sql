-- Initial Seed Data

INSERT INTO floors (floor_number, total_capacity) 
VALUES (1, 4)
ON CONFLICT (floor_number) DO NOTHING;

INSERT INTO parking_spots (floor_id, spot_code, spot_type, status, distance_weight)
VALUES 
    (1, 'A01', 'REGULAR', 'AVAILABLE', 1.0),
    (1, 'A02', 'REGULAR', 'AVAILABLE', 1.2),
    (1, 'A03', 'ELECTRIC', 'AVAILABLE', 1.5),
    (1, 'A04', 'ACCESSIBLE', 'AVAILABLE', 0.8)
ON CONFLICT (spot_code) DO NOTHING;

INSERT INTO users (full_name, email, password_hash, preferred_vehicle_type)
VALUES ('ישראל ישראלי', 'test@parkwise.com', 'mock_hashed_password', 'REGULAR')
ON CONFLICT (email) DO NOTHING;