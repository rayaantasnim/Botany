/**
 * Zero-Dependency ISO/IEC 18004 QR Code Model 2 Encoder (UTF-8 Byte Mode)
 * - Supports Versions 1–14 (up to ~400+ UTF-8 bytes) with ECC Level M or H
 * - Exact GF(256) Reed-Solomon ECC, block interleaving, all 8 mask evaluations (N1-N4)
 * - Deterministic pure-SVG path output for razor-sharp display, SVG export & Canvas PNG export
 */

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);

(() => {
  let x = 1;
  for (let i = 0; i < 255; i += 1) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) {
      x ^= 0x11d;
    }
  }
  for (let i = 255; i < 512; i += 1) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

const RS_POLY_CACHE = new Map();

function getGeneratorPoly(eccCount) {
  if (RS_POLY_CACHE.has(eccCount)) return RS_POLY_CACHE.get(eccCount);
  let poly = new Uint8Array([1]);
  for (let i = 0; i < eccCount; i += 1) {
    const next = new Uint8Array(poly.length + 1);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j += 1) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  RS_POLY_CACHE.set(eccCount, poly);
  return poly;
}

function computeRsEcc(dataBytes, eccCount) {
  const gen = getGeneratorPoly(eccCount);
  const res = new Uint8Array(dataBytes.length + eccCount);
  res.set(dataBytes, 0);
  for (let i = 0; i < dataBytes.length; i += 1) {
    const coef = res[i];
    if (coef !== 0) {
      for (let j = 0; j < gen.length; j += 1) {
        res[i + j] ^= gfMul(gen[j], coef);
      }
    }
  }
  return res.slice(dataBytes.length);
}

/**
 * Version table for ECC Levels M (index 0) and H (index 1) for Versions 1..14
 * Format: [totalCodewords, eccPerBlock, g1Blocks, g1DataCw, g2Blocks, g2DataCw]
 */
const VERSION_SPEC = {
  M: [
    null,
    [26, 10, 1, 16, 0, 0],
    [44, 16, 1, 28, 0, 0],
    [70, 26, 1, 44, 0, 0],
    [100, 18, 2, 32, 0, 0],
    [134, 24, 2, 43, 0, 0],
    [172, 16, 4, 27, 0, 0],
    [196, 18, 4, 31, 0, 0],
    [242, 22, 2, 38, 2, 39],
    [292, 22, 3, 36, 2, 37],
    [346, 26, 4, 43, 1, 44],
    [404, 30, 1, 50, 4, 51],
    [466, 22, 6, 36, 2, 37],
    [532, 22, 8, 37, 1, 38],
    [581, 24, 4, 40, 5, 41],
  ],
  H: [
    null,
    [26, 17, 1, 9, 0, 0],
    [44, 28, 1, 16, 0, 0],
    [70, 22, 2, 13, 0, 0],
    [100, 16, 4, 9, 0, 0],
    [134, 22, 2, 11, 2, 12],
    [172, 28, 4, 15, 0, 0],
    [196, 26, 4, 13, 1, 14],
    [242, 26, 4, 14, 2, 15],
    [292, 24, 4, 12, 4, 13],
    [346, 28, 6, 15, 2, 16],
    [404, 24, 3, 12, 8, 13],
    [466, 28, 7, 14, 4, 15],
    [532, 22, 12, 11, 4, 12],
    [581, 24, 11, 12, 5, 13],
  ],
};

const ALIGNMENT_POSITIONS = [
  null,
  [],
  [6, 18],
  [6, 22],
  [6, 26],
  [6, 30],
  [6, 34],
  [6, 22, 38],
  [6, 24, 42],
  [6, 26, 46],
  [6, 28, 50],
  [6, 30, 54],
  [6, 32, 58],
  [6, 34, 62],
  [6, 26, 46, 66],
];

// ECC format indicator bits: L=1, M=0, Q=3, H=2
const ECC_FORMAT_BITS = {
  M: 0,
  H: 2,
};

