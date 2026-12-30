
import { EquationItem } from '../types';
import { formatEquationFraction } from './fractionUtils';

export const generateId = () => Math.random().toString(36).substr(2, 9);

const isNonZeroInt = (v: number) => Math.abs(v) > 0.0005 && Math.abs(v % 1) < 0.001;

/**
 * Splits a positive integer into Hands-On Equations cube values (1..10).
 * Keeps 1..10 as a single numbered cube; splits larger values into 10s + remainder.
 */
export const chunkIntoMax10 = (absInt: number): number[] => {
    let rem = Math.round(Math.abs(absInt));
    if (rem <= 0) return [];
    const chunks: number[] = [];
    while (rem > 10) {
        chunks.push(10);
        rem -= 10;
    }
    if (rem > 0) chunks.push(rem);
    return chunks;
};

/**
 * Smart two-side cube decomposition inspired by Hands-On Equations:
 * When both sides have whole-number cubes of the same sign, the larger side
 * echoes the smaller side's cube(s) so students can spot and cancel matching numbers
 * (e.g. 8 vs 11 -> 8 vs 8 + 3; 4 vs 10 -> 4 vs 4 + 6).
 */
export const decomposeBalancedCubes = (
    leftConst: number,
    rightConst: number,
    forceFuse: boolean = false
): { leftCubes: number[]; rightCubes: number[] } => {
    const cleanZero = (v: number) => (Math.abs(v) > 0.0005 ? Math.round(v * 10000) / 10000 : 0);
    const lc = cleanZero(leftConst);
    const rc = cleanZero(rightConst);

    if (forceFuse) {
        return {
            leftCubes: lc !== 0 ? [lc] : [],
            rightCubes: rc !== 0 ? [rc] : [],
        };
    }

    // Both sides have non-zero integers of the SAME sign -> match cubes across sides!
    if (isNonZeroInt(lc) && isNonZeroInt(rc) && Math.sign(lc) === Math.sign(rc)) {
        const sign = Math.sign(lc);
        const absL = Math.round(Math.abs(lc));
        const absR = Math.round(Math.abs(rc));

        if (absL === absR) {
            const matched = chunkIntoMax10(absL).map((v) => sign * v);
            return { leftCubes: matched, rightCubes: [...matched] };
        }
        if (absL < absR) {
            const smallChunks = chunkIntoMax10(absL);
            const diffChunks = chunkIntoMax10(absR - absL);
            return {
                leftCubes: smallChunks.map((v) => sign * v),
                rightCubes: [...smallChunks, ...diffChunks].map((v) => sign * v),
            };
        } else {
            const smallChunks = chunkIntoMax10(absR);
            const diffChunks = chunkIntoMax10(absL - absR);
            return {
                leftCubes: [...smallChunks, ...diffChunks].map((v) => sign * v),
                rightCubes: smallChunks.map((v) => sign * v),
            };
        }
    }

    // Single side or opposite signs: still group whole numbers into 1..10 Hands-On cubes
    const toCubes = (val: number): number[] => {
        if (val === 0) return [];
        if (isNonZeroInt(val)) {
            const sign = Math.sign(val);
            return chunkIntoMax10(Math.round(Math.abs(val))).map((v) => sign * v);
        }
        return [val];
    };

    return { leftCubes: toCubes(lc), rightCubes: toCubes(rc) };
};

export const itemsFromValues = (xCoeff: number, constant: number, side: 'left' | 'right', forceFuse: boolean = false): EquationItem[] => {
    const items: EquationItem[] = [];
    const LIMIT = 5;
    
    // --- PAWNS (X) ---
    // Whole integers <= 5 split into individual 1x pawns.
    // Fractional coefficients > 1 (e.g. 3/2x, 5/3x) split into whole pawn(s) + 1 fractional glass pawn!
    const absX = Math.abs(xCoeff);
    const xSign = Math.sign(xCoeff);
    const wholeX = Math.floor(absX + 0.0005);
    const fracX = absX - wholeX;

    if (absX > 0.0005 && fracX > 0.005) {
        if (wholeX > 0) {
            if (wholeX <= LIMIT && !forceFuse) {
                for (let i = 0; i < wholeX; i++) {
                    items.push({ id: generateId(), type: 'pawn', value: xSign * 1, side });
                }
            } else {
                items.push({ id: generateId(), type: 'pawn', value: xSign * wholeX, side });
            }
        }
        items.push({ id: generateId(), type: 'pawn', value: xSign * Math.round(fracX * 10000) / 10000, side });
    } else if (!forceFuse && absX <= LIMIT && Math.abs(absX % 1) < 0.001) {
        const count = Math.round(absX);
        for (let i = 0; i < count; i++) {
            items.push({ id: generateId(), type: 'pawn', value: xSign * 1, side });
        }
    } else if (absX > 0.0005) {
        items.push({ id: generateId(), type: 'pawn', value: xCoeff, side });
    }
    
    // --- CUBES (CONSTANTS) ---
    // Hands-On Equations style: group integers into 1..10 numbered cubes instead of piles of 1s.
    if (!forceFuse && isNonZeroInt(constant)) {
        const sign = Math.sign(constant);
        const chunks = chunkIntoMax10(Math.round(Math.abs(constant)));
        chunks.forEach((v) => {
            items.push({ id: generateId(), type: 'cube', value: sign * v, side });
        });
    } else if (Math.abs(constant) > 0.0005) {
        items.push({ id: generateId(), type: 'cube', value: constant, side });
    }
    
    return items;
};

