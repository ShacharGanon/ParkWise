import { useState } from 'react';
import { useNavigate, useLocation } from 'react-router';
import { API_BASE_URL } from '../config';
import { AlertTriangle, Car, Zap, Accessibility, CheckCircle2, RotateCw, Loader2 } from 'lucide-react';

export default function ActiveSession() {
  const navigate = useNavigate();
  const location = useLocation();

  const assignedSpot = (
    location.state?.assignedSpot ||
    location.state?.allocation?.assigned_spot ||
    'A01'
  ).toUpperCase().trim();

  const reservationId =
    location.state?.allocation?.reservation_id ||
    location.state?.reservation_id;

  // Derive row and number/column from spot code (e.g. A04 -> Row A, Column 4)
  const row = assignedSpot.charAt(0) || 'A';
  const rawNum = assignedSpot.slice(1);
  const columnNumber = parseInt(rawNum, 10) || rawNum || '1';

  // Spot Type resolution (support uppercase/lowercase and live spot definition)
  const incomingType = (
    location.state?.allocation?.spot_type ||
    location.state?.spot_type ||
    location.state?.vehicleType ||
    'REGULAR'
  ).toUpperCase();

  const isAccessible = incomingType === 'ACCESSIBLE' || incomingType === 'HANDICAPPED';
  const isElectric = incomingType === 'ELECTRIC' || incomingType === 'EV';
  const vehicleTypeToRequest = isAccessible ? 'ACCESSIBLE' : isElectric ? 'ELECTRIC' : 'REGULAR';

  const [isReporting, setIsReporting] = useState(false);
  const [issueReported, setIssueReported] = useState(false);
  const [isReallocating, setIsReallocating] = useState(false);

  // Report issue to backend and mark spot as ISSUE
  const handleReportIssue = async () => {
    setIsReporting(true);
    try {
      await fetch(`${API_BASE_URL}/api/booking/report-issue`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          spot_code: assignedSpot,
          reservation_id: reservationId,
          user_id: 1,
          reason: 'Spot Blocked or Occupied by Another Vehicle',
        }),
      });
      setIssueReported(true);
    } catch (err) {
      console.warn('[ActiveSession] Issue report failed, displaying local feedback:', err);
      setIssueReported(true);
    } finally {
      setIsReporting(false);
    }
  };

  // Reallocate a new alternative spot and navigate back to SpotAssigned
  const handleReallocateSpot = async () => {
    setIsReallocating(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/booking/reserve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          driver_id: 'drv_101',
          vehicle_type: vehicleTypeToRequest,
        }),
      });

      const data = await response.json();

      if (data.status === 'full' || !data.assigned_spot) {
        navigate('/parking-full', {
          state: {
            message: 'All remaining spots for your vehicle category are currently taken.',
            vehicleType: vehicleTypeToRequest,
          },
        });
      } else {
        navigate('/spot-assigned', {
          state: {
            allocation: data,
            vehicleType: vehicleTypeToRequest,
            isFallback: data.is_fallback,
            fallbackNotice: data.fallback_notice,
          },
        });
      }
    } catch (err) {
      console.warn('[ActiveSession] Reallocation request failed:', err);
      navigate('/find-spot');
    } finally {
      setIsReallocating(false);
    }
  };

  return (
    <div dir="ltr" style={{ direction: 'ltr', textAlign: 'left' }} className="size-full bg-gradient-to-br from-slate-950 via-blue-950 to-indigo-950 font-sans">
      <div dir="ltr" style={{ direction: 'ltr', textAlign: 'left' }} className="w-full max-w-md h-full mx-auto flex flex-col px-6 py-10">
        
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <h1 className="text-white text-xl font-bold">Active Session</h1>
          <div className="flex items-center gap-2 bg-green-900/40 text-green-400 px-3 py-1.5 rounded-full text-xs font-semibold border border-green-500/30 shadow-[0_0_10px_rgba(34,197,94,0.2)]">
            <div className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse"></div>
            Parked
          </div>
        </div>

        {/* Details Grid */}
        <div className="space-y-3 mb-8">
          {/* Main Spot Card */}
          <div className="bg-white/5 border border-white/10 rounded-3xl p-5 flex items-center justify-between backdrop-blur-md shadow-xl">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-cyan-400 to-blue-500 flex items-center justify-center shadow-[0_0_15px_rgba(56,189,248,0.4)]">
                {isAccessible ? (
                  <Accessibility className="text-slate-950 w-6 h-6" strokeWidth={2.5} />
                ) : isElectric ? (
                  <Zap className="text-amber-950 fill-amber-950 w-6 h-6" />
                ) : (
                  <Car className="text-slate-950 w-6 h-6" strokeWidth={2} />
                )}
              </div>
              <div>
                <div className="text-xs font-medium text-white/60 mb-0.5">Your spot</div>
                <div className="text-2xl font-bold text-white tracking-wide">{assignedSpot}</div>
              </div>
            </div>
            <div className="text-right pr-2">
              <div className="text-xs font-medium text-white/60 mb-0.5">Row</div>
              <div className="text-xl font-bold text-cyan-400">{row}</div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {/* Column Card */}
            <div className="bg-white/5 border border-white/10 rounded-3xl p-4 flex flex-col items-center justify-center py-6 backdrop-blur-md">
              <div className="text-[10px] font-bold tracking-[0.1em] text-white/60 mb-2 uppercase">Column</div>
              <div className="text-2xl font-bold text-white">{columnNumber}</div>
            </div>

            {/* Type Card */}
            <div className="bg-white/5 border border-white/10 rounded-3xl p-4 flex flex-col items-center justify-center py-6 backdrop-blur-md">
              <div className="text-[10px] font-bold tracking-[0.1em] text-white/60 mb-2 uppercase">Type</div>
              {isAccessible ? (
                <div className="flex flex-col items-center gap-1">
                  <Accessibility className="w-7 h-7 text-blue-400" strokeWidth={2} />
                  <span className="text-[10px] font-semibold text-blue-400 uppercase">Accessible</span>
                </div>
              ) : isElectric ? (
                <div className="flex flex-col items-center gap-1">
                  <Zap className="w-7 h-7 text-amber-400 fill-amber-400" />
                  <span className="text-[10px] font-semibold text-amber-400 uppercase">Electric</span>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-1">
                  <Car className="w-7 h-7 text-emerald-400" strokeWidth={2} />
                  <span className="text-[10px] font-semibold text-emerald-400 uppercase">Regular</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="space-y-3">
          {issueReported ? (
            <div className="space-y-3">
              <div className="w-full bg-amber-500/15 border border-amber-500/30 text-amber-300 py-3 px-4 rounded-2xl text-xs font-medium flex items-center justify-center gap-2 backdrop-blur-md">
                <CheckCircle2 className="w-4 h-4 text-amber-400 flex-shrink-0" />
                <span>Issue reported! Spot {assignedSpot} marked with an issue.</span>
              </div>

              {/* Reallocate Spot Prompt & Action */}
              <button
                onClick={handleReallocateSpot}
                disabled={isReallocating}
                className="w-full bg-gradient-to-r from-cyan-400 to-blue-500 text-slate-950 py-3.5 rounded-2xl font-bold text-sm shadow-lg shadow-cyan-950/40 hover:opacity-90 transition-all flex items-center justify-center gap-2"
              >
                {isReallocating ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-slate-950" />
                    <span>Allocating new spot...</span>
                  </>
                ) : (
                  <>
                    <RotateCw className="w-4 h-4 text-slate-950" />
                    <span>Assign Me Another Spot</span>
                  </>
                )}
              </button>
            </div>
          ) : (
            <button
              onClick={handleReportIssue}
              disabled={isReporting}
              className="w-full bg-white/5 hover:bg-white/10 border border-white/10 text-white/80 py-4 rounded-3xl font-medium text-[15px] transition-all flex items-center justify-center gap-2 backdrop-blur-md hover:border-amber-400/30"
            >
              {isReporting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                  <span>Reporting issue...</span>
                </>
              ) : (
                <>
                  <AlertTriangle className="w-4 h-4 text-amber-400" />
                  <span>Spot Issue</span>
                </>
              )}
            </button>
          )}

          <div className="flex justify-center pt-2">
            <button
              onClick={() => navigate('/')}
              className="text-red-400/90 hover:text-red-300 font-medium text-sm transition-colors py-2 px-6"
            >
              End Session
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
