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

const parkingSections: SpotType[][] = [
  // Section A — top two rows facing each other
  ['disabled', 'occupied', 'available', 'occupied', 'available', 'occupied', 'available', 'occupied'],
  ['disabled', 'available', 'occupied', 'available', 'occupied', 'available', 'occupied', 'available'],
  // Section B
  ['disabled', 'occupied', 'available', 'assigned', 'occupied', 'available', 'occupied', 'available'],
  ['occupied', 'available', 'occupied', 'available', 'occupied', 'electric', 'available', 'occupied'],
  // Section C
  ['disabled', 'available', 'occupied', 'available', 'occupied', 'available', 'occupied', 'available'],
  ['occupied', 'available', 'occupied', 'available', 'occupied', 'available', 'electric', 'occupied'],
];

// Group into sections of 2 rows with a lane between
const sections = [
  parkingSections.slice(0, 2),
  parkingSections.slice(2, 4),
  parkingSections.slice(4, 6),
];

function SpotCell({ type, label }: { type: SpotType; label?: string }) {
  const base = 'relative rounded-md flex items-center justify-center transition-transform';

  const styles: Record<SpotType, string> = {
    available: `${base} bg-emerald-400/90 shadow-[0_2px_6px_rgba(52,211,153,0.5)]`,
    occupied:  `${base} bg-indigo-700/70`,
    electric:  `${base} bg-sky-400/90 shadow-[0_2px_6px_rgba(56,189,248,0.5)]`,
    assigned:  `${base} bg-cyan-300 ring-2 ring-white ring-offset-1 ring-offset-transparent shadow-[0_0_12px_rgba(103,232,249,0.8)]`,
    disabled:  `${base} bg-blue-500/90 shadow-[0_2px_6px_rgba(59,130,246,0.5)]`,
  };

  return (
    <div className={`${styles[type]} w-8 h-9`}>
      {type === 'disabled' && <Accessibility className="w-3.5 h-3.5 text-white" strokeWidth={2.5} />}
      {type === 'electric' && <Zap className="w-3 h-3 text-white" strokeWidth={2.5} />}
      {type === 'assigned' && <span className="text-[8px] font-black text-indigo-900">{label || 'B01'}</span>}
    </div>
  );
}

function ParkingLane() {
  return (
    <div className="flex items-center justify-center my-1">
      <div className="flex-1 border-t-2 border-dashed border-white/15" />
      <span className="mx-2 text-[10px] text-white/30 uppercase tracking-widest">lane</span>
      <div className="flex-1 border-t-2 border-dashed border-white/15" />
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
    'B01'
  ).toUpperCase();

  const [steps, setSteps] = useState<NavigationStep[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Fallback instructions if server is unreachable
  const fallbackSteps: NavigationStep[] = [
    {
      number: 1,
      text: 'Drive straight 20m from the main entrance along the central lane.',
      direction: 'straight',
      distance: '20m',
    },
    {
      number: 2,
      text: `Keep right at Intersection 1 into Aisle ${assignedSpot[0] || 'B'} (follow one-way traffic).`,
      direction: 'turn_right',
      distance: '15m',
    },
    {
      number: 3,
      text: `Spot ${assignedSpot} is on your left, marked with cyan indicator.`,
      direction: 'arrive',
      distance: '5m',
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
          // If steps are objects
          if (typeof data.steps[0] === 'object') {
            setSteps(data.steps);
          } else {
            // If raw strings, format them into step cards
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
      <div className="w-full max-w-md h-full mx-auto flex flex-col px-5 py-8">

        {/* Header */}
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate('/spot-assigned', { state: location.state })}
              className="w-10 h-10 rounded-xl bg-white/10 backdrop-blur flex items-center justify-center hover:bg-white/20 transition-colors"
            >
              <X className="w-5 h-5 text-white" />
            </button>
            <h1 className="text-white text-lg font-semibold">Navigation → {assignedSpot}</h1>
          </div>
          <div className="px-2.5 py-1 rounded-full bg-white/10 text-cyan-300 text-[11px] font-medium flex items-center gap-1 border border-cyan-400/20">
            <span>Indoor Guidance</span>
          </div>
        </div>

        {/* Parking Lot Map */}
        <div className="bg-indigo-900/50 backdrop-blur-md rounded-2xl p-4 border border-white/10 shadow-2xl mb-5 flex flex-col justify-center relative overflow-hidden">
          
          {/* Active Navigation Path (Visual indicator) */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-32 h-32 border-l-2 border-b-2 border-cyan-400 rounded-bl-xl opacity-50 z-0 pointer-events-none blur-[1px]"></div>
          
          <div className="relative z-10">
            {/* Entrance label */}
            <div className="flex items-center gap-2 mb-3">
              <div className="flex-1 h-px bg-white/20" />
              <span className="text-white/40 text-[10px] uppercase tracking-widest">כניסה (Entry)</span>
              <div className="flex-1 h-px bg-white/20" />
            </div>

            <div className="space-y-0">
              {sections.map((sectionRows, sIdx) => (
                <div key={sIdx}>
                  {/* Section rows */}
                  {sectionRows.map((row, rIdx) => (
                    <div key={rIdx} className="flex gap-1.5 justify-center mb-1.5">
                      {row.map((spot, cIdx) => (
                        <SpotCell
                          key={`${sIdx}-${rIdx}-${cIdx}`}
                          type={spot}
                          label={spot === 'assigned' ? assignedSpot : undefined}
                        />
                      ))}
                    </div>
                  ))}
                  {/* Driving lane between sections */}
                  {sIdx < sections.length - 1 && <ParkingLane />}
                </div>
              ))}
            </div>

            {/* Exit label */}
            <div className="flex items-center gap-2 mt-3">
              <div className="flex-1 h-px bg-white/20" />
              <span className="text-white/40 text-[10px] uppercase tracking-widest">יציאה (Exit)</span>
              <div className="flex-1 h-px bg-white/20" />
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