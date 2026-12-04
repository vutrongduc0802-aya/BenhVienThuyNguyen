/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, QrCode, ShieldCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PaymentBankConfig } from '../types';
import { buildVietQrPayload, sanitizeVietQrMemo } from '../utils/vietqr';

interface VietQrPaymentCardProps {
  amount: number;
  memo?: string;
  patientName?: string;
  bookingId?: string;
  configOverride?: PaymentBankConfig;
  accentLabel?: string;
  compact?: boolean;
}

export default function VietQrPaymentCard({
  amount,
  memo,
  patientName,
  bookingId,
  configOverride,
  accentLabel,
  compact = false,
}: VietQrPaymentCardProps) {
  const { paymentBankConfig, paymentQrCode } = useApp();
  const cfg = configOverride || paymentBankConfig;
  const roundedAmount = Math.max(0, Math.round(Number(amount) || 0));

  const resolvedMemo = useMemo(() => {
    if (memo && memo.trim()) return sanitizeVietQrMemo(memo);
    const parts = ['VP', bookingId || '', patientName || ''].filter(Boolean).join(' ');
    return sanitizeVietQrMemo(parts || 'THANH TOAN VIEN PHI');
  }, [memo, bookingId, patientName]);

  const payload = useMemo(() => {
    if (cfg.mode === 'image') return '';
    return buildVietQrPayload({
      bankBin: cfg.bankBin,
      accountNumber: cfg.accountNumber,
      amount: roundedAmount,
      memo: resolvedMemo,
    });
  }, [cfg.mode, cfg.bankBin, cfg.accountNumber, roundedAmount, resolvedMemo]);

  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copiedField, setCopiedField] = useState<'account' | 'memo' | 'amount' | null>(null);

  useEffect(() => {
    let active = true;
    if (cfg.mode === 'image' || !payload) {
      setQrDataUrl('');
      return;
    }
    QRCode.toDataURL(payload, {
      width: compact ? 240 : 300,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch((err) => {
        console.error('Failed to render VietQR code', err);
        if (active) setQrDataUrl('');
      });

    return () => {
      active = false;
    };
  }, [payload, cfg.mode, compact]);

  const handleCopy = async (text: string, field: 'account' | 'memo' | 'amount') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 1500);
    } catch {
      // Clipboard blocked in restricted context
    }
  };

  const staticFallbackUrl = cfg.customImageUrl?.trim() || paymentQrCode;

  return (
    <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3 text-left">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-teal-600 text-white text-[10px] font-extrabold tracking-wide uppercase">
            <QrCode size={11} />
            <span>{cfg.mode === 'image' ? 'QR Thanh Toán' : 'VietQR · NAPAS 24/7'}</span>
          </span>
          {accentLabel && (
            <span className="text-[10px] font-bold text-slate-600 bg-white border border-slate-200 px-2 py-0.5 rounded-md">
              {accentLabel}
            </span>
          )}
        </div>
        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700">
          <ShieldCheck size={12} />
          <span>{cfg.mode === 'image' ? 'Quét tại quầy' : 'Tự động điền số tiền'}</span>
        </span>
      </div>

      {/* Prominent exact payment amount */}
      <div className="bg-white border border-teal-200 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2">
        <div>
          <span className="text-[10px] font-bold uppercase text-slate-400 block">
            Số tiền cần thanh toán
          </span>
          <strong className="text-lg font-extrabold font-mono text-teal-700">
            {roundedAmount.toLocaleString('vi-VN')} đ
          </strong>
        </div>
        <button
          type="button"
          onClick={() => handleCopy(String(roundedAmount), 'amount')}
          className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
        >
          {copiedField === 'amount' ? <Check size={11} className="text-emerald-600" /> : <Copy size={11} />}
          <span>{copiedField === 'amount' ? 'Đã chép' : 'Chép tiền'}</span>
        </button>
      </div>

      {/* Scannable QR image */}
      <div className="flex flex-col items-center justify-center bg-white border border-slate-200 rounded-2xl p-3.5 shadow-xs">
        {cfg.mode === 'image' && staticFallbackUrl ? (
          <img
            src={staticFallbackUrl}
            alt="Mã QR thanh toán viện phí"
            referrerPolicy="no-referrer"
            className={`${compact ? 'w-36 h-36' : 'w-44 h-44'} object-contain rounded-xl`}
          />
        ) : qrDataUrl ? (
          <img
            src={qrDataUrl}
            alt={`VietQR thanh toán ${roundedAmount.toLocaleString('vi-VN')} đ`}
            className={`${compact ? 'w-36 h-36' : 'w-44 h-44'} object-contain rounded-lg`}
          />
        ) : (
          <div
            className={`${compact ? 'w-36 h-36' : 'w-44 h-44'} flex items-center justify-center bg-slate-50 rounded-xl text-slate-400`}
          >
            <QrCode size={48} />
          </div>
        )}
        <p className="text-[10px] text-slate-500 text-center mt-2 leading-relaxed">
          {cfg.mode === 'image'
            ? 'Mở app ngân hàng / ví điện tử để quét mã và nhập số tiền bên trên.'
            : 'Mở app Ngân hàng, MoMo hoặc ZaloPay quét mã — số tiền & nội dung được điền tự động.'}
        </p>
      </div>

      {/* Bank details & Transfer memo */}
      {cfg.mode !== 'image' && (
        <div className="bg-white border border-slate-200 rounded-xl p-3 space-y-1.5 text-[11px]">
          <div className="flex justify-between items-center gap-2">
            <span className="text-slate-500">Ngân hàng:</span>
            <strong className="text-slate-800 font-bold text-right">{cfg.bankShortName}</strong>
          </div>
          <div className="flex justify-between items-center gap-2">
            <span className="text-slate-500">Chủ tài khoản:</span>
            <strong className="text-slate-800 font-bold text-right">{cfg.accountName}</strong>
          </div>
          <div className="flex justify-between items-center gap-2">
            <span className="text-slate-500">Số tài khoản:</span>
            <button
              type="button"
              onClick={() => handleCopy(cfg.accountNumber, 'account')}
              className="inline-flex items-center gap-1 font-mono font-bold text-slate-900 hover:text-teal-700 cursor-pointer"
              title="Bấm để sao chép số tài khoản"
            >
              <span>{cfg.accountNumber}</span>
              {copiedField === 'account' ? (
                <Check size={11} className="text-emerald-600" />
              ) : (
                <Copy size={11} className="text-slate-400" />
              )}
            </button>
          </div>
          <div className="flex justify-between items-center gap-2 pt-1 border-t border-slate-100">
            <span className="text-slate-500 shrink-0">Nội dung CK:</span>
            <button
              type="button"
              onClick={() => handleCopy(resolvedMemo, 'memo')}
              className="inline-flex items-center gap-1 font-mono font-bold text-teal-700 hover:text-teal-800 cursor-pointer text-right truncate"
              title="Bấm để sao chép nội dung chuyển khoản"
            >
              <span className="truncate">{resolvedMemo}</span>
              {copiedField === 'memo' ? (
                <Check size={11} className="text-emerald-600 shrink-0" />
              ) : (
                <Copy size={11} className="text-teal-500 shrink-0" />
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
