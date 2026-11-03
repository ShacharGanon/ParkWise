CREATE TYPE spot_type_enum AS ENUM ('REGULAR', 'ELECTRIC', 'ACCESSIBLE');
CREATE TYPE spot_status_enum AS ENUM ('AVAILABLE', 'RESERVED', 'OCCUPIED', 'ISSUE');
CREATE TYPE reservation_status_enum AS ENUM ('ACTIVE', 'EXPIRED', 'CANCELLED');

-- Floors Table - Manages floor metadata and maximum capacity
CREATE TABLE floors (
    id SERIAL PRIMARY KEY,
    floor_number INT UNIQUE NOT NULL,
    total_capacity INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Parking Spots Table - Stores spot attributes, current live status, routing weight, and CV bounding-box coordinates
CREATE TABLE parking_spots (
    id SERIAL PRIMARY KEY,
    floor_id INT NOT NULL REFERENCES floors(id) ON DELETE CASCADE,
    spot_code VARCHAR(10) UNIQUE NOT NULL,
    spot_type spot_type_enum NOT NULL DEFAULT 'REGULAR',
    status spot_status_enum NOT NULL DEFAULT 'AVAILABLE',
    distance_weight FLOAT NOT NULL DEFAULT 1.0,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Users Table - Tracks client devices and vehicle preferences for allocation
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    full_name VARCHAR(100) NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    preferred_vehicle_type spot_type_enum NOT NULL DEFAULT 'REGULAR',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Reservations Table - Manages driver spot allocation, lifecycle, and hold timeouts
CREATE TABLE reservations (
    id SERIAL PRIMARY KEY,
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    spot_id INT NOT NULL REFERENCES parking_spots(id) ON DELETE RESTRICT,
    status reservation_status_enum NOT NULL DEFAULT 'ACTIVE',
    assigned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP NOT NULL
);

-- Prevent double reservation: Ensure no parking spot has more than one ACTIVE reservation
CREATE UNIQUE INDEX idx_unique_active_spot_reservation 
ON reservations (spot_id) 
WHERE status = 'ACTIVE';

-- Fast lookup index for available spots by type and floor
CREATE INDEX idx_spots_availability 
ON parking_spots (status, spot_type, distance_weight);