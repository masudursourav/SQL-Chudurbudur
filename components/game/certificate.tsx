"use client";

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Award, Check, Copy, Download, Printer, Share2, X } from 'lucide-react';
import { LotusDivider, MangoCorner, PosterBurst, RickshawArt } from './bangla-decor';
import { renderCertificateImage } from '@/lib/certificate-image';

interface CertificateProps {
  name: string;
  completedAt: string;
  onClose: () => void;
  onNameChange: (name: string) => void;
}

/** A short, deterministic verification code — the same learner/date always gets the same ID. */
function makeCertificateId(name: string, completedAt: string): string {
  const input = `${name.trim().toLowerCase()}|${completedAt}|sql-chudurbudur`;
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const code = (hash >>> 0).toString(36).toUpperCase().padStart(7, '0').slice(-7);
  const year = new Date(completedAt).getFullYear() || 2026;
  return `SQLBD-${String(year).slice(-2)}-${code}`;
}

const primaryBtn =
  'flex items-center justify-center gap-2 rounded-md border-[3px] border-[#2b1d16] bg-[#f4c542] px-4 py-2.5 text-sm font-extrabold text-[#2b1d16] shadow-[3px_3px_0_0_#2b1d16] transition hover:-translate-y-0.5 hover:bg-yellow-300 active:translate-y-0';
const secondaryBtn =
  'flex items-center justify-center gap-2 rounded-md border-[3px] border-[#2b1d16] bg-[#fffaf0] px-4 py-2.5 text-sm font-extrabold text-[#2b1d16] shadow-[3px_3px_0_0_#2b1d16] transition hover:-translate-y-0.5 hover:bg-white active:translate-y-0 disabled:opacity-60';

