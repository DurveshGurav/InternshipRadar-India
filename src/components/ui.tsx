import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import confetti from 'canvas-confetti';

export function celebrate(big = false) {
  confetti({
    particleCount: big ? 180 : 90, spread: big ? 100 : 70, origin: { y: 0.7 },
    colors: ['#1668b4', '#0e7c86', '#f59e0b', '#177245', '#ffffff'],
  });
  if (big) setTimeout(() => confetti({ particleCount: 120, angle: 60, spread: 60, origin: { x: 0, y: 0.8 } }), 250);
}

/** Animated count-up number (KPI / hero stats). */
export function CountUp({ value, suffix = '' }: { value: number; suffix?: string }) {
  const [shown, setShown] = useState(0);
  const raf = useRef<number>(0);
  useEffect(() => {
    const start = performance.now(); const dur = 900; const from = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / dur);
      setShown(Math.round(from + (value - from) * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [value]);
  return <>{shown.toLocaleString('en-IN')}{suffix}</>;
}

export const pageVariants = {
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.32, ease: 'easeOut' as const } },
  exit: { opacity: 0, y: -8, transition: { duration: 0.18 } },
};

export function PageShell({ title, crumb, children }: {
  title: string; crumb?: string; children: React.ReactNode;
}) {
  return (
    <motion.main variants={pageVariants} initial="initial" animate="animate" exit="exit">
      <nav className="crumbs" aria-label="Breadcrumb">
        <a href="#home">Home</a><span aria-hidden> › </span><span aria-current="page">{crumb ?? title}</span>
      </nav>
      <h2 className="pagetitle">{title}</h2>
      {children}
    </motion.main>
  );
}

export function SkeletonCards({ n = 6 }: { n?: number }) {
  return (
    <div className="grid" aria-label="Loading listings">
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="card skeleton">
          <div className="skline w40" /><div className="skline w90" />
          <div className="skline w60" /><div className="skline w75" />
        </div>
      ))}
    </div>
  );
}