function encodeUtf8Bytes(str) {
  if (typeof TextEncoder !== "undefined") {
    return new TextEncoder().encode(String(str || ""));
  }
  const utf8 = unescape(encodeURIComponent(String(str || "")));
  const out = new Uint8Array(utf8.length);
  for (let i = 0; i < utf8.length; i += 1) {
    out[i] = utf8.charCodeAt(i);
  }
  return out;
}

function selectVersionAndEncodeData(bytes, eccLevel) {
  const table = VERSION_SPEC[eccLevel] || VERSION_SPEC.M;
  for (let version = 1; version <= 14; version += 1) {
    const [, , g1Blocks, g1Data, g2Blocks, g2Data] = table[version];
    const totalDataCw = g1Blocks * g1Data + g2Blocks * g2Data;
    const countBits = version <= 9 ? 8 : 16;
    const bitCapacity = totalDataCw * 8;
    const neededBits = 4 + countBits + bytes.length * 8;
    if (neededBits <= bitCapacity) {
      return { version, spec: table[version], totalDataCw, countBits };
    }
  }
  throw new Error("QR payload exceeds supported Version 14 capacity.");
}

function buildDataCodewords(bytes, version, totalDataCw, countBits) {
  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i -= 1) {
      bits.push((val >>> i) & 1);
    }
  };

  // Mode 0100 = Byte mode
  pushBits(0b0100, 4);
  pushBits(bytes.length, countBits);
  for (let i = 0; i < bytes.length; i += 1) {
    pushBits(bytes[i], 8);
  }

  const maxBits = totalDataCw * 8;
  const terminatorLen = Math.min(4, maxBits - bits.length);
  for (let i = 0; i < terminatorLen; i += 1) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);

  const codewords = new Uint8Array(totalDataCw);
  let cwIdx = 0;
  for (let i = 0; i < bits.length; i += 8) {
    let byte = 0;
    for (let b = 0; b < 8; b += 1) {
      byte = (byte << 1) | bits[i + b];
    }
    codewords[cwIdx] = byte;
    cwIdx += 1;
  }

  const padBytes = [0xec, 0x11];
  let padIdx = 0;
  while (cwIdx < totalDataCw) {
    codewords[cwIdx] = padBytes[padIdx % 2];
    cwIdx += 1;
    padIdx += 1;
  }

  return codewords;
}

function interleaveBlocks(dataCodewords, spec) {
  const [, eccPerBlock, g1Blocks, g1Data, g2Blocks, g2Data] = spec;
  const dataBlocks = [];
  const eccBlocks = [];
  let offset = 0;

  for (let i = 0; i < g1Blocks; i += 1) {
    const slice = dataCodewords.slice(offset, offset + g1Data);
    offset += g1Data;
    dataBlocks.push(slice);
    eccBlocks.push(computeRsEcc(slice, eccPerBlock));
  }
  for (let i = 0; i < g2Blocks; i += 1) {
    const slice = dataCodewords.slice(offset, offset + g2Data);
    offset += g2Data;
    dataBlocks.push(slice);
    eccBlocks.push(computeRsEcc(slice, eccPerBlock));
  }

  const out = [];
  const maxDataLen = Math.max(g1Data, g2Data);
  for (let i = 0; i < maxDataLen; i += 1) {
    for (let b = 0; b < dataBlocks.length; b += 1) {
      if (i < dataBlocks[b].length) out.push(dataBlocks[b][i]);
    }
  }
  for (let i = 0; i < eccPerBlock; i += 1) {
    for (let b = 0; b < eccBlocks.length; b += 1) {
      out.push(eccBlocks[b][i]);
    }
  }
  return new Uint8Array(out);
}

