import { ArrowLeft, ShoppingCart, Zap, Accessibility } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router';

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

export default function SpotAssigned() {
  const navigate = useNavigate();
  const location = useLocation();

  const allocation = location.state?.allocation;
  const assignedSpot = allocation?.assigned_spot || location.state?.assignedSpot || 'A01';
  const vehicleType = location.state?.vehicleType || 'REGULAR';

  return (
    <div className="size-full bg-gradient-to-br from-slate-950 via-blue-950 to-indigo-950">
      <div className="w-full max-w-md h-full mx-auto flex flex-col px-5 py-8">

        {/* Header */}
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate('/find-spot')}
              className="w-10 h-10 rounded-xl bg-white/10 backdrop-blur flex items-center justify-center hover:bg-white/20 transition-colors"
            >
              <ArrowLeft className="w-5 h-5 text-white" />
            </button>
            <h1 className="text-white text-lg font-semibold">מפת החניון</h1>
          </div>
          <div className="px-3 py-1.5 rounded-full bg-emerald-500/80 backdrop-blur text-white text-xs font-bold flex items-center gap-1.5 shadow-lg shadow-emerald-900/40">
            <div className="w-2 h-2 rounded-full bg-white animate-pulse" />
            פנוי
          </div>
        </div>

        {/* Spot Number */}
        <div className="text-center mb-5">
          <div className="inline-flex flex-col items-center bg-white/10 backdrop-blur-md rounded-2xl px-8 py-4 border border-white/20 shadow-xl">
            <span className="text-white/60 text-xs uppercase tracking-widest mb-1">החניה שלך</span>
            <span className="text-white text-7xl font-black leading-none tracking-tight">{assignedSpot}</span>
            <div className="flex items-center gap-2 mt-3">
              <button className="px-3 py-1 rounded-full bg-indigo-600/60 text-white text-xs font-semibold flex items-center gap-1 hover:bg-indigo-600/80 transition-colors">
                <ShoppingCart className="w-3 h-3" /> קרוב לקניות
              </button>
              <button className="px-3 py-1 rounded-full bg-sky-600/60 text-white text-xs font-semibold flex items-center gap-1 hover:bg-sky-600/80 transition-colors">
                <Zap className="w-3 h-3" /> טעינה
              </button>
            </div>
          </div>
        </div>

        {/* Parking Lot Map */}
        <div className="bg-indigo-900/50 backdrop-blur-md rounded-2xl p-4 border border-white/10 shadow-2xl mb-5 flex-1 flex flex-col justify-center">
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
            <span className="text-white/40 text-[10px] uppercase tracking-widest">יציאה</span>
            <div className="flex-1 h-px bg-white/20" />
          </div>

          {/* Legend */}
          <div className="grid grid-cols-4 gap-1.5 mt-4">
            {[
              { color: 'bg-cyan-300', label: 'החניה שלך' },
              { color: 'bg-emerald-400', label: 'פנוי' },
              { color: 'bg-indigo-700', label: 'תפוס' },
              { color: 'bg-blue-500', label: 'Accessible' },
            ].map(({ color, label }) => (
              <div key={label} className="flex items-center gap-1.5">
                <div className={`w-3 h-3 rounded-sm flex-shrink-0 ${color}`} />
                <span className="text-white/60 text-[10px] leading-tight">{label}</span>
              </div>
            ))}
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
            נווט לחניה ✦
          </button>
          <button
            onClick={() => navigate('/find-spot')}
            className="w-full bg-white/10 backdrop-blur text-white/80 py-3.5 rounded-2xl font-semibold text-sm hover:bg-white/15 transition-colors border border-white/10"
          >
            בטל
          </button>
          <p className="text-center text-cyan-300/80 text-xs">הטיימר יתחיל לאחר הניווט</p>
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
