/**
 * Standard ISO/IEC 18004 QR Code Encoder powered by qrcode@1.5.4 (jsDelivr ESM)
 * - Uses battle-tested Reed-Solomon matrix generation with ErrorCorrectionLevel 'M' (or 'Q'/'H')
 * - Renders razor-sharp #000000 modules on a solid #FFFFFF quiet-zone background
 */

import QRCode from "https://cdn.jsdelivr.net/npm/qrcode@1.5.4/+esm";

const ALLOWED_ECC = new Set(["L", "M", "Q", "H"]);

/**
 * Encodes text into a genuine ISO/IEC 18004 QR matrix using qrcode@1.5.4.
 */
export function encodeQrMatrix(text, preferredEcc = "M") {
  const payload = String(text || "").trim() || "https://plantipedia.org/";
  const eccLevel = ALLOWED_ECC.has(preferredEcc) ? preferredEcc : "M";
  const qr = QRCode.create(payload, { errorCorrectionLevel: eccLevel });
  const size = qr.modules.size;
  const modules = new Array(size);

  for (let r = 0; r < size; r += 1) {
    const row = new Uint8Array(size);
    for (let c = 0; c < size; c += 1) {
      row[c] = qr.modules.get(r, c) ? 1 : 0;
    }
    modules[r] = row;
  }

  return {
    version: qr.version,
    eccLevel,
    size,
    modules,
  };
}

/**
 * Generates an optimized single-path SVG string representation of the QR matrix
 * with a standard 4-module quiet zone around all 4 sides.
 */
export function buildQrSvgPathData(matrix, quietZone = 4) {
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
 * Creates a crisp, high-contrast DOM <svg> QR code (#000000 on #FFFFFF) for the given payload.
 */
export function createQrSvgElement(
  text,
  {
    preferredEcc = "M",
    quietZone = 4,
    fgColor = "#000000",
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
  svg.style.backgroundColor = bgColor;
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
