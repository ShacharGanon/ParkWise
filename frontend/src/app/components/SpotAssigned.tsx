import { useState, useEffect } from 'react';
import { ArrowLeft, Zap, Accessibility, Car, Loader2 } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router';
import { API_BASE_URL } from '../config';
import { buildDynamicGarageSpots, GarageLayout } from '../utils/spotLayout';

const DEFAULT_GARAGE_SPOTS = [
  // Left Column (Accessible)
  { code: 'A01', type: 'accessible' as const, center_x: 0.11, center_y: 0.28 },
  { code: 'A02', type: 'accessible' as const, center_x: 0.11, center_y: 0.48 },
  // Middle Column (Electric)
  { code: 'A03', type: 'electric' as const, center_x: 0.32, center_y: 0.25 },
  { code: 'A04', type: 'electric' as const, center_x: 0.32, center_y: 0.43 },
  // Right Column (Regular)
  { code: 'A05', type: 'regular' as const, center_x: 0.53, center_y: 0.24 },
  { code: 'A06', type: 'regular' as const, center_x: 0.53, center_y: 0.40 },
];

function SpotCell({
  code,
  type,
  isAssigned,
}: {
  code: string;
  type: 'accessible' | 'electric' | 'regular';
  isAssigned: boolean;
}) {
  const isAccessible = type === 'accessible';
  const isElectric = type === 'electric';
  const isRegular = type === 'regular';

  if (isAssigned) {
    return (
      <div className="relative flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 text-slate-950 font-bold shadow-[0_0_18px_rgba(34,211,238,0.7)] border-2 border-white animate-pulse">
        <div className="flex items-center gap-1">
          {isAccessible && <Accessibility className="w-3.5 h-3.5 text-slate-950" strokeWidth={2.5} />}
          {isElectric && <Zap className="w-3.5 h-3.5 text-amber-950 fill-amber-950" />}
          {isRegular && <Car className="w-3.5 h-3.5 text-slate-950" strokeWidth={2.5} />}
          <span className="text-xs font-black tracking-wide">{code}</span>
        </div>
        <span className="text-[7.5px] uppercase font-black tracking-wider bg-slate-950/25 px-1 py-0.5 rounded leading-none">
          YOURS
        </span>
      </div>
    );
  }

  // Available / default styling - clean without FREE badge
  return (
    <div className="flex items-center justify-center px-2.5 py-2 rounded-xl bg-white/5 border border-white/10 hover:border-white/20 transition-all">
      <div className="flex items-center gap-1.5">
        {isAccessible && <Accessibility className="w-3.5 h-3.5 text-blue-400" />}
        {isElectric && <Zap className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />}
        {isRegular && <Car className="w-3.5 h-3.5 text-slate-400" />}
        <span className="text-xs font-semibold text-white/90">{code}</span>
      </div>
    </div>
  );
}

