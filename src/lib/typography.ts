export const formatContestantName = (rawName: string): string[] => {
  if (!rawName) return [""];

  // 1. Clean and split
  const rawParts = rawName.trim().replace(/\s+/g, " ").split(" ");
  
  // 2. Identify Title Block
  const titleKeywords = new Set([
    "mr", "mr.", "mrs", "mrs.", "miss", "ms", "ms.", "dr", "dr.", "prof", "prof.", "chief",
    "hon", "hon.", "engr", "engr.", "pastor", "pst", "pst.", "rev", "rev.", 
    "fr", "fr.", "apostle", "sir", "lady", "alhaji", "hajiya", "sen", "sen.", 
    "gov", "gov.", "amb", "amb.", "&", "and", "h.e.", "h.e"
  ]);

  let titleBlock: string[] = [];
  let nameBlock: string[] = [];
  
  let i = 0;
  while (i < rawParts.length) {
    const cleanWord = rawParts[i].toLowerCase().replace(/[^a-z&]/g, "");
    if (titleKeywords.has(cleanWord)) {
      titleBlock.push(rawParts[i]);
      i++;
    } else {
      break;
    }
  }
  
  nameBlock = rawParts.slice(i);
  
  // Fallback if everything was a title
  if (nameBlock.length === 0) {
    nameBlock = titleBlock;
    titleBlock = [];
  }

  // 3. Smart Abbreviation
  if (nameBlock.length > 2) {
    let totalLen = nameBlock.join(" ").length;
    if (totalLen > 14) {
      for (let j = 1; j < nameBlock.length - 1; j++) {
        if (nameBlock[j].length > 2) {
          nameBlock[j] = nameBlock[j][0].toUpperCase() + ".";
        }
      }
    }
    totalLen = nameBlock.join(" ").length;
    if (totalLen > 18) {
      if (nameBlock[0].length > 2) {
        nameBlock[0] = nameBlock[0][0].toUpperCase() + ".";
      }
    }
  }

  // 4. Tokenize for line balancing
  const tokens: string[] = [];
  if (titleBlock.length > 0) {
    tokens.push(titleBlock.join(" ")); // Keep titles clustered as one atomic unit
  }
  tokens.push(...nameBlock);

  // 5. Line Balancing
  const totalChars = tokens.join(" ").length;
  // If string is short enough, keep it on one line for elegance
  if (totalChars <= 13 && tokens.length <= 2) {
    return [tokens.join(" ")];
  }

  let bestSplitIdx = 1;
  let minDiff = Infinity;
  let bestCost = Infinity;

  if (tokens.length > 1) {
    for (let split = 1; split < tokens.length; split++) {
      const l1 = tokens.slice(0, split).join(" ");
      const l2 = tokens.slice(split).join(" ");
      
      const cost = Math.max(l1.length, l2.length);
      const diff = Math.abs(l1.length - l2.length);
      
      if (cost < bestCost || (cost === bestCost && diff < minDiff)) {
        bestCost = cost;
        minDiff = diff;
        bestSplitIdx = split;
      }
    }
    
    return [
      tokens.slice(0, bestSplitIdx).join(" "),
      tokens.slice(bestSplitIdx).join(" ")
    ];
  }

  return [tokens[0]];
};

// Exact glyph advance widths (in em units) extracted from the bundled
// public/fonts/Fraunces-ExtraBold.ttf and public/fonts/Fraunces-BoldItalic.ttf.
const FRAUNCES_EXTRABOLD_EM: Record<string, number> = {
  "0": 0.716, "1": 0.499, "2": 0.653, "3": 0.604, "4": 0.679,
  "5": 0.621, "6": 0.659, "7": 0.56,  "8": 0.671, "9": 0.66,
  " ": 0.207, "!": 0.338, '"': 0.429, "#": 0.678, "$": 0.624,
  "%": 0.846, "&": 1.003, "'": 0.209, "(": 0.391, ")": 0.391,
  "*": 0.623, "+": 0.568, ",": 0.324, "-": 0.401, ".": 0.312,
  "/": 0.504, ":": 0.313, ";": 0.326, "<": 0.525, "=": 0.568,
  ">": 0.525, "?": 0.588, "@": 0.97,
  A: 0.773, B: 0.756, C: 0.716, D: 0.826, E: 0.683, F: 0.641,
  G: 0.778, H: 0.888, I: 0.447, J: 0.577, K: 0.846, L: 0.657,
  M: 0.969, N: 0.771, O: 0.801, P: 0.748, Q: 0.802, R: 0.809,
  S: 0.637, T: 0.733, U: 0.762, V: 0.747, W: 1.103, X: 0.747,
  Y: 0.705, Z: 0.656,
  "[": 0.377, "\\": 0.504, "]": 0.386, "^": 0.474, "_": 0.513, "`": 0.281,
  a: 0.59,  b: 0.638, c: 0.547, d: 0.648, e: 0.551, f: 0.439,
  g: 0.606, h: 0.672, i: 0.342, j: 0.342, k: 0.648, l: 0.343,
  m: 0.994, n: 0.672, o: 0.615, p: 0.653, q: 0.639, r: 0.519,
  s: 0.521, t: 0.427, u: 0.661, v: 0.576, w: 0.874, x: 0.587,
  y: 0.596, z: 0.519,
  "{": 0.421, "|": 0.316, "}": 0.421, "~": 0.639,
};

