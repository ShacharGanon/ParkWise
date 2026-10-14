import { useState, useEffect } from 'react';
import {
  X,
  ArrowUp,
  CornerUpLeft,
  CornerUpRight,
  MapPin,
  Zap,
  Accessibility,
  Navigation as NavIcon,
  Loader2,
} from 'lucide-react';
import { useNavigate, useLocation } from 'react-router';

type SpotType = 'available' | 'occupied' | 'electric' | 'assigned' | 'disabled';

interface NavigationStep {
  number: number;
  text: string;
  direction?: 'straight' | 'turn_left' | 'turn_right' | 'arrive';
  distance?: string;
}

interface SpotConfig {
  code: string;
  type: 'accessible' | 'electric' | 'regular';
  bay: 'left' | 'right';
  bayIndex: number; // 0 to 4
}

const GARAGE_SPOTS: SpotConfig[] = [
  { code: 'A01', type: 'accessible', bay: 'left', bayIndex: 0 },
  { code: 'A02', type: 'accessible', bay: 'left', bayIndex: 1 },
  { code: 'A03', type: 'electric', bay: 'left', bayIndex: 2 },
  { code: 'A04', type: 'electric', bay: 'left', bayIndex: 3 },
  { code: 'A05', type: 'regular', bay: 'left', bayIndex: 4 },
  { code: 'A06', type: 'regular', bay: 'right', bayIndex: 0 },
  { code: 'A07', type: 'regular', bay: 'right', bayIndex: 1 },
  { code: 'A08', type: 'regular', bay: 'right', bayIndex: 2 },
  { code: 'A09', type: 'regular', bay: 'right', bayIndex: 3 },
  { code: 'A10', type: 'regular', bay: 'right', bayIndex: 4 },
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

  if (isAssigned) {
    return (
      <div className="relative flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-gradient-to-r from-cyan-400 to-blue-500 text-slate-950 font-bold shadow-[0_0_15px_rgba(34,211,238,0.8)] border border-white animate-pulse">
        <div className="flex items-center gap-1">
          {isAccessible && <Accessibility className="w-3.5 h-3.5 text-slate-950" strokeWidth={2.5} />}
          {isElectric && <Zap className="w-3.5 h-3.5 text-amber-950 fill-amber-950" />}
          <span className="text-xs font-black">{code}</span>
        </div>
        <span className="text-[8px] uppercase font-black bg-slate-950/20 px-1 rounded">
          יעד
        </span>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-white/5 border border-white/10">
      <div className="flex items-center gap-1">
        {isAccessible && <Accessibility className="w-3 h-3 text-blue-400" />}
        {isElectric && <Zap className="w-3 h-3 text-amber-400 fill-amber-400" />}
        <span className="text-[11px] font-medium text-white/70">{code}</span>
      </div>
      <span className="text-[8px] text-emerald-400/80 bg-emerald-500/10 px-1 rounded">
        פנוי
      </span>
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

  const leftBaySpots = GARAGE_SPOTS.filter((s) => s.bay === 'left');
  const rightBaySpots = GARAGE_SPOTS.filter((s) => s.bay === 'right');
  const targetSpotConfig = GARAGE_SPOTS.find((s) => s.code === assignedSpot) || GARAGE_SPOTS[0];

  // Fallback instructions if server is unreachable
  const fallbackSteps: NavigationStep[] = [
    {
      number: 1,
      text: 'Drive straight 15m from the main entrance along the central lane.',
      direction: 'straight',
      distance: '15m',
    },
    {
      number: 2,
      text: `Follow the central lane and turn ${targetSpotConfig.bay} towards bay ${assignedSpot}.`,
      direction: targetSpotConfig.bay === 'left' ? 'turn_left' : 'turn_right',
      distance: '8m',
    },
    {
      number: 3,
      text: `Spot ${assignedSpot} is on your ${targetSpotConfig.bay}, marked with cyan indicator.`,
      direction: 'arrive',
      distance: '3m',
    },
  ];

  useEffect(() => {
    let isMounted = true;
    setIsLoading(true);

    fetch(`http://localhost:5000/api/navigation/route?assigned_spot=${assignedSpot}&user_id=1`)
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
    <div className="size-full bg-gradient-to-br from-slate-950 via-blue-950 to-indigo-950">
      <div className="w-full max-w-md h-full mx-auto flex flex-col px-5 py-6">

        {/* Header */}
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate('/spot-assigned', { state: location.state })}
              className="w-9 h-9 rounded-xl bg-white/10 backdrop-blur flex items-center justify-center hover:bg-white/20 transition-colors"
            >
              <X className="w-4 h-4 text-white" />
            </button>
            <h1 className="text-white text-base font-semibold">ניווט לחניה {assignedSpot}</h1>
          </div>
          <div className="px-2.5 py-1 rounded-full bg-white/10 text-cyan-300 text-[11px] font-medium flex items-center gap-1 border border-cyan-400/20">
            <span>Indoor Guidance</span>
          </div>
        </div>

        {/* Parking Lot Map with Active Route Path */}
        <div className="bg-indigo-900/40 backdrop-blur-md rounded-2xl p-3 border border-white/10 shadow-2xl mb-3 flex flex-col justify-between relative overflow-hidden">
          
          {/* Entrance header */}
          <div className="flex items-center justify-center gap-2 mb-2 pb-1 border-b border-white/10">
            <span className="text-cyan-300 text-[11px] font-bold tracking-wider">
              Entry Gate
            </span>
          </div>

          {/* Garage Layout: Left Bay (A01-A05) | Central Lane with Path | Right Bay (A06-A10) */}
          <div className="grid grid-cols-7 gap-2 items-stretch py-1 relative">
            
            {/* Left Bay (3 cols) */}
            <div className="col-span-3 flex flex-col justify-between gap-1">
              {leftBaySpots.map((spot) => (
                <SpotCell
                  key={spot.code}
                  code={spot.code}
                  type={spot.type}
                  isAssigned={spot.code === assignedSpot}
                />
              ))}
            </div>

            {/* Central Driving Lane with Dynamic Route Overlay (1 col) */}
            <div className="col-span-1 relative flex flex-col items-center justify-between py-1 border-x border-dashed border-cyan-400/30 bg-indigo-950/40 rounded-lg overflow-hidden">
              <span className="text-[8px] text-cyan-400/80 font-bold uppercase">נתיב</span>
              
              {/* Animated Route Flow Dots */}
              <div className="flex flex-col items-center gap-2 py-1 z-10">
                <div className="w-2 h-2 rounded-full bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,1)] animate-ping" />
                <div className="w-1.5 h-1.5 rounded-full bg-cyan-300/80" />
                <div className="w-1.5 h-1.5 rounded-full bg-cyan-300/60" />
                <span className="text-cyan-300 text-xs font-bold">↓</span>
              </div>

              {/* Turn Indicator pointing to the target bay */}
              <div className="text-[9px] text-cyan-300 font-black animate-pulse">
                {targetSpotConfig.bay === 'left' ? '← פנה' : 'פנה →'}
              </div>
            </div>

            {/* Right Bay (3 cols) */}
            <div className="col-span-3 flex flex-col justify-between gap-1">
              {rightBaySpots.map((spot) => (
                <SpotCell
                  key={spot.code}
                  code={spot.code}
                  type={spot.type}
                  isAssigned={spot.code === assignedSpot}
                />
              ))}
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
            onClick={() =>
              navigate('/active-session', {
                state: {
                  ...location.state,
                  assignedSpot,
                },
              })
            }
            className="w-full bg-gradient-to-r from-cyan-400 to-blue-400 text-white py-4 rounded-2xl font-bold text-base shadow-lg shadow-cyan-900/40 hover:shadow-xl hover:shadow-cyan-900/50 hover:scale-[1.01] transition-all flex items-center justify-center gap-2"
          >
            I've Parked! <NavIcon className="w-5 h-5" />
          </button>
        </div>

      </div>
    </div>
  );
}