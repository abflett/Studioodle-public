import { useEffect, useState } from 'react';

type SplashProgressProps = {
  completed: number;
  total: number;
  deadline?: number;
  holdDuration: number;
};

function SplashCountdown({ deadline, percent }: { deadline: number; percent: string }) {
  const [tenths, setTenths] = useState(() => Math.max(0, Math.ceil((deadline - performance.now()) / 100)));

  useEffect(() => {
    const timer = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((deadline - performance.now()) / 100));
      setTenths(remaining);
      if (remaining === 0) clearInterval(timer);
    }, 50);
    return () => clearInterval(timer);
  }, [deadline]);

  return <span className={tenths > 0 ? 'splash-progress-label splash-countdown' : 'splash-progress-label'} aria-hidden="true">
    {tenths > 0 ? `${(tenths / 10).toFixed(1)}s` : percent}
  </span>;
}

export function SplashProgress({ completed, total, deadline, holdDuration }: SplashProgressProps) {
  const loading = completed < total;
  const progress = completed / total;
  const percent = `${Math.max(1, Math.floor(progress * 100))}%`;

  return (
    <div
      className="splash-progress"
      role={loading ? 'progressbar' : undefined}
      aria-label={loading ? 'Preparing Studioodle' : undefined}
      aria-valuemax={loading ? 100 : undefined}
      aria-valuenow={loading ? Math.floor(progress * 100) : undefined}
    >
      <svg viewBox="0 0 56 56" aria-hidden="true">
        <circle className="splash-progress-track" cx="28" cy="28" r="24.5" />
        {deadline !== undefined && <circle className="splash-countdown-arc" cx="28" cy="28" r="24.5" pathLength="100" style={{ animationDuration: `${holdDuration}ms` }} />}
        <circle className="splash-progress-arc" cx="28" cy="28" r="18.5" pathLength="100" strokeDashoffset={(1 - progress) * 100} />
      </svg>
      {deadline === undefined
        ? <span className="splash-progress-label" aria-hidden="true">{percent}</span>
        : <SplashCountdown deadline={deadline} percent={percent} />}
    </div>
  );
}
