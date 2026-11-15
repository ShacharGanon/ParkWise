import { useState, useEffect } from 'react';
import {
  X,
  ArrowUp,
  CornerUpLeft,
  CornerUpRight,
  MapPin,
  Zap,
  Accessibility,
  Car,
  Navigation as NavIcon,
  Loader2,
} from 'lucide-react';
import { useNavigate, useLocation } from 'react-router';
import { API_BASE_URL } from '../config';
import { buildDynamicGarageSpots, GarageLayout, DynamicSpot } from '../utils/spotLayout';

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

type SpotType = 'available' | 'occupied' | 'electric' | 'assigned' | 'disabled';

interface NavigationStep {
  number: number;
  text: string;
  direction?: 'straight' | 'turn_left' | 'turn_right' | 'arrive';
  distance?: string;
}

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
      <div className="relative flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg bg-gradient-to-r from-cyan-400 to-blue-500 text-slate-950 font-bold shadow-[0_0_15px_rgba(34,211,238,0.8)] border border-white animate-pulse">
        <div className="flex items-center gap-1">
          {isAccessible && <Accessibility className="w-3 h-3 text-slate-950" strokeWidth={2.5} />}
          {isElectric && <Zap className="w-3 h-3 text-amber-950 fill-amber-950" />}
          {isRegular && <Car className="w-3 h-3 text-slate-950" strokeWidth={2.5} />}
          <span className="text-xs font-black">{code}</span>
        </div>
        <span className="text-[7px] uppercase font-black bg-slate-950/25 px-1 py-0.5 rounded leading-none">
          YOURS
        </span>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-center px-2 py-1.5 rounded-lg bg-white/5 border border-white/10">
      <div className="flex items-center gap-1">
        {isAccessible && <Accessibility className="w-3 h-3 text-blue-400" />}
        {isElectric && <Zap className="w-3 h-3 text-amber-400 fill-amber-400" />}
        {isRegular && <Car className="w-3 h-3 text-slate-400" />}
        <span className="text-[11px] font-medium text-white/80">{code}</span>
      </div>
    </div>
  );
}

function StepDirectionIcon({ direction }: { direction?: string }) {
  switch (direction) {
    case 'straight':
      return <ArrowUp className="w-4 h-4 text-cyan-300" />;
    case 'turn_left':
      return <CornerUpLeft className="w-4 h-4 text-cyan-300" />;
    case 'turn_right':
      return <CornerUpRight className="w-4 h-4 text-cyan-300" />;
    case 'arrive':
      return <MapPin className="w-4 h-4 text-cyan-300" />;
    default:
      return <ArrowUp className="w-4 h-4 text-cyan-300" />;
  }
}

