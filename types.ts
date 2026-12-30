
export type ItemType = 'pawn' | 'cube';

export type DifficultyLevel = 'level1' | 'level2' | 'level3' | 'pro';

export interface LevelInfo {
  id: DifficultyLevel;
  shortLabel: string;
  label: string;
  subtitle: string;
  description: string;
  allowNegPawns: boolean;
  allowNegCubes: boolean;
  allowFractions: boolean;
}

export const LEVELS: LevelInfo[] = [
  {
    id: 'level1',
    shortLabel: 'N1',
    label: 'Nivel 1',
    subtitle: 'Positivos',
    description: 'Peones azules (+x) y cubos rojos (+).',
    allowNegPawns: false,
    allowNegCubes: false,
    allowFractions: false,
  },
  {
    id: 'level2',
    shortLabel: 'N2',
    label: 'Nivel 2',
    subtitle: 'Cubos −',
    description: 'Peones azules (+x) con cubos rojos (+) y verdes (−).',
    allowNegPawns: false,
    allowNegCubes: true,
    allowFractions: false,
  },
  {
    id: 'level3',
    shortLabel: 'N3',
    label: 'Nivel 3',
    subtitle: 'Completo',
    description: 'Todas las piezas: azules (+x), blancos (−x), rojos (+) y verdes (−).',
    allowNegPawns: true,
    allowNegCubes: true,
    allowFractions: false,
  },
  {
    id: 'pro',
    shortLabel: 'Pro',
    label: 'Pro',
    subtitle: 'Fracciones',
    description: 'Ecuaciones con fracciones pequeñas y opción de quitarlas o dejarlas.',
    allowNegPawns: true,
    allowNegCubes: true,
    allowFractions: true,
  },
];

export const getLevelInfo = (level: DifficultyLevel): LevelInfo =>
  LEVELS.find((l) => l.id === level) || LEVELS[0];

export interface EquationItem {
  id: string;
  type: ItemType;
  value: number; // For pawn, this is 1 (representing 1x). For cube, actual value.
  side: 'left' | 'right';
}

export interface EquationState {
  items: EquationItem[];
  equationString: string;
  xValue: number; // The hidden value of x to calculate balance
}

export interface ZeroPair {
  id1: string; // Positive item ID
  id2: string; // Negative item ID
  side: 'left' | 'right';
  type: ItemType;
  value1?: number;
  value2?: number;
}

export type ViewMode = '3d' | '2d';
export type AppMode = 'auto' | 'manual';
export type Tab = 'simulator' | 'evaluation';

export interface QuizQuestion {
  id: number;
  equationStr: string;
  correctX: number;
  userAnswer?: number;
  isCorrect?: boolean;
}

export interface QuizState {
  isActive: boolean;
  currentQuestionIndex: number;
  questions: QuizQuestion[];
  score: number;
  completed: boolean;
}

export interface ChatMessage {
  role: 'user' | 'model';
  text: string;
  sources?: { uri: string; title: string }[];
}