function createMatrix(version) {
  const size = version * 4 + 17;
  const modules = Array.from({ length: size }, () => new Uint8Array(size));
  const isFunction = Array.from({ length: size }, () => new Uint8Array(size));

  const setFn = (r, c, dark) => {
    if (r < 0 || c < 0 || r >= size || c >= size) return;
    modules[r][c] = dark ? 1 : 0;
    isFunction[r][c] = 1;
  };

  // Finder patterns + separators
  const drawFinder = (top, left) => {
    for (let dr = -1; dr <= 7; dr += 1) {
      for (let dc = -1; dc <= 7; dc += 1) {
        const r = top + dr;
        const c = left + dc;
        if (r < 0 || c < 0 || r >= size || c >= size) continue;
        const isDark =
          dr >= 0 &&
          dr <= 6 &&
          dc >= 0 &&
          dc <= 6 &&
          (dr === 0 ||
            dr === 6 ||
            dc === 0 ||
            dc === 6 ||
            (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
        setFn(r, c, isDark);
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i += 1) {
    setFn(6, i, i % 2 === 0);
    setFn(i, 6, i % 2 === 0);
  }

  // Alignment patterns
  const alignCoords = ALIGNMENT_POSITIONS[version] || [];
  for (let i = 0; i < alignCoords.length; i += 1) {
    for (let j = 0; j < alignCoords.length; j += 1) {
      const rCenter = alignCoords[i];
      const cCenter = alignCoords[j];
      const overlapsTopLeft = rCenter <= 8 && cCenter <= 8;
      const overlapsTopRight = rCenter <= 8 && cCenter >= size - 8;
      const overlapsBottomLeft = rCenter >= size - 8 && cCenter <= 8;
      if (overlapsTopLeft || overlapsTopRight || overlapsBottomLeft) continue;

      for (let dr = -2; dr <= 2; dr += 1) {
        for (let dc = -2; dc <= 2; dc += 1) {
          const dist = Math.max(Math.abs(dr), Math.abs(dc));
          setFn(rCenter + dr, cCenter + dc, dist !== 1);
        }
      }
    }
  }

  // Dark module
  setFn(4 * version + 9, 8, true);

  // Reserve format info cells
  for (let i = 0; i < 9; i += 1) {
    if (i !== 6) {
      isFunction[8][i] = 1;
      isFunction[i][8] = 1;
    }
  }
  for (let i = size - 8; i < size; i += 1) {
    isFunction[8][i] = 1;
    isFunction[i][8] = 1;
  }

  // Version info for v >= 7
  if (version >= 7) {
    let rem = version;
    for (let i = 0; i < 12; i += 1) {
      rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
    }
    const bits = (version << 12) | rem;
    for (let i = 0; i < 18; i += 1) {
      const bit = ((bits >>> i) & 1) === 1;
      const a = Math.floor(i / 3);
      const b = size - 11 + (i % 3);
      setFn(a, b, bit);
      setFn(b, a, bit);
    }
  }

  return { size, modules, isFunction };
}

function placeDataBits(matrix, allCodewords) {
  const { size, modules, isFunction } = matrix;
  let bitIdx = 0;
  const totalBits = allCodewords.length * 8;

  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert += 1) {
      const upward = ((right + 1) & 2) === 0;
      const r = upward ? size - 1 - vert : vert;
      for (let j = 0; j < 2; j += 1) {
        const c = right - j;
        if (!isFunction[r][c]) {
          let dark = false;
          if (bitIdx < totalBits) {
            const cw = allCodewords[bitIdx >>> 3];
            dark = ((cw >>> (7 - (bitIdx & 7))) & 1) === 1;
            bitIdx += 1;
          }
          modules[r][c] = dark ? 1 : 0;
        }
      }
    }
  }
}

function maskCondition(maskPattern, r, c) {
  switch (maskPattern) {
    case 0:
      return (r + c) % 2 === 0;
    case 1:
      return r % 2 === 0;
    case 2:
      return c % 3 === 0;
    case 3:
      return (r + c) % 3 === 0;
    case 4:
      return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    case 5:
      return ((r * c) % 2) + ((r * c) % 3) === 0;
    case 6:
      return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    case 7:
      return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
    default:
      return false;
  }
}

function applyMask(modules, isFunction, size, maskPattern) {
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      if (!isFunction[r][c] && maskCondition(maskPattern, r, c)) {
        modules[r][c] ^= 1;
      }
    }
  }
}

