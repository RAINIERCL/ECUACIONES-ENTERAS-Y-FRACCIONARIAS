import React, { useEffect, useRef, useState, useCallback } from 'react';
import { PenTool, Eraser, Trash2, ChevronUp, Hand } from 'lucide-react';

type ToolMode = 'pen' | 'eraser' | 'move';

interface MarkerColor {
  id: string;
  label: string;
  value: string;
  swatchClass: string;
}

const MARKER_COLORS: MarkerColor[] = [
  { id: 'red', label: 'Plumón rojo', value: '#dc2626', swatchClass: 'bg-red-600 border-red-700' },
  { id: 'blue', label: 'Plumón azul', value: '#2563eb', swatchClass: 'bg-blue-600 border-blue-700' },
  { id: 'green', label: 'Plumón verde', value: '#16a34a', swatchClass: 'bg-green-600 border-green-700' },
  { id: 'black', label: 'Plumón negro', value: '#0f172a', swatchClass: 'bg-slate-900 border-slate-500' },
];

interface NormalizedPoint {
  x: number;
  y: number;
}

interface Stroke {
  tool: ToolMode;
  color: string;
  width: number;
  points: NormalizedPoint[];
}

interface DrawingOverlayProps {
  /** Changing this key clears previous annotations (e.g. when a new equation loads). */
  resetKey?: string | number;
}

/**
 * Discreet Brainingcamp-style collapsible marker palette overlaying the 3D balance viewport.
 * Stores strokes normalized (0..1) so annotations survive fullscreen / projection resizing cleanly.
 */
