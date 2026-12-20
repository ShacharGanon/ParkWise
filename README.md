# ParkWise 🚗🅿️
> **Smart Indoor Parking Management & Real-Time Computer Vision System**

An intelligent indoor parking management platform featuring optimal spot allocation based on vehicle type, turn-by-turn indoor navigation without GPS requirements, and real-time physical spot occupancy monitoring using computer vision.

## Screenshots

![ParkWise app flow](screenshots/overview.png)

| Find a Spot | Parking Map | Turn-by-Turn Navigation |
|:---:|:---:|:---:|
| <img src="screenshots/2-find-spot.png" width="250"> | <img src="screenshots/3-parking-map.png" width="250"> | <img src="screenshots/4-navigation.png" width="250"> |
---

## Table of Contents
1. [System Architecture](#system-architecture)
2. [How the Computer Vision (CV) System Works](#how-the-computer-vision-cv-system-works)
   - [Vehicle Entry & Occupancy Detection](#1-vehicle-entry--occupancy-detection)
   - [Vehicle Exit & Spot Release Detection](#2-vehicle-exit--spot-release-detection)
   - [Instant Database & Frontend Synchronization](#3-instant-database--frontend-synchronization)
3. [Quick Start Guide (Docker)](#quick-start-guide-docker)
4. [Local Development Setup](#local-development-setup)
5. [Running the Computer Vision System](#running-the-computer-vision-system)
6. [Dynamic Spot Calibration & Real-Time Sync](#dynamic-spot-calibration--real-time-sync)
7. [Project Structure](#project-structure)

---

## System Architecture

The platform consists of four decoupled services communicating seamlessly:

```
[ Parking Lot Camera (CV) ] 
          │  (Real-time occupancy & vacancy updates)
          ▼
   [ Backend Server ] ◄───► [ PostgreSQL Database ]
          ▲
          │  (Spot reservations, route calculation & navigation)
   [ Driver Web App (Frontend) ]
```

* **Driver Web Application (Frontend & Backend)**: Fully independent web client and REST API. When a driver requests a parking spot, Dijkstra's algorithm allocates the optimal available spot according to vehicle category (Regular, EV Charging, or Accessible), presenting visual indoor navigation.
* **Computer Vision Agent (Python / OpenCV)**: Operates autonomously in the background at 30 FPS, continuously inspecting physical parking spaces and sending real-time state changes to the database whenever a car parks or departs.

---

## How the Computer Vision (CV) System Works

The camera overlooks the parking facility (or physical scale model/floor layout) and partitions the frame into predefined **Regions of Interest (ROIs)** for each individual spot (`A01`, `A02`, etc.).

### 1. Vehicle Entry & Occupancy Detection
In every frame (30 FPS), the computer vision algorithm evaluates two core mathematical metrics for each parking spot ROI:
* **Texture Variance & Contrast**:
  An empty parking spot presents a flat, uniform surface (asphalt or paper baseline). A parked vehicle introduces dark windshields, bodywork, headlights, and shadows, triggering high pixel variance (`Variance >= 30.0`).
* **Canny Edge Density**:
  The vehicle's contours and boundaries generate prominent, sharp edges (`Edge Density >= 4.5%`). When these thresholds are crossed, the spot transitions to **OCCUPIED (Red)**.

### 2. Vehicle Exit & Spot Release Detection
* Once the vehicle vacates the stall, the clean, uniform ground texture is restored in the subsequent frames (< 0.05 seconds latency).
* Edge density and texture variance drop back to baseline levels.
* The algorithm instantly registers a **State Transition**, switching the stall back to **AVAILABLE (Green)**.

### 3. Instant Database & Frontend Synchronization
* Whenever a spot changes state (occupied or released), the CV engine dispatches an asynchronous HTTP request:
  ```http
  POST /api/cv/spot-status
  Content-Type: application/json

  { "spot_code": "A01", "occupied": false }
  ```
* PostgreSQL immediately updates the spot status to `AVAILABLE` (or `OCCUPIED`).
* Live polling on the frontend instantly reflects the updated available capacity for incoming drivers without requiring a page refresh.

---

## Quick Start Guide (Docker)

The fastest and recommended way to start the complete platform (PostgreSQL, Backend, and Frontend):

```bash
docker compose up --build
```

Once initialized:
* **Web Application (Frontend)**: Open [http://localhost:5173](http://localhost:5173) (or port 3000 depending on configuration).
* **API Server (Backend)**: Accessible at [http://localhost:5000](http://localhost:5000).
* **Database (PostgreSQL)**: Listening on port `5432` with pre-initialized schemas and seeds.

---

## Local Development Setup

To run services locally outside of Docker containers:

### 1. Start the PostgreSQL Database:
```bash
docker compose up db -d
```

### 2. Run the Backend API:
```bash
npm --prefix backend install
npm --prefix backend run dev
```

### 3. Run the Frontend Web Application:
In a separate terminal:
```bash
npm --prefix frontend install
npm --prefix frontend run dev
```

---

## Running the Computer Vision System

The computer vision subsystem is built with Python 3 and OpenCV.

### 1. Install Dependencies:
```bash
pip install -r computer-vision/requirements.txt
```

### 2. Start Live Monitoring:
```bash
python3 computer-vision/main.py
```
* A live video window opens showing real-time spot detection overlays:
  * **Green bounding polygon**: Available spot.
  * **Red bounding polygon**: Occupied spot.
* Hotkeys:
  * Press **`q`**: Exit the monitoring application.
  * Press **`r`**: Hot-reload configuration without restarting.

---

## Dynamic Spot Calibration & Real-Time Sync

ParkWise features an interactive, visual calibration utility that empowers field operators to calibrate arbitrary multi-column parking garages (e.g., 6, 9, 14+ spots across multiple driving lanes) directly from live camera video:

### 1. Launch the Calibration Tool:
```bash
python3 computer-vision/calibrate.py
```

### 2. Calibration Features:
* **Real-Time Video Stream**: Live camera preview during coordinate selection.
* **Spot Type Selector**:
  * Visual UI buttons or keyboard hotkeys:
    * `1` - Accessible / Disabled (`ACCESSIBLE`)
    * `2` - Electric Vehicle Charging (`ELECTRIC`)
    * `3` - Standard / Sedan (`REGULAR`)
  * The selected vehicle type remains locked until explicitly changed by the operator.
* **4-Point Corner Calibration**: Click 4 corners for each spot. The tool automatically computes geometric centers and advances to the next spot code.
* **Vision-Based Distance Estimation**: The system calculates the physical distance from the entrance gate along the Y-axis and updates the graph weights for Dijkstra routing.
* **Instant Save & Database Sync (`SAVE & SYNC`)**:
  * Pressing the on-screen **[SAVE & SYNC]** button (or `s` / Space):
    1. Saves normalized spot coordinates and polygons to `spots_config.json`.
    2. Sends a `POST /api/cv/sync-spots` request to sync PostgreSQL tables, pruning retired spots and inserting new spots.
    3. The frontend dynamic garage map updates immediately to display the calibrated layout!

### 3. Adaptive Multi-Column Garage Layout:
* The mobile-first map rendering engine automatically groups spots into physical columns and driving lanes based on horizontal coordinates ($X$-axis):
  * Supports arbitrary column counts (e.g., 3 columns separated by 2 driving lanes).
  * Places columns strictly from Left to Right (LTR) according to physical calibration coordinates.
  * Turn arrows (`← TURN` or `TURN →`) point accurately toward the targeted stall.

### Diagnostics & Camera Readings:
To inspect raw edge density, contrast, and threshold readings per spot:
```bash
python3 computer-vision/diagnose.py
```

---

## Project Structure

```
ParkWise/
├── backend/                     # Node.js / Express / TypeScript REST API
│   ├── src/
│   │   ├── engine/              # Dijkstra routing & vehicle-type spot allocator
│   │   ├── routes/              # Booking, navigation, authentication & CV endpoints
│   │   └── services/            # Indoor guidance & reservation expiration services
├── frontend/                    # React / Vite / Tailwind CSS Web App
│   ├── src/app/components/      # UI screens: Find Spot, Assigned Spot, Turn-by-Turn Navigation
│   └── src/app/utils/           # Dynamic multi-column garage layout generator
├── computer-vision/             # Python / OpenCV vision engine
│   ├── config/spots_config.json # Calibrated parking spot polygons and metadata
│   ├── calibrate.py             # Interactive GUI calibration utility
│   ├── main.py                  # Live video processing & occupancy state machine
│   └── diagnose.py              # Sensor & threshold diagnostics utility
├── database/                    # PostgreSQL schemas (schema.sql, seed.sql)
└── docker-compose.yml           # Multi-container Docker orchestration
```