function writeFormatBits(modules, size, eccLevel, maskPattern) {
  const eccBits = ECC_FORMAT_BITS[eccLevel] ?? 0;
  const data = (eccBits << 3) | maskPattern;
  let rem = data;
  for (let i = 0; i < 10; i += 1) {
    rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
  }
  const bits = ((data << 10) | rem) ^ 0x5412;

  for (let i = 0; i <= 5; i += 1) {
    modules[8][i] = (bits >>> i) & 1;
  }
  modules[8][7] = (bits >>> 6) & 1;
  modules[8][8] = (bits >>> 7) & 1;
  modules[7][8] = (bits >>> 8) & 1;
  for (let i = 9; i < 15; i += 1) {
    modules[14 - i][8] = (bits >>> i) & 1;
  }

  for (let i = 0; i < 8; i += 1) {
    modules[size - 1 - i][8] = (bits >>> i) & 1;
  }
  for (let i = 8; i < 15; i += 1) {
    modules[8][size - 15 + i] = (bits >>> i) & 1;
  }
}

function computePenaltyScore(modules, size) {
  let penalty = 0;

  // N1: 5+ consecutive modules in row/col
  for (let r = 0; r < size; r += 1) {
    let runColor = modules[r][0];
    let runLen = 1;
    for (let c = 1; c < size; c += 1) {
      if (modules[r][c] === runColor) {
        runLen += 1;
      } else {
        if (runLen >= 5) penalty += 3 + (runLen - 5);
        runColor = modules[r][c];
        runLen = 1;
      }
    }
    if (runLen >= 5) penalty += 3 + (runLen - 5);
  }

  for (let c = 0; c < size; c += 1) {
    let runColor = modules[0][c];
    let runLen = 1;
    for (let r = 1; r < size; r += 1) {
      if (modules[r][c] === runColor) {
        runLen += 1;
      } else {
        if (runLen >= 5) penalty += 3 + (runLen - 5);
        runColor = modules[r][c];
        runLen = 1;
      }
    }
    if (runLen >= 5) penalty += 3 + (runLen - 5);
  }

  // N2: 2x2 blocks of same color
  for (let r = 0; r < size - 1; r += 1) {
    for (let c = 0; c < size - 1; c += 1) {
      const color = modules[r][c];
      if (
        modules[r][c + 1] === color &&
        modules[r + 1][c] === color &&
        modules[r + 1][c + 1] === color
      ) {
        penalty += 3;
      }
    }
  }

  // N3: finder-like 1:1:3:1:1 patterns
  const matchPattern = (arr) => {
    let count = 0;
    for (let i = 0; i <= arr.length - 11; i += 1) {
      const p1 =
        arr[i] === 1 &&
        arr[i + 1] === 0 &&
        arr[i + 2] === 1 &&
        arr[i + 3] === 1 &&
        arr[i + 4] === 1 &&
        arr[i + 5] === 0 &&
        arr[i + 6] === 1 &&
        arr[i + 7] === 0 &&
        arr[i + 8] === 0 &&
        arr[i + 9] === 0 &&
        arr[i + 10] === 0;
      const p2 =
        arr[i] === 0 &&
        arr[i + 1] === 0 &&
        arr[i + 2] === 0 &&
        arr[i + 3] === 0 &&
        arr[i + 4] === 1 &&
        arr[i + 5] === 0 &&
        arr[i + 6] === 1 &&
        arr[i + 7] === 1 &&
        arr[i + 8] === 1 &&
        arr[i + 9] === 0 &&
        arr[i + 10] === 1;
      if (p1 || p2) count += 1;
    }
    return count;
  };

  for (let r = 0; r < size; r += 1) {
    penalty += matchPattern(modules[r]) * 40;
  }
  const colArr = new Uint8Array(size);
  for (let c = 0; c < size; c += 1) {
    for (let r = 0; r < size; r += 1) colArr[r] = modules[r][c];
    penalty += matchPattern(colArr) * 40;
  }

  // N4: dark module balance
  let darkCount = 0;
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      darkCount += modules[r][c];
    }
  }
  const total = size * size;
  const k = Math.floor(Math.abs(darkCount * 20 - total * 10) / total);
  penalty += k * 10;

  return penalty;
}