/**
 * Builds both sides of the balance simultaneously so matching cubes appear on both pans.
 */
export const buildBalancedEquationItems = (
    leftX: number,
    leftC: number,
    rightX: number,
    rightC: number,
    forceFuse: boolean = false
): { leftItems: EquationItem[]; rightItems: EquationItem[] } => {
    const leftPawns = itemsFromValues(leftX, 0, 'left', forceFuse);
    const rightPawns = itemsFromValues(rightX, 0, 'right', forceFuse);
    const { leftCubes, rightCubes } = decomposeBalancedCubes(leftC, rightC, forceFuse);

    return {
        leftItems: [
            ...leftPawns,
            ...leftCubes.map((v) => ({ id: generateId(), type: 'cube' as const, value: v, side: 'left' as const })),
        ],
        rightItems: [
            ...rightPawns,
            ...rightCubes.map((v) => ({ id: generateId(), type: 'cube' as const, value: v, side: 'right' as const })),
        ],
    };
};

export const formatEquationFromState = (leftItems: EquationItem[], rightItems: EquationItem[]): string => {
  const getSideParams = (items: EquationItem[]) => {
    let xCoeff = 0;
    let constant = 0;
    items.forEach(item => {
      if (item.type === 'pawn') {
        xCoeff += item.value; 
      } else {
        constant += item.value;
      }
    });
    return { xCoeff, constant };
  };

  const left = getSideParams(leftItems);
  const right = getSideParams(rightItems);

  return `${formatEquationFraction(left.xCoeff, left.constant)} = ${formatEquationFraction(right.xCoeff, right.constant)}`;
};

export const parseEquation = (eq: string): { leftItems: EquationItem[], rightItems: EquationItem[], valid: boolean, xVal: number } => {
  try {
    const cleanEq = eq.toLowerCase().replace(/−/g, '-').replace(/\s+/g, '');
    const parts = cleanEq.split('=');
    if (parts.length !== 2) throw new Error("Invalid format");
    const [leftStr, rightStr] = parts;

    if (!leftStr || !rightStr) throw new Error("Invalid format");

    const parseValueString = (s: string): number => {
        if (s.includes('/')) {
            const fracParts = s.split('/');
            if (fracParts.length !== 2) return NaN;
            const num = parseFloat(fracParts[0]);
            const den = parseFloat(fracParts[1]);
            if (!Number.isFinite(num) || !Number.isFinite(den) || Math.abs(den) < 1e-9) return NaN;
            return num / den;
        }
        const n = parseFloat(s);
        return Number.isFinite(n) ? n : NaN;
    };

    const parseSideToValues = (str: string) => {
      const terms = str.replace(/([+-])/g, '|$1').split('|').filter(t => t);
      if (terms.length === 0) throw new Error("Empty side");
      let xTotal = 0;
      let cTotal = 0;

      terms.forEach(term => {
        let val = 0;
        let isPawn = false;

        if (term.includes('x')) {
            isPawn = true;
            let countStr = term.replace(/x/g, '');
            if (countStr === '' || countStr === '+') val = 1;
            else if (countStr === '-') val = -1;
            else if (countStr.startsWith('/')) val = parseValueString('1' + countStr);
            else if (countStr.startsWith('+/')) val = parseValueString('1' + countStr.slice(1));
            else if (countStr.startsWith('-/')) val = parseValueString('-1' + countStr.slice(1));
            else val = parseValueString(countStr);
        } else {
            val = parseValueString(term);
        }

        if (!Number.isFinite(val)) throw new Error("Invalid number");

        if (isPawn) xTotal += val;
        else cTotal += val;
      });
      return { xTotal, cTotal };
    };

    const leftVals = parseSideToValues(leftStr);
    const rightVals = parseSideToValues(rightStr);

    const { leftItems, rightItems } = buildBalancedEquationItems(
      leftVals.xTotal,
      leftVals.cTotal,
      rightVals.xTotal,
      rightVals.cTotal
    );

    // Calculate X
    const a = leftVals.xTotal;
    const b = leftVals.cTotal;
    const c = rightVals.xTotal;
    const d = rightVals.cTotal;

    let xVal = 0;
    if (Math.abs(a - c) > 0.0001) {
      xVal = (d - b) / (a - c);
    }

    return { leftItems, rightItems, valid: true, xVal };

  } catch (e) {
    return { leftItems: [], rightItems: [], valid: false, xVal: 0 };
  }
};

