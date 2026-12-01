/**
 * Draws the completion certificate onto an offscreen canvas so learners can
 * download / share it as a real PNG. No external image library needed.
 */

interface CertificateImageOptions {
  name: string;
  date: string;
  certificateId: string;
}

type Ctx = CanvasRenderingContext2D;

const W = 1400;
const H = 990;

/** next/font exposes its generated family through CSS variables. */
function cssFont(variable: string, fallback: string): string {
  if (typeof window === 'undefined') return fallback;
  const value = getComputedStyle(document.documentElement).getPropertyValue(variable).trim();
  return value ? `${value}, ${fallback}` : fallback;
}

function drawStripes(ctx: Ctx, y: number, height: number) {
  const colors = ['#e63946', '#f4c542', '#006a4e', '#2a9d8f'];
  const band = 44;
  for (let x = 0; x < W; x += band) {
    ctx.fillStyle = colors[Math.floor(x / band) % colors.length];
    ctx.fillRect(x, y, band, height);
  }
}

function drawStar(ctx: Ctx, cx: number, cy: number, points: number, outer: number, inner: number, color: string) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = -Math.PI / 2 + (i * Math.PI) / points;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function drawLotus(ctx: Ctx, cx: number, cy: number, span: number) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = '#b45309';
  ctx.globalAlpha = 0.7;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-span / 2, 0);
  ctx.lineTo(-span / 2 + 42, 0);
  ctx.moveTo(span / 2 - 42, 0);
  ctx.lineTo(span / 2, 0);
  ctx.stroke();
  ctx.globalAlpha = 1;

  for (let i = -2; i <= 2; i++) {
    const x = i * 19;
    const h = i === 0 ? 24 : 18 - Math.abs(i) * 3;
    ctx.beginPath();
    ctx.moveTo(x, 7);
    ctx.quadraticCurveTo(x - 15, -h, x, -h - 5);
    ctx.quadraticCurveTo(x + 15, -h, x, 7);
    ctx.fillStyle = i === 0 ? '#e63946' : '#f4845f';
    ctx.fill();
    ctx.strokeStyle = '#7f1d1d';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.ellipse(0, 9, 28, 8, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#f4c542';
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawCorner(ctx: Ctx, x: number, y: number, sx: number, sy: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(sx, sy);
  ctx.globalAlpha = 0.55;
  ctx.strokeStyle = '#0f766e';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 96);
  ctx.quadraticCurveTo(6, 32, 92, 0);
  ctx.stroke();
  ctx.fillStyle = '#f4c542';
  ctx.beginPath();
  ctx.moveTo(10, 84);
  ctx.quadraticCurveTo(16, 42, 56, 24);
  ctx.quadraticCurveTo(46, 62, 10, 84);
  ctx.fill();
  ctx.fillStyle = '#e63946';
  ctx.beginPath();
  ctx.arc(12, 68, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function wrapText(ctx: Ctx, text: string, x: number, y: number, maxWidth: number, lineHeight: number, maxLines: number) {
  const words = text.split(/\s+/);
  let line = '';
  let row = 0;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, y + row * lineHeight);
      row += 1;
      if (row >= maxLines) return;
      line = word;
    } else {
      line = test;
    }
  }
  if (row < maxLines && line) ctx.fillText(line, x, y + row * lineHeight);
}

function drawStat(ctx: Ctx, x: number, y: number, label: string, value: string, sans: string) {
  ctx.fillStyle = '#8a7c60';
  ctx.font = `800 14px ${sans}`;
  ctx.fillText(label, x, y);
  ctx.fillStyle = '#2b1d16';
  ctx.font = `700 24px ${sans}`;
  ctx.fillText(value, x, y + 34);
}

