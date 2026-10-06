import { useNavigate } from 'react-router';
import { Navigation as NavIcon, AlertTriangle, Car } from 'lucide-react';

export default function ActiveSession() {
  const navigate = useNavigate();

  return (
    <div className="size-full bg-gradient-to-br from-slate-950 via-blue-950 to-indigo-950 font-sans">
      <div className="w-full max-w-md h-full mx-auto flex flex-col px-6 py-10">
        
        {/* Header */}
        <div className="flex items-center justify-between mb-12">
          <h1 className="text-white text-xl font-bold">Active Session</h1>
          <div className="flex items-center gap-2 bg-green-900/40 text-green-400 px-3 py-1.5 rounded-full text-xs font-semibold border border-green-500/30">
            <div className="w-1.5 h-1.5 rounded-full bg-green-400"></div>
            Parked
          </div>
        </div>

        {/* Details Grid */}
        <div className="space-y-3 mb-8">
          {/* Main Spot Card */}
          <div className="bg-white/5 border border-white/10 rounded-3xl p-4 flex items-center justify-between backdrop-blur-md">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-400 to-cyan-300 flex items-center justify-center shadow-[0_0_15px_rgba(56,189,248,0.4)]">
                <Car className="text-white w-6 h-6" strokeWidth={1.5} />
              </div>
              <div>
                <div className="text-xs font-medium text-white/60 mb-0.5">Your spot</div>
                <div className="text-2xl font-bold text-white">B01</div>
              </div>
            </div>
            <div className="text-right pr-2">
              <div className="text-xs font-medium text-white/60 mb-0.5">Row</div>
              <div className="text-xl font-bold text-green-400">B</div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {/* Column Card */}
            <div className="bg-white/5 border border-white/10 rounded-3xl p-4 flex flex-col items-center justify-center py-6 backdrop-blur-md">
              <div className="text-[10px] font-bold tracking-[0.1em] text-white/60 mb-2 uppercase">Column</div>
              <div className="text-2xl font-bold text-white">1</div>
            </div>

            {/* Type Card */}
            <div className="bg-white/5 border border-white/10 rounded-3xl p-4 flex flex-col items-center justify-center py-6 backdrop-blur-md">
              <div className="text-[10px] font-bold tracking-[0.1em] text-white/60 mb-2 uppercase">Type</div>
              <Car className="w-7 h-7 text-pink-400/80" strokeWidth={2} />
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="space-y-3">
          <button className="w-full bg-gradient-to-r from-blue-500/40 to-indigo-500/40 hover:from-blue-500/50 hover:to-indigo-500/50 text-white/90 py-4 rounded-3xl font-semibold text-[15px] shadow-lg shadow-blue-500/10 transition-all flex items-center justify-center gap-2 border border-blue-400/30 backdrop-blur-md">
            <NavIcon className="w-4 h-4" />
            Navigate Back to Car
          </button>
          
          <button className="w-full bg-white/5 hover:bg-white/10 border border-white/10 text-white/80 py-4 rounded-3xl font-medium text-[15px] transition-all flex items-center justify-center gap-2 backdrop-blur-md">
            <AlertTriangle className="w-4 h-4" />
            Spot Issue
          </button>
        </div>

        {/* End Session */}
        <div className="mt-6 flex justify-center">
          <button 
            onClick={() => navigate('/')}
            className="text-red-400/90 hover:text-red-300 font-medium text-sm transition-colors py-2 px-4"
          >
            End Session
          </button>
        </div>
      </div>
    </div>
  );
}