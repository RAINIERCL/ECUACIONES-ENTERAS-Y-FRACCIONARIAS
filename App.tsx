
import React, { useState, useEffect, useRef } from 'react';
import { Scene3D } from './components/Scene3D';
import { ControlPanel } from './components/ControlPanel';
import { EvaluationMode } from './components/EvaluationMode';
import { KatexEquation } from './components/MathText';
import { DrawingOverlay } from './components/DrawingOverlay';
import { EquationItem, AppMode, ViewMode, Tab, ZeroPair, DifficultyLevel } from './types';
import { parseEquation, generateRandomEquation, generateId, formatEquationFromState, itemsFromValues, buildBalancedEquationItems } from './utils/equationParser';
import { playExplosionSound, playLoadEquationSound, playSuccessSound, playErrorSound, playPieceSound } from './utils/sound';
import { toFraction } from './utils/fractionUtils';
import { RefreshCw, Youtube, Maximize2, Minimize2, Sun, Moon } from 'lucide-react';

// --- HUD COMPONENT ---
const TopHUD = ({
    equation,
    onReset,
    isProjecting,
    isProMode,
    isDark,
    onToggleDark,
}: {
    equation: string;
    onReset: () => void;
    isProjecting: boolean;
    isProMode: boolean;
    isDark: boolean;
    onToggleDark: () => void;
}) => {
    const hasFractions = equation.includes('/');
    return (
        <div className={`bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-2.5 sm:px-4 w-full flex items-center gap-2 shadow-sm transition-colors ${
            isProjecting
                ? hasFractions ? 'min-h-[112px] sm:min-h-[124px] py-3 sm:py-3.5' : 'min-h-[76px] sm:min-h-[86px] py-2'
                : hasFractions || isProMode
                ? 'min-h-[88px] sm:min-h-[100px] py-2.5 sm:py-3'
                : 'min-h-[60px] sm:min-h-[68px] py-2'
        }`}>
            {/* Left clearance for fixed Proyectar / Salir button */}
            <div className="w-[96px] sm:w-[112px] shrink-0" aria-hidden="true" />

            {/* Centered Equation Container (naturally expands vertically so fractions never clip) */}
            <div className="flex-1 min-w-0 flex items-center justify-center overflow-x-auto overflow-y-hidden px-1 py-1.5">
                <div
                    className={`font-black text-indigo-700 dark:text-indigo-300 whitespace-nowrap flex items-center justify-center py-1 transition-all ${
                        isProjecting
                            ? hasFractions
                                ? 'text-xl sm:text-2xl md:text-[2.15rem]'
                                : 'text-2xl sm:text-4xl md:text-[2.5rem]'
                            : hasFractions
                            ? 'text-base sm:text-xl md:text-[1.75rem]'
                            : 'text-lg sm:text-2xl md:text-[2rem]'
                    }`}
                >
                    <KatexEquation equation={equation} displayMode />
                </div>
            </div>

            {/* Right Side Buttons: Theme Toggle + New Equation */}
            <div className="shrink-0 flex items-center justify-end gap-1.5 sm:w-[112px]">
                <button
                    type="button"
                    onClick={onToggleDark}
                    className="bg-slate-100 dark:bg-slate-800 w-10 h-10 sm:w-11 sm:h-11 flex items-center justify-center rounded-xl text-slate-700 dark:text-amber-300 hover:bg-slate-200 dark:hover:bg-slate-700 active:scale-95 transition-all border border-slate-200 dark:border-slate-700"
                    title={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
                    aria-label={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
                >
                    {isDark ? <Sun size={18} /> : <Moon size={18} />}
                </button>
                <button 
                    type="button"
                    onClick={onReset}
                    className="bg-slate-100 dark:bg-slate-800 w-10 h-10 sm:w-11 sm:h-11 flex items-center justify-center rounded-xl text-slate-700 dark:text-slate-100 hover:bg-indigo-50 dark:hover:bg-slate-700 hover:text-indigo-700 dark:hover:text-indigo-300 active:scale-95 transition-all border border-slate-200 dark:border-slate-700"
                    title="Nueva Ecuación"
                    aria-label="Nueva Ecuación"
                >
                    <RefreshCw size={18} />
                </button>
            </div>
        </div>
    );
};

const App = () => {
  const [tab, setTab] = useState<Tab>('simulator');
  const [mode, setMode] = useState<AppMode>('auto');
  const [viewMode, setViewMode] = useState<ViewMode>('3d');
  const [level, setLevel] = useState<DifficultyLevel>('level1');
  const isProMode = level === 'pro';
  
  // State for Equation
  const [equationString, setEquationString] = useState('3x + 2 = x + 10');
  const [leftItems, setLeftItems] = useState<EquationItem[]>([]);
  const [rightItems, setRightItems] = useState<EquationItem[]>([]);
  const [xValue, setXValue] = useState(3);
  
  // Animation & Interaction State
  const [activePairs, setActivePairs] = useState<ZeroPair[]>([]);
  const [isDividing, setIsDividing] = useState(false);
  const [hintMessage, setHintMessage] = useState('');
  const [problemId, setProblemId] = useState(generateId());

  // Classic Light / Dark mode (persisted in localStorage)
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('equilibrio-theme') === 'dark';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      window.localStorage.setItem('equilibrio-theme', isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage restrictions
    }
  }, [isDark]);
  
  // Debounce for stabilization
  const [isStabilizing, setIsStabilizing] = useState(false);

  // Refs to prevent stale closures & lingering timers across level switches
  const levelRef = useRef<DifficultyLevel>(level);
  levelRef.current = level;
  const nextEqTimerRef = useRef<number | null>(null);
  const divideTimerRef = useRef<number | null>(null);
  const cancelTimerRef = useRef<number | null>(null);

  const clearPendingTimers = () => {
    if (nextEqTimerRef.current) {
      window.clearTimeout(nextEqTimerRef.current);
      nextEqTimerRef.current = null;
    }
    if (divideTimerRef.current) {
      window.clearTimeout(divideTimerRef.current);
      divideTimerRef.current = null;
    }
    if (cancelTimerRef.current) {
      window.clearTimeout(cancelTimerRef.current);
      cancelTimerRef.current = null;
    }
  };

  useEffect(() => () => clearPendingTimers(), []);

  // Classroom projection / fullscreen state
  const [isProjecting, setIsProjecting] = useState(false);

  useEffect(() => {
    const syncFullscreen = () => {
      const doc = document as Document & {
        webkitFullscreenElement?: Element | null;
        msFullscreenElement?: Element | null;
      };
      const active = Boolean(doc.fullscreenElement || doc.webkitFullscreenElement || doc.msFullscreenElement);
      setIsProjecting(active);
    };
    document.addEventListener('fullscreenchange', syncFullscreen);
    document.addEventListener('webkitfullscreenchange', syncFullscreen);
    return () => {
      document.removeEventListener('fullscreenchange', syncFullscreen);
      document.removeEventListener('webkitfullscreenchange', syncFullscreen);
    };
  }, []);

  const toggleProjection = async () => {
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
    };
    const rootEl = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };
    const inNativeFs = Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);

    try {
      if (isProjecting || inNativeFs) {
        if (doc.exitFullscreen && doc.fullscreenElement) {
          await doc.exitFullscreen();
        } else if (doc.webkitExitFullscreen && doc.webkitFullscreenElement) {
          await doc.webkitExitFullscreen();
        }
        setIsProjecting(false);
      } else {
        setIsProjecting(true);
        if (rootEl.requestFullscreen) {
          await rootEl.requestFullscreen();
        } else if (rootEl.webkitRequestFullscreen) {
          await rootEl.webkitRequestFullscreen();
        }
      }
    } catch {
      // Fallback: keep classroom high-visibility projection mode active even if iframe/browser blocks native fullscreen
      setIsProjecting((prev) => !prev && !inNativeFs);
    }
  };

  useEffect(() => { handleGenerate(undefined, false); }, []);

  useEffect(() => {
     if (leftItems.length > 0 || rightItems.length > 0) {
         setEquationString(formatEquationFromState(leftItems, rightItems));
     }
  }, [leftItems, rightItems]);

  const handleGenerate = (levelOverride?: DifficultyLevel, withSound: boolean = true) => {
      clearPendingTimers();
      const targetLevel: DifficultyLevel =
        levelOverride === 'level1' ||
        levelOverride === 'level2' ||
        levelOverride === 'level3' ||
        levelOverride === 'pro'
          ? levelOverride
          : levelRef.current;
      let eq = generateRandomEquation(targetLevel);
      // Hard safety guard: non-Pro levels must never display fractions
      if (targetLevel !== 'pro' && eq.includes('/')) {
        eq =
          targetLevel === 'level1'
            ? '3x + 2 = x + 10'
            : targetLevel === 'level2'
            ? '3x - 4 = x + 6'
            : '2x - 5 = -x + 7';
      }
      const parsed = parseEquation(eq);
      if (parsed.valid) {
          setEquationString(eq);
          setLeftItems(parsed.leftItems || []);
          setRightItems(parsed.rightItems || []);
          setXValue(parsed.xVal);
          setProblemId(generateId());
          setActivePairs([]);
          setIsDividing(false);
          setHintMessage('');
          setIsStabilizing(false);
          if (withSound) playLoadEquationSound();
      }
  };

  const handleSelectLevel = (nextLevel: DifficultyLevel) => {
      levelRef.current = nextLevel;
      setLevel(nextLevel);
      handleGenerate(nextLevel, true);
  };

  const handleManualSubmit = (rawEq: string): string | null => {
      const normalized = rawEq.replace(/−/g, '-').trim();
      if (!normalized || !normalized.includes('=')) {
          playErrorSound();
          return 'Incluye el signo = (ej. 3x + 2 = x + 10)';
      }
      const parsed = parseEquation(normalized);
      if (!parsed.valid || (parsed.leftItems.length === 0 && parsed.rightItems.length === 0)) {
          playErrorSound();
          return 'Revisa la ecuación (ej. 2x + 3 = x + 9)';
      }
      const lx = parsed.leftItems.filter((i) => i.type === 'pawn').reduce((a, b) => a + b.value, 0);
      const rx = parsed.rightItems.filter((i) => i.type === 'pawn').reduce((a, b) => a + b.value, 0);
      if (Math.abs(lx - rx) < 0.0001) {
          playErrorSound();
          return 'Necesita una sola solución para x';
      }

      // Auto-upgrade level if the custom equation uses pieces hidden in the current level
      const allItems = [...parsed.leftItems, ...parsed.rightItems];
      const hasFractions = normalized.includes('/') || allItems.some((i) => Math.abs(i.value - Math.round(i.value)) > 0.005);
      const hasNegPawns = allItems.some((i) => i.type === 'pawn' && i.value < 0);
      const hasNegCubes = allItems.some((i) => i.type === 'cube' && i.value < 0);
      if (hasFractions && levelRef.current !== 'pro') {
          levelRef.current = 'pro';
          setLevel('pro');
      } else if (hasNegPawns && (levelRef.current === 'level1' || levelRef.current === 'level2')) {
          levelRef.current = 'level3';
          setLevel('level3');
      } else if (hasNegCubes && levelRef.current === 'level1') {
          levelRef.current = 'level2';
          setLevel('level2');
      }

      clearPendingTimers();
      setLeftItems(parsed.leftItems);
      setRightItems(parsed.rightItems);
      setEquationString(formatEquationFromState(parsed.leftItems, parsed.rightItems));
      setXValue(parsed.xVal);
      setProblemId(generateId());
      setActivePairs([]);
      setIsDividing(false);
      setIsStabilizing(false);
      setHintMessage('¡Ecuación cargada!');
      playLoadEquationSound();
      setTimeout(() => setHintMessage(''), 1500);
      return null;
  };

  // ROBUST ZERO PAIR & SIMPLIFICATION LOGIC
  const checkSimplification = () => {
      if (isDividing || isStabilizing) return;

      // 1. HELPER: Find Real Animation Pairs
      const findPairsInList = (items: EquationItem[], side: 'left' | 'right') => {
          const pairs: ZeroPair[] = [];
          const used = new Set<string>();
          
          // Match Pawns (any +x vs any -x, including fractions!)
          const posP = items.filter(i => i.type === 'pawn' && i.value > 0);
          const negP = items.filter(i => i.type === 'pawn' && i.value < 0);
          
          for (const p of posP) {
              if (used.has(p.id)) continue;
              const n = negP.find(x => !used.has(x.id));
              if (n) {
                   pairs.push({ id1: p.id, id2: n.id, type: 'pawn', side, value1: p.value, value2: n.value });
                   used.add(p.id);
                   used.add(n.id);
              }
          }
          
          // Match Cubes (Any + vs Any -)
          const posC = items.filter(i => i.type === 'cube' && i.value > 0);
          const negC = items.filter(i => i.type === 'cube' && i.value < 0);
          
          for (const p of posC) {
              if (used.has(p.id)) continue;
              const n = negC.find(x => !used.has(x.id));
              if (n) {
                   pairs.push({ id1: p.id, id2: n.id, type: 'cube', side, value1: p.value, value2: n.value });
                   used.add(p.id);
                   used.add(n.id);
              }
          }
          
          return { pairs, usedIds: used };
      };

      const lAnim = findPairsInList(leftItems, 'left');
      const rAnim = findPairsInList(rightItems, 'right');
      const allPairs = [...lAnim.pairs, ...rAnim.pairs];

      // 2. HELPER: Calculate Totals
      const getTotals = (items: EquationItem[]) => {
          let p = 0, c = 0;
          items.forEach(i => {
              if (i.type === 'pawn') p += i.value;
              else c += i.value;
          });
          return { p, c };
      };

      const l = getTotals(leftItems);
      const r = getTotals(rightItems);

      // Check if we have cancellations to animate
      if (allPairs.length > 0) {
          setIsStabilizing(true);
          setActivePairs(allPairs); // Pass REAL IDs so they disappear and animate
          playExplosionSound();

          cancelTimerRef.current = window.setTimeout(() => {
              cancelTimerRef.current = null;
              // Apply Math Result after animation
              // If we are left with a simple X = C structure, fuse the C into one answer block.
              const isSolved =
                (Math.abs(l.p) === 1 && Math.abs(l.c) < 0.001 && Math.abs(r.p) < 0.001) ||
                (Math.abs(r.p) === 1 && Math.abs(r.c) < 0.001 && Math.abs(l.p) < 0.001);
              const balanced = buildBalancedEquationItems(l.p, l.c, r.p, r.c, isSolved);
              
              setLeftItems(balanced.leftItems);
              setRightItems(balanced.rightItems);
              
              setActivePairs([]);
              setIsStabilizing(false);
          }, 800);
          return;
      } 
      
      // 3. SMART TWO-SIDE RE-GROUPING CHECK (Hands-On 1..10 matched cubes)
      const isSolvedState =
        (Math.abs(l.p) === 1 && Math.abs(l.c) < 0.001 && Math.abs(r.p) < 0.001) ||
        (Math.abs(r.p) === 1 && Math.abs(r.c) < 0.001 && Math.abs(l.p) < 0.001);
      const ideal = buildBalancedEquationItems(l.p, l.c, r.p, r.c, isSolvedState);

      const getSig = (arr: EquationItem[]) =>
          JSON.stringify(
              arr
                  .map((i) => ({ t: i.type, v: Math.round(i.value * 1000) / 1000 }))
                  .sort((a, b) => a.t.localeCompare(b.t) || a.v - b.v)
          );

      if (getSig(leftItems) !== getSig(ideal.leftItems)) {
          setLeftItems(ideal.leftItems);
      }
      if (getSig(rightItems) !== getSig(ideal.rightItems)) {
          setRightItems(ideal.rightItems);
      }
  };

  useEffect(() => {
      const t = setTimeout(checkSimplification, 200); 
      return () => clearTimeout(t);
  }, [leftItems, rightItems, isDividing, isStabilizing]);

  // Actions
  const modifyItems = (action: 'add'|'remove', type: 'pawn'|'cube', side: 'left'|'right'|'both', value: number, count=1) => {
      const deltaMag = Math.abs(value * count); 
      const sign = Math.sign(value); 

      // 1. Capacity Check for REMOVAL
      if (action === 'remove' && side === 'both') {
          const getSideCapacity = (items: EquationItem[]) => {
              return items
                .filter(i => i.type === type && Math.sign(i.value) === sign)
                .reduce((acc, curr) => acc + Math.abs(curr.value), 0);
          };

          const capLeft = getSideCapacity(leftItems);
          const capRight = getSideCapacity(rightItems);

          if (capLeft < deltaMag - 0.001 || capRight < deltaMag - 0.001) {
               setHintMessage("¡No hay suficiente material para quitar!");
               playErrorSound();
               setTimeout(() => setHintMessage(''), 2000);
               return;
          }
      }

      const updateList = (list: EquationItem[], targetSide: 'left'|'right') => {
          if (side !== 'both' && side !== targetSide) return list;

          // Momentary Update strategy:
          // Add/Remove roughly. checkSimplification will fix the grouping/cancellation.
          
          if (action === 'add') {
              // Append new items momentarily to allow animation to catch them
              const newItems = [...list];
              const singleVal = value; 
              for(let k=0; k<count; k++) {
                  newItems.push({ 
                      id: generateId(), 
                      type: type, 
                      value: singleVal, 
                      side: targetSide 
                  });
              }
              return newItems;
          } else {
              // REMOVE: First prefer removing an item with exact magnitude match
              // (so removing 4 from [4, 6] removes the exact 4 cube, leaving 6 untouched!)
              let remainingToRemove = deltaMag;
              const newList = list.map(i => ({...i})); 
              
              const exactIdx = newList.findIndex(
                  item =>
                      item.type === type &&
                      Math.sign(item.value) === sign &&
                      Math.abs(Math.abs(item.value) - remainingToRemove) < 0.005
              );
              if (exactIdx !== -1) {
                  newList[exactIdx].value = 0;
                  remainingToRemove = 0;
              }

              for(let i=0; i<newList.length; i++) {
                  if (remainingToRemove <= 0.001) break;
                  const item = newList[i];
                  
                  if (item.type === type && Math.sign(item.value) === sign && Math.abs(item.value) > 0.001) {
                      const itemMag = Math.abs(item.value);
                      if (itemMag <= remainingToRemove + 0.001) {
                          item.value = 0; // mark delete
                          remainingToRemove -= itemMag;
                      } else {
                          item.value -= (sign * remainingToRemove);
                          remainingToRemove = 0;
                      }
                  }
              }
              return newList.filter(i => Math.abs(i.value) > 0.001);
          }
      };

      setLeftItems(p => updateList(p, 'left'));
      setRightItems(p => updateList(p, 'right'));
      playPieceSound(action);
      setHintMessage(action === 'add' ? `Agregado` : `Retirado`);
      setTimeout(() => setHintMessage(''), 1000);
  };

  const handleDivide = () => {
      // Calculate Divisor
      let divisor = 0;
      if (leftItems.some(i => i.type === 'pawn')) {
           divisor = leftItems.reduce((acc, i) => i.type === 'pawn' ? acc + i.value : acc, 0);
      } else {
           divisor = rightItems.reduce((acc, i) => i.type === 'pawn' ? acc + i.value : acc, 0);
      }
      
      divisor = Math.abs(divisor);
      if (divisor < 0.001) return;

      setIsDividing(true);
      const isIntDiv = Math.abs(divisor % 1) < 0.005;
      setHintMessage(
        isIntDiv
          ? `Simplificando: dividiendo todo en ${Math.round(divisor)} partes...`
          : `Simplificando: dividiendo todo entre ${toFraction(divisor)}...`
      );

      // STEP 1: VISUAL SPLIT
      const splitFn = (list: EquationItem[]) => {
          const newItems: EquationItem[] = [];
          const totalX = list.filter(i => i.type === 'pawn').reduce((a, b) => a + b.value, 0);
          const totalC = list.filter(i => i.type === 'cube').reduce((a, b) => a + b.value, 0);
          
          if (Math.abs(totalX) > 0.001) {
              const valPerPartX = totalX / divisor;
              for(let i=0; i<divisor; i++) {
                   newItems.push({ id: generateId(), type: 'pawn', value: valPerPartX, side: list[0]?.side || 'left' });
              }
          }
          if (Math.abs(totalC) > 0.001) {
               const valPerPartC = totalC / divisor;
               for(let i=0; i<divisor; i++) {
                   newItems.push({ id: generateId(), type: 'cube', value: valPerPartC, side: list[0]?.side || 'left' });
               }
          }
          return newItems;
      };
      
      setLeftItems(prev => splitFn(prev));
      setRightItems(prev => splitFn(prev));

      // STEP 2: FINAL RESULT
      divideTimerRef.current = window.setTimeout(() => {
          divideTimerRef.current = null;
          const reduceFn = (list: EquationItem[]) => {
               if(list.length === 0) return [];
               const totalX = list.filter(i => i.type === 'pawn').reduce((a, b) => a + b.value, 0);
               const totalC = list.filter(i => i.type === 'cube').reduce((a, b) => a + b.value, 0);
               // FORCE FUSE = TRUE because this is the Result Step
               return itemsFromValues(totalX / divisor, totalC / divisor, list[0].side, true);
          };
          setLeftItems(prev => reduceFn(prev));
          setRightItems(prev => reduceFn(prev));
          setIsDividing(false);
          setHintMessage('');
          playExplosionSound();
      }, 5000);
  };

  const handleMultiply = (factor: number) => {
     const lx = leftItems.filter(i => i.type === 'pawn').reduce((a, b) => a + b.value, 0);
     const lc = leftItems.filter(i => i.type === 'cube').reduce((a, b) => a + b.value, 0);
     const rx = rightItems.filter(i => i.type === 'pawn').reduce((a, b) => a + b.value, 0);
     const rc = rightItems.filter(i => i.type === 'cube').reduce((a, b) => a + b.value, 0);
     const snap = (v: number) => (Math.abs(v - Math.round(v)) < 0.005 ? Math.round(v) : v);
     const balanced = buildBalancedEquationItems(
       snap(lx * factor),
       snap(lc * factor),
       snap(rx * factor),
       snap(rc * factor)
     );
     setLeftItems(balanced.leftItems);
     setRightItems(balanced.rightItems);
     playExplosionSound();
     setHintMessage(
       factor === -1
         ? `× (−1) en ambos lados: signo cambiado`
         : `× ${factor} en ambos lados`
     );
     setTimeout(() => setHintMessage(''), 1600);
  };

  const handleFlipSign = () => {
     if (isDividing) return;
     handleMultiply(-1);
  };

  const getIsolatedInfo = (): { sum: number; hasOtherSideCubes: boolean } | null => {
      const lxItems = leftItems.filter(i => i.type === 'pawn');
      const lcItems = leftItems.filter(i => i.type === 'cube');
      const rxItems = rightItems.filter(i => i.type === 'pawn');
      const rcItems = rightItems.filter(i => i.type === 'cube');
      const lx = lxItems.length > 0, lc = lcItems.length > 0;
      const rx = rxItems.length > 0, rc = rcItems.length > 0;
      if (lx && !lc && !rx) {
          return {
              sum: lxItems.reduce((a, b) => a + b.value, 0),
              hasOtherSideCubes: rc,
          };
      }
      if (rx && !rc && !lx) {
          return {
              sum: rxItems.reduce((a, b) => a + b.value, 0),
              hasOtherSideCubes: lc,
          };
      }
      return null;
  };

  const isolatedInfo = getIsolatedInfo();
  const canFlipSign = isolatedInfo !== null && isolatedInfo.sum < -0.001 && !isDividing;
  const canDivide =
      isolatedInfo !== null &&
      isolatedInfo.hasOtherSideCubes &&
      Math.abs(Math.abs(isolatedInfo.sum) - 1) > 0.005 &&
      !isDividing;

  return (
    <div className="h-[100dvh] w-full flex flex-col bg-slate-50 dark:bg-slate-950 font-sans overflow-hidden relative transition-colors">
       {/* ALWAYS-VISIBLE PROYECTAR / SALIR BUTTON ACROSS ALL SCREENS */}
       <button
         type="button"
         onClick={toggleProjection}
         aria-pressed={isProjecting}
         title={isProjecting ? 'Salir de proyección en pantalla completa' : 'Proyectar en pantalla completa'}
         className={`fixed top-[9px] left-2.5 sm:top-[13px] sm:left-3 z-[100] min-h-[40px] px-3 rounded-xl font-bold text-xs flex items-center gap-1.5 shadow-md border whitespace-nowrap active:scale-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
           isProjecting
             ? 'bg-amber-500 hover:bg-amber-600 text-slate-950 border-amber-600'
             : 'bg-slate-900 dark:bg-slate-100 hover:bg-slate-800 dark:hover:bg-white text-white dark:text-slate-900 border-slate-800 dark:border-slate-300'
         }`}
       >
         {isProjecting ? <Minimize2 size={15} strokeWidth={2.5} aria-hidden="true" /> : <Maximize2 size={15} strokeWidth={2.5} aria-hidden="true" />}
         <span>{isProjecting ? 'Salir' : 'Proyectar'}</span>
       </button>

       {tab === 'simulator' ? (
         <>
           {/* TOP HUD */}
           <div className="shrink-0 bg-white dark:bg-slate-900 z-20">
              <TopHUD
                equation={equationString}
                onReset={() => handleGenerate()}
                isProjecting={isProjecting}
                isProMode={isProMode}
                isDark={isDark}
                onToggleDark={() => setIsDark((d) => !d)}
              />
           </div>

           {/* 3D SCENE */}
           <div className="flex-1 min-h-[210px] relative bg-[#e8eff6] dark:bg-slate-900 transition-colors">
              <Scene3D 
                leftItems={leftItems} 
                rightItems={rightItems} 
                xValue={xValue} 
                viewMode={viewMode}
                activePairs={activePairs}
                hintMessage={hintMessage}
                isDividing={isDividing}
                isDark={isDark}
                onMoveItem={()=>{}}
              />

              {/* DISCREET COLLAPSIBLE MARKERS OVERLAY */}
              <DrawingOverlay resetKey={problemId} />
              
              {/* TUTORIAL BUTTON - BOTTOM LEFT */}
              <a
                  href="https://www.youtube.com/watch?v=DQOL2Xq85JM"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="absolute bottom-2.5 left-2.5 z-30 flex items-center gap-1.5 bg-white/95 dark:bg-slate-800/95 px-2.5 py-2 rounded-xl shadow-md border border-slate-200 dark:border-slate-700 hover:bg-red-50 dark:hover:bg-slate-700 hover:border-red-200 transition-colors group min-h-[40px]"
                  title="Ver Tutorial en YouTube"
              >
                  <Youtube size={18} className="text-red-600 dark:text-red-400 shrink-0" />
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-100 group-hover:text-red-700 dark:group-hover:text-red-300 whitespace-nowrap">Tutorial</span>
              </a>
           </div>

           {/* CONTROLS */}
           <div className="shrink-0 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 z-30 shadow-[0_-6px_24px_rgba(15,23,42,0.06)] transition-colors">
              <ControlPanel 
                mode={mode} setMode={setMode} viewMode={viewMode} setViewMode={setViewMode}
                equationString={equationString} setEquationString={setEquationString}
                onGenerate={() => handleGenerate()} onManualSubmit={handleManualSubmit} onCheck={()=>{}} onReset={() => handleGenerate()}
                solution={xValue} message={hintMessage} items={{ left: leftItems, right: rightItems }}
                modifyItems={modifyItems}
                onValidate={(val) => {
                    if (Math.abs(val - xValue) < 0.1) {
                        setHintMessage("¡CORRECTO!");
                        playSuccessSound();
                        if (nextEqTimerRef.current) window.clearTimeout(nextEqTimerRef.current);
                        nextEqTimerRef.current = window.setTimeout(() => {
                          nextEqTimerRef.current = null;
                          handleGenerate();
                        }, 2000);
                    } else {
                        setHintMessage("Intenta de nuevo");
                        playErrorSound();
                        setTimeout(() => setHintMessage(''), 2000);
                    }
                }}
                canDivide={canDivide} onDivide={handleDivide}
                canFlipSign={canFlipSign} onFlipSign={handleFlipSign}
                onGetHint={()=>{}}
                level={level} onSelectLevel={handleSelectLevel}
                isProMode={isProMode} toggleProMode={() => handleSelectLevel(isProMode ? 'level1' : 'pro')}
                tab={tab} setTab={setTab} onMultiply={handleMultiply} problemId={problemId}
                quizState={{} as any} onStartQuiz={()=>{}} onQuizSubmit={()=>{}} onQuizNext={()=>{}} quizFeedback={null}
              />
           </div>
         </>
       ) : (
         <EvaluationMode
           level={level}
           isProjecting={isProjecting}
           isDark={isDark}
           onToggleDark={() => setIsDark((d) => !d)}
           onSelectLevel={handleSelectLevel}
           onExit={() => setTab('simulator')}
         />
       )}
    </div>
  );
};

export default App;