export default function SpotAssigned() {
  const navigate = useNavigate();
  const location = useLocation();

  const [isCancelling, setIsCancelling] = useState(false);
  const [layout, setLayout] = useState<GarageLayout>(() => buildDynamicGarageSpots(DEFAULT_GARAGE_SPOTS));

  const allocation = location.state?.allocation;
  const vehicleType = (location.state?.vehicleType || 'REGULAR').toUpperCase();
  const defaultSpot = vehicleType === 'ACCESSIBLE' ? 'A01' : vehicleType === 'ELECTRIC' ? 'A03' : 'A05';
  const assignedSpot = (allocation?.assigned_spot || location.state?.assignedSpot || defaultSpot).toUpperCase().trim();
  const isFallback = allocation?.is_fallback || location.state?.isFallback;
  const fallbackNotice = allocation?.fallback_notice || location.state?.fallbackNotice;
  const reservationId = allocation?.reservation_id;

  // Dynamically load spots from server or passed state
  useEffect(() => {
    if (location.state?.spots && Array.isArray(location.state.spots) && location.state.spots.length > 0) {
      setLayout(buildDynamicGarageSpots(location.state.spots));
    } else {
      // Fetch live spots from backend
      fetch(`${API_BASE_URL}/api/spots/availability`)
        .then((res) => res.json())
        .then((data) => {
          if (data?.spots && Array.isArray(data.spots) && data.spots.length > 0) {
            setLayout(buildDynamicGarageSpots(data.spots));
          }
        })
        .catch((err) => console.warn('[SpotAssigned] Failed to fetch live spots:', err));
    }
  }, [location.state?.spots]);

  // Handle cancellation: release the reserved spot back to AVAILABLE in backend
  const handleCancelReservation = async () => {
    setIsCancelling(true);
    try {
      await fetch(`${API_BASE_URL}/api/booking/cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reservation_id: reservationId,
          spot_code: assignedSpot,
        }),
      });
    } catch (err) {
      console.warn('[SpotAssigned] Cancel request failed, returning to home:', err);
    } finally {
      setIsCancelling(false);
      navigate('/find-spot');
    }
  };

  return (
    <div dir="ltr" style={{ direction: 'ltr', textAlign: 'left' }} className="size-full bg-gradient-to-br from-slate-950 via-blue-950 to-indigo-950">
      <div dir="ltr" style={{ direction: 'ltr', textAlign: 'left' }} className="w-full max-w-md h-full mx-auto flex flex-col px-5 py-8">

        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <button
              onClick={handleCancelReservation}
              className="w-10 h-10 rounded-xl bg-white/10 backdrop-blur flex items-center justify-center hover:bg-white/20 transition-colors"
            >
              <ArrowLeft className="w-5 h-5 text-white" />
            </button>
            <h1 className="text-white text-lg font-semibold">Parking Map</h1>
          </div>
          <div className="px-3 py-1.5 rounded-full bg-emerald-500/80 backdrop-blur text-white text-xs font-bold flex items-center gap-1.5 shadow-lg shadow-emerald-900/40">
            <div className="w-2 h-2 rounded-full bg-white animate-pulse" />
            Spot Reserved
          </div>
        </div>

        {/* Fallback Allocation Banner */}
        {isFallback && (
          <div className="mb-3 px-3.5 py-2.5 rounded-2xl bg-amber-500/15 border border-amber-400/30 text-amber-200 text-xs font-medium flex items-center gap-2 backdrop-blur-md">
            <span className="text-sm">⚠️</span>
            <span>{fallbackNotice || 'No dedicated spots available. An optimal regular spot was assigned.'}</span>
          </div>
        )}

        {/* Spot Number Card */}
        <div className="text-center mb-4">
          <div className="inline-flex flex-col items-center bg-white/10 backdrop-blur-md rounded-2xl px-8 py-3.5 border border-white/20 shadow-xl w-full">
            <span className="text-white/60 text-xs uppercase tracking-widest mb-1">Your Assigned Spot</span>
            <span className="text-cyan-300 text-6xl font-black leading-none tracking-tight">{assignedSpot}</span>
          </div>
        </div>

        {/* Dynamic Multi-Column / Multi-Lane Parking Lot Map */}
        <div className="bg-indigo-900/40 backdrop-blur-md rounded-2xl p-3 border border-white/10 shadow-2xl mb-4 max-h-[380px] flex flex-col overflow-hidden">
          {/* Entrance */}
          <div className="flex items-center justify-center gap-2 mb-2 pb-1 border-b border-white/10 flex-shrink-0">
            <span className="text-cyan-300 text-xs font-bold tracking-wider">Entry Gate</span>
          </div>

          {/* Garage Layout: dynamically renders N columns and (N-1) driving lanes */}
          <div className="overflow-y-auto pr-1">
            <div className="flex items-stretch justify-center gap-2 py-1">
              {layout.columns.map((colSpots, colIdx) => {
                const isNotLastCol = colIdx < layout.columns.length - 1;
                return (
                  <div key={colIdx} className="contents">
                    {/* Spot Column */}
                    <div className="flex-1 flex flex-col gap-2 min-w-[85px]">
                      {colSpots.map((spot) => (
                        <SpotCell
                          key={spot.code}
                          code={spot.code}
                          type={spot.type}
                          isAssigned={spot.code === assignedSpot}
                        />
                      ))}
                    </div>

                    {/* Driving Lane between adjacent columns */}
                    {isNotLastCol && (
                      <div className="w-7 flex flex-col items-center justify-around py-2 border-x border-dashed border-cyan-400/30 bg-indigo-950/40 rounded-lg flex-shrink-0">
                        <span className="text-cyan-400 text-xs font-bold">↓</span>
                        <span className="text-[7px] text-cyan-400 font-bold rotate-90 tracking-widest uppercase my-1">
                          LANE
                        </span>
                        <span className="text-cyan-400 text-xs font-bold">↓</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="space-y-3">
          <button
            onClick={() =>
              navigate('/navigation', {
                state: {
                  assignedSpot,
                  allocation,
                  vehicleType,
                },
              })
            }
            className="w-full bg-gradient-to-r from-cyan-400 to-blue-400 text-white py-4 rounded-2xl font-bold text-base shadow-lg shadow-cyan-900/40 hover:shadow-xl hover:shadow-cyan-900/50 hover:scale-[1.01] transition-all"
          >
            Navigate to Spot
          </button>
          <button
            onClick={handleCancelReservation}
            disabled={isCancelling}
            className="w-full bg-white/10 backdrop-blur text-white/80 py-3.5 rounded-2xl font-semibold text-sm hover:bg-white/15 transition-colors border border-white/10 flex items-center justify-center gap-2"
          >
            {isCancelling ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Releasing spot...</span>
              </>
            ) : (
              'Cancel Reservation'
            )}
          </button>
        </div>

        {/* Pagination Dots */}
        <div className="flex items-center justify-center gap-2 pt-5">
          <div className="w-2 h-2 rounded-full bg-white/30" />
          <div className="w-6 h-2 rounded-full bg-white" />
          <div className="w-2 h-2 rounded-full bg-white/30" />
        </div>

      </div>
    </div>
  );
}
