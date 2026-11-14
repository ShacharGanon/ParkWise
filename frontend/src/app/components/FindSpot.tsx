import { useState, useEffect } from 'react';
import { Menu, Car, Zap, Accessibility, Check, RefreshCw, Loader2 } from 'lucide-react';
import { useNavigate } from 'react-router';
import { API_BASE_URL } from '../config';

export type VehicleType = 'REGULAR' | 'ELECTRIC' | 'ACCESSIBLE';

interface VehicleOption {
  id: VehicleType;
  label: string;
  typeDesc: string;
  icon: typeof Car;
  iconColor: string;
  activeBg: string;
  inactiveBg: string;
}

interface AvailabilityData {
  total_available: number;
  by_type: {
    REGULAR: number;
    ELECTRIC: number;
    ACCESSIBLE: number;
  };
}

const VEHICLE_OPTIONS: VehicleOption[] = [
  {
    id: 'REGULAR',
    label: 'Sedan',
    typeDesc: 'Regular',
    icon: Car,
    iconColor: 'text-cyan-300',
    activeBg: 'bg-indigo-600/90 shadow-[0_0_25px_rgba(99,102,241,0.6)] border-cyan-300',
    inactiveBg: 'bg-indigo-900/40 border-white/10 hover:bg-indigo-900/60',
  },
  {
    id: 'ELECTRIC',
    label: 'Electric',
    typeDesc: 'EV Charging',
    icon: Zap,
    iconColor: 'text-yellow-300',
    activeBg: 'bg-purple-600/90 shadow-[0_0_25px_rgba(168,85,247,0.6)] border-yellow-300',
    inactiveBg: 'bg-purple-900/40 border-white/10 hover:bg-purple-900/60',
  },
  {
    id: 'ACCESSIBLE',
    label: 'Accessible',
    typeDesc: 'Handicapped',
    icon: Accessibility,
    iconColor: 'text-blue-300',
    activeBg: 'bg-blue-600/90 shadow-[0_0_25px_rgba(59,130,246,0.6)] border-blue-300',
    inactiveBg: 'bg-blue-900/40 border-white/10 hover:bg-blue-900/60',
  },
];