export const DrawingOverlay: React.FC<DrawingOverlayProps> = ({ resetKey }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const strokesRef = useRef<Stroke[]>([]);
  const activeStrokeRef = useRef<Stroke | null>(null);
  const isDrawingRef = useRef(false);

  const [isOpen, setIsOpen] = useState(false);
  const [tool, setTool] = useState<ToolMode>('pen');
  const [color, setColor] = useState<string>('#dc2626');
  const [hasDrawings, setHasDrawings] = useState(false);
  const isDrawingActive = isOpen && tool !== 'move';

  const redrawAll = useCallback(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const rect = container.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.round(rect.width));
    const height = Math.max(1, Math.round(rect.height));

    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const allStrokes = activeStrokeRef.current
      ? [...strokesRef.current, activeStrokeRef.current]
      : strokesRef.current;

    for (const s of allStrokes) {
      if (s.points.length === 0) continue;
      ctx.save();
      if (s.tool === 'eraser') {
        ctx.globalCompositeOperation = 'destination-out';
        ctx.strokeStyle = 'rgba(0,0,0,1)';
        ctx.fillStyle = 'rgba(0,0,0,1)';
      } else {
        ctx.globalCompositeOperation = 'source-over';
        ctx.strokeStyle = s.color;
        ctx.fillStyle = s.color;
      }
      ctx.lineWidth = s.width;

      if (s.points.length === 1) {
        ctx.beginPath();
        ctx.arc(s.points[0].x * width, s.points[0].y * height, s.width / 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(s.points[0].x * width, s.points[0].y * height);
        for (let i = 1; i < s.points.length; i++) {
          ctx.lineTo(s.points[i].x * width, s.points[i].y * height);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.restore();
  }, []);

  // Resize observer so strokes scale cleanly when toggling projection / rotating device
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    redrawAll();
    const ro = new ResizeObserver(() => redrawAll());
    ro.observe(container);
    return () => ro.disconnect();
  }, [redrawAll]);

  // Clear drawings when a new equation loads
  useEffect(() => {
    strokesRef.current = [];
    activeStrokeRef.current = null;
    isDrawingRef.current = false;
    setHasDrawings(false);
    redrawAll();
  }, [resetKey, redrawAll]);

  const getNormalizedPoint = (e: React.PointerEvent<HTMLCanvasElement>): NormalizedPoint | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    return {
      x: (e.clientX - rect.left) / rect.width,
      y: (e.clientY - rect.top) / rect.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingActive) return;
    const pt = getNormalizedPoint(e);
    if (!pt) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    isDrawingRef.current = true;
    const stroke: Stroke = {
      tool,
      color,
      width: tool === 'eraser' ? 24 : 4,
      points: [pt],
    };
    activeStrokeRef.current = stroke;
    redrawAll();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !activeStrokeRef.current) return;
    const pt = getNormalizedPoint(e);
    if (!pt) return;
    activeStrokeRef.current.points.push(pt);
    redrawAll();
  };

  const finishStroke = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    if (activeStrokeRef.current) {
      strokesRef.current.push(activeStrokeRef.current);
      activeStrokeRef.current = null;
      if (tool === 'pen') setHasDrawings(true);
      redrawAll();
    }
  };

  const handleClear = () => {
    strokesRef.current = [];
    activeStrokeRef.current = null;
    isDrawingRef.current = false;
    setHasDrawings(false);
    redrawAll();
  };

  const handleSelectColor = (val: string) => {
    setTool('pen');
    setColor(val);
  };

  return (
    <div ref={containerRef} className="absolute inset-0 pointer-events-none z-20 overflow-hidden">
      {/* Transparent drawing canvas: only intercepts input when marker bar is open with pen/eraser active */}
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishStroke}
        onPointerCancel={finishStroke}
        onPointerLeave={finishStroke}
        style={{
          touchAction: isDrawingActive ? 'none' : 'auto',
          pointerEvents: isDrawingActive ? 'auto' : 'none',
        }}
        className={`w-full h-full block ${
          isDrawingActive
            ? tool === 'eraser'
              ? 'cursor-cell'
              : 'cursor-crosshair'
            : ''
        }`}
      />

      {/* Discreet collapsible vertical marker dock (top-right edge of the balance viewport) */}
      <div className="absolute top-2.5 right-2.5 z-30 pointer-events-auto flex flex-col items-center">
        {!isOpen ? (
          <button
            type="button"
            onClick={() => setIsOpen(true)}
            title="Abrir plumones para rayar"
            aria-label="Abrir plumones"
            className="w-10 h-10 rounded-xl bg-white/95 dark:bg-slate-800/95 hover:bg-indigo-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-100 hover:text-indigo-700 dark:hover:text-indigo-300 border border-slate-200 dark:border-slate-700 shadow-md flex items-center justify-center relative active:scale-95 transition-all"
          >
            <PenTool size={17} aria-hidden="true" />
            {hasDrawings && (
              <span
                className="w-2 h-2 rounded-full absolute top-1.5 right-1.5 border border-white dark:border-slate-800"
                style={{ backgroundColor: color }}
                aria-hidden="true"
              />
            )}
          </button>
        ) : (
          <div
            className="bg-white/95 dark:bg-slate-800/95 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-lg p-1.5 flex flex-col items-center gap-1.5 max-h-[calc(100%-1.25rem)] overflow-y-auto"
            role="toolbar"
            aria-label="Barra de plumones"
          >
            {/* Collapse handle */}
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              title="Compactar plumones (seguir moviendo la balanza)"
              aria-label="Compactar plumones"
              className="w-8 h-7 rounded-lg bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-600 dark:text-slate-200 flex items-center justify-center transition-colors"
            >
              <ChevronUp size={16} aria-hidden="true" />
            </button>

            <div className="w-6 h-[1px] bg-slate-200 dark:bg-slate-700" aria-hidden="true" />

            {/* Move / Rotate 3D balance without closing the bar */}
            <button
              type="button"
              onClick={() => setTool('move')}
              title="Girar balanza (mover vista 3D)"
              aria-label="Girar balanza"
              aria-pressed={tool === 'move'}
              className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${
                tool === 'move'
                  ? 'bg-indigo-100 dark:bg-indigo-900/70 text-indigo-700 dark:text-indigo-200 ring-2 ring-indigo-500'
                  : 'text-slate-600 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              <Hand size={16} aria-hidden="true" />
            </button>

            <div className="w-6 h-[1px] bg-slate-200 dark:bg-slate-700" aria-hidden="true" />

            {/* 4 marker colors: Red, Blue, Green, Black */}
            {MARKER_COLORS.map((m) => {
              const active = tool === 'pen' && color === m.value;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleSelectColor(m.value)}
                  title={m.label}
                  aria-label={m.label}
                  aria-pressed={active}
                  className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ${
                    active ? 'ring-2 ring-indigo-500 ring-offset-1 dark:ring-offset-slate-800 scale-110' : 'hover:scale-105'
                  }`}
                >
                  <span className={`w-5 h-5 rounded-full border-2 ${m.swatchClass}`} />
                </button>
              );
            })}

            <div className="w-6 h-[1px] bg-slate-200 dark:bg-slate-700" aria-hidden="true" />

            {/* Eraser */}
            <button
              type="button"
              onClick={() => setTool('eraser')}
              title="Goma (borrar trazo)"
              aria-label="Goma"
              aria-pressed={tool === 'eraser'}
              className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${
                tool === 'eraser'
                  ? 'bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200 ring-2 ring-amber-500'
                  : 'text-slate-600 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              <Eraser size={16} aria-hidden="true" />
            </button>

            {/* Clear all (trash can) */}
            <button
              type="button"
              onClick={handleClear}
              disabled={!hasDrawings}
              title="Borrar todos los rayones"
              aria-label="Borrar todos los rayones"
              className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
                hasDrawings
                  ? 'text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/60 active:scale-95'
                  : 'text-slate-300 dark:text-slate-600 cursor-not-allowed'
              }`}
            >
              <Trash2 size={16} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
