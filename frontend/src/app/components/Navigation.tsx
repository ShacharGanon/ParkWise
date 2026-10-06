import { X, ChevronRight, Zap, Accessibility, Navigation as NavIcon } from 'lucide-react';
import { useNavigate } from 'react-router';

type SpotType = 'available' | 'occupied' | 'electric' | 'assigned' | 'disabled';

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

function SpotCell({ type }: { type: SpotType }) {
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
      {type === 'assigned' && <span className="text-[8px] font-black text-indigo-900">B01</span>}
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

export default function Navigation() {
  const navigate = useNavigate();

  const navigationSteps = [
    { number: 1, text: 'Turn left when you see the exit' },
    { number: 2, text: 'Keep right, then the first turn — Column E' },
    { number: 3, text: 'Spot B01 will be on your left — spot B01 (at the top)' },
  ];

  return (
    <div className="size-full bg-gradient-to-br from-slate-950 via-blue-950 to-indigo-950">
      <div className="w-full max-w-md h-full mx-auto flex flex-col px-5 py-8">

        {/* Header */}
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate('/spot-assigned')}
              className="w-10 h-10 rounded-xl bg-white/10 backdrop-blur flex items-center justify-center hover:bg-white/20 transition-colors"
            >
              <X className="w-5 h-5 text-white" />
            </button>
            <h1 className="text-white text-lg font-semibold">Navigation → B01</h1>
          </div>
        </div>

        {/* Parking Lot Map */}
        <div className="bg-indigo-900/50 backdrop-blur-md rounded-2xl p-4 border border-white/10 shadow-2xl mb-5 flex flex-col justify-center relative overflow-hidden">
          
          {/* Active Navigation Path (Mock) */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-32 h-32 border-l-2 border-b-2 border-cyan-400 rounded-bl-xl opacity-50 z-0 pointer-events-none blur-[1px]"></div>
          
          <div className="relative z-10">
            {/* Entrance label */}
            <div className="flex items-center gap-2 mb-3">
              <div className="flex-1 h-px bg-white/20" />
              <span className="text-white/40 text-[10px] uppercase tracking-widest">כניסה</span>
              <div className="flex-1 h-px bg-white/20" />
            </div>

            <div className="space-y-0">
              {sections.map((sectionRows, sIdx) => (
                <div key={sIdx}>
                  {/* Section rows */}
                  {sectionRows.map((row, rIdx) => (
                    <div key={rIdx} className="flex gap-1.5 justify-center mb-1.5">
                      {row.map((spot, cIdx) => (
                        <SpotCell key={`${sIdx}-${rIdx}-${cIdx}`} type={spot} />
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
              <span className="text-white/40 text-[10px] uppercase tracking-widest">יציאה</span>
              <div className="flex-1 h-px bg-white/20" />
            </div>
          </div>
        </div>

        {/* Navigation Steps */}
        <div className="mb-6 flex-1">
          <h2 className="text-white/70 text-sm uppercase tracking-wide mb-3">Navigation Steps</h2>
          <div className="space-y-3">
            {navigationSteps.map((step) => (
              <div
                key={step.number}
                className="flex items-start gap-3 bg-white/5 border border-white/10 backdrop-blur rounded-xl p-4"
              >
                <div className="w-8 h-8 rounded-full bg-cyan-500 text-white flex items-center justify-center font-bold text-sm flex-shrink-0 shadow-[0_0_10px_rgba(6,182,212,0.5)]">
                  {step.number}
                </div>
                <p className="text-white/90 text-sm leading-relaxed flex-1 pt-1 font-medium">
                  {step.text}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* I've Parked Button */}
        <div className="mt-auto pt-4">
          <button 
            onClick={() => navigate('/active-session')}
            className="w-full bg-gradient-to-r from-cyan-400 to-blue-400 text-white py-4 rounded-2xl font-bold text-base shadow-lg shadow-cyan-900/40 hover:shadow-xl hover:shadow-cyan-900/50 hover:scale-[1.01] transition-all flex items-center justify-center gap-2"
          >
            I've Parked! <NavIcon className="w-5 h-5" />
          </button>
        </div>

      </div>
    </div>
  );
}