const FRAUNCES_BOLD_ITALIC_EM: Record<string, number> = {
  "0": 0.689, "1": 0.459, "2": 0.63,  "3": 0.58,  "4": 0.608,
  "5": 0.589, "6": 0.636, "7": 0.553, "8": 0.614, "9": 0.631,
  " ": 0.197, "!": 0.367, '"': 0.414, "#": 0.673, "$": 0.604,
  "%": 0.826, "&": 0.743, "'": 0.202, "(": 0.379, ")": 0.377,
  "*": 0.622, "+": 0.564, ",": 0.303, "-": 0.381, ".": 0.292,
  "/": 0.474, ":": 0.348, ";": 0.353, "<": 0.523, "=": 0.566,
  ">": 0.523, "?": 0.564, "@": 0.949,
  A: 0.682, B: 0.717, C: 0.666, D: 0.783, E: 0.663, F: 0.633,
  G: 0.744, H: 0.828, I: 0.421, J: 0.413, K: 0.772, L: 0.608,
  M: 0.914, N: 0.731, O: 0.779, P: 0.706, Q: 0.779, R: 0.744,
  S: 0.614, T: 0.638, U: 0.727, V: 0.685, W: 1.028, X: 0.699,
  Y: 0.627, Z: 0.655,
  "[": 0.399, "\\": 0.421, "]": 0.399, "^": 0.46,  "_": 0.49, "`": 0.271,
  a: 0.604, b: 0.591, c: 0.504, d: 0.61,  e: 0.535, f: 0.37,
  g: 0.569, h: 0.614, i: 0.353, j: 0.334, k: 0.602, l: 0.347,
  m: 0.921, n: 0.639, o: 0.577, p: 0.602, q: 0.578, r: 0.529,
  s: 0.495, t: 0.411, u: 0.638, v: 0.632, w: 0.909, x: 0.629,
  y: 0.56,  z: 0.57,
  "{": 0.434, "|": 0.313, "}": 0.432, "~": 0.625,
};

/**
 * Estimates the exact advance width (in em units) of a text line rendered in
 * Fraunces ExtraBold or Fraunces Bold Italic, folding Latin diacritics to their
 * base characters for accurate width measurement on accented names.
 */
export function measureFrauncesLineEm(line: string, isItalic: boolean): number {
  const table = isItalic ? FRAUNCES_BOLD_ITALIC_EM : FRAUNCES_EXTRABOLD_EM;
  let total = 0;

  for (const ch of line) {
    if (table[ch] !== undefined) {
      total += table[ch];
      continue;
    }
    // Strip combining marks (e.g. Ọ -> O, Ṣ -> S, É -> E) before falling back.
    const base = ch.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    if (base.length === 1 && table[base] !== undefined) {
      total += table[base];
    } else {
      // Conservative fallback for non-ASCII uppercase vs lowercase glyphs.
      const isUpper = ch !== ch.toLowerCase() && ch === ch.toUpperCase();
      total += isUpper ? 0.78 : 0.62;
    }
  }

  return total;
}

export interface FitFrauncesOptions {
  maxWidth: number;
  minSize: number;
  maxSize: number;
  /** Letter-spacing as a ratio of fontSize (negative values tighten tracking). */
  letterSpacingRatio?: number;
}

export interface FittedFrauncesMetrics {
  fontSize: number;
  lineHeight: number;
  letterSpacing: string;
}

/**
 * Computes the largest uniform Fraunces font size (within [minSize, maxSize])
 * so every line of a contestant's name fits cleanly inside `maxWidth` without
 * overflowing into adjacent columns or clipping italic tails.
 */
export function fitFrauncesNameSize(
  lines: string[],
  {
    maxWidth,
    minSize,
    maxSize,
    letterSpacingRatio = -0.02,
  }: FitFrauncesOptions,
): FittedFrauncesMetrics {
  let fittedSize = maxSize;

  for (let idx = 0; idx < lines.length; idx++) {
    const line = lines[idx];
    if (!line) continue;

    const isItalic = lines.length > 1 && idx === lines.length - 1;
    const rawEm = measureFrauncesLineEm(line, isItalic);
    const trackingEm = Math.max(0, line.length - 1) * letterSpacingRatio;
    // Include a 4% safety margin plus italic right-side slant overhang so
    // uppercase italics (e.g. "OLUEBUBECHUKWU") never clip or bleed across gutters.
    const effectiveEm = Math.max(
      0.5,
      rawEm * 1.04 + (isItalic ? 0.2 : 0.05) + trackingEm,
    );
    const lineMax = Math.floor(maxWidth / effectiveEm);
    if (lineMax < fittedSize) {
      fittedSize = lineMax;
    }
  }

  const fontSize = Math.max(minSize, Math.min(maxSize, fittedSize));
  const lineHeight = Math.round(fontSize * 1.06);
  const letterSpacingPx = Number((fontSize * letterSpacingRatio).toFixed(2));

  return {
    fontSize,
    lineHeight,
    letterSpacing: `${letterSpacingPx}px`,
  };
}

