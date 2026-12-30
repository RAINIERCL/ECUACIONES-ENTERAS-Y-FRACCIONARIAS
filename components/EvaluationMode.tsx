import React, { useState, useEffect, useRef } from 'react';
import { QuizState, QuizQuestion, EquationItem, ZeroPair, DifficultyLevel, LEVELS, getLevelInfo } from '../types';
import { generateRandomEquation, parseEquation } from '../utils/equationParser';
import { Scene3D } from './Scene3D';
import { CheckCircle, XCircle, Trophy, RotateCcw, ArrowRight, ChevronLeft, Check, Sun, Moon } from 'lucide-react';
import { playLoadEquationSound, playSuccessSound, playErrorSound } from '../utils/sound';
import { parseFractionString } from '../utils/fractionUtils';
import { KatexEquation } from './MathText';
import { DrawingOverlay } from './DrawingOverlay';

interface EvaluationProps {
  level: DifficultyLevel;
  onSelectLevel?: (level: DifficultyLevel) => void;
  isProjecting?: boolean;
  isDark?: boolean;
  onToggleDark?: () => void;
  onExit: () => void;
}

const LatexDisplay = ({ tex, className = '' }: { tex: string; className?: string }) => (
  <div className={className}>
    <KatexEquation equation={tex} displayMode />
  </div>
);

