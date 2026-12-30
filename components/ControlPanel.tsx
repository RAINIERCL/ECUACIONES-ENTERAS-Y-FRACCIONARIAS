import React, { useState, useEffect, useMemo } from 'react';
import { ViewMode, AppMode, EquationItem, QuizState, Tab, DifficultyLevel, LEVELS, getLevelInfo } from '../types';
import { Divide, Calculator, GraduationCap, Check, Plus, Minus, ArrowRight, ArrowLeftRight, PencilLine, X } from 'lucide-react';
import {
  parseFractionString,
  toFraction,
  getEquationDenominators,
  getEquationLCM,
  getMultiplierCandidates,
  previewMultipliedEquation,
  getQuickFractionOptions,
} from '../utils/fractionUtils';
import { PositivePawnIcon, NegativePawnIcon, PositiveCubeIcon, NegativeCubeIcon } from './PieceIcons';
import { KatexEquation, StackedFraction, MathValue } from './MathText';

interface Props {
  mode: AppMode;
  setMode: (m: AppMode) => void;
  viewMode: ViewMode;
  setViewMode: (v: ViewMode) => void;
  equationString: string;
  setEquationString: (s: string) => void;
  onGenerate: () => void;
  onManualSubmit: (eq: string) => string | null | void;
  onCheck: () => void;
  onReset: () => void;
  solution: number;
  message: string;
  items: { left: EquationItem[]; right: EquationItem[] };
  modifyItems: (
    action: 'add' | 'remove',
    type: 'pawn' | 'cube',
    side: 'left' | 'right' | 'both',
    value: number,
    count?: number
  ) => void;
  onValidate: (val: number) => void;
  canDivide: boolean;
  onDivide: () => void;
  canFlipSign?: boolean;
  onFlipSign?: () => void;
  onGetHint: () => void;
  level: DifficultyLevel;
  onSelectLevel: (level: DifficultyLevel) => void;
  isProMode: boolean;
  toggleProMode: () => void;
  tab: Tab;
  setTab: (t: Tab) => void;
  onMultiply: (factor: number) => void;
  problemId: string;

  // Quiz Props
  quizState: QuizState;
  onStartQuiz: () => void;
  onQuizSubmit: (val: number) => void;
  onQuizNext: () => void;
  quizFeedback: string | null;
}

type ProStrategy = 'eliminate' | 'keep';

