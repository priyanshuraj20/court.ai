import { RotateCcw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  createCourtroom,
  DEFAULT_STATIONS,
  type CourtroomController,
} from './courtroomScene';

const STATION_IDS = [1, 2, 3, 4] as const;

export function IsometricCourtroom() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<CourtroomController | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [hoveredId, setHoveredId] = useState<number | null>(null);
  const [webglError, setWebglError] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined' || typeof IntersectionObserver === 'undefined') {
      return;
    }

    let ctrl: CourtroomController | null = null;
    try {
      ctrl = createCourtroom(THREE, el, {
        stations: DEFAULT_STATIONS,
        showFlow: true,
        onSelect: (id) => setSelectedId(id),
        onHover: (id) => setHoveredId(id),
      });
      controllerRef.current = ctrl;
    } catch {
      setWebglError(true);
    }

    return () => {
      controllerRef.current = null;
      ctrl?.dispose();
    };
  }, []);

  const activeId = selectedId ?? hoveredId ?? 2;
  const active = DEFAULT_STATIONS[activeId] ?? DEFAULT_STATIONS[2]!;

  const handleSelectStation = (id: number) => {
    const next = selectedId === id ? null : id;
    controllerRef.current?.select(next);
    setSelectedId(next);
  };

  return (
    <div className="space-y-6">
      <div className="relative mx-auto max-w-[1060px] h-[420px] sm:h-[520px] overflow-hidden bg-[var(--bg)]">
        {webglError ? (
          <div className="flex h-full items-center justify-center border border-[var(--border)] bg-[var(--surface)] text-sm text-[var(--text-muted)]">
            Interactive 3D courtroom requires WebGL support.
          </div>
        ) : (
          <div ref={containerRef} className="relative h-full w-full" />
        )}

        {selectedId !== null ? (
          <button
            type="button"
            onClick={() => {
              controllerRef.current?.resetView();
              setSelectedId(null);
            }}
            className="absolute right-4 top-4 z-10 inline-flex items-center gap-1.5 rounded-full border border-[var(--border-light)] bg-[rgba(13,10,8,0.78)] px-3.5 py-1.5 text-xs font-medium text-[var(--text)] hover:border-[var(--text)] transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset view
          </button>
        ) : (
          <span className="pointer-events-none absolute right-4 bottom-3 text-[11px] text-[var(--text-muted)]">
            Drag to rotate · Click a station to zoom
          </span>
        )}
      </div>

      {/* Interactive station caption bar */}
      <div className="mx-auto max-w-4xl border-t border-[var(--border)] pt-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-xs font-semibold text-[var(--on-accent)]">
            {String(active.num).padStart(2, '0')}
          </span>
          <div>
            <p className="text-sm font-medium text-[var(--text)]">{active.title}</p>
            <p className="text-xs text-[var(--text-muted)]">{active.text}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {STATION_IDS.map((id) => {
            const st = DEFAULT_STATIONS[id]!;
            const isActive = (selectedId ?? activeId) === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleSelectStation(id)}
                className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs transition-colors ${
                  isActive
                    ? 'bg-[var(--accent)] text-[var(--on-accent)] font-medium'
                    : 'border border-[var(--border-light)] text-[var(--text-muted)] hover:border-[var(--text)]'
                }`}
              >
                {st.title}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