/**
 * Encodes text into a QR matrix.
 * Automatically falls back from Level H to Level M if a long URL exceeds Version 14 Level H.
 */
export function encodeQrMatrix(text, preferredEcc = "H") {
  const bytes = encodeUtf8Bytes(text);
  let eccLevel = preferredEcc === "M" ? "M" : "H";
  let versionInfo;

  try {
    versionInfo = selectVersionAndEncodeData(bytes, eccLevel);
  } catch {
    eccLevel = "M";
    versionInfo = selectVersionAndEncodeData(bytes, eccLevel);
  }

  const { version, spec, totalDataCw, countBits } = versionInfo;
  const dataCw = buildDataCodewords(bytes, version, totalDataCw, countBits);
  const allCodewords = interleaveBlocks(dataCw, spec);

  const base = createMatrix(version);
  placeDataBits(base, allCodewords);

  let bestMask = 0;
  let minPenalty = Infinity;

  for (let mask = 0; mask < 8; mask += 1) {
    applyMask(base.modules, base.isFunction, base.size, mask);
    writeFormatBits(base.modules, base.size, eccLevel, mask);
    const penalty = computePenaltyScore(base.modules, base.size);
    if (penalty < minPenalty) {
      minPenalty = penalty;
      bestMask = mask;
    }
    applyMask(base.modules, base.isFunction, base.size, mask);
  }

  applyMask(base.modules, base.isFunction, base.size, bestMask);
  writeFormatBits(base.modules, base.size, eccLevel, bestMask);

  return {
    version,
    eccLevel,
    size: base.size,
    modules: base.modules,
  };
}

/**
 * Generates an optimized single-path SVG string representation of the QR matrix.
 */
export function buildQrSvgPathData(matrix, quietZone = 2) {
  const { size, modules } = matrix;
  const parts = [];
  for (let r = 0; r < size; r += 1) {
    let runStart = -1;
    for (let c = 0; c <= size; c += 1) {
      const dark = c < size && modules[r][c] === 1;
      if (dark && runStart === -1) {
        runStart = c;
      } else if (!dark && runStart !== -1) {
        const w = c - runStart;
        parts.push(`M${runStart + quietZone},${r + quietZone}h${w}v1h-${w}z`);
        runStart = -1;
      }
    }
  }
  return {
    viewBoxSize: size + quietZone * 2,
    pathData: parts.join(""),
  };
}

/**
 * Creates a live DOM <svg> element for the given text payload.
 */
export function createQrSvgElement(
  text,
  {
    preferredEcc = "H",
    quietZone = 2,
    fgColor = "#022c22",
    bgColor = "#ffffff",
    className = "qr-matrix-svg",
    ariaLabel = "QR Code",
  } = {},
) {
  const matrix = encodeQrMatrix(text, preferredEcc);
  const { viewBoxSize, pathData } = buildQrSvgPathData(matrix, quietZone);
  const svgNS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(svgNS, "svg");
  svg.setAttribute("xmlns", svgNS);
  svg.setAttribute("viewBox", `0 0 ${viewBoxSize} ${viewBoxSize}`);
  svg.setAttribute("shape-rendering", "crispEdges");
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", ariaLabel);
  if (className) svg.setAttribute("class", className);

  const bg = document.createElementNS(svgNS, "rect");
  bg.setAttribute("x", "0");
  bg.setAttribute("y", "0");
  bg.setAttribute("width", String(viewBoxSize));
  bg.setAttribute("height", String(viewBoxSize));
  bg.setAttribute("fill", bgColor);
  svg.appendChild(bg);

  const path = document.createElementNS(svgNS, "path");
  path.setAttribute("d", pathData);
  path.setAttribute("fill", fgColor);
  svg.appendChild(path);

  return { svg, matrix, viewBoxSize, pathData };
}