export const ControlPanel: React.FC<Props> = ({
  items,
  onValidate,
  modifyItems,
  canDivide,
  onDivide,
  canFlipSign = false,
  onFlipSign,
  level,
  onSelectLevel,
  isProMode,
  tab,
  setTab,
  onMultiply,
  onManualSubmit,
  problemId,
}) => {
  const levelInfo = getLevelInfo(level);
  const [inputValue, setInputValue] = useState<string>('1');
  const [showCustomModal, setShowCustomModal] = useState(false);
  const [customEq, setCustomEq] = useState('');
  const [customError, setCustomError] = useState<string | null>(null);
  const [valueKind, setValueKind] = useState<'int' | 'frac'>('int');
  const [fracNum, setFracNum] = useState<number>(1);
  const [fracDen, setFracDen] = useState<number>(2);
  const [userGuess, setUserGuess] = useState('');
  const [actionType, setActionType] = useState<'add' | 'remove'>('remove');

  // Pro Mode dual strategy state
  const [proStrategy, setProStrategy] = useState<ProStrategy>('eliminate');
  const [selectedMultiplier, setSelectedMultiplier] = useState<number | null>(null);
  const [lastAppliedSteps, setLastAppliedSteps] = useState<string[]>([]);

  useEffect(() => {
    setUserGuess('');
    setInputValue('1');
    setValueKind('int');
    setFracNum(1);
    setFracDen(2);
    setSelectedMultiplier(null);
    setLastAppliedSteps([]);
    setProStrategy('eliminate');
  }, [problemId, level]);

  // Compute current fraction analysis from balance items
  const denominators = useMemo(
    () => getEquationDenominators(items.left, items.right),
    [items.left, items.right]
  );
  const hasFractions = denominators.length > 0;
  const equationLCM = useMemo(() => getEquationLCM(denominators), [denominators]);

  const multiplierCandidates = useMemo(
    () => (hasFractions ? getMultiplierCandidates(denominators, equationLCM) : []),
    [hasFractions, denominators, equationLCM]
  );

  const quickFractions = useMemo(
    () => (isProMode ? getQuickFractionOptions(items.left, items.right) : []),
    [isProMode, items.left, items.right]
  );

  const previewResult = useMemo(() => {
    if (!selectedMultiplier || !hasFractions) return null;
    return previewMultipliedEquation(items.left, items.right, selectedMultiplier);
  }, [selectedMultiplier, hasFractions, items.left, items.right]);

  // Active numeric value (integer OR fraction)
  const getActiveNumericValue = (): number => {
    if (valueKind === 'frac') {
      return fracDen > 0 ? fracNum / fracDen : 1;
    }
    const val = parseFloat(inputValue);
    return isNaN(val) || val <= 0 ? 1 : val;
  };

  const activeNumeric = getActiveNumericValue();
  const isFractionalSelected = valueKind === 'frac' && Math.abs(activeNumeric % 1) > 0.005;
  const formattedMag =
    valueKind === 'frac'
      ? toFraction(activeNumeric)
      : Number.isInteger(activeNumeric)
      ? String(activeNumeric)
      : activeNumeric.toFixed(1);
  const pawnCount = !isFractionalSelected ? Math.max(1, Math.round(activeNumeric)) : 1;

  const handleModify = (type: 'pawn' | 'cube', sign: number) => {
    const val = getActiveNumericValue();
    if (type === 'pawn') {
      if (Math.abs(val % 1) > 0.005) {
        // Fractional pawn: pass exact fractional value and count = 1
        modifyItems(actionType, type, 'both', val * sign, 1);
      } else {
        // Whole pawns: pass count = integer quantity
        modifyItems(actionType, type, 'both', sign, Math.max(1, Math.round(val)));
      }
    } else {
      modifyItems(actionType, type, 'both', val * sign, 1);
    }
  };

  const handleStep = (delta: number) => {
    const current = parseFloat(inputValue || '1');
    const safe = isNaN(current) ? 1 : current;
    setInputValue(String(Math.max(1, safe + delta)));
  };

  const handleSelectQuickFraction = (num: number, den: number) => {
    setValueKind('frac');
    setFracNum(num);
    setFracDen(den);
  };

  const handleSwitchStrategy = (next: ProStrategy) => {
    setProStrategy(next);
    if (next === 'keep') {
      setValueKind('frac');
      // Default immediately to the first fraction appearing on the balance
      const eqFrac = quickFractions.find((f) => f.inEquation);
      if (eqFrac) {
        setFracNum(eqFrac.num);
        setFracDen(eqFrac.den);
      }
    } else {
      setValueKind('int');
    }
  };

  const handleApplyMultiplier = () => {
    if (!selectedMultiplier) return;
    const factor = selectedMultiplier;
    const clearedAll = previewResult && !previewResult.hasRemainingFractions;
    onMultiply(factor);
    setLastAppliedSteps((prev) => [
      ...prev.slice(-2),
      clearedAll ? `×${factor} (sin fracciones)` : `×${factor}`,
    ]);
    setSelectedMultiplier(null);
    if (clearedAll) {
      setValueKind('int');
    }
  };

  const handleValidateClick = () => {
    const cleanGuess = userGuess
      .toLowerCase()
      .replace(/x\s*=\s*/, '')
      .replace(/\s/g, '')
      .replace('−', '-');
    if (cleanGuess) {
      let val = parseFloat(cleanGuess);
      if (cleanGuess.includes('/')) val = parseFractionString(cleanGuess);
      if (!isNaN(val)) {
        onValidate(val);
      }
    }
  };

  const handleCustomSubmit = () => {
    const err = onManualSubmit(customEq);
    if (typeof err === 'string' && err) {
      setCustomError(err);
    } else {
      setCustomError(null);
      setCustomEq('');
      setShowCustomModal(false);
    }
  };

  const insertToken = (tok: string) => {
    setCustomError(null);
    setCustomEq((prev) => prev + tok);
  };

  const isAdd = actionType === 'add';

  return (
    <div className="w-full max-w-3xl mx-auto px-3 pt-2 pb-[max(0.65rem,env(safe-area-inset-bottom))] flex flex-col gap-2 bg-white dark:bg-slate-900 select-none transition-colors">
      {/* ROW 1: MODE TABS & SIMPLIFICAR */}
      <div className="flex items-center gap-2">
        <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl flex-1 min-w-0">
          <button
            type="button"
            onClick={() => setTab('simulator')}
            className={`flex-1 min-h-[34px] flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
              tab === 'simulator'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Calculator size={14} aria-hidden="true" />
            <span>Simulador</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('evaluation')}
            className={`flex-1 min-h-[34px] flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
              tab === 'evaluation'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <GraduationCap size={14} aria-hidden="true" />
            <span>Evaluación</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            setCustomError(null);
            setShowCustomModal(true);
          }}
          title="Escribir tu propia ecuación"
          aria-label="Escribir ecuación propia"
          className="min-h-[42px] px-2.5 sm:px-3 bg-slate-100 dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-100 hover:text-indigo-700 dark:hover:text-indigo-300 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 active:scale-[0.98] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
        >
          <PencilLine size={15} aria-hidden="true" />
          <span className={canFlipSign || canDivide ? 'hidden sm:inline' : ''}>Escribir</span>
        </button>

        {canFlipSign && onFlipSign && (
          <button
            type="button"
            onClick={onFlipSign}
            title="Multiplicar ambos lados por −1 para cambiar el signo"
            aria-label="Cambiar signo (multiplicar por menos 1)"
            className="min-h-[42px] px-2.5 sm:px-3 bg-amber-500 hover:bg-amber-600 active:scale-[0.98] text-slate-950 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm border border-amber-600/30 whitespace-nowrap shrink-0 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
          >
            <ArrowLeftRight size={15} strokeWidth={2.5} aria-hidden="true" />
            <span className="sm:hidden">× −1</span>
            <span className="hidden sm:inline">Cambiar signo</span>
          </button>
        )}

        {canDivide && (
          <button
            type="button"
            onClick={onDivide}
            className="min-h-[42px] px-2.5 sm:px-3 bg-indigo-600 hover:bg-indigo-700 active:scale-[0.98] text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm whitespace-nowrap shrink-0 transition-all"
          >
            <Divide size={15} aria-hidden="true" />
            <span className={canFlipSign ? 'hidden sm:inline' : ''}>Simplificar</span>
            {canFlipSign && <span className="sm:hidden">Dividir</span>}
          </button>
        )}
      </div>

      {/* ROW 1.2: HANDS-ON FOUR-LEVEL SELECTOR (N1 / N2 / N3 / PRO) */}
      <div
        className="grid grid-cols-4 gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl"
        role="group"
        aria-label="Nivel de ecuaciones"
      >
        {LEVELS.map((lv) => {
          const active = level === lv.id;
          const activeStyle =
            lv.id === 'pro'
              ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-700 shadow-sm'
              : lv.id === 'level3'
              ? 'bg-white dark:bg-slate-700 text-indigo-800 dark:text-indigo-200 border border-indigo-200 dark:border-indigo-500/60 shadow-sm'
              : lv.id === 'level2'
              ? 'bg-white dark:bg-slate-700 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-500/60 shadow-sm'
              : 'bg-white dark:bg-slate-700 text-blue-800 dark:text-blue-200 border border-blue-200 dark:border-blue-500/60 shadow-sm';
          return (
            <button
              key={lv.id}
              type="button"
              onClick={() => onSelectLevel(lv.id)}
              aria-pressed={active}
              title={lv.description}
              className={`min-h-[38px] px-1.5 py-1 rounded-lg flex flex-col items-center justify-center leading-tight transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                active
                  ? activeStyle
                  : 'border border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-slate-700/60'
              }`}
            >
              <span className="text-xs font-black whitespace-nowrap">{lv.shortLabel}</span>
              <span className="text-[10px] font-semibold opacity-80 whitespace-nowrap">{lv.subtitle}</span>
            </button>
          );
        })}
      </div>

      {/* ROW 1.5: PRO MODE DUAL PATH (QUITAR FRACCIONES vs DEJAR FRACCIONES) */}
      {isProMode && hasFractions && (
        <div className="bg-amber-50/70 dark:bg-amber-950/35 border border-amber-200/90 dark:border-amber-800/70 rounded-2xl p-2 flex flex-col gap-2">
          {/* Strategy Selector */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-1 bg-white/80 dark:bg-slate-800 p-0.5 rounded-lg border border-amber-200/70 dark:border-amber-800/60 gap-0.5">
              <button
                type="button"
                onClick={() => handleSwitchStrategy('eliminate')}
                className={`flex-1 min-h-[32px] px-2 rounded-md text-[11px] font-bold whitespace-nowrap transition-colors ${
                  proStrategy === 'eliminate'
                    ? 'bg-amber-600 text-white shadow-sm'
                    : 'text-amber-900/75 dark:text-amber-200/80 hover:bg-amber-100/60 dark:hover:bg-slate-700'
                }`}
              >
                Quitar fracciones
              </button>
              <button
                type="button"
                onClick={() => handleSwitchStrategy('keep')}
                className={`flex-1 min-h-[32px] px-2 rounded-md text-[11px] font-bold whitespace-nowrap transition-colors ${
                  proStrategy === 'keep'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-indigo-900/75 dark:text-indigo-200/80 hover:bg-indigo-50 dark:hover:bg-slate-700'
                }`}
              >
                Dejar fracciones
              </button>
            </div>
            {lastAppliedSteps.length > 0 && (
              <span className="text-[10px] font-bold text-amber-900/70 dark:text-amber-200/80 whitespace-nowrap shrink-0 tabular-nums">
                {lastAppliedSteps[lastAppliedSteps.length - 1]}
              </span>
            )}
          </div>

          {proStrategy === 'eliminate' ? (
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center gap-1.5 overflow-x-auto">
                <span className="text-[11px] font-semibold text-amber-900 dark:text-amber-200 whitespace-nowrap shrink-0 pr-0.5">
                  Multiplica por:
                </span>
                {multiplierCandidates.map((num) => {
                  const isSelected = selectedMultiplier === num;
                  return (
                    <button
                      type="button"
                      key={num}
                      onClick={() => setSelectedMultiplier(isSelected ? null : num)}
                      className={`min-h-[36px] min-w-[44px] px-2.5 rounded-lg font-extrabold text-sm tabular-nums border transition-all shrink-0 ${
                        isSelected
                          ? 'bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950 border-slate-900 dark:border-amber-400 shadow-sm'
                          : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 border-amber-200 dark:border-amber-800/70 hover:border-amber-400'
                      }`}
                    >
                      ×{num}
                    </button>
                  );
                })}
              </div>

              {/* Live preview before applying multiplier */}
              {previewResult && selectedMultiplier && (
                <div
                  className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border text-xs ${
                    previewResult.hasRemainingFractions
                      ? 'bg-white dark:bg-slate-800 border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200'
                      : 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-200'
                  }`}
                >
                  <div className="flex flex-col min-w-0 leading-tight">
                    <span className="font-bold text-[10px] whitespace-nowrap">
                      {previewResult.hasRemainingFractions
                        ? 'Aún quedan fracciones — puedes aplicar o probar otro'
                        : '✓ Elimina todas las fracciones'}
                    </span>
                    <span className="font-extrabold text-slate-900 dark:text-white overflow-x-auto overflow-y-hidden py-0.5 tabular-nums">
                      <KatexEquation equation={previewResult.eqStr} className="text-sm" />
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleApplyMultiplier}
                    className={`min-h-[36px] px-3 rounded-lg font-bold text-xs text-white flex items-center gap-1 whitespace-nowrap shrink-0 active:scale-95 transition-transform ${
                      previewResult.hasRemainingFractions
                        ? 'bg-amber-600 hover:bg-amber-700'
                        : 'bg-emerald-600 hover:bg-emerald-700'
                    }`}
                  >
                    <span>Aplicar ×{selectedMultiplier}</span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          ) : (
            /* Path B: Solve keeping fractions directly */
            <div className="flex items-center gap-1.5 overflow-x-auto">
              <span className="text-[11px] font-semibold text-indigo-900 dark:text-indigo-200 whitespace-nowrap shrink-0 pr-0.5">
                Fracción:
              </span>
              {quickFractions.map((qf) => {
                const isActive = valueKind === 'frac' && fracNum === qf.num && fracDen === qf.den;
                return (
                  <button
                    type="button"
                    key={qf.label}
                    onClick={() => handleSelectQuickFraction(qf.num, qf.den)}
                    className={`min-h-[40px] min-w-[40px] px-2.5 py-1 rounded-lg font-extrabold text-sm tabular-nums border transition-all shrink-0 flex items-center justify-center ${
                      isActive
                        ? 'bg-indigo-600 text-white border-indigo-700 shadow-sm'
                        : qf.inEquation
                        ? 'bg-white dark:bg-slate-800 text-indigo-800 dark:text-indigo-200 border-indigo-300 dark:border-indigo-700 hover:bg-indigo-50 dark:hover:bg-slate-700'
                        : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
                    }`}
                  >
                    <StackedFraction num={qf.num} den={qf.den} />
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Quiet single-line status once all fractions were cleared in Pro mode */}
      {isProMode && !hasFractions && lastAppliedSteps.length > 0 && (
        <div className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-900 dark:text-emerald-200">
          <span className="font-bold flex items-center gap-1.5">
            <Check size={14} strokeWidth={3} className="text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <span>Fracciones eliminadas · ahora resuelve normalmente</span>
          </span>
          <span className="font-semibold text-emerald-700 dark:text-emerald-300 tabular-nums whitespace-nowrap">
            {lastAppliedSteps.join(' → ')}
          </span>
        </div>
      )}

      {/* ROW 2: ACTION SWITCHER (PONER / QUITAR) + VALUE / FRACTION STEPPER */}
      <div className="flex items-center gap-2">
        <div
          className="flex flex-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl gap-1"
          role="group"
          aria-label="Acción en ambos lados de la balanza"
        >
          <button
            type="button"
            onClick={() => setActionType('add')}
            className={`flex-1 min-h-[42px] rounded-lg flex items-center justify-center gap-1.5 text-sm font-bold whitespace-nowrap transition-all ${
              isAdd ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Plus size={18} strokeWidth={2.75} aria-hidden="true" />
            <span>Poner</span>
          </button>
          <button
            type="button"
            onClick={() => setActionType('remove')}
            className={`flex-1 min-h-[42px] rounded-lg flex items-center justify-center gap-1.5 text-sm font-bold whitespace-nowrap transition-all ${
              !isAdd ? 'bg-rose-600 text-white shadow-sm' : 'text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Minus size={18} strokeWidth={2.75} aria-hidden="true" />
            <span>Quitar</span>
          </button>
        </div>

        {/* Value Stepper: supports both Integer and Fraction seamlessly */}
        {valueKind === 'frac' && isProMode ? (
          <div className="flex items-center bg-indigo-50 dark:bg-indigo-950/50 p-1 rounded-xl border border-indigo-200 dark:border-indigo-800 gap-1 shrink-0">
            <div className="flex items-center">
              <button
                type="button"
                onClick={() => setFracNum((n) => Math.max(1, n - 1))}
                aria-label="Disminuir numerador"
                className="w-7 h-[42px] rounded-l-lg bg-white dark:bg-slate-800 text-indigo-800 dark:text-indigo-200 border border-indigo-200 dark:border-indigo-800 font-bold text-sm"
              >
                −
              </button>
              <div className="flex flex-col items-center justify-center w-9 h-[42px] bg-white dark:bg-slate-800 border-y border-indigo-200 dark:border-indigo-800 tabular-nums leading-none">
                <span className="text-xs font-black text-indigo-900 dark:text-indigo-100">{fracNum}</span>
                <span className="w-5 h-[1.5px] bg-indigo-800 dark:bg-indigo-300 my-0.5" />
                <button
                  type="button"
                  onClick={() => {
                    const dens = [2, 3, 4, 5, 6];
                    const idx = dens.indexOf(fracDen);
                    setFracDen(dens[(idx + 1) % dens.length]);
                  }}
                  title="Toca para cambiar denominador"
                  aria-label="Cambiar denominador"
                  className="text-xs font-black text-indigo-700 dark:text-indigo-300 hover:text-indigo-900 dark:hover:text-white leading-none"
                >
                  {fracDen}
                </button>
              </div>
              <button
                type="button"
                onClick={() => setFracNum((n) => Math.min(20, n + 1))}
                aria-label="Aumentar numerador"
                className="w-7 h-[42px] rounded-r-lg bg-white dark:bg-slate-800 text-indigo-800 dark:text-indigo-200 border border-indigo-200 dark:border-indigo-800 font-bold text-sm"
              >
                +
              </button>
            </div>
            <button
              type="button"
              onClick={() => setValueKind('int')}
              className="h-[42px] px-2 rounded-lg text-[10px] font-bold text-indigo-700 dark:text-indigo-200 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 whitespace-nowrap"
              title="Cambiar a número entero"
            >
              1,2,3
            </button>
          </div>
        ) : (
          <div
            className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700 shrink-0"
            role="group"
            aria-label="Cantidad de peones o valor del cubo"
          >
            <button
              type="button"
              onClick={() => handleStep(-1)}
              aria-label="Disminuir cantidad o valor"
              className="w-9 h-[42px] rounded-lg bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-600 active:scale-95 flex items-center justify-center font-bold border border-slate-200/80 dark:border-slate-600"
            >
              <Minus size={16} strokeWidth={2.5} aria-hidden="true" />
            </button>
            <div className="flex flex-col items-center justify-center px-1 w-11">
              <input
                type="number"
                min="1"
                step="1"
                aria-label="Valor o cantidad"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                className="w-full text-center font-extrabold text-lg leading-none text-slate-900 dark:text-white bg-transparent outline-none tabular-nums"
                inputMode="numeric"
              />
              <span className="text-[9px] font-medium text-slate-500 dark:text-slate-400 leading-none mt-0.5">Valor</span>
            </div>
            <button
              type="button"
              onClick={() => handleStep(1)}
              aria-label="Aumentar cantidad o valor"
              className="w-9 h-[42px] rounded-lg bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-600 active:scale-95 flex items-center justify-center font-bold border border-slate-200/80 dark:border-slate-600"
            >
              <Plus size={16} strokeWidth={2.5} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      {/* ROW 3: LARGE PIECE KEYBOARD FILTERED BY ACTIVE LEVEL */}
      <div
        className={`grid gap-2 ${
          level === 'level1'
            ? 'grid-cols-2'
            : level === 'level2'
            ? 'grid-cols-3'
            : 'grid-cols-2 md:grid-cols-4'
        }`}
      >
        {/* +x Blue Pawn (all levels) */}
        <button
          type="button"
          onClick={() => handleModify('pawn', 1)}
          className={`min-h-[64px] px-3 py-2 rounded-2xl border-2 flex items-center gap-2 text-left active:translate-y-[1px] active:scale-[0.98] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
            isAdd
              ? 'bg-blue-50/70 dark:bg-blue-950/45 hover:bg-blue-50 dark:hover:bg-blue-950/70 border-blue-200 dark:border-blue-800 shadow-[0_2px_0_0_#bfdbfe] dark:shadow-[0_2px_0_0_#1e3a8a]'
              : 'bg-slate-50 dark:bg-slate-800 hover:bg-blue-50/50 dark:hover:bg-slate-700 border-slate-200 dark:border-slate-700 shadow-[0_2px_0_0_#e2e8f0] dark:shadow-[0_2px_0_0_#0f172a]'
          }`}
        >
          <PositivePawnIcon className="w-9 h-11 shrink-0" />
          <div className="flex flex-col min-w-0 leading-tight">
            <span className="text-lg sm:text-xl font-black text-blue-800 dark:text-blue-300 tracking-tight tabular-nums whitespace-nowrap flex items-center">
              {isFractionalSelected ? (
                <MathValue value={formattedMag} sign="+" suffix="x" />
              ) : pawnCount > 1 ? (
                `${pawnCount}x`
              ) : (
                '+x'
              )}
            </span>
            <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap truncate">
              <span className="hidden sm:inline">{isAdd ? 'Poner ' : 'Quitar '}</span>
              <span className="capitalize sm:normal-case">azul</span>
            </span>
          </div>
        </button>

        {/* -x White Pawn (Level 3 & Pro only) */}
        {levelInfo.allowNegPawns && (
          <button
            type="button"
            onClick={() => handleModify('pawn', -1)}
            className={`min-h-[64px] px-3 py-2 rounded-2xl border-2 flex items-center gap-2 text-left active:translate-y-[1px] active:scale-[0.98] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-500 ${
              isAdd
                ? 'bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border-slate-300 dark:border-slate-600 shadow-[0_2px_0_0_#cbd5e1] dark:shadow-[0_2px_0_0_#0f172a]'
                : 'bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border-slate-200 dark:border-slate-700 shadow-[0_2px_0_0_#e2e8f0] dark:shadow-[0_2px_0_0_#0f172a]'
            }`}
          >
            <NegativePawnIcon className="w-9 h-11 shrink-0" />
            <div className="flex flex-col min-w-0 leading-tight">
              <span className="text-lg sm:text-xl font-black text-slate-800 dark:text-slate-100 tracking-tight tabular-nums whitespace-nowrap flex items-center">
                {isFractionalSelected ? (
                  <MathValue value={formattedMag} sign="−" suffix="x" />
                ) : pawnCount > 1 ? (
                  `−${pawnCount}x`
                ) : (
                  '−x'
                )}
              </span>
              <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap truncate">
                <span className="hidden sm:inline">{isAdd ? 'Poner ' : 'Quitar '}</span>
                <span className="capitalize sm:normal-case">blanco</span>
              </span>
            </div>
          </button>
        )}

        {/* +# Red Cube (all levels) */}
        <button
          type="button"
          onClick={() => handleModify('cube', 1)}
          className={`min-h-[64px] px-3 py-2 rounded-2xl border-2 flex items-center gap-2 text-left active:translate-y-[1px] active:scale-[0.98] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 ${
            isAdd
              ? 'bg-red-50/70 dark:bg-red-950/40 hover:bg-red-50 dark:hover:bg-red-950/65 border-red-200 dark:border-red-800 shadow-[0_2px_0_0_#fecaca] dark:shadow-[0_2px_0_0_#7f1d1d]'
              : 'bg-slate-50 dark:bg-slate-800 hover:bg-red-50/50 dark:hover:bg-slate-700 border-slate-200 dark:border-slate-700 shadow-[0_2px_0_0_#e2e8f0] dark:shadow-[0_2px_0_0_#0f172a]'
          }`}
        >
          <PositiveCubeIcon className="w-10 h-10 shrink-0" label={formattedMag} />
          <div className="flex flex-col min-w-0 leading-tight">
            <span className="text-lg sm:text-xl font-black text-red-700 dark:text-red-300 tracking-tight tabular-nums whitespace-nowrap flex items-center">
              <MathValue value={formattedMag} sign="+" />
            </span>
            <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap truncate">
              <span className="hidden sm:inline">{isAdd ? 'Poner ' : 'Quitar '}</span>
              <span className="capitalize sm:normal-case">rojo</span>
            </span>
          </div>
        </button>

        {/* -# Green Cube (Level 2, Level 3 & Pro) */}
        {levelInfo.allowNegCubes && (
          <button
            type="button"
            onClick={() => handleModify('cube', -1)}
            className={`min-h-[64px] px-2.5 sm:px-3 py-2 rounded-2xl border-2 flex items-center gap-1.5 sm:gap-2 text-left active:translate-y-[1px] active:scale-[0.98] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
              isAdd
                ? 'bg-emerald-50/70 dark:bg-emerald-950/40 hover:bg-emerald-50 dark:hover:bg-emerald-950/65 border-emerald-200 dark:border-emerald-800 shadow-[0_2px_0_0_#a7f3d0] dark:shadow-[0_2px_0_0_#064e3b]'
                : 'bg-slate-50 dark:bg-slate-800 hover:bg-emerald-50/50 dark:hover:bg-slate-700 border-slate-200 dark:border-slate-700 shadow-[0_2px_0_0_#e2e8f0] dark:shadow-[0_2px_0_0_#0f172a]'
            }`}
          >
            <NegativeCubeIcon className="w-9 h-9 sm:w-10 sm:h-10 shrink-0" label={`−${formattedMag}`} />
            <div className="flex flex-col min-w-0 leading-tight">
              <span className="text-lg sm:text-xl font-black text-emerald-700 dark:text-emerald-300 tracking-tight tabular-nums whitespace-nowrap flex items-center">
                <MathValue value={formattedMag} sign="−" />
              </span>
              <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap truncate">
                <span className="hidden sm:inline">{isAdd ? 'Poner ' : 'Quitar '}</span>
                <span className="capitalize sm:normal-case">verde</span>
              </span>
            </div>
          </button>
        )}
      </div>

      {/* ROW 4: ANSWER BAR */}
      <div className="flex gap-2 items-stretch">
        <div className="flex-1 min-h-[46px] flex items-center bg-slate-50 dark:bg-slate-800 rounded-xl px-3.5 border-2 border-slate-200 dark:border-slate-700 focus-within:border-indigo-500 focus-within:bg-white dark:focus-within:bg-slate-800 transition-colors">
          <span className="text-slate-500 dark:text-slate-400 font-extrabold mr-2 text-lg whitespace-nowrap">x =</span>
          <input
            value={userGuess}
            onChange={(e) => setUserGuess(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleValidateClick()}
            className="bg-transparent w-full font-extrabold text-xl text-slate-900 dark:text-white outline-none placeholder:text-slate-400 dark:placeholder:text-slate-500 tabular-nums"
            placeholder="Tu respuesta"
            type="text"
            inputMode="text"
            aria-label="Respuesta para x"
          />
        </div>
        <button
          type="button"
          onClick={handleValidateClick}
          className="min-h-[46px] px-5 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white rounded-xl flex items-center justify-center gap-2 font-bold text-sm shadow-sm border-b-2 border-emerald-800 active:border-b-0 transition-all whitespace-nowrap shrink-0"
        >
          <Check size={20} strokeWidth={3} aria-hidden="true" />
          <span>Comprobar</span>
        </button>
      </div>

      {/* CUSTOM EQUATION MODAL */}
      {showCustomModal && (
        <div
          className="fixed inset-0 z-[120] bg-slate-950/50 flex items-center justify-center p-4"
          onClick={() => setShowCustomModal(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Escribir tu propia ecuación"
        >
          <div
            className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl p-4 sm:p-5 flex flex-col gap-3 select-text"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-9 h-9 rounded-xl bg-indigo-100 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 flex items-center justify-center shrink-0">
                  <PencilLine size={18} aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white leading-tight">
                    Tu propia ecuación
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight">
                    Admite negativos y fracciones (ej. <span className="font-semibold">1/2x</span> o <span className="font-semibold">x/2</span>)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowCustomModal(false)}
                aria-label="Cerrar"
                className="w-8 h-8 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <input
              autoFocus
              type="text"
              value={customEq}
              onChange={(e) => {
                setCustomError(null);
                setCustomEq(e.target.value);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleCustomSubmit();
                if (e.key === 'Escape') setShowCustomModal(false);
              }}
              placeholder="Ej: 3x + 2 = x + 10"
              aria-label="Escribe tu ecuación"
              className="w-full min-h-[48px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-800 text-lg font-extrabold text-slate-900 dark:text-white outline-none placeholder:text-slate-400 dark:placeholder:text-slate-500"
            />

            {/* Quick math symbol chips for mobile keyboards */}
            <div className="flex items-center gap-1.5 flex-wrap">
              {['x', '+', '−', '/', '='].map((tok) => (
                <button
                  key={tok}
                  type="button"
                  onClick={() => insertToken(tok === '−' ? ' - ' : tok === '+' ? ' + ' : tok === '=' ? ' = ' : tok)}
                  className="min-w-[38px] h-9 px-2.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-indigo-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-extrabold text-sm border border-slate-200 dark:border-slate-700 active:scale-95 transition-all"
                >
                  {tok}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setCustomError(null);
                  setCustomEq('');
                }}
                className="ml-auto h-9 px-2.5 rounded-lg text-xs font-semibold text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Limpiar
              </button>
            </div>

            {customError && (
              <p className="text-xs font-semibold text-rose-600 dark:text-rose-400" role="alert">
                {customError}
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowCustomModal(false)}
                className="min-h-[42px] px-4 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleCustomSubmit}
                className="min-h-[42px] px-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:scale-[0.98] text-white text-xs font-bold shadow-sm transition-all"
              >
                Cargar en balanza
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