export default function Navigation() {
  const navigate = useNavigate();
  const location = useLocation();

  const assignedSpot = (
    location.state?.assignedSpot ||
    location.state?.allocation?.assigned_spot ||
    'A01'
  ).toUpperCase().trim();

  const [steps, setSteps] = useState<NavigationStep[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [layout, setLayout] = useState<GarageLayout>(() => buildDynamicGarageSpots(DEFAULT_GARAGE_SPOTS));

  useEffect(() => {
    fetch(`${API_BASE_URL}/api/spots/availability`)
      .then((res) => res.json())
      .then((data) => {
        if (data?.spots && Array.isArray(data.spots) && data.spots.length > 0) {
          setLayout(buildDynamicGarageSpots(data.spots));
        }
      })
      .catch((err) => console.warn('[Navigation] Live spots fetch error:', err));
  }, []);

  const targetSpot = layout.allSpots.find((s) => s.code === assignedSpot) || layout.allSpots[0];
  const targetColIdx = targetSpot?.columnIndex ?? 0;
  const targetRow = targetSpot?.rowIndex ?? 0;
  const straightDist = 6 + targetRow * 4;
  const isLeftBay = targetColIdx === 0;
  const turnDirection = isLeftBay ? 'turn_left' : 'turn_right';
  const sideText = isLeftBay ? 'left' : 'right';

  // Fallback instructions if server is unreachable
  const fallbackSteps: NavigationStep[] = [
    {
      number: 1,
      text: `Drive straight ${straightDist}m from the main entrance along the central one-way lane.`,
      direction: 'straight',
      distance: `${straightDist}m`,
    },
    {
      number: 2,
      text: `Turn ${sideText} towards spot ${assignedSpot}.`,
      direction: turnDirection,
      distance: '4m',
    },
    {
      number: 3,
      text: `Spot ${assignedSpot} is on your ${sideText}.`,
      direction: 'arrive',
      distance: '2m',
    },
  ];

  const handleIveParked = () => {
    navigate('/active-session', {
      state: {
        ...location.state,
        assignedSpot,
      },
    });
  };

  useEffect(() => {
    let isMounted = true;
    setIsLoading(true);

    fetch(`${API_BASE_URL}/api/navigation/route?assigned_spot=${assignedSpot}&user_id=1`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP error ${res.status}`);
        return res.json();
      })
      .then((data) => {
        if (!isMounted) return;
        if (data && Array.isArray(data.steps) && data.steps.length > 0) {
          if (typeof data.steps[0] === 'object') {
            setSteps(data.steps);
          } else {
            setSteps(
              data.steps.map((node: string, index: number) => ({
                number: index + 1,
                text: `Proceed towards waypoint: ${node}`,
                direction: index === data.steps.length - 1 ? 'arrive' : 'straight',
              }))
            );
          }
        } else {
          setSteps(fallbackSteps);
        }
      })
      .catch((err) => {
        console.warn('[Navigation] Could not load route from server, using local fallback:', err);
        if (isMounted) {
          setSteps(fallbackSteps);
        }
      })
      .finally(() => {
        if (isMounted) {
          setIsLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [assignedSpot]);

  return (
    <div dir="ltr" style={{ direction: 'ltr', textAlign: 'left' }} className="size-full bg-gradient-to-br from-slate-950 via-blue-950 to-indigo-950">
      <div dir="ltr" style={{ direction: 'ltr', textAlign: 'left' }} className="w-full max-w-md h-full mx-auto flex flex-col px-5 py-6">

        {/* Header */}
        <div dir="ltr" className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate('/spot-assigned', { state: location.state })}
              className="w-9 h-9 rounded-xl bg-white/10 backdrop-blur flex items-center justify-center hover:bg-white/20 transition-colors"
            >
              <X className="w-4 h-4 text-white" />
            </button>
            <h1 className="text-white text-base font-semibold">Navigation to Spot {assignedSpot}</h1>
          </div>
          <div className="px-2.5 py-1 rounded-full bg-white/10 text-cyan-300 text-[11px] font-medium flex items-center gap-1 border border-cyan-400/20">
            <span>Indoor Guidance</span>
          </div>
        </div>

        {/* Parking Lot Map with Active Route Path */}
        <div className="bg-indigo-900/40 backdrop-blur-md rounded-2xl p-3 border border-white/10 shadow-2xl mb-3 max-h-[300px] flex flex-col relative overflow-hidden">
          
          {/* Entrance header */}
          <div className="flex items-center justify-center gap-2 mb-2 pb-1 border-b border-white/10 flex-shrink-0">
            <span className="text-cyan-300 text-[11px] font-bold tracking-wider">
              Entry Gate
            </span>
          </div>

          {/* Garage Layout: N columns with (N-1) lanes */}
          <div className="overflow-y-auto pr-1">
            <div dir="ltr" style={{ direction: 'ltr' }} className="flex items-stretch justify-center gap-2 py-1">
              {layout.columns.map((colSpots, colIdx) => {
                const isNotLastCol = colIdx < layout.columns.length - 1;
                
                // Active lane selection:
                // If target column is 0 (leftmost column), lane 0 leads to it via Left Turn (← TURN).
                // For other target columns (colIdx >= 1), the lane to the left of the column (lane targetColIdx - 1)
                // leads to it via Right Turn (TURN →).
                const isLaneLeadingToTarget =
                  (targetColIdx === 0 && colIdx === 0) ||
                  (targetColIdx > 0 && colIdx === targetColIdx - 1);
                
                const turnArrow = targetColIdx === 0 ? '← TURN' : 'TURN →';

                return (
                  <div key={colIdx} className="contents">
                    {/* Spot Column */}
                    <div className="flex-1 flex flex-col gap-1.5 min-w-[75px]">
                      {colSpots.map((spot) => (
                        <SpotCell
                          key={spot.code}
                          code={spot.code}
                          type={spot.type}
                          isAssigned={spot.code === assignedSpot}
                        />
                      ))}
                    </div>

                    {/* Driving Lane with Direction Arrow */}
                    {isNotLastCol && (
                      <div className="w-8 flex flex-col justify-between gap-1 border-x border-dashed border-cyan-400/30 bg-indigo-950/40 rounded-lg py-1 flex-shrink-0">
                        {Array.from({ length: layout.maxRows }).map((_, rIdx) => {
                          const isTargetRow = rIdx === targetRow && isLaneLeadingToTarget;
                          const isBeforeTarget = rIdx < targetRow && isLaneLeadingToTarget;

                          if (isTargetRow) {
                            return (
                              <div
                                key={rIdx}
                                className="flex-1 flex items-center justify-center animate-pulse min-h-[30px]"
                              >
                                <div className="text-[7px] font-black text-cyan-300 bg-cyan-500/30 rounded px-0.5 py-0.5 border border-cyan-400/50 whitespace-nowrap">
                                  {turnArrow}
                                </div>
                              </div>
                            );
                          }

                          if (isBeforeTarget) {
                            return (
                              <div key={rIdx} className="flex-1 flex items-center justify-center min-h-[30px]">
                                <span className="text-cyan-400/80 text-xs font-bold leading-none">↓</span>
                              </div>
                            );
                          }

                          return (
                            <div key={rIdx} className="flex-1 flex items-center justify-center min-h-[30px]">
                              <span className="text-white/20 text-xs leading-none">·</span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Navigation Steps */}
        <div className="mb-6 flex-1 overflow-y-auto">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-white/70 text-sm uppercase tracking-wide">Turn-by-Turn Directions</h2>
            <span className="text-xs text-white/40">No GPS Needed</span>
          </div>

          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-8 gap-2 text-cyan-300">
              <Loader2 className="w-6 h-6 animate-spin" />
              <span className="text-xs text-white/70">Calculating optimal garage route...</span>
            </div>
          ) : (
            <div className="space-y-3">
              {steps.map((step) => (
                <div
                  key={step.number}
                  className="flex items-start gap-3 bg-white/5 border border-white/10 backdrop-blur rounded-xl p-4 transition-all hover:bg-white/10 hover:border-cyan-400/30"
                >
                  <div className="w-8 h-8 rounded-full bg-cyan-500 text-white flex items-center justify-center font-bold text-sm flex-shrink-0 shadow-[0_0_10px_rgba(6,182,212,0.5)]">
                    {step.number}
                  </div>
                  <div className="flex-1 pt-0.5">
                    <div className="flex items-center gap-1.5 mb-1">
                      <StepDirectionIcon direction={step.direction} />
                      {step.distance && (
                        <span className="text-[11px] font-semibold text-cyan-300 bg-cyan-950/60 px-2 py-0.5 rounded-full border border-cyan-500/20">
                          {step.distance}
                        </span>
                      )}
                    </div>
                    <p className="text-white/90 text-sm leading-relaxed font-medium">
                      {step.text}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* I've Parked Button */}
        <div className="mt-auto pt-4">
          <button 
            onClick={handleIveParked}
            className="w-full bg-gradient-to-r from-cyan-400 to-blue-400 text-white py-4 rounded-2xl font-bold text-base shadow-lg shadow-cyan-900/40 hover:shadow-xl hover:shadow-cyan-900/50 hover:scale-[1.01] transition-all flex items-center justify-center gap-2"
          >
            I've Parked! <NavIcon className="w-5 h-5" />
          </button>
        </div>

      </div>
    </div>
  );
}