export function CertificateCard({ name, completedAt, onClose, onNameChange }: CertificateProps) {
  const date = new Date(completedAt).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const displayName = (name || 'SQL Explorer').trim();
  const certificateId = useMemo(
    () => makeCertificateId(displayName, completedAt),
    [displayName, completedAt],
  );
  const shareUrl = useMemo(
    () => (typeof window === 'undefined' ? '' : `${window.location.origin}${window.location.pathname}`),
    [],
  );
  const shareText = useMemo(
    () =>
      [
        `🏆 ${displayName} has completed SQL Chudurbudur!`,
        '',
        'All 61 SQL dispatches across 8 Bangladeshi stories — from Chachchu’s cha stall to the monsoon desk. Real SQLite, real skills.',
        '',
        `Certificate ID: ${certificateId}`,
        `Issued: ${date}`,
        '',
        `Try it yourself: ${shareUrl}`,
      ].join('\n'),
    [displayName, certificateId, date, shareUrl],
  );

  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const makePng = useCallback(async () => {
    const blob = await renderCertificateImage({ name: displayName, date, certificateId });
    const slug =
      displayName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'sql-explorer';
    return { blob, fileName: `sql-chudurbudur-certificate-${slug}.png` };
  }, [displayName, date, certificateId]);

  const copyText = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setToast('Achievement copied — paste it anywhere!');
    } catch {
      const area = document.createElement('textarea');
      area.value = shareText;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand('copy');
      area.remove();
      setToast(ok ? 'Achievement copied!' : 'Copy failed — please select the text yourself.');
    }
  }, [shareText]);

  const downloadPng = async () => {
    setBusy(true);
    try {
      const { blob, fileName } = await makePng();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setToast('Certificate image saved!');
    } catch {
      setToast('Image export failed — try Print / Save as PDF.');
    } finally {
      setBusy(false);
    }
  };

  const share = async () => {
    if (!navigator.share) {
      await copyText();
      return;
    }
    setBusy(true);
    let file: File | undefined;
    try {
      const { blob, fileName } = await makePng();
      file = new File([blob], fileName, { type: 'image/png' });
    } catch {
      // Text-only sharing still works if image export is unavailable.
    }
    try {
      const payload = {
        title: 'My SQL Chudurbudur certificate',
        text: shareText,
        url: shareUrl,
      };
      if (file && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ ...payload, files: [file] });
      } else {
        await navigator.share(payload);
      }
      setToast('Ready to share — well done!');
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      await copyText();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[#006a4e]/90 p-4 backdrop-blur-sm print:static print:block print:bg-white print:p-0"
      onClick={onClose}
    >
      <div className="my-auto w-full max-w-3xl animate-[fadeUp_.35s_ease-out] print:max-w-none" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between print:hidden">
          <div className="poster-title text-lg font-extrabold uppercase text-[#f4c542]">
            ✦ All eight stories complete
          </div>
          <button
            onClick={onClose}
            className="rounded-full border-2 border-white/50 bg-white/10 p-2 text-white hover:bg-white/20"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="relative rounded-md border-[6px] border-[#f4c542] bg-[#fffaf0] p-1 shadow-[10px_10px_0_0_#2b1d16] print:rounded-none print:border-2 print:border-[#e63946] print:shadow-none">
          <div className="canopy-stripes h-2 w-full" />
          <div className="relative border-4 border-double border-[#006a4e] px-5 py-8 text-center sm:px-14 sm:py-10 print:border-2">
            <MangoCorner className="pointer-events-none absolute left-1 top-1 h-12 w-12 opacity-70 sm:h-16 sm:w-16" />
            <MangoCorner className="pointer-events-none absolute right-1 top-1 h-12 w-12 -scale-x-100 opacity-70 sm:h-16 sm:w-16" />
            <MangoCorner className="pointer-events-none absolute bottom-1 left-1 h-12 w-12 -scale-y-100 opacity-70 sm:h-16 sm:w-16" />
            <MangoCorner className="pointer-events-none absolute bottom-1 right-1 h-12 w-12 -scale-x-100 -scale-y-100 opacity-70 sm:h-16 sm:w-16" />
            <RickshawArt className="absolute right-3 top-3 h-20 w-28 opacity-15" />
            <PosterBurst className="absolute left-1/2 top-1 h-28 w-28 -translate-x-1/2 opacity-25" />

            <div className="relative mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full border-[5px] border-[#e63946] bg-[#f4c542] shadow-[3px_3px_0_0_#2b1d16]">
              <Award className="h-8 w-8 text-[#2b1d16]" />
            </div>

            <div className="font-bengali text-[11px] font-extrabold tracking-[0.2em] text-[#e63946]">SQL চুদুরবুদুর</div>
            <div className="mt-1 text-[9px] font-extrabold uppercase tracking-[0.28em] text-[#006a4e]">
              Field journal · Bangladesh
            </div>
            <h2 className="poster-title mt-3 text-3xl font-extrabold uppercase leading-tight text-[#006a4e] sm:text-4xl">
              Certificate of Completion
            </h2>
            <LotusDivider className="mx-auto mt-3 w-56" />

            <p className="mt-5 text-sm font-medium text-[#5c4436]">This certificate is proudly presented to</p>
            <input
              value={name}
              onChange={(e) => onNameChange(e.target.value)}
              className="mx-auto mt-2 block w-full max-w-md border-b-[3px] border-dashed border-[#e63946] bg-transparent py-2 text-center font-display text-3xl font-bold text-[#2b1d16] outline-none focus:border-[#006a4e] print:border-solid"
              placeholder="Your name"
              aria-label="Learner name"
            />

            <p className="mx-auto mt-5 max-w-xl text-sm leading-relaxed text-[#4a372c]">
              for completing <strong className="text-[#e63946]">all eight stories and sixty-one dispatches</strong> —
              from a first notebook at Chachchu’s cha stall, through the garment mills and remittance trails,
              to the monsoon challenges of the nation — proving real SQL skill along the way.
            </p>

            <div className="mx-auto mt-8 grid max-w-lg grid-cols-2 gap-6 sm:grid-cols-3">
              <div>
                <div className="text-[9px] font-extrabold uppercase tracking-widest text-[#8a7c60]">Issued</div>
                <div className="mt-1 font-display text-sm font-bold text-[#2b1d16]">{date}</div>
              </div>
              <div>
                <div className="text-[9px] font-extrabold uppercase tracking-widest text-[#8a7c60]">Dispatches</div>
                <div className="mt-1 font-display text-sm font-bold text-[#2b1d16]">61 / 61</div>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <div className="text-[9px] font-extrabold uppercase tracking-widest text-[#8a7c60]">Verified ID</div>
                <div className="mt-1 font-mono text-xs font-bold text-[#006a4e]">{certificateId}</div>
              </div>
            </div>

            <div className="mx-auto mt-8 flex max-w-lg items-end justify-between gap-4 border-t-[3px] border-[#2b1d16] pt-5 text-left">
              <div>
                <div className="font-display text-2xl italic font-bold text-[#006a4e]">Chachchu</div>
                <div className="mt-1 border-t-2 border-[#2b1d16]/60 pt-1 text-[9px] font-bold uppercase tracking-widest text-[#8a7c60]">
                  Lead guide · SQL চুদুরবুদুর
                </div>
              </div>
              <div className="stamp shrink-0 px-2 py-1 text-[10px] font-extrabold uppercase text-[#e63946]">
                Bangladesh · 2026
              </div>
            </div>

            <div className="mt-6 text-[9px] font-semibold uppercase tracking-[0.18em] text-[#8a7c60]">
              Inspired by SQL Island · University of Kaiserslautern
            </div>
          </div>
          <div className="canopy-stripes h-2 w-full" />
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-3 print:hidden">
          <button onClick={share} disabled={busy} className={primaryBtn} title="Share your certificate">
            <Share2 className="h-4 w-4" /> {busy ? 'Preparing…' : 'Share'}
          </button>
          <button onClick={downloadPng} disabled={busy} className={secondaryBtn} title="Download a PNG image">
            <Download className="h-4 w-4" /> PNG
          </button>
          <button onClick={() => void copyText()} className={secondaryBtn} title="Copy achievement text">
            <Copy className="h-4 w-4" /> Copy text
          </button>
          <button onClick={() => window.print()} className={secondaryBtn} title="Print or save as PDF">
            <Printer className="h-4 w-4" /> PDF
          </button>
          <button onClick={onClose} className="rounded-md border-2 border-white/50 px-4 py-2.5 text-sm font-bold text-white hover:bg-white/10">
            Close
          </button>
        </div>

        {toast && (
          <div className="fixed bottom-6 left-1/2 z-[60] flex -translate-x-1/2 items-center gap-2 rounded-full border-2 border-[#f4c542] bg-[#2b1d16] px-4 py-2 text-sm font-bold text-[#f4c542] shadow-lg print:hidden">
            <Check className="h-4 w-4" /> {toast}
          </div>
        )}
      </div>
    </div>
  );
}

export default CertificateCard;
