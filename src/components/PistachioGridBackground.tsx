import { useEffect, useRef } from 'react';

export function PistachioGridBackground() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (mediaQuery.matches) return;

    let rafId = 0;
    let targetX = -999;
    let targetY = -999;
    let isVisible = false;

    const commit = () => {
      rafId = 0;
      if (!el) return;
      if (isVisible) {
        el.style.setProperty('--pointer-x', `${targetX}px`);
        el.style.setProperty('--pointer-y', `${targetY}px`);
      } else {
        el.style.setProperty('--pointer-x', '-999px');
        el.style.setProperty('--pointer-y', '-999px');
      }
    };

    const handlePointerMove = (event: PointerEvent) => {
      targetX = event.clientX;
      targetY = event.clientY;
      isVisible = true;
      if (!rafId) {
        rafId = window.requestAnimationFrame(commit);
      }
    };

    const handlePointerLeave = () => {
      isVisible = false;
      if (!rafId) {
        rafId = window.requestAnimationFrame(commit);
      }
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    document.addEventListener('mouseleave', handlePointerLeave);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      document.removeEventListener('mouseleave', handlePointerLeave);
      if (rafId) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden bg-black"
    >
      {/* Large ambient pistachio glows */}
      <div
        className="absolute -top-48 left-1/2 h-[640px] w-[960px] -translate-x-1/2 rounded-full blur-[140px]"
        style={{
          background:
            'radial-gradient(circle, rgba(190, 242, 100, 0.16) 0%, rgba(190, 242, 100, 0.05) 50%, transparent 75%)',
        }}
      />
      <div
        className="absolute -bottom-56 right-[-10%] h-[520px] w-[520px] rounded-full blur-[130px]"
        style={{
          background:
            'radial-gradient(circle, rgba(190, 242, 100, 0.11) 0%, transparent 70%)',
        }}
      />

      {/* Base pistachio grid lines */}
      <div className="pistachio-grid-base absolute inset-0" />

      {/* Interactive cursor pistachio glow */}
      <div className="pistachio-cursor-glow absolute inset-0 transition-opacity duration-200" />

      {/* Cursor-illuminated pistachio grid lines */}
      <div className="pistachio-grid-highlight absolute inset-0" />
    </div>
  );
}
