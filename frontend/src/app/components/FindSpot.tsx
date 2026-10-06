import { useState, useEffect } from 'react';
import { Menu, Car, Zap, Accessibility, Check, RefreshCw } from 'lucide-react';
import { useNavigate } from 'react-router';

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

  // Acceptance Criterion: Selectable vehicle types
  const [selectedType, setSelectedType] = useState<VehicleType>('REGULAR');

  // Real-time server connectivity for available parking spots
  const [availability, setAvailability] = useState<AvailabilityData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isServerConnected, setIsServerConnected] = useState<boolean>(true);

  const fetchAvailability = async () => {
    try {
      const response = await fetch('http://localhost:5000/api/spots/availability');
      if (!response.ok) {
        throw new Error(`Server returned status ${response.status}`);
      }
      const data = await response.json();
      setAvailability(data);
      setIsServerConnected(true);
    } catch (error) {
      console.warn('[FindSpot] Failed to fetch live spot availability from server, using fallback:', error);
      setIsServerConnected(false);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchAvailability();

    // Poll live availability every 10 seconds for real-time updates
    const interval = setInterval(fetchAvailability, 10000);
    return () => clearInterval(interval);
  }, []);

  const handleFindSpot = () => {
    navigate('/spot-assigned', {
      state: { vehicleType: selectedType },
    });
  };

  // Live count for the selected vehicle type or total available spots
  const availableCount = availability
    ? availability.total_available
    : (isLoading ? '...' : 0);

  return (
    <div className="size-full bg-gradient-to-br from-slate-950 via-blue-950 to-indigo-950">
      <div className="w-full max-w-md h-full mx-auto flex flex-col px-6 py-8">

        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate('/')}
              className="w-10 h-10 rounded-lg bg-white/10 backdrop-blur flex items-center justify-center hover:bg-white/20 transition-colors"
            >
              <Menu className="w-5 h-5 text-white" />
            </button>
            <h1 className="text-white text-xl font-semibold">Find a Spot</h1>
          </div>

          {/* Live Server Indicator button */}
          <button
            onClick={fetchAvailability}
            title="Refresh availability"
            className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 backdrop-blur text-xs font-medium text-white/80 hover:bg-white/20 transition-colors"
          >
            <RefreshCw className={`w-3 h-3 ${isLoading ? 'animate-spin' : ''}`} />
            <span>{isServerConnected ? 'Live' : 'Offline'}</span>
          </button>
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
                  {/* Active selection badge */}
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
        </div>

        {/* Find My Spot Button */}
        <div className="mt-auto pt-6">
          <button
            onClick={handleFindSpot}
            disabled={availability?.total_available === 0}
            className={`w-full py-4 rounded-full font-bold text-lg shadow-lg transition-all ${
              availability?.total_available === 0
                ? 'bg-slate-700/60 text-white/40 cursor-not-allowed'
                : 'bg-gradient-to-r from-blue-400 to-cyan-300 text-white hover:shadow-cyan-400/40 hover:scale-[1.01]'
            }`}
          >
            {availability?.total_available === 0 ? 'Parking Lot Full' : 'Find My Spot'}
          </button>
        </div>

      </div>
    </div>
  );
}