export default function FindSpot() {
  const navigate = useNavigate();

  // Selected vehicle type state
  const [selectedType, setSelectedType] = useState<VehicleType>('REGULAR');

  // Live availability data from backend
  const [availability, setAvailability] = useState<AvailabilityData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [isServerConnected, setIsServerConnected] = useState<boolean>(true);

  const fetchAvailability = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/spots/availability?_t=${Date.now()}`, {
        cache: 'no-store',
        headers: {
          'Cache-Control': 'no-cache, no-store, must-revalidate',
          'Pragma': 'no-cache',
        },
      });
      if (!response.ok) {
        throw new Error(`Server returned status ${response.status}`);
      }
      const data = await response.json();
      setAvailability(data);
      setIsServerConnected(true);
    } catch (error) {
      console.warn('[FindSpot] Failed to fetch live spot availability from server:', error);
      setIsServerConnected(false);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchAvailability();

    // Fast polling (every 1.5s) so spot count updates live without requiring manual page refresh
    const interval = setInterval(fetchAvailability, 1500);

    // Instant update whenever the tab regains focus or visibility
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        fetchAvailability();
      }
    };
    window.addEventListener('focus', fetchAvailability);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', fetchAvailability);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  /**
   * Acceptance Criterion 1 & Allocation Rules:
   * 1. Regular vehicle: ONLY parks in regular spots. If regular spots are 0, navigate to ParkingFull.
   * 2. Electric vehicle: prefers EV spots. If 0 EV spots, falls back to regular. If both 0, ParkingFull.
   * 3. Accessible vehicle: prefers accessible. If 0 accessible, falls back to regular. If both 0, ParkingFull.
   */
  const handleFindSpot = async () => {
    setIsSearching(true);

    const regularCount = availability?.by_type?.REGULAR ?? 0;
    const electricCount = availability?.by_type?.ELECTRIC ?? 0;
    const accessibleCount = availability?.by_type?.ACCESSIBLE ?? 0;

    // Fast client-side gate when live server data is present
    if (availability) {
      if (selectedType === 'REGULAR' && regularCount === 0) {
        setIsSearching(false);
        navigate('/parking-full', {
          state: {
            message: 'All regular parking spots are occupied. Accessible and EV spots are reserved for authorized vehicles.',
            vehicleType: selectedType,
          },
        });
        return;
      }
      if (selectedType === 'ELECTRIC' && electricCount === 0 && regularCount === 0) {
        setIsSearching(false);
        navigate('/parking-full', {
          state: {
            message: 'No electric charging spots or regular spots available.',
            vehicleType: selectedType,
          },
        });
        return;
      }
      if (selectedType === 'ACCESSIBLE' && accessibleCount === 0 && regularCount === 0) {
        setIsSearching(false);
        navigate('/parking-full', {
          state: {
            message: 'No accessible spots or regular spots available.',
            vehicleType: selectedType,
          },
        });
        return;
      }
    }

    try {
      const response = await fetch(`${API_BASE_URL}/api/booking/reserve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          driver_id: 'drv_101',
          vehicle_type: selectedType,
        }),
      });

      const data = await response.json();

      // Check if the backend reservation API indicates the lot is full
      if (data.status === 'full' || !data.assigned_spot) {
        navigate('/parking-full', {
          state: {
            message: data.message || 'Parking lot is full. No suitable spots available.',
            vehicleType: selectedType,
          },
        });
      } else {
        navigate('/spot-assigned', {
          state: {
            allocation: data,
            spots: availability?.spots,
            vehicleType: selectedType,
            isFallback: data.is_fallback,
            fallbackNotice: data.fallback_notice,
          },
        });
      }
    } catch (err) {
      console.warn('[FindSpot] Booking API call error, evaluating fallback capacity:', err);

      let isFullForType = false;
      if (selectedType === 'REGULAR' && regularCount === 0) isFullForType = true;
      if (selectedType === 'ELECTRIC' && electricCount === 0 && regularCount === 0) isFullForType = true;
      if (selectedType === 'ACCESSIBLE' && accessibleCount === 0 && regularCount === 0) isFullForType = true;

      if (isFullForType || (availability && availability.total_available === 0)) {
        navigate('/parking-full', {
          state: {
            message: `No suitable spots available for ${selectedType.toLowerCase()} vehicle.`,
            vehicleType: selectedType,
          },
        });
      } else {
        // Safe demo fallback strictly obeying vehicle type constraints
        const fallbackSpot =
          selectedType === 'ACCESSIBLE' && accessibleCount > 0
            ? 'A01'
            : selectedType === 'ELECTRIC' && electricCount > 0
            ? 'A03'
            : 'A05'; // A05 is regular spot, never assign A01/A02 to regular car!

        navigate('/spot-assigned', {
          state: {
            assignedSpot: fallbackSpot,
            vehicleType: selectedType,
            isFallback: selectedType !== 'REGULAR' && ((selectedType === 'ELECTRIC' && electricCount === 0) || (selectedType === 'ACCESSIBLE' && accessibleCount === 0)),
            fallbackNotice: selectedType === 'ELECTRIC'
              ? 'No EV charging spots available. An optimal regular spot was assigned.'
              : 'No accessible spots available. An optimal regular spot was assigned.',
          },
        });
      }
    } finally {
      setIsSearching(false);
    }
  };

  const availableCount = availability
    ? availability.total_available
    : (isLoading ? '...' : 0);

  return (
    <div dir="ltr" style={{ direction: 'ltr', textAlign: 'left' }} className="size-full bg-gradient-to-br from-slate-950 via-blue-950 to-indigo-950">
      <div dir="ltr" style={{ direction: 'ltr', textAlign: 'left' }} className="w-full max-w-md h-full mx-auto flex flex-col px-6 py-8">

        {/* Header */}
        <div dir="ltr" className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate('/')}
              className="w-10 h-10 rounded-lg bg-white/10 backdrop-blur flex items-center justify-center hover:bg-white/20 transition-colors"
            >
              <Menu className="w-5 h-5 text-white" />
            </button>
            <h1 className="text-white text-xl font-semibold">Find a Spot</h1>
          </div>
        </div>

        {/* Live Available Spots Circle */}
        <div className="flex items-center justify-center mb-8">
          <div className="w-40 h-40 rounded-full bg-gradient-to-br from-cyan-400/30 to-blue-500/30 backdrop-blur flex flex-col items-center justify-center border-4 border-cyan-300/50 shadow-[0_0_35px_rgba(103,232,249,0.35)] transition-all">
            <div className="text-5xl font-bold text-white tracking-tight">
              {availableCount}
            </div>
            <div className="text-xs text-cyan-200 uppercase tracking-widest mt-1">
              {Number(availableCount) === 1 ? 'Spot Free' : 'Spots Free'}
            </div>
          </div>
        </div>

        {/* MY CAR Section - Vehicle Selection Grid */}
        <div className="mb-6">
          <div className="flex items-center justify-between mb-3">
            <label className="text-white/70 text-sm block uppercase tracking-wide">My Car</label>
            <span className="text-cyan-300 text-xs font-semibold">
              Selected: {VEHICLE_OPTIONS.find((v) => v.id === selectedType)?.label}
              {availability?.by_type && (
                <span className="text-white/60 font-normal ml-1">
                  ({availability.by_type[selectedType]} free)
                </span>
              )}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-3">
            {VEHICLE_OPTIONS.map((option) => {
              const Icon = option.icon;
              const isSelected = selectedType === option.id;
              const typeCount = availability?.by_type ? availability.by_type[option.id] : null;

              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setSelectedType(option.id)}
                  className={`relative aspect-square rounded-2xl backdrop-blur flex flex-col items-center justify-center gap-2 border-2 transition-all duration-200 ${
                    isSelected
                      ? `${option.activeBg} scale-105 ring-2 ring-white/50`
                      : `${option.inactiveBg} opacity-60 hover:opacity-90 hover:scale-[1.02]`
                  }`}
                >
                  {isSelected && (
                    <div className="absolute top-2 right-2 w-5 h-5 rounded-full bg-white text-slate-900 flex items-center justify-center shadow-md">
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                    </div>
                  )}

                  <Icon className={`w-8 h-8 ${option.iconColor} transition-transform ${isSelected ? 'scale-110' : ''}`} />
                  <span className="text-white text-xs font-semibold">{option.label}</span>
                  {typeCount !== null && (
                    <span className="text-[10px] text-white/50 font-normal">{typeCount} free</span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Dynamic Availability Guidance for Selected Type */}
          {availability?.by_type && (
            <div className="mt-3">
              {selectedType === 'REGULAR' && availability.by_type.REGULAR === 0 && (
                <div className="px-3.5 py-2.5 rounded-xl bg-red-500/15 border border-red-500/30 text-red-300 text-xs flex items-center gap-2">
                  <span>⚠️</span>
                  <span>All regular spots occupied. Accessible & EV charging spots are reserved for authorized vehicles.</span>
                </div>
              )}

              {selectedType === 'ELECTRIC' && availability.by_type.ELECTRIC === 0 && availability.by_type.REGULAR > 0 && (
                <div className="px-3.5 py-2.5 rounded-xl bg-purple-500/20 border border-purple-400/30 text-purple-200 text-xs flex items-center gap-2">
                  <span>⚡</span>
                  <span>No EV charging spots free. Only regular spots available — a regular spot will be allocated.</span>
                </div>
              )}

              {selectedType === 'ELECTRIC' && availability.by_type.ELECTRIC === 0 && availability.by_type.REGULAR === 0 && (
                <div className="px-3.5 py-2.5 rounded-xl bg-red-500/15 border border-red-500/30 text-red-300 text-xs flex items-center gap-2">
                  <span>⚠️</span>
                  <span>No electric or regular spots available. Parking lot is full for EV drivers.</span>
                </div>
              )}

              {selectedType === 'ACCESSIBLE' && availability.by_type.ACCESSIBLE === 0 && availability.by_type.REGULAR > 0 && (
                <div className="px-3.5 py-2.5 rounded-xl bg-blue-500/20 border border-blue-400/30 text-blue-200 text-xs flex items-center gap-2">
                  <span>♿</span>
                  <span>No accessible spots free. Only regular spots available — a regular spot will be allocated.</span>
                </div>
              )}

              {selectedType === 'ACCESSIBLE' && availability.by_type.ACCESSIBLE === 0 && availability.by_type.REGULAR === 0 && (
                <div className="px-3.5 py-2.5 rounded-xl bg-red-500/15 border border-red-500/30 text-red-300 text-xs flex items-center gap-2">
                  <span>⚠️</span>
                  <span>No accessible or regular spots available. Parking lot is full for accessible vehicles.</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Find My Spot Button */}
        <div className="mt-auto pt-6">
          <button
            onClick={handleFindSpot}
            disabled={isSearching}
            className="w-full bg-gradient-to-r from-blue-400 to-cyan-300 text-white py-4 rounded-full font-bold text-lg shadow-lg hover:shadow-cyan-400/40 hover:scale-[1.01] transition-all flex items-center justify-center gap-2"
          >
            {isSearching ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>Searching Best Spot...</span>
              </>
            ) : (
              <span>Find My Spot</span>
            )}
          </button>
        </div>

      </div>
    </div>
  );
}
