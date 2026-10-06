import { ChevronRight, ParkingSquare } from 'lucide-react';
import { useNavigate } from 'react-router';

export default function Welcome() {
  const navigate = useNavigate();

  return (
    <div className="size-full flex items-center justify-center bg-gradient-to-br from-slate-950 via-blue-950 to-indigo-950">
      <div className="w-full max-w-md h-full flex flex-col items-center justify-between px-8 py-16">

        {/* Top Section - Logo and Text */}
        <div className="flex-1 flex flex-col items-center justify-center gap-6">
          {/* App Icon */}
          <div className="w-24 h-24 rounded-3xl bg-gradient-to-br from-blue-400 to-cyan-300 flex items-center justify-center shadow-2xl">
            <ParkingSquare className="w-12 h-12 text-white" strokeWidth={2} />
          </div>

          {/* App Name */}
          <h1 className="text-white text-4xl font-bold tracking-tight">
            ParkWise
          </h1>

          {/* Tagline */}
          <div className="text-center space-y-2">
            <h2 className="text-white text-2xl font-semibold">
              Find Parking.<br />Fast.
            </h2>
            <p className="text-blue-200 text-sm">
              Real-time spot assignment<br />& guided navigation
            </p>
          </div>
        </div>

        {/* Bottom Section - CTA */}
        <div className="w-full space-y-4">
          {/* Get Started Button */}
          <button
            onClick={() => navigate('/find-spot')}
            className="w-full bg-gradient-to-r from-blue-400 to-cyan-300 text-white py-4 rounded-full font-semibold text-lg shadow-lg hover:shadow-xl transition-shadow flex items-center justify-center gap-2"
          >
            Get Started
            <ChevronRight className="w-5 h-5" />
          </button>

          {/* Pagination Dots */}
          <div className="flex items-center justify-center gap-2 pt-4">
            <div className="w-2 h-2 rounded-full bg-white"></div>
            <div className="w-2 h-2 rounded-full bg-white/30"></div>
            <div className="w-2 h-2 rounded-full bg-white/30"></div>
          </div>
        </div>

      </div>
    </div>
  );
}
