import { Menu, Car, Zap, Accessibility } from 'lucide-react';
import { useNavigate } from 'react-router';

export default function FindSpot() {
  const navigate = useNavigate();

  return (
    <div className="size-full bg-gradient-to-br from-slate-950 via-blue-950 to-indigo-950">
      <div className="w-full max-w-md h-full mx-auto flex flex-col px-6 py-8">

        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-3">
            <button className="w-10 h-10 rounded-lg bg-white/10 backdrop-blur flex items-center justify-center">
              <Menu className="w-5 h-5 text-white" />
            </button>
            <h1 className="text-white text-xl font-semibold">Find a Spot</h1>
          </div>
        </div>

        {/* Available Spots Circle */}
        <div className="flex items-center justify-center mb-8">
          <div className="w-40 h-40 rounded-full bg-gradient-to-br from-cyan-400/30 to-blue-500/30 backdrop-blur flex flex-col items-center justify-center border-4 border-cyan-300/50">
            <div className="text-5xl font-bold text-white">29</div>
            <div className="text-sm text-cyan-200 uppercase tracking-wide">Spots</div>
          </div>
        </div>

        {/* MY CAR Section */}
        <div className="mb-6">
          <label className="text-white/70 text-sm mb-2 block uppercase tracking-wide">My Car</label>
          <div className="grid grid-cols-3 gap-3">
            <button className="aspect-square rounded-xl bg-indigo-700/60 backdrop-blur flex flex-col items-center justify-center gap-2 hover:bg-indigo-700/80 transition-colors">
              <Car className="w-8 h-8 text-cyan-300" />
              <span className="text-white text-xs font-medium">Sedan</span>
            </button>
            <button className="aspect-square rounded-xl bg-purple-700/60 backdrop-blur flex flex-col items-center justify-center gap-2 hover:bg-purple-700/80 transition-colors">
              <Zap className="w-8 h-8 text-yellow-300" />
              <span className="text-white text-xs font-medium">Electric</span>
            </button>
            <button className="aspect-square rounded-xl bg-blue-700/60 backdrop-blur flex flex-col items-center justify-center gap-2 hover:bg-blue-700/80 transition-colors">
              <Accessibility className="w-8 h-8 text-blue-200" />
              <span className="text-white text-xs font-medium">Accessible</span>
            </button>
          </div>
        </div>

        {/* Find My Spot Button */}
        <div className="mt-auto pt-6">
          <button
            onClick={() => navigate('/spot-assigned')}
            className="w-full bg-gradient-to-r from-blue-400 to-cyan-300 text-white py-4 rounded-full font-semibold text-lg shadow-lg hover:shadow-xl transition-shadow"
          >
            Find My Spot
          </button>
        </div>

      </div>
    </div>
  );
}
