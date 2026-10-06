import { useNavigate } from 'react-router';
import { ParkingSquare, AlertCircle } from 'lucide-react';

export default function ParkingFull() {
  const navigate = useNavigate();

  return (
    <div className="size-full bg-gradient-to-br from-slate-950 via-blue-950 to-indigo-950">
      <div className="w-full max-w-md h-full mx-auto flex flex-col items-center justify-center px-8 py-16 text-center">

        {/* Icon */}
        <div className="relative mb-8">
          <div className="w-28 h-28 rounded-3xl bg-white/10 backdrop-blur flex items-center justify-center border border-white/10 shadow-xl">
            <ParkingSquare className="w-14 h-14 text-white/30" strokeWidth={1.5} />
          </div>
          <div className="absolute -bottom-3 -right-3 w-10 h-10 rounded-full bg-red-500 flex items-center justify-center shadow-lg shadow-red-900/50">
            <AlertCircle className="w-5 h-5 text-white" strokeWidth={2} />
          </div>
        </div>

        {/* Text */}
        <h1 className="text-white text-3xl font-bold mb-3">החניון מלא</h1>
        <p className="text-white/50 text-base mb-12">אין חניות פנויות כרגע.<br />אנא נסה שוב מאוחר יותר.</p>

        {/* Retry Button */}
        <button
          onClick={() => navigate('/find-spot')}
          className="w-full bg-gradient-to-r from-blue-400 to-cyan-300 text-white py-4 rounded-full font-semibold text-lg shadow-lg hover:shadow-xl transition-shadow mb-4"
        >
          נסה שוב
        </button>
        <button
          onClick={() => navigate('/')}
          className="w-full bg-white/5 border border-white/10 text-white/60 py-4 rounded-full font-medium text-base hover:bg-white/10 transition-colors"
        >
          חזור לדף הבית
        </button>

      </div>
    </div>
  );
}
