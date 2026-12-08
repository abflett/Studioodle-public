import { useEffect, useState } from 'react';

type SplashProgressProps =
  | { phase: 'loading'; completed: number; total: number }
  | { phase: 'countdown'; deadline: number; duration: number };

function SplashCountdown({ deadline }: { deadline: number }) {
  const [tenths, setTenths] = useState(() => Math.max(1, Math.ceil((deadline - performance.now()) / 100)));

  useEffect(() => {
    const timer = setInterval(() => {
      setTenths(Math.max(1, Math.ceil((deadline - performance.now()) / 100)));
    }, 50);
    return () => clearInterval(timer);
  }, [deadline]);

  return <span className="splash-countdown" aria-hidden="true">{(tenths / 10).toFixed(1)}s</span>;
}

export function SplashProgress(props: SplashProgressProps) {
  const loading = props.phase === 'loading';
  const progress = loading ? props.completed / props.total : 1;

  return (
    <div
      className="splash-progress"
      role={loading ? 'progressbar' : undefined}
      aria-label={loading ? 'Preparing Studioodle' : undefined}
      aria-valuemax={loading ? props.total : undefined}
      aria-valuenow={loading ? props.completed : undefined}
    >
      <svg viewBox="0 0 56 56" aria-hidden="true">
        <circle className="splash-progress-track" cx="28" cy="28" r="24" />
        {progress > 0 && <circle className="splash-progress-arc" cx="28" cy="28" r="24" pathLength="1" strokeDashoffset={1 - progress} />}
        {!loading && <circle className="splash-countdown-arc" cx="28" cy="28" r="19" pathLength="1" style={{ animationDuration: `${props.duration}ms` }} />}
      </svg>
      {!loading && <SplashCountdown deadline={props.deadline} />}
    </div>
  );
}
