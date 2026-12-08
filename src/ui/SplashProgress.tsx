import { useEffect, useState } from 'react';

type SplashProgressProps = { holdDuration: number } & (
  | { phase: 'loading'; completed: number; total: number }
  | { phase: 'countdown'; deadline: number }
);

function SplashCountdown({ deadline }: { deadline: number }) {
  const [tenths, setTenths] = useState(() => Math.max(1, Math.ceil((deadline - performance.now()) / 100)));

  useEffect(() => {
    const timer = setInterval(() => {
      setTenths(Math.max(1, Math.ceil((deadline - performance.now()) / 100)));
    }, 50);
    return () => clearInterval(timer);
  }, [deadline]);

  return <span className="splash-progress-label splash-countdown" aria-hidden="true">{(tenths / 10).toFixed(1)}s</span>;
}

export function SplashProgress(props: SplashProgressProps) {
  const loading = props.phase === 'loading';
  const progress = loading ? props.completed / props.total : 1;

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
        {!loading && <circle className="splash-countdown-arc" cx="28" cy="28" r="24.5" pathLength="100" style={{ animationDuration: `${props.holdDuration}ms` }} />}
        <circle className="splash-progress-arc" cx="28" cy="28" r="18.5" pathLength="100" strokeDashoffset={(1 - progress) * 100} />
      </svg>
      {loading
        ? <span className="splash-progress-label" aria-hidden="true">{Math.max(1, Math.floor(progress * 100))}%</span>
        : <SplashCountdown deadline={props.deadline} />}
    </div>
  );
}
