/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useState } from 'react';
import {
  ImagePlus,
  Link2,
  Trash2,
  ZoomIn,
  X,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Images,
} from 'lucide-react';
import {
  compressImageFiles,
  estimateDataUrlBytes,
  formatBytesCompact,
} from '../utils/imageUpload';

interface MedicalRecordImagesFieldProps {
  images: string[];
  onChange: (nextImages: string[]) => void;
  maxImages?: number;
  onNotify?: (msg: string, type?: 'success' | 'error' | 'info') => void;
  onRequestDelete?: (index: number, performDelete: () => void) => void;
}

export default function MedicalRecordImagesField({
  images,
  onChange,
  maxImages = 6,
  onNotify,
  onRequestDelete,
}: MedicalRecordImagesFieldProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [urlDraft, setUrlDraft] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  const reportError = (msg: string) => {
    setErrorMsg(msg);
    onNotify?.(msg, 'error');
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const selectedFiles: File[] = Array.from(files) as File[];
    e.target.value = '';

    setErrorMsg('');
    const remainingSlots = maxImages - images.length;
    if (remainingSlots <= 0) {
      reportError(`Mỗi bệnh án chỉ hỗ trợ tối đa ${maxImages} ảnh để đảm bảo tốc độ tải.`);
      return;
    }

    const filesToProcess = selectedFiles.slice(0, remainingSlots);
    if (selectedFiles.length > remainingSlots) {
      onNotify?.(
        `Chỉ thêm ${remainingSlots} ảnh đầu tiên (giới hạn tối đa ${maxImages} ảnh/bệnh án).`,
        'info'
      );
    }

    setIsProcessing(true);
    try {
      const { images: compressed, errors } = await compressImageFiles(filesToProcess, {
        maxDimension: 1200,
        quality: 0.78,
        maxBytes: 120 * 1024,
      });

      if (compressed.length > 0) {
        onChange([...images, ...compressed]);
        onNotify?.(`Đã thêm ${compressed.length} ảnh bệnh án từ thiết bị.`, 'success');
      }
      if (errors.length > 0) {
        reportError(errors[0]);
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const handleAddUrl = () => {
    setErrorMsg('');
    const trimmed = urlDraft.trim();
    if (!trimmed) return;
    if (images.length >= maxImages) {
      reportError(`Mỗi bệnh án chỉ hỗ trợ tối đa ${maxImages} ảnh.`);
      return;
    }
    if (!/^https?:\/\/|^data:image\//i.test(trimmed)) {
      reportError('Đường dẫn ảnh không hợp lệ (cần bắt đầu bằng https:// hoặc http://).');
      return;
    }
    onChange([...images, trimmed]);
    setUrlDraft('');
  };

  const handleDeleteImage = (idx: number) => {
    const performDelete = () => {
      onChange(images.filter((_, i) => i !== idx));
      if (lightboxIdx !== null && lightboxIdx >= images.length - 1) {
        setLightboxIdx(null);
      }
    };

    if (onRequestDelete) {
      onRequestDelete(idx, performDelete);
    } else {
      performDelete();
    }
  };

  return (
    <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-3 text-left text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="p-1.5 rounded-lg bg-teal-100 text-teal-700">
            <Images size={15} />
          </span>
          <div>
            <h4 className="font-extrabold text-slate-800">
              Ảnh bệnh án / Kết quả cận lâm sàng ({images.length}/{maxImages})
            </h4>
            <p className="text-[11px] text-slate-500">
              Đính kèm ảnh chụp X-Quang, siêu âm, phiếu xét nghiệm hoặc tổn thương lâm sàng từ thiết bị.
            </p>
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          onChange={handleFileChange}
          className="hidden"
        />
        <button
          type="button"
          disabled={isProcessing || images.length >= maxImages}
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white font-bold text-xs cursor-pointer transition-colors shadow-sm"
        >
          {isProcessing ? (
            <Loader2 size={14} className="animate-spin" />
          ) : (
            <ImagePlus size={14} />
          )}
          <span>{isProcessing ? 'Đang xử lý ảnh...' : 'Tải ảnh từ thiết bị'}</span>
        </button>
      </div>

      {/* Add via URL row */}
      <div className="flex gap-2">
        <div className="relative flex-1 min-w-0">
          <Link2
            size={13}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="text"
            placeholder="Hoặc dán đường dẫn URL ảnh bệnh án (https://...)"
            value={urlDraft}
            onChange={(e) => setUrlDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddUrl();
              }
            }}
            className="w-full pl-8 pr-3 py-2 border border-slate-200 rounded-xl bg-white text-xs font-mono focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
        </div>
        <button
          type="button"
          onClick={handleAddUrl}
          disabled={!urlDraft.trim() || images.length >= maxImages}
          className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-50 font-bold text-slate-700 cursor-pointer shrink-0"
        >
          + Thêm URL
        </button>
      </div>

      {errorMsg && (
        <p className="text-[11px] font-bold text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
          {errorMsg}
        </p>
      )}

      {/* Thumbnails grid */}
      {images.length === 0 ? (
        <div
          onClick={() => fileInputRef.current?.click()}
          className="border border-dashed border-slate-300 rounded-xl py-5 px-4 text-center bg-white/70 hover:bg-teal-50/40 hover:border-teal-400 cursor-pointer transition-colors"
        >
          <p className="text-[11px] font-semibold text-slate-500">
            Chưa có ảnh bệnh án nào. Nhấn <strong className="text-teal-700">&ldquo;Tải ảnh từ thiết bị&rdquo;</strong> để chọn ảnh từ điện thoại hoặc máy tính.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 pt-1">
          {images.map((imgSrc, idx) => {
            const isData = imgSrc.startsWith('data:image/');
            return (
              <div
                key={idx}
                className="group relative aspect-square rounded-xl overflow-hidden border border-slate-200 bg-white shadow-sm"
              >
                <img
                  src={imgSrc}
                  alt={`Ảnh bệnh án ${idx + 1}`}
                  referrerPolicy="no-referrer"
                  onClick={() => setLightboxIdx(idx)}
                  className="w-full h-full object-cover cursor-pointer"
                />
                <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-md bg-slate-900/75 text-white font-mono text-[10px] font-bold">
                  #{idx + 1}
                </span>
                {isData && (
                  <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded bg-slate-900/70 text-white text-[9px] font-medium">
                    {formatBytesCompact(estimateDataUrlBytes(imgSrc))}
                  </span>
                )}
                <div className="absolute top-1.5 right-1.5 flex gap-1">
                  <button
                    type="button"
                    onClick={() => setLightboxIdx(idx)}
                    className="p-1.5 rounded-lg bg-white/90 hover:bg-white text-slate-700 shadow-sm cursor-pointer"
                    title="Phóng to"
                  >
                    <ZoomIn size={12} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteImage(idx)}
                    className="p-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white shadow-sm cursor-pointer"
                    title="Xóa ảnh"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Lightbox Viewer */}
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
