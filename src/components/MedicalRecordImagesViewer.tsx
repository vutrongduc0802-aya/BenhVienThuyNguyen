/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Images, ZoomIn, X, ChevronLeft, ChevronRight } from 'lucide-react';

interface MedicalRecordImagesViewerProps {
  images?: string[];
  title?: string;
  emptyText?: string;
}

export default function MedicalRecordImagesViewer({
  images = [],
  title = 'Ảnh bệnh án & Kết quả cận lâm sàng',
  emptyText = 'Không có ảnh đính kèm trong bệnh án này.',
}: MedicalRecordImagesViewerProps) {
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  return (
    <div className="space-y-2 text-left">
      <h5 className="font-extrabold text-slate-700 uppercase tracking-wider text-[10px] flex items-center gap-1.5">
        <Images size={13} className="text-teal-600" />
        <span>
          {title} ({images.length})
        </span>
      </h5>

      {images.length === 0 ? (
        <p className="text-[11px] text-slate-400 italic">{emptyText}</p>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {images.map((src, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setLightboxIdx(idx)}
              className="group relative aspect-video rounded-xl overflow-hidden border border-slate-200 bg-slate-100 cursor-pointer text-left"
            >
              <img
                src={src}
                alt={`Ảnh bệnh án ${idx + 1}`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
              />
              <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-slate-900/75 text-white font-mono text-[10px] font-bold">
                #{idx + 1}
              </span>
              <span className="absolute inset-0 bg-slate-900/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                <span className="p-2 rounded-full bg-white/95 text-slate-800 shadow">
                  <ZoomIn size={14} />
                </span>
              </span>
            </button>
          ))}
        </div>
      )}

      {lightboxIdx !== null && images[lightboxIdx] && (
        <div
          onClick={() => setLightboxIdx(null)}
          className="fixed inset-0 z-[1050] bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-4xl w-full flex flex-col items-center gap-3"
          >
            <div className="w-full flex items-center justify-between text-white text-xs px-1">
              <span className="font-bold">
                Ảnh bệnh án {lightboxIdx + 1} / {images.length}
              </span>
              <button
                type="button"
                onClick={() => setLightboxIdx(null)}
                className="p-2 rounded-full bg-white/15 hover:bg-white/25 text-white cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="relative w-full flex items-center justify-center">
              {images.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    setLightboxIdx((lightboxIdx - 1 + images.length) % images.length)
                  }
                  className="absolute left-2 p-2.5 rounded-full bg-white/20 hover:bg-white/35 text-white cursor-pointer"
                >
                  <ChevronLeft size={20} />
                </button>
              )}

              <img
                src={images[lightboxIdx]}
                alt={`Ảnh bệnh án ${lightboxIdx + 1}`}
                referrerPolicy="no-referrer"
                className="max-w-full max-h-[78vh] object-contain rounded-xl bg-white shadow-2xl"
              />

              {images.length > 1 && (
                <button
                  type="button"
                  onClick={() => setLightboxIdx((lightboxIdx + 1) % images.length)}
                  className="absolute right-2 p-2.5 rounded-full bg-white/20 hover:bg-white/35 text-white cursor-pointer"
                >
                  <ChevronRight size={20} />
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
