import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

export interface PdfExportMetadata {
  studentName?: string;
  topicTitle?: string;
  teacherName?: string;
  dateLabel?: string;
}

const UNSUPPORTED_COLOR_PATTERN = /(oklch|oklab|lab\(|lch\(|color-mix|color\()/i;

function createColorNormalizer() {
  const cache = new Map<string, string>();
  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = 1;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });

  return (value: string): string => {
    if (!value || value === 'none' || value === 'transparent' || !UNSUPPORTED_COLOR_PATTERN.test(value)) {
      return value;
    }

    const cached = cache.get(value);
    if (cached) return cached;

    if (!ctx) return value;

    try {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = '#000000';
      ctx.fillStyle = value;
      ctx.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
      const alpha = Math.round((a / 255) * 1000) / 1000;
      const normalized = alpha >= 1 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${alpha})`;
      cache.set(value, normalized);
      return normalized;
    } catch {
      return value;
    }
  };
}

/**
 * Find a clean horizontal cut line near targetY by scanning slightly upward for a bright/white row
 * so page breaks avoid slicing directly through lines of text.
 */
function findSmartPageCutY(
  ctx: CanvasRenderingContext2D,
  canvasWidth: number,
  startY: number,
  targetEndY: number,
  maxScanUpPx: number
): number {
  const minScanY = Math.max(startY + 80, targetEndY - maxScanUpPx);
  const sampleStepX = Math.max(1, Math.floor(canvasWidth / 240));

  let bestY = targetEndY;
  let bestScore = -1;

  for (let y = targetEndY; y >= minScanY; y -= 2) {
    const rowData = ctx.getImageData(0, y, canvasWidth, 1).data;
    let whitePixels = 0;
    let totalSampled = 0;

    for (let x = 0; x < canvasWidth; x += sampleStepX) {
      const idx = x * 4;
      const r = rowData[idx];
      const g = rowData[idx + 1];
      const b = rowData[idx + 2];
      totalSampled++;
      if (r >= 246 && g >= 246 && b >= 246) {
        whitePixels++;
      }
    }

    const ratio = totalSampled > 0 ? whitePixels / totalSampled : 0;
    if (ratio >= 0.992) {
      return y;
    }
    if (ratio > bestScore) {
      bestScore = ratio;
      bestY = y;
    }
  }

  return bestScore >= 0.92 ? bestY : targetEndY;
}

export async function exportReportToPdf(
  elementId: string,
  fileName: string = 'Speaking_Performance_Report.pdf',
  metadata: PdfExportMetadata = {}
): Promise<void> {
  const element = document.getElementById(elementId);
  if (!element) {
    throw new Error('Không tìm thấy nội dung phiếu điểm để xuất file PDF.');
  }

  // Wait for fonts to settle for crisp typography
  if (document.fonts && document.fonts.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed even if fonts.ready rejects
    }
  }

  const normalizeColor = createColorNormalizer();

  // Render full report to high-DPI canvas with safe Tailwind v4 RGB normalization
  const canvas = await html2canvas(element, {
    scale: 2,
    useCORS: true,
    logging: false,
    backgroundColor: '#ffffff',
    windowWidth: 1024,
    ignoreElements: (el) => {
      return (
        el.classList.contains('print:hidden') ||
        el.classList.contains('no-pdf') ||
        el.getAttribute('data-no-pdf') === 'true'
      );
    },
    onclone: (clonedDoc, clonedElement) => {
      // Remove box border/radius on outer container so margins look clean on paper
      clonedElement.style.border = 'none';
      clonedElement.style.borderRadius = '0';
      clonedElement.style.boxShadow = 'none';
      clonedElement.style.backgroundColor = '#ffffff';
      clonedElement.style.padding = '16px 20px';

      // Reveal PDF-only sections (e.g., full 4-criterion rubric details)
      const pdfOnlyBlocks = clonedElement.querySelectorAll('.pdf-only');
      pdfOnlyBlocks.forEach((node) => {
        const htmlNode = node as HTMLElement;
        htmlNode.style.display = 'block';
        htmlNode.classList.remove('hidden');
      });

      // Unclamp truncated text so no feedback is cut off in the saved PDF
      const clampedNodes = clonedElement.querySelectorAll('[class*="line-clamp-"]');
      clampedNodes.forEach((node) => {
        const htmlNode = node as HTMLElement;
        htmlNode.style.display = 'block';
        htmlNode.style.overflow = 'visible';
        htmlNode.style.webkitLineClamp = 'unset';
      });

      // Normalize all Tailwind v4 oklch/oklab/color-mix styles to safe rgb()/rgba()
      const view = clonedDoc.defaultView;
      const allElements = [clonedElement, ...Array.from(clonedElement.querySelectorAll('*'))];

      for (const node of allElements) {
        if (!(node instanceof HTMLElement) && !(node instanceof SVGElement)) continue;
        const computed = view ? view.getComputedStyle(node) : window.getComputedStyle(node);

        if (node instanceof HTMLElement) {
          const color = normalizeColor(computed.color);
          const bgColor = normalizeColor(computed.backgroundColor);
          const borderTop = normalizeColor(computed.borderTopColor);
          const borderRight = normalizeColor(computed.borderRightColor);
          const borderBottom = normalizeColor(computed.borderBottomColor);
          const borderLeft = normalizeColor(computed.borderLeftColor);

          if (color) node.style.color = color;
          if (bgColor) node.style.backgroundColor = bgColor;
          if (borderTop) node.style.borderTopColor = borderTop;
          if (borderRight) node.style.borderRightColor = borderRight;
          if (borderBottom) node.style.borderBottomColor = borderBottom;
          if (borderLeft) node.style.borderLeftColor = borderLeft;

          if (UNSUPPORTED_COLOR_PATTERN.test(computed.backgroundImage)) {
            node.style.backgroundImage = 'none';
          }
          if (UNSUPPORTED_COLOR_PATTERN.test(computed.boxShadow)) {
            node.style.boxShadow = 'none';
          }
        } else if (node instanceof SVGElement) {
          const stroke = normalizeColor(computed.stroke);
          const fill = normalizeColor(computed.fill);
          if (stroke && stroke !== 'none') node.style.stroke = stroke;
          if (fill && fill !== 'none') node.style.fill = fill;
        }
      }

      // Guarantee high-contrast printer-safe styling on overall score box
      const scoreBoxes = clonedElement.querySelectorAll('.score-overall-box, [data-score-box]');
      scoreBoxes.forEach((box) => {
        const el = box as HTMLElement;
        el.style.backgroundColor = '#f8fafc';
        el.style.borderColor = '#0f172a';
        el.style.borderWidth = '3px';
        el.style.borderStyle = 'solid';
        el.style.color = '#000000';
      });

      const scoreNumbers = clonedElement.querySelectorAll('.score-number, .score-value');
      scoreNumbers.forEach((num) => {
        const el = num as HTMLElement;
        el.style.color = '#000000';
        el.style.fontWeight = '900';
      });

      // Replace embedded media tags with clean text placeholders
      const mediaElements = clonedElement.querySelectorAll('video, audio, iframe');
      mediaElements.forEach((m) => {
        const placeholder = clonedDoc.createElement('div');
        placeholder.style.padding = '12px';
        placeholder.style.backgroundColor = '#f1f5f9';
        placeholder.style.borderRadius = '8px';
        placeholder.style.fontSize = '12px';
        placeholder.style.color = '#475569';
        placeholder.style.border = '1px solid #cbd5e1';
        placeholder.textContent = '[Media submission attached to evaluation record]';
        m.parentNode?.replaceChild(placeholder, m);
      });
    },
  });

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  pdf.setProperties({
    title: metadata.topicTitle
      ? `Speaking Evaluation Report - ${metadata.topicTitle}`
      : 'Speaking Performance Evaluation Report',
    subject: 'GDPT 2018 English Speaking Assessment (CEFR B1 / VSTEP)',
    author: metadata.teacherName || 'V-Speak AI Coach',
    creator: 'V-Speak AI Speaking Grader',
  });

  const pageWidthMm = pdf.internal.pageSize.getWidth(); // 210mm
  const pageHeightMm = pdf.internal.pageSize.getHeight(); // 297mm
  const marginXMm = 10;
  const marginTopMm = 10;
  const marginBottomMm = 14;
  const contentWidthMm = pageWidthMm - marginXMm * 2; // 190mm
  const contentHeightMm = pageHeightMm - marginTopMm - marginBottomMm; // 273mm

  const pxPerMm = canvas.width / contentWidthMm;
  const maxSliceHeightPx = Math.floor(contentHeightMm * pxPerMm);
  const fullCtx = canvas.getContext('2d', { willReadFrequently: true });

  // Compute clean page slices
  const slices: Array<{ startY: number; height: number }> = [];
  let cursorY = 0;

  while (cursorY < canvas.height) {
    const remaining = canvas.height - cursorY;
    if (remaining <= maxSliceHeightPx) {
      slices.push({ startY: cursorY, height: remaining });
      break;
    }

    const rawEndY = cursorY + maxSliceHeightPx;
    const cutY = fullCtx
      ? findSmartPageCutY(fullCtx, canvas.width, cursorY, rawEndY, Math.floor(140 * (canvas.width / 1024)))
      : rawEndY;

    const sliceHeight = Math.max(100, cutY - cursorY);
    slices.push({ startY: cursorY, height: sliceHeight });
    cursorY += sliceHeight;
  }

  const totalPages = slices.length;
  const sliceCanvas = document.createElement('canvas');
  sliceCanvas.width = canvas.width;
  const sliceCtx = sliceCanvas.getContext('2d');

  slices.forEach((slice, index) => {
    if (index > 0) {
      pdf.addPage();
    }

    sliceCanvas.height = slice.height;
    if (sliceCtx) {
      sliceCtx.fillStyle = '#ffffff';
      sliceCtx.fillRect(0, 0, sliceCanvas.width, slice.height);
      sliceCtx.drawImage(
        canvas,
        0,
        slice.startY,
        canvas.width,
        slice.height,
        0,
        0,
        canvas.width,
        slice.height
      );
    }

    const sliceImgData = sliceCanvas.toDataURL('image/jpeg', 0.94);
    const renderedHeightMm = slice.height / pxPerMm;

    pdf.addImage(
      sliceImgData,
      'JPEG',
      marginXMm,
      marginTopMm,
      contentWidthMm,
      renderedHeightMm,
      undefined,
      'FAST'
    );

    // Subtle professional footer on each A4 page
    const footerLineY = pageHeightMm - 9.5;
    const footerTextY = pageHeightMm - 5.5;

    pdf.setDrawColor(226, 232, 240);
    pdf.setLineWidth(0.3);
    pdf.line(marginXMm, footerLineY, pageWidthMm - marginXMm, footerLineY);

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8);
    pdf.setTextColor(100, 116, 139);

    const safeFooterLeft = [
      'GDPT 2018 Speaking Assessment Record (CEFR B1)',
      metadata.dateLabel || new Date().toLocaleDateString('en-GB'),
    ].join('  |  ');

    pdf.text(safeFooterLeft, marginXMm, footerTextY);
    pdf.text(`Page ${index + 1} of ${totalPages}`, pageWidthMm - marginXMm, footerTextY, {
      align: 'right',
    });
  });

  const finalName = fileName.endsWith('.pdf') ? fileName : `${fileName}.pdf`;
  pdf.save(finalName);
}

// Download standalone HTML report that can be opened and printed anywhere without iframe restrictions
export function exportReportToStandaloneHtml(
  elementId: string,
  title: string = 'Phiếu Đánh Giá Nói Tiếng Anh GDPT 2018'
) {
  const element = document.getElementById(elementId);
  if (!element) return;

  const contentHtml = element.innerHTML;
  const fullHtml = `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title}</title>
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800;900&family=Space+Grotesk:wght@500;700&display=swap" rel="stylesheet">
  <script src="https://cdn.tailwindcss.com"></script>
  <style>
    * { 
      -webkit-print-color-adjust: exact !important; 
      print-color-adjust: exact !important; 
      color-adjust: exact !important;
    }
    body { 
      font-family: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif; 
      background: #f8fafc; 
      padding: 24px; 
      color: #0f172a; 
    }
    .pdf-only {
      display: block !important;
    }
    .no-pdf {
      display: none !important;
    }
    .score-overall-box {
      background-color: #ffffff !important;
      border: 3px solid #0f172a !important;
      color: #000000 !important;
      box-shadow: none !important;
    }
    .score-overall-box, .score-overall-box * {
      color: #000000 !important;
      -webkit-text-fill-color: #000000 !important;
      text-shadow: none !important;
    }
    .score-number {
      color: #000000 !important;
      -webkit-text-fill-color: #000000 !important;
      font-weight: 900 !important;
      text-shadow: none !important;
      background: transparent !important;
      opacity: 1 !important;
      filter: none !important;
    }
    @media print {
      body { 
        background: white !important; 
        padding: 0 !important; 
      }
      .score-overall-box {
        background-color: #ffffff !important;
        border: 3px solid #000000 !important;
      }
      .score-overall-box * {
        color: #000000 !important;
        -webkit-text-fill-color: #000000 !important;
      }
      .score-number {
        color: #000000 !important;
        -webkit-text-fill-color: #000000 !important;
        font-weight: 900 !important;
      }
      .print-btn-bar { 
        display: none !important; 
      }
      @page { 
        margin: 1cm; 
        size: A4 portrait; 
      }
    }
  </style>
</head>
<body class="max-w-4xl mx-auto">
  <div class="print-btn-bar mb-4 p-4 bg-white rounded-xl shadow-md border border-slate-300 flex flex-wrap justify-between items-center gap-3">
    <div>
      <div class="font-extrabold text-slate-900 text-base">${title}</div>
      <div class="text-xs text-slate-500">Nhấn nút bên phải để In ra giấy hoặc Lưu dưới dạng tệp PDF trên máy của bạn</div>
    </div>
    <div class="flex items-center space-x-2">
      <button onclick="window.print()" style="background:#4338ca;color:white;padding:10px 20px;border-radius:10px;font-weight:bold;cursor:pointer;border:none;box-shadow:0 4px 6px -1px rgba(67, 56, 202, 0.3);">
        In Phiếu Điểm / Lưu Ra File PDF
      </button>
    </div>
  </div>
  <div class="bg-white p-8 rounded-2xl shadow-sm border border-slate-200">
    ${contentHtml}
  </div>
</body>
</html>`;

  const blob = new Blob([fullHtml], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${title.replace(/\s+/g, '_')}.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
