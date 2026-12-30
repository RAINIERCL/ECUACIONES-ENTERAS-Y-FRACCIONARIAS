
export const toFraction = (decimal: number): string => {
  const tolerance = 0.005;
  const absVal = Math.abs(decimal);

  if (!Number.isFinite(absVal) || absVal < tolerance) {
    return '0';
  }

  // Handle integers (including floating-point drift like 0.9999 or 3.9999)
  const nearestInt = Math.round(absVal);
  if (Math.abs(absVal - nearestInt) < tolerance) {
    return nearestInt.toString();
  }

  const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
  const formatReduced = (num: number, den: number): string => {
    const rNum = Math.round(num);
    const rDen = Math.round(den);
    if (rNum === 0) return '0';
    if (rDen <= 0) return rNum.toString();
    const d = gcd(Math.abs(rNum), rDen);
    const finalNum = rNum / d;
    const finalDen = rDen / d;
    if (finalDen === 1) return finalNum.toString();
    return `${finalNum}/${finalDen}`;
  };

  // Common denominators first for cleaner results
  const denominators = [2, 3, 4, 5, 6, 8, 10];
  for (const d of denominators) {
    const n = absVal * d;
    if (Math.abs(n - Math.round(n)) < tolerance) {
      return formatReduced(Math.round(n), d);
    }
  }

  // General Fraction Converter (e.g. 0.75 -> 3/4)
  const decStr = absVal.toString();
  const dotIdx = decStr.indexOf('.');
  const len = dotIdx >= 0 ? Math.min(decStr.length - dotIdx - 1, 6) : 0;
  let denominator = Math.pow(10, len);
  let numerator = Math.round(absVal * denominator);
  const divisor = gcd(numerator, denominator);

  numerator = numerator / divisor;
  denominator = denominator / divisor;

  if (denominator > 100) {
    let bestNum = nearestInt;
    let bestDen = 1;
    let minError = Math.abs(absVal - nearestInt);

    for (let d = 1; d <= 20; d++) {
      const n = Math.round(absVal * d);
      const error = Math.abs(absVal - n / d);
      if (error < minError) {
        minError = error;
        bestNum = n;
        bestDen = d;
      }
    }
    return formatReduced(bestNum, bestDen);
  }

  return formatReduced(numerator, denominator);
};

export const parseFractionString = (str: string): number => {
    // Remove spaces
    const clean = str.trim();
    if (!clean) return 1;

    try {
        if (clean.includes('/')) {
            const parts = clean.split('/');
            if (parts.length === 2) {
                const num = parseFloat(parts[0]);
                const den = parseFloat(parts[1]);
                if (!isNaN(num) && !isNaN(den) && den !== 0) {
                    return num / den;
                }
            }
        }
        const floatVal = parseFloat(clean);
        return isNaN(floatVal) ? 1 : floatVal;
    } catch (e) {
        return 1;
    }
};

// Strict list of fractions requested
export const getStepValues = (): number[] => {
    return [1, 1/2, 1/3, 1/4, 1/5, 1/6, 1/8, 1/10];
};

export const formatEquationFraction = (coeff: number, constant: number): string => {
    let str = '';
    const tolerance = 0.005;
    
    // x term
    if (Math.abs(coeff) > tolerance) {
        if (Math.abs(coeff - 1) < tolerance) str += 'x';
        else if (Math.abs(coeff + 1) < tolerance) str += '-x';
        else {
            const sign = coeff < 0 ? '-' : '';
            const valStr = toFraction(coeff); // toFraction returns unsigned string
            str += `${sign}${valStr}x`;
        }
    }
    
    // constant term
    if (Math.abs(constant) > tolerance) {
        if (str === '') {
            // First/Only term logic - MUST handle sign explicitly here
            const sign = constant < 0 ? '-' : '';
            str += sign + toFraction(constant);
        } else {
            // Subsequent term logic
            if (constant > 0) {
                str += ' + ' + toFraction(constant);
            } else {
                str += ' - ' + toFraction(Math.abs(constant));
            }
        }
    } else {
        if (str === '') str = '0';
    }
    
    return str;
};

export const convertToLatex = (equationStr: string): string => {
    let latex = (equationStr || '').replace(/−/g, '-');
    latex = latex.replace(/(\d+)\s*\/\s*(\d+)/g, '\\frac{$1}{$2}');
    latex = latex.replace(/\s*=\s*/g, ' = ');
    return latex;
};

const gcdNum = (a: number, b: number): number => {
    let x = Math.abs(Math.round(a));
    let y = Math.abs(Math.round(b));
    while (y !== 0) {
        const t = y;
        y = x % y;
        x = t;
    }
    return x || 1;
};

export const lcmNum = (a: number, b: number): number => {
    if (a <= 0 || b <= 0) return 1;
    return Math.round((a * b) / gcdNum(a, b));
};