export const generateRandomEquation = (levelOrPro: boolean | 'level1' | 'level2' | 'level3' | 'pro' = 'level1'): string => {
  const level: 'level1' | 'level2' | 'level3' | 'pro' =
    typeof levelOrPro === 'boolean' ? (levelOrPro ? 'pro' : 'level3') : levelOrPro;

  // Small, friendly denominators for 2nd/3rd year secondary school (max denominator = 6)
  const denoms = [2, 3, 4, 5, 6];
  const randInt = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;

  // --- LEVEL 1: Blue pawns (+x) and Red cubes (+) ONLY ---
  if (level === 'level1') {
    for (let attempt = 0; attempt < 40; attempt++) {
      const x = randInt(1, 8);
      const roll = Math.random();
      let a = 0, b = 0, c = 0, d = 0;

      if (roll < 0.55) {
        // ax + b = cx + d (all positive, a > c >= 1)
        c = randInt(1, 4);
        a = c + randInt(1, 3);
        b = randInt(1, 10);
        d = (a - c) * x + b;
      } else if (roll < 0.85) {
        // ax + b = d (all positive)
        a = randInt(2, 5);
        c = 0;
        b = randInt(1, 12);
        d = a * x + b;
      } else {
        // ax = cx + d (all positive)
        c = randInt(1, 4);
        a = c + randInt(1, 3);
        b = 0;
        d = (a - c) * x;
      }

      if (a > 0 && c >= 0 && b >= 0 && d > 0 && d <= 24 && a !== c) {
        return `${formatEquationFraction(a, b)} = ${formatEquationFraction(c, d)}`;
      }
    }
    return `${formatEquationFraction(3, 2)} = ${formatEquationFraction(1, 10)}`; // 3x + 2 = x + 10 (x = 4)
  }

  // --- LEVEL 2: Blue pawns (+x) + Red (+) and Green (−) cubes (NO white pawns) ---
  if (level === 'level2') {
    for (let attempt = 0; attempt < 50; attempt++) {
      let x = randInt(1, 8);
      // Keep solutions positive most of the time, occasionally small negative while pawns stay +x
      if (Math.random() < 0.2) x = randInt(-5, -1);

      const roll = Math.random();
      let a = 0, b = 0, c = 0, d = 0;

      if (roll < 0.6) {
        // ax + b = cx + d (a, c >= 1, a != c)
        a = randInt(1, 6);
        c = randInt(1, 6);
        while (a === c) c = randInt(1, 6);
        b = randInt(-10, 10);
        if (b === 0) b = -randInt(2, 8);
        d = (a - c) * x + b;
      } else if (roll < 0.85) {
        // ax + b = d
        a = randInt(2, 6);
        c = 0;
        b = randInt(-12, 12);
        if (b === 0) b = -randInt(2, 9);
        d = a * x + b;
      } else {
        // ax = cx + d
        a = randInt(1, 6);
        c = randInt(1, 6);
        while (a === c) c = randInt(1, 6);
        b = 0;
        d = (a - c) * x;
      }

      const hasNegativeCube = b < 0 || d < 0;
      const withinRange = Math.abs(b) <= 15 && Math.abs(d) <= 22;
      if (a > 0 && c >= 0 && a !== c && hasNegativeCube && withinRange) {
        return `${formatEquationFraction(a, b)} = ${formatEquationFraction(c, d)}`;
      }
    }
    return `${formatEquationFraction(3, -4)} = ${formatEquationFraction(1, 6)}`; // 3x - 4 = x + 6 (x = 5)
  }

  // --- HELPER FOR LEVEL 3 & PRO ---
  const buildFull = (asFraction: boolean): string => {
    let x = randInt(-8, 8);
    if (x === 0) x = randInt(1, 6) * (Math.random() > 0.5 ? 1 : -1);

    const roll = Math.random();
    let strategy = 0;
    if (roll < 0.6) strategy = 0;
    else if (roll < 0.8) strategy = 1;
    else strategy = 2;

    let a = 0,
      b = 0,
      c = 0,
      d = 0;

    switch (strategy) {
      case 0: // ax + b = cx + d
        a = randInt(2, 6) * (Math.random() > 0.5 ? 1 : -1);
        c = randInt(1, 5) * (Math.random() > 0.5 ? 1 : -1);
        while (a === c) c = randInt(1, 5) * (Math.random() > 0.5 ? 1 : -1);
        b = randInt(-10, 10);
        d = (a - c) * x + b;
        break;
      case 1: // ax + b = d
        a = randInt(2, 6) * (Math.random() > 0.5 ? 1 : -1);
        c = 0;
        b = randInt(-12, 12);
        d = a * x + b;
        break;
      case 2: // ax = cx + d
        a = randInt(2, 6) * (Math.random() > 0.5 ? 1 : -1);
        c = randInt(1, 6) * (Math.random() > 0.5 ? 1 : -1);
        while (a === c) c = randInt(1, 6) * (Math.random() > 0.5 ? 1 : -1);
        b = 0;
        d = (a - c) * x;
        break;
    }

    if (asFraction) {
      const divisor = denoms[Math.floor(Math.random() * denoms.length)];
      a = a / divisor;
      b = b / divisor;
      c = c / divisor;
      d = d / divisor;
    }

    return `${formatEquationFraction(a, b)} = ${formatEquationFraction(c, d)}`;
  };

  // --- LEVEL 3: All 4 pieces (guarantees at least one negative pawn −x) ---
  if (level === 'level3') {
    for (let attempt = 0; attempt < 40; attempt++) {
      const candidate = buildFull(false);
      if (candidate.startsWith('-') || candidate.includes('= -')) {
        // Confirm at least one negative x term is present
        const [l, r] = candidate.split('=').map((s) => s.trim());
        const hasNegX = /^-\d*x/.test(l) || /^-\d*x/.test(r);
        if (hasNegX) return candidate;
      }
    }
    return `${formatEquationFraction(2, -5)} = ${formatEquationFraction(-1, 7)}`; // 2x - 5 = -x + 7 (x = 4)
  }

  // --- PRO MODE: Small, classroom-friendly denominators only (all <= 6, LCM strictly 4 or 6) ---
  const mixedDenomPairs: Array<[number, number]> = [
    [2, 3], // MCM = 6
    [2, 4], // MCM = 4
    [3, 6], // MCM = 6
    [2, 6], // MCM = 6
  ];

  const hasOnlySmallDenoms = (eqStr: string) => {
    if (!eqStr.includes('/')) return false;
    const matches = eqStr.match(/\/(\d+)/g);
    if (!matches) return false;
    return matches.every((m) => parseInt(m.slice(1), 10) <= 6);
  };

  for (let attempt = 0; attempt < 40; attempt++) {
    const useMixed = Math.random() < 0.6;
    if (useMixed) {
      const [d1, d2] = mixedDenomPairs[Math.floor(Math.random() * mixedDenomPairs.length)];
      let x = randInt(-5, 5);
      if (x === 0) x = randInt(1, 4) * (Math.random() > 0.5 ? 1 : -1);

      const diffNum = randInt(1, 2) * (Math.random() > 0.5 ? 1 : -1);
      const aInt = randInt(1, 4) * (Math.random() > 0.5 ? 1 : -1);
      const cInt = aInt - diffNum;
      if (aInt === cInt || cInt === 0) continue;

      const bInt = randInt(-3, 3) * (Math.random() > 0.25 ? 1 : 0);
      const leftValAtX = (aInt / d1) * x + bInt / d2;
      const rightConst = leftValAtX - (cInt / d1) * x;

      const candidate = `${formatEquationFraction(aInt / d1, bInt / d2)} = ${formatEquationFraction(cInt / d1, rightConst)}`;
      if (hasOnlySmallDenoms(candidate)) {
        return candidate;
      }
    } else {
      const candidate = buildFull(true);
      if (hasOnlySmallDenoms(candidate)) {
        return candidate;
      }
    }
  }

  // Guaranteed clean fallback (denominators 2, 3, 6; MCM = 6; x = 2)
  return `${formatEquationFraction(2 / 3, 1 / 2)} = ${formatEquationFraction(1 / 3, 7 / 6)}`;
};