export const EvaluationMode: React.FC<EvaluationProps> = ({
  level,
  onSelectLevel,
  isProjecting = false,
  isDark = false,
  onToggleDark,
  onExit,
}) => {
  const [evalLevel, setEvalLevel] = useState<DifficultyLevel>(level);
  const activeLevelInfo = getLevelInfo(evalLevel);
  const [quizState, setQuizState] = useState<QuizState>({
    isActive: false,
    currentQuestionIndex: 0,
    questions: [],
    score: 0,
    completed: false,
  });
  const [userAnswer, setUserAnswer] = useState('');
  const [feedback, setFeedback] = useState<{ text: string; isCorrect: boolean } | null>(null);

  const [currentLeftItems, setCurrentLeftItems] = useState<EquationItem[]>([]);
  const [currentRightItems, setCurrentRightItems] = useState<EquationItem[]>([]);
  const [activePairs, setActivePairs] = useState<ZeroPair[]>([]);

  const advanceTimerRef = useRef<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setEvalLevel(level);
  }, [level]);

  useEffect(() => {
    return () => {
      if (advanceTimerRef.current) window.clearTimeout(advanceTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (quizState.isActive && quizState.questions.length > 0) {
      const currentQ = quizState.questions[quizState.currentQuestionIndex];
      const parsed = parseEquation(currentQ.equationStr);
      setCurrentLeftItems(parsed.leftItems);
      setCurrentRightItems(parsed.rightItems);
      setActivePairs([]);
      window.setTimeout(() => inputRef.current?.focus(), 80);
    }
  }, [quizState.currentQuestionIndex, quizState.isActive, quizState.questions]);

  const currentDisplayEquation =
    quizState.isActive && quizState.questions[quizState.currentQuestionIndex]
      ? quizState.questions[quizState.currentQuestionIndex].equationStr
      : '';

  const startQuiz = () => {
    if (advanceTimerRef.current) window.clearTimeout(advanceTimerRef.current);
    const questions: QuizQuestion[] = [];
    for (let i = 0; i < 10; i++) {
      let eq = generateRandomEquation(evalLevel);
      if (evalLevel !== 'pro' && eq.includes('/')) {
        eq =
          evalLevel === 'level1'
            ? '3x + 2 = x + 10'
            : evalLevel === 'level2'
            ? '3x - 4 = x + 6'
            : '2x - 5 = -x + 7';
      }
      const { xVal } = parseEquation(eq);
      questions.push({
        id: i,
        equationStr: eq,
        correctX: Math.round(xVal * 1000) / 1000,
      });
    }
    setQuizState({
      isActive: true,
      currentQuestionIndex: 0,
      questions,
      score: 0,
      completed: false,
    });
    setFeedback(null);
    setUserAnswer('');
    playLoadEquationSound();
  };

  const finishQuiz = () => {
    setQuizState((prev) => ({
      ...prev,
      completed: true,
      isActive: false,
    }));
  };

  const advanceQuestion = (_latestScore: number, currentIndex: number) => {
    if (advanceTimerRef.current) {
      window.clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
    setFeedback(null);
    setUserAnswer('');
    if (currentIndex < 9) {
      setQuizState((prev) => ({
        ...prev,
        currentQuestionIndex: prev.currentQuestionIndex + 1,
      }));
      playLoadEquationSound();
    } else {
      finishQuiz();
    }
  };

  const handleSubmit = () => {
    if (feedback) return;
    const clean = userAnswer.trim().replace(/\s/g, '').replace('−', '-');
    if (!clean) return;
    const val = clean.includes('/') ? parseFractionString(clean) : parseFloat(clean);
    if (isNaN(val)) return;

    const currentIndex = quizState.currentQuestionIndex;
    const currentQ = quizState.questions[currentIndex];
    const isCorrect = Math.abs(val - currentQ.correctX) < 0.05;

    const updatedQuestions = [...quizState.questions];
    updatedQuestions[currentIndex] = {
      ...currentQ,
      userAnswer: val,
      isCorrect,
    };

    const nextScore = isCorrect ? quizState.score + 1 : quizState.score;

    setQuizState((prev) => ({
      ...prev,
      questions: updatedQuestions,
      score: nextScore,
    }));

    setFeedback({
      text: isCorrect ? '¡Correcto!' : `Incorrecto · x = ${currentQ.correctX}`,
      isCorrect,
    });

    if (isCorrect) playSuccessSound();
    else playErrorSound();

    advanceTimerRef.current = window.setTimeout(() => {
      advanceQuestion(nextScore, currentIndex);
    }, 2400);
  };

  // --- START SCREEN ---
  if (!quizState.isActive && !quizState.completed) {
    return (
      <div className="flex flex-col items-center justify-center h-full px-4 pt-16 pb-6 bg-[#e8eff6] dark:bg-slate-950 relative overflow-y-auto transition-colors">
        {onToggleDark && (
          <button
            type="button"
            onClick={onToggleDark}
            className="fixed top-[9px] right-2.5 sm:top-[13px] sm:right-3 z-[90] bg-white dark:bg-slate-800 w-10 h-10 flex items-center justify-center rounded-xl text-slate-700 dark:text-amber-300 border border-slate-200 dark:border-slate-700 shadow-sm active:scale-95 transition-all"
            title={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
            aria-label={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
          >
            {isDark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        )}
        <div className="bg-white dark:bg-slate-900 p-6 sm:p-8 rounded-3xl shadow-xl border border-slate-200 dark:border-slate-800 max-w-md w-full flex flex-col items-center text-center transition-colors">
          <div className="bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-100 dark:border-indigo-800 p-4 rounded-2xl mb-4">
            <Trophy size={36} className="text-indigo-600 dark:text-indigo-300" aria-hidden="true" />
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white mb-2">Evaluación</h2>
          <p className="text-slate-600 dark:text-slate-300 text-sm mb-6">
            10 ecuaciones interactivas para resolver y revisar al instante en la balanza 3D.
          </p>

          {/* 4-Level selector */}
          <div className="w-full mb-6">
            <span className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">Nivel de dificultad</span>
            <div className="grid grid-cols-4 gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
              {LEVELS.map((lv) => {
                const active = evalLevel === lv.id;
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
                    onClick={() => {
                      setEvalLevel(lv.id);
                      onSelectLevel?.(lv.id);
                    }}
                    aria-pressed={active}
                    className={`min-h-[46px] px-1 py-1 rounded-lg flex flex-col items-center justify-center leading-tight transition-all ${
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
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-2.5 leading-snug">
              {activeLevelInfo.description}
            </p>
          </div>

          <button
            type="button"
            onClick={startQuiz}
            className="w-full min-h-[50px] bg-indigo-600 hover:bg-indigo-700 active:scale-[0.98] text-white font-bold rounded-xl shadow-md transition-all flex items-center justify-center gap-2"
          >
            <span>Comenzar evaluación</span>
            <ArrowRight size={20} aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onExit}
            className="mt-3 min-h-[40px] px-4 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white flex items-center gap-1 transition-colors"
          >
            <ChevronLeft size={16} aria-hidden="true" />
            <span>Volver al simulador</span>
          </button>
        </div>
      </div>
    );
  }

  // --- RESULTS SUMMARY SCREEN ---
  if (quizState.completed) {
    const pct = Math.round((quizState.score / 10) * 100);
    return (
      <div className="flex flex-col items-center h-full px-4 pt-16 pb-6 bg-[#e8eff6] dark:bg-slate-950 overflow-y-auto transition-colors">
        <div className="bg-white dark:bg-slate-900 p-5 sm:p-7 rounded-3xl shadow-xl w-full max-w-xl border border-slate-200 dark:border-slate-800 my-auto transition-colors">
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div className="text-left">
              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">Resultado final</h2>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                {activeLevelInfo.label} ({activeLevelInfo.subtitle}) · {pct}% de aciertos
              </p>
            </div>
            <div className="text-4xl sm:text-5xl font-black text-indigo-700 dark:text-indigo-300 tabular-nums shrink-0">
              {quizState.score}
              <span className="text-xl text-slate-400 font-bold">/10</span>
            </div>
          </div>

          {/* Review grid for classroom discussion */}
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[260px] overflow-y-auto pr-1">
            {quizState.questions.map((q, idx) => (
              <div
                key={q.id}
                className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-sm ${
                  q.isCorrect
                    ? 'bg-emerald-50/60 dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-800/70'
                    : 'bg-rose-50/60 dark:bg-rose-950/35 border-rose-200 dark:border-rose-800/70'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  {q.isCorrect ? (
                    <CheckCircle size={16} className="text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                  ) : (
                    <XCircle size={16} className="text-rose-600 dark:text-rose-400 shrink-0" aria-hidden="true" />
                  )}
                  <span className="text-xs font-bold text-slate-400 tabular-nums">{idx + 1}.</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-100 overflow-x-auto overflow-y-hidden py-0.5">
                    <KatexEquation equation={q.equationStr} className="text-sm" />
                  </span>
                </div>
                <div className="text-right shrink-0 tabular-nums text-xs leading-tight">
                  <div className={`font-extrabold ${q.isCorrect ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-700 dark:text-rose-300'}`}>
                    x = {q.correctX}
                  </div>
                  {!q.isCorrect && q.userAnswer !== undefined && (
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">pusiste {q.userAnswer}</div>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="flex gap-2.5 mt-5">
            <button
              type="button"
              onClick={onExit}
              className="flex-1 min-h-[48px] bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-bold rounded-xl transition-colors text-sm"
            >
              Volver al simulador
            </button>
            <button
              type="button"
              onClick={startQuiz}
              className="flex-1 min-h-[48px] bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-sm transition-colors flex items-center justify-center gap-2 text-sm"
            >
              <RotateCcw size={18} aria-hidden="true" />
              <span>Nueva evaluación</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // --- ACTIVE QUIZ SCREEN (CLEAN 3-BAND LAYOUT: EQUATION HEADER + UNOBSTRUCTED 3D + COMPACT DOCK) ---
  return (
    <div className="flex flex-col h-full bg-slate-50 dark:bg-slate-950 overflow-hidden transition-colors">
      {/* BAND 1: DEDICATED HEADER & EQUATION DISPLAY (ZERO OVERLAP WITH 3D BALANCE OR PROYECTAR BUTTON) */}
      <div className="shrink-0 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 z-20 shadow-sm transition-colors">
        {/* Top control strip cleared for fixed Proyectar button on left */}
        <div className="flex items-center justify-between gap-2 h-[56px] sm:h-[62px] pl-[116px] sm:pl-[132px] pr-3 sm:pr-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300 min-w-0">
            <span className="font-extrabold text-slate-900 dark:text-white tabular-nums whitespace-nowrap">
              {quizState.currentQuestionIndex + 1} / 10
            </span>
            <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
            <span className="font-semibold text-emerald-700 dark:text-emerald-300 tabular-nums whitespace-nowrap flex items-center gap-1">
              <Check size={14} strokeWidth={3} aria-hidden="true" />
              {quizState.score}
            </span>
            <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
            <span className="font-bold text-slate-500 dark:text-slate-400 whitespace-nowrap">
              {activeLevelInfo.shortLabel}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {onToggleDark && (
              <button
                type="button"
                onClick={onToggleDark}
                className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-amber-300 flex items-center justify-center transition-colors"
                title={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
                aria-label={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
              >
                {isDark ? <Sun size={16} /> : <Moon size={16} />}
              </button>
            )}
            <button
              type="button"
              onClick={onExit}
              className="min-h-[38px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-100 font-bold text-xs flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
              title="Volver al Simulador"
            >
              <ChevronLeft size={16} aria-hidden="true" />
              <span>Simulador</span>
            </button>
          </div>
        </div>

        {/* Dedicated unobstructed equation banner (scales up automatically in classroom projection mode) */}
        <div className={`w-full px-3 flex items-center justify-center overflow-x-auto overflow-y-hidden transition-all ${
          isProjecting
            ? currentDisplayEquation.includes('/') ? 'py-3.5 sm:py-4 min-h-[112px] sm:min-h-[124px]' : 'py-2.5 sm:py-3 min-h-[76px]'
            : currentDisplayEquation.includes('/') ? 'py-3 sm:py-3.5 min-h-[88px] sm:min-h-[100px]' : 'py-2.5 min-h-[64px]'
        }`}>
          <LatexDisplay
            tex={currentDisplayEquation}
            className={`font-black text-indigo-700 dark:text-indigo-300 whitespace-nowrap py-1 transition-all ${
              isProjecting
                ? currentDisplayEquation.includes('/')
                  ? 'text-xl sm:text-2xl md:text-[2.15rem]'
                  : 'text-2xl sm:text-4xl md:text-[2.5rem]'
                : currentDisplayEquation.includes('/')
                ? 'text-base sm:text-xl md:text-[1.75rem]'
                : 'text-lg sm:text-2xl md:text-[2rem]'
            }`}
          />
        </div>
      </div>

      {/* BAND 2: FULLY UNOBSTRUCTED 3D BALANCE VIEWPORT */}
      <div className="flex-1 min-h-[200px] relative bg-[#e8eff6] dark:bg-slate-900 transition-colors">
        <Scene3D
          leftItems={currentLeftItems}
          rightItems={currentRightItems}
          xValue={0}
          viewMode="3d"
          activePairs={activePairs}
          isDark={isDark}
          onMoveItem={() => {}}
        />
        <DrawingOverlay resetKey={`quiz-${quizState.currentQuestionIndex}-${currentDisplayEquation}`} />
      </div>

      {/* BAND 3: COMPACT BALANCED ANSWER DOCK */}
      <div className="shrink-0 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 shadow-[0_-6px_24px_rgba(15,23,42,0.06)] z-30 px-3 sm:px-6 pt-3 pb-[max(0.85rem,env(safe-area-inset-bottom))] transition-colors">
        <div className="w-full max-w-xl mx-auto flex flex-col gap-2.5">
          {/* Progress dots + short prompt */}
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap">
              Encuentra el valor de <strong className="text-slate-900 dark:text-white">x</strong>
            </span>
            <div className="flex items-center gap-1" aria-label="Progreso de preguntas">
              {quizState.questions.map((q, idx) => {
                const isCurrent = idx === quizState.currentQuestionIndex;
                let dotColor = 'bg-slate-200 dark:bg-slate-700';
                if (q.isCorrect === true) dotColor = 'bg-emerald-500';
                else if (q.isCorrect === false) dotColor = 'bg-rose-500';
                else if (isCurrent) dotColor = 'bg-indigo-600 dark:bg-indigo-400';
                return (
                  <span
                    key={q.id}
                    className={`h-2 rounded-full transition-all ${dotColor} ${isCurrent ? 'w-5' : 'w-2'}`}
                  />
                );
              })}
            </div>
          </div>

          {/* Input + Submit row */}
          <div className="flex gap-2 items-stretch">
            <div className="flex-1 min-h-[52px] bg-slate-50 dark:bg-slate-800 rounded-xl border-2 border-slate-200 dark:border-slate-700 focus-within:border-indigo-500 focus-within:bg-white dark:focus-within:bg-slate-800 transition-colors flex items-center px-3.5">
              <span className="font-extrabold text-slate-500 dark:text-slate-400 mr-2 text-xl whitespace-nowrap">x =</span>
              <input
                ref={inputRef}
                type="text"
                inputMode="text"
                value={userAnswer}
                onChange={(e) => setUserAnswer(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && !feedback && handleSubmit()}
                disabled={!!feedback}
                className="bg-transparent w-full text-2xl font-extrabold text-slate-900 dark:text-white outline-none placeholder:text-slate-400 dark:placeholder:text-slate-500 tabular-nums"
                placeholder="?"
                aria-label="Respuesta para x"
              />
            </div>

            {!feedback ? (
              <button
                type="button"
                onClick={handleSubmit}
                className="min-h-[52px] px-5 rounded-xl font-bold text-sm text-white bg-indigo-600 hover:bg-indigo-700 active:scale-[0.98] shadow-sm border-b-2 border-indigo-800 active:border-b-0 transition-all flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Check size={18} strokeWidth={3} aria-hidden="true" />
                <span>Comprobar</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => advanceQuestion(quizState.score, quizState.currentQuestionIndex)}
                className="min-h-[52px] px-5 rounded-xl font-bold text-sm text-white dark:text-slate-900 bg-slate-900 dark:bg-slate-100 hover:bg-slate-800 dark:hover:bg-white active:scale-[0.98] shadow-sm transition-all flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <span>{quizState.currentQuestionIndex < 9 ? 'Siguiente' : 'Ver resultado'}</span>
                <ArrowRight size={18} aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Inline feedback bar (only shown after checking) */}
          {feedback && (
            <div
              className={`w-full flex items-center justify-center gap-2 font-bold text-sm py-2 px-3 rounded-xl border ${
                feedback.isCorrect
                  ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800'
                  : 'bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-200 border-rose-200 dark:border-rose-800'
              }`}
            >
              {feedback.isCorrect ? (
                <CheckCircle size={18} className="text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
              ) : (
                <XCircle size={18} className="text-rose-600 dark:text-rose-400 shrink-0" aria-hidden="true" />
              )}
              <span className="tabular-nums">{feedback.text}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