export const getFractionDenominator = (decimal: number): number => {
    const str = toFraction(decimal);
    if (!str.includes('/')) return 1;
    const den = parseInt(str.split('/')[1], 10);
    return isNaN(den) || den <= 1 ? 1 : den;
};

export const getValuesTotals = (items: { type: 'pawn' | 'cube'; value: number }[]) => {
    let x = 0;
    let c = 0;
    items.forEach((item) => {
        if (item.type === 'pawn') x += item.value;
        else c += item.value;
    });
    return { x, c };
};

export const getEquationDenominators = (
    leftItems: { type: 'pawn' | 'cube'; value: number }[],
    rightItems: { type: 'pawn' | 'cube'; value: number }[]
): number[] => {
    const left = getValuesTotals(leftItems);
    const right = getValuesTotals(rightItems);
    const dens = new Set<number>();
    [left.x, left.c, right.x, right.c].forEach((val) => {
        if (Math.abs(val) > 0.001) {
            const d = getFractionDenominator(val);
            if (d > 1) dens.add(d);
        }
    });
    return Array.from(dens).sort((a, b) => a - b);
};

export const getEquationLCM = (denominators: number[]): number => {
    if (denominators.length === 0) return 1;
    return denominators.reduce((acc, d) => lcmNum(acc, d), 1);
};

export const getMultiplierCandidates = (denominators: number[], lcm: number): number[] => {
    const set = new Set<number>();
    if (lcm > 1) set.add(lcm);
    // Include individual denominators so students can discover step-by-step clearing
    denominators.forEach((d) => {
        if (d > 1 && d <= 24) set.add(d);
    });
    // Add plausible secondary-school distractors (kept small and clear)
    const pool = [
        2,
        3,
        4,
        5,
        6,
        8,
        9,
        12,
        lcm > 2 ? lcm - 1 : 2,
        lcm + 1,
        denominators.length >= 2 ? denominators[0] + denominators[1] : 5,
    ];
    for (const candidate of pool) {
        if (set.size >= 5) break;
        if (candidate >= 2 && candidate <= 12 && candidate !== lcm) {
            set.add(candidate);
        }
    }
    return Array.from(set).sort((a, b) => a - b).slice(0, 5);
};

export const previewMultipliedEquation = (
    leftItems: { type: 'pawn' | 'cube'; value: number }[],
    rightItems: { type: 'pawn' | 'cube'; value: number }[],
    factor: number
): { eqStr: string; hasRemainingFractions: boolean; remainingDenoms: number[] } => {
    const left = getValuesTotals(leftItems);
    const right = getValuesTotals(rightItems);
    const lx = left.x * factor;
    const lc = left.c * factor;
    const rx = right.x * factor;
    const rc = right.c * factor;

    const eqStr = `${formatEquationFraction(lx, lc)} = ${formatEquationFraction(rx, rc)}`;
    const remSet = new Set<number>();
    [lx, lc, rx, rc].forEach((val) => {
        if (Math.abs(val) > 0.001) {
            const d = getFractionDenominator(val);
            if (d > 1) remSet.add(d);
        }
    });
    const remainingDenoms = Array.from(remSet).sort((a, b) => a - b);
    return {
        eqStr,
        hasRemainingFractions: remainingDenoms.length > 0,
        remainingDenoms,
    };
};

export interface QuickFractionOption {
    num: number;
    den: number;
    label: string;
    value: number;
    inEquation: boolean;
}

export const getQuickFractionOptions = (
    leftItems: { type: 'pawn' | 'cube'; value: number }[],
    rightItems: { type: 'pawn' | 'cube'; value: number }[]
): QuickFractionOption[] => {
    const left = getValuesTotals(leftItems);
    const right = getValuesTotals(rightItems);
    const map = new Map<string, QuickFractionOption>();

    const addOption = (fracStr: string, inEquation: boolean) => {
        if (!fracStr.includes('/')) return;
        const [nStr, dStr] = fracStr.split('/');
        const num = parseInt(nStr, 10);
        const den = parseInt(dStr, 10);
        if (!num || !den || den <= 1 || den > 12) return;
        const key = `${num}/${den}`;
        if (!map.has(key)) {
            map.set(key, { num, den, label: key, value: num / den, inEquation });
        }
    };

    // Prioritize exact fractions currently visible in the equation
    [left.x, left.c, right.x, right.c].forEach((val) => {
        if (Math.abs(val) > 0.001) {
            const f = toFraction(Math.abs(val));
            if (f.includes('/')) addOption(f, true);
        }
    });

    // Common small secondary-school fractions
    ['1/2', '1/3', '1/4', '2/3', '3/4', '1/5', '1/6'].forEach((f) => {
        if (map.size < 6) addOption(f, false);
    });

    return Array.from(map.values()).slice(0, 6);
};

