import { ArrowLeft, ShoppingCart, Zap, Accessibility } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router';

// 10 spots definition for Floor 1
interface SpotConfig {
  code: string;
  type: 'accessible' | 'electric' | 'regular';
  bay: 'left' | 'right';
}

const GARAGE_SPOTS: SpotConfig[] = [
  { code: 'A01', type: 'accessible', bay: 'left' },
  { code: 'A02', type: 'accessible', bay: 'left' },
  { code: 'A03', type: 'electric', bay: 'left' },
  { code: 'A04', type: 'electric', bay: 'left' },
  { code: 'A05', type: 'regular', bay: 'left' },
  { code: 'A06', type: 'regular', bay: 'right' },
  { code: 'A07', type: 'regular', bay: 'right' },
  { code: 'A08', type: 'regular', bay: 'right' },
  { code: 'A09', type: 'regular', bay: 'right' },
  { code: 'A10', type: 'regular', bay: 'right' },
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
      <div className="relative flex items-center justify-between px-3 py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 text-slate-950 font-bold shadow-[0_0_18px_rgba(34,211,238,0.7)] border-2 border-white animate-pulse">
        <div className="flex items-center gap-1.5">
          {isAccessible && <Accessibility className="w-4 h-4 text-slate-950" strokeWidth={2.5} />}
          {isElectric && <Zap className="w-4 h-4 text-amber-950 fill-amber-950" />}
          <span className="text-sm font-black tracking-wider">{code}</span>
        </div>
        <span className="text-[10px] uppercase font-extrabold tracking-widest bg-slate-950/20 px-1.5 py-0.5 rounded">
          שלך
        </span>
      </div>
    );
  }

  // Available / default styling
  return (
    <div className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-white/5 border border-white/10 hover:border-white/20 transition-all">
      <div className="flex items-center gap-1.5">
        {isAccessible && <Accessibility className="w-3.5 h-3.5 text-blue-400" />}
        {isElectric && <Zap className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />}
        <span className="text-xs font-semibold text-white/80">{code}</span>
      </div>
      <span className="text-[9px] font-medium text-emerald-400/90 bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20">
        פנוי
      </span>
    </div>
  );
}

export default function SpotAssigned() {
  const navigate = useNavigate();
  const location = useLocation();

  const allocation = location.state?.allocation;
  const assignedSpot = (allocation?.assigned_spot || location.state?.assignedSpot || 'A01').toUpperCase().trim();
  const vehicleType = location.state?.vehicleType || 'REGULAR';
  const distance = allocation?.distance || (assignedSpot <= 'A05' ? 7.0 : 10.5);

  const leftBaySpots = GARAGE_SPOTS.filter((s) => s.bay === 'left');
  const rightBaySpots = GARAGE_SPOTS.filter((s) => s.bay === 'right');

  return (
    <div className="size-full bg-gradient-to-br from-slate-950 via-blue-950 to-indigo-950">
      <div className="w-full max-w-md h-full mx-auto flex flex-col px-5 py-8">

        {/* Header */}
        <div className="flex items-center justify-between mb-4">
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
            חניה פעילה
          </div>
        </div>

        {/* Spot Number Card */}
        <div className="text-center mb-4">
          <div className="inline-flex flex-col items-center bg-white/10 backdrop-blur-md rounded-2xl px-8 py-3.5 border border-white/20 shadow-xl w-full">
            <span className="text-white/60 text-xs uppercase tracking-widest mb-1">החניה המיועדת עבורך</span>
            <span className="text-cyan-300 text-6xl font-black leading-none tracking-tight">{assignedSpot}</span>
          </div>
        </div>

        {/* 10-Spot Parking Lot Map */}
        <div className="bg-indigo-900/40 backdrop-blur-md rounded-2xl p-4 border border-white/10 shadow-2xl mb-4 flex-1 flex flex-col justify-between">
          {/* Entrance */}
          <div className="flex items-center justify-center gap-2 mb-2 pb-1 border-b border-white/10">
            <span className="text-cyan-300 text-xs font-bold tracking-wider">Entry Gate</span>
          </div>

          {/* Garage Layout: Left Bay (A01-A05) | Driving Lane | Right Bay (A06-A10) */}
          <div className="grid grid-cols-7 gap-2 items-stretch py-1 flex-1">
            {/* Left Bay (3 cols) */}
            <div className="col-span-3 flex flex-col justify-between gap-1.5">
              {leftBaySpots.map((spot) => (
                <SpotCell
                  key={spot.code}
                  code={spot.code}
                  type={spot.type}
                  isAssigned={spot.code === assignedSpot}
                />
              ))}
            </div>

            {/* Central Driving Lane (1 col) */}
            <div className="col-span-1 flex flex-col items-center justify-around py-2 border-x border-dashed border-cyan-400/30 bg-indigo-950/40 rounded-lg">
              <span className="text-[9px] text-cyan-400 font-bold rotate-90 tracking-widest uppercase">נתיב</span>
              <span className="text-cyan-400 text-sm animate-bounce">↓</span>
              <span className="text-cyan-400 text-sm animate-bounce">↓</span>
              <span className="text-[9px] text-cyan-400 font-bold rotate-90 tracking-widest uppercase">נסיעה</span>
            </div>

            {/* Right Bay (3 cols) */}
            <div className="col-span-3 flex flex-col justify-between gap-1.5">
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
            נווט לחניה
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