export async function renderCertificateImage({ name, date, certificateId }: CertificateImageOptions): Promise<Blob> {
  if (document.fonts?.ready) await document.fonts.ready;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Image export is not supported in this browser.');

  const sans = cssFont('--font-sans', 'Arial, sans-serif');
  const display = cssFont('--font-display', 'Georgia, serif');
  const bengali = cssFont('--font-bengali', 'Arial, sans-serif');
  const cx = W / 2;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  // Hand-painted paper background.
  ctx.fillStyle = '#fffaf0';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(43, 29, 22, 0.035)';
  ctx.lineWidth = 1;
  for (let x = -H; x < W; x += 10) {
    ctx.beginPath();
    ctx.moveTo(x, H);
    ctx.lineTo(x + H, 0);
    ctx.stroke();
  }

  drawStripes(ctx, 0, 14);
  drawStripes(ctx, H - 14, 14);

  ctx.strokeStyle = '#f4c542';
  ctx.lineWidth = 12;
  ctx.strokeRect(26, 30, W - 52, H - 60);
  ctx.strokeStyle = '#006a4e';
  ctx.lineWidth = 6;
  ctx.strokeRect(48, 52, W - 96, H - 104);
  ctx.lineWidth = 2;
  ctx.strokeRect(60, 64, W - 120, H - 128);

  drawCorner(ctx, 82, 86, 1, 1);
  drawCorner(ctx, W - 82, 86, -1, 1);
  drawCorner(ctx, 82, H - 86, 1, -1);
  drawCorner(ctx, W - 82, H - 86, -1, -1);

  // Medal.
  ctx.beginPath();
  ctx.arc(cx, 150, 48, 0, Math.PI * 2);
  ctx.fillStyle = '#f4c542';
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#e63946';
  ctx.stroke();
  drawStar(ctx, cx, 150, 5, 28, 12, '#006a4e');

  ctx.fillStyle = '#e63946';
  ctx.font = `700 26px ${bengali}`;
  ctx.fillText('SQL চুদুরবুদুর', cx, 248);
  ctx.fillStyle = '#006a4e';
  ctx.font = `800 17px ${sans}`;
  ctx.fillText('F I E L D   J O U R N A L   ·   B A N G L A D E S H', cx, 278);

  ctx.save();
  ctx.shadowColor = 'rgba(230, 57, 70, 0.85)';
  ctx.shadowOffsetX = 4;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = '#006a4e';
  ctx.font = `900 62px ${display}`;
  ctx.fillText('Certificate of Completion', cx, 352);
  ctx.restore();

  drawLotus(ctx, cx, 388, 170);

  ctx.fillStyle = '#5c4436';
  ctx.font = `500 27px ${sans}`;
  ctx.fillText('This certificate is proudly presented to', cx, 452);

  const learner = name.trim() || 'SQL Explorer';
  let size = 76;
  do {
    ctx.font = `italic 900 ${size}px ${display}`;
    if (ctx.measureText(learner).width <= 820) break;
    size -= 2;
  } while (size > 32);
  ctx.fillStyle = '#2b1d16';
  ctx.fillText(learner, cx, 532);

  ctx.save();
  ctx.setLineDash([12, 8]);
  ctx.strokeStyle = '#e63946';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx - 360, 550);
  ctx.lineTo(cx + 360, 550);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = '#4a372c';
  ctx.font = `400 25px ${sans}`;
  wrapText(
    ctx,
    "For completing all eight stories and sixty-one dispatches — from a first notebook at Chachchu's cha stall, through the garment mills and remittance trails, to the monsoon challenges of the nation — proving real SQL skill along the way.",
    cx,
    604,
    980,
    36,
    4,
  );

  drawStat(ctx, cx - 340, 762, 'ISSUED', date, sans);
  drawStat(ctx, cx, 762, 'DISPATCHES', '61 / 61', sans);
  drawStat(ctx, cx + 340, 762, 'VERIFIED ID', certificateId, sans);

  ctx.strokeStyle = '#2b1d16';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - 230, 882);
  ctx.lineTo(cx + 230, 882);
  ctx.stroke();
  ctx.fillStyle = '#006a4e';
  ctx.font = `italic 700 38px ${display}`;
  ctx.fillText('Chachchu', cx, 872);
  ctx.fillStyle = '#8a7c60';
  ctx.font = `700 15px ${sans}`;
  ctx.fillText('LEAD GUIDE · SQL CHUDURBUDUR', cx, 910);

  ctx.save();
  ctx.translate(W - 212, H - 198);
  ctx.rotate(-0.16);
  ctx.strokeStyle = '#e63946';
  ctx.lineWidth = 4;
  ctx.strokeRect(-106, -32, 212, 64);
  ctx.lineWidth = 1.5;
  ctx.strokeRect(-99, -25, 198, 50);
  ctx.fillStyle = '#e63946';
  ctx.font = `900 17px ${sans}`;
  ctx.fillText('BANGLADESH · 2026', 0, 7);
  ctx.restore();

  ctx.fillStyle = '#8a7c60';
  ctx.font = `600 16px ${sans}`;
  ctx.fillText('Inspired by SQL Island · University of Kaiserslautern', cx, H - 46);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Could not create the certificate image.'));
    }, 'image/png');
  });
}
