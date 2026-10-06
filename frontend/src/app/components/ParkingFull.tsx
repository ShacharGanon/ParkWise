import { useState } from 'react';
import { useNavigate } from 'react-router';
import { ParkingSquare, AlertCircle } from 'lucide-react';

export default function ParkingFull() {
  const navigate = useNavigate();
  const [isChecking, setIsChecking] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleRetry = async () => {
    setIsChecking(true);
    setStatusMessage(null);
    try {
      const response = await fetch('http://localhost:5000/api/spots/availability');
      if (response.ok) {
        const data = await response.json();
        if (data.total_available > 0) {
          navigate('/find-spot');
          return;
        }
      }
      setStatusMessage('Lot is still full. Please try again shortly.');
    } catch {
      setStatusMessage('Unable to check capacity. Please try again.');
    } finally {
      setIsChecking(false);
    }
  };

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
        <h1 className="text-white text-3xl font-bold mb-3">Parking Lot Full</h1>
        <p className="text-white/50 text-base mb-10">
          No parking spots available right now.<br />
          Please try again later.
        </p>

        {statusMessage && (
          <p className="text-red-400 text-xs mb-6 font-medium animate-pulse">
            {statusMessage}
          </p>
        )}

        {/* Retry Button */}
        <button
          onClick={handleRetry}
          disabled={isChecking}
          className="w-full bg-gradient-to-r from-blue-400 to-cyan-300 text-white py-4 rounded-full font-semibold text-lg shadow-lg hover:shadow-xl transition-shadow mb-4 disabled:opacity-75"
        >
          {isChecking ? 'Checking...' : 'Try Again'}
        </button>

        {/* Back to Home Button */}
        <button
          onClick={() => navigate('/')}
          className="w-full bg-white/5 border border-white/10 text-white/60 py-4 rounded-full font-medium text-base hover:bg-white/10 transition-colors"
        >
          Back to Home
        </button>

      </div>
    </div>
  );
}
