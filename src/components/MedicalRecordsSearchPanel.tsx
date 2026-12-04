/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  Search,
  FileText,
  RotateCcw,
  Images,
  Printer,
  Edit3,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Booking } from '../types';
import MedicalRecordImagesViewer from './MedicalRecordImagesViewer';

interface MedicalRecordsSearchPanelProps {
  title?: string;
  subtitle?: string;
  currentDoctorId?: string;
  currentDoctorName?: string;
  restrictToDoctorOnly?: boolean;
  onPrintSlip?: (booking: Booking) => void;
  onEditRecord?: (booking: Booking) => void;
  onDeleteRecord?: (booking: Booking) => void;
}

export default function MedicalRecordsSearchPanel({
  title = 'Tìm Kiếm Hồ Sơ Khám Bệnh',
  subtitle = 'Tra cứu hồ sơ khám bệnh đã hoàn tất theo bệnh nhân, mã hồ sơ, chẩn đoán, triệu chứng, đơn thuốc, chuyên khoa hoặc bác sĩ.',
  currentDoctorId,
  currentDoctorName,
  restrictToDoctorOnly = false,
  onPrintSlip,
  onEditRecord,
  onDeleteRecord,
}: MedicalRecordsSearchPanelProps) {
  const { bookings, departments, doctors } = useApp();

  const [scope, setScope] = useState<'all' | 'mine'>(restrictToDoctorOnly ? 'mine' : 'all');
  const [searchQuery, setSearchQuery] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [doctorFilter, setDoctorFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [recordTypeFilter, setRecordTypeFilter] = useState<
    '' | 'with_prescription' | 'no_prescription' | 'with_images'
  >('');
  const [viewedRecord, setViewedRecord] = useState<Booking | null>(null);

  const completedRecords = useMemo(
    () =>
      bookings
        .filter((b) => b.status === 'Completed')
        .sort((a, b) =>
          `${b.appointmentDate} ${b.appointmentTime}`.localeCompare(
            `${a.appointmentDate} ${a.appointmentTime}`
          )
        ),
    [bookings]
  );

  const isMineRecord = (b: Booking) => {
    if (!currentDoctorId && !currentDoctorName) return false;
    if (b.doctorId) {
      return Boolean(currentDoctorId && b.doctorId === currentDoctorId);
    }
    if (
      currentDoctorName &&
      b.doctorName.trim().toLowerCase() === currentDoctorName.trim().toLowerCase()
    ) {
      return true;
    }
    return false;
  };

  const myRecordsCount = useMemo(
    () => completedRecords.filter(isMineRecord).length,
    [completedRecords, currentDoctorId, currentDoctorName]
  );

  const effectiveScope = restrictToDoctorOnly ? 'mine' : scope;

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return completedRecords.filter((b) => {
      if (effectiveScope === 'mine' && !isMineRecord(b)) return false;
      if (
        deptFilter &&
        b.departmentId !== deptFilter &&
        b.departmentName !== deptFilter
      ) {
        return false;
      }
      if (
        doctorFilter &&
        b.doctorId !== doctorFilter &&
        b.doctorName !== doctorFilter
      ) {
        return false;
      }
      if (dateFrom && b.appointmentDate < dateFrom) return false;
      if (dateTo && b.appointmentDate > dateTo) return false;

      const hasMeds = Boolean(
        b.examinationResult?.medicines && b.examinationResult.medicines.length > 0
      );
      const hasImages = Boolean(
        b.examinationResult?.images && b.examinationResult.images.length > 0
      );
      if (recordTypeFilter === 'with_prescription' && !hasMeds) return false;
      if (recordTypeFilter === 'no_prescription' && hasMeds) return false;
      if (recordTypeFilter === 'with_images' && !hasImages) return false;

      if (!q) return true;
      const medsText = (b.examinationResult?.medicines || [])
        .map((m) => m.name)
        .join(' ')
        .toLowerCase();

      return (
        b.id.toLowerCase().includes(q) ||
        b.patientName.toLowerCase().includes(q) ||
        b.patientPhone.toLowerCase().includes(q) ||
        (b.cccd || '').toLowerCase().includes(q) ||
        (b.insuranceCode || '').toLowerCase().includes(q) ||
        b.doctorName.toLowerCase().includes(q) ||
        b.departmentName.toLowerCase().includes(q) ||
        (b.examinationResult?.diagnosis || '').toLowerCase().includes(q) ||
        (b.examinationResult?.symptoms || '').toLowerCase().includes(q) ||
        (b.examinationResult?.doctorNote || '').toLowerCase().includes(q) ||
        medsText.includes(q)
      );
    });
  }, [
    completedRecords,
    effectiveScope,
    deptFilter,
    doctorFilter,
    dateFrom,
    dateTo,
    recordTypeFilter,
    searchQuery,
    currentDoctorId,
    currentDoctorName,
  ]);

  const hasActiveFilter = Boolean(
    searchQuery || deptFilter || doctorFilter || dateFrom || dateTo || recordTypeFilter
  );

  const stats = useMemo(() => {
    const withPrescription = filteredRecords.filter(
      (b) => b.examinationResult?.medicines && b.examinationResult.medicines.length > 0
    ).length;
    const withImages = filteredRecords.filter(
      (b) => b.examinationResult?.images && b.examinationResult.images.length > 0
    ).length;
    return {
      total: filteredRecords.length,
      withPrescription,
      noPrescription: filteredRecords.length - withPrescription,
      withImages,
    };
  }, [filteredRecords]);

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5 md:p-6 shadow-sm space-y-5 text-left text-xs">
      {/* Header + Scope Toggle */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <h3 className="font-extrabold text-base text-slate-900 flex items-center gap-2">
            <FileText size={18} className="text-teal-600 shrink-0" />
            <span>
              {title} (<span className="tabular-nums">{filteredRecords.length}</span>)
            </span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
        </div>

        {(currentDoctorId || currentDoctorName) && !restrictToDoctorOnly && (
          <div className="inline-flex items-center p-1 bg-slate-100 rounded-xl border border-slate-200 shrink-0">
            <button
              type="button"
              onClick={() => setScope('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                scope === 'all'
                  ? 'bg-white text-teal-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Toàn bệnh viện ({completedRecords.length})
            </button>
            <button
              type="button"
              onClick={() => setScope('mine')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                scope === 'mine'
                  ? 'bg-white text-teal-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Bệnh nhân tôi khám ({myRecordsCount})
            </button>
          </div>
        )}
        {(currentDoctorId || currentDoctorName) && restrictToDoctorOnly && (
          <span className="inline-flex items-center px-3 py-1.5 rounded-xl bg-teal-50 border border-teal-200 text-teal-800 text-xs font-bold shrink-0">
            Phạm vi: Bệnh nhân tôi đã khám ({myRecordsCount})
          </span>
        )}
      </div>

      {/* Multi-Criteria Search & Filter Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5">
        <div className="relative sm:col-span-2 lg:col-span-3 min-w-0">
          <Search
            size={14}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="text"
            placeholder="Tìm tên BN, SĐT, CCCD, BHYT, mã bệnh án, chẩn đoán, thuốc..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-8 pr-3.5 py-2 border border-slate-200 bg-slate-50 focus:bg-white rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
        </div>

        <select
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          className="lg:col-span-2 min-w-0 px-3 py-2 border border-slate-200 bg-white rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-teal-500 text-slate-700"
        >
          <option value="">Tất cả chuyên khoa</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>

        {!restrictToDoctorOnly && (
          <select
            value={doctorFilter}
            onChange={(e) => setDoctorFilter(e.target.value)}
            className="lg:col-span-2 min-w-0 px-3 py-2 border border-slate-200 bg-white rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-teal-500 text-slate-700"
          >
            <option value="">Tất cả bác sĩ</option>
            {doctors.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        )}

        <select
          value={recordTypeFilter}
          onChange={(e) => setRecordTypeFilter(e.target.value as any)}
          className="lg:col-span-2 min-w-0 px-3 py-2 border border-slate-200 bg-white rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-teal-500 text-slate-700"
        >
          <option value="">Tất cả loại hồ sơ</option>
          <option value="with_prescription">Có kê đơn thuốc</option>
          <option value="no_prescription">Khám không kê đơn</option>
          <option value="with_images">Có ảnh bệnh án</option>
        </select>

        <div className="sm:col-span-2 lg:col-span-3 min-w-0 flex flex-wrap sm:flex-nowrap items-center gap-1.5">
          <input
            type="date"
            title="Từ ngày"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="min-w-0 flex-1 px-2.5 py-2 border border-slate-200 bg-white rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-teal-500 text-slate-700"
          />
          <input
            type="date"
            title="Đến ngày"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="min-w-0 flex-1 px-2.5 py-2 border border-slate-200 bg-white rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-teal-500 text-slate-700"
          />
          {hasActiveFilter && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setDeptFilter('');
                setDoctorFilter('');
                setDateFrom('');
                setDateTo('');
                setRecordTypeFilter('');
              }}
              title="Xóa toàn bộ bộ lọc"
              className="p-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 cursor-pointer shrink-0"
            >
              <RotateCcw size={13} />
            </button>
          )}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-3.5 bg-teal-50/70 border border-teal-200 rounded-xl">
          <span className="text-[11px] font-bold uppercase text-teal-700 block">
            Hồ sơ phù hợp
          </span>
          <strong className="text-lg font-extrabold text-teal-900 mt-0.5 block tabular-nums">
            {stats.total} hồ sơ
          </strong>
        </div>
        <div className="p-3.5 bg-emerald-50/70 border border-emerald-200 rounded-xl">
          <span className="text-[11px] font-bold uppercase text-emerald-700 block">
            Có kê đơn thuốc
          </span>
          <strong className="text-lg font-extrabold text-emerald-900 mt-0.5 block tabular-nums">
            {stats.withPrescription} hồ sơ
          </strong>
        </div>
        <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl">
          <span className="text-[11px] font-bold uppercase text-slate-600 block">
            Khám không kê đơn
          </span>
          <strong className="text-lg font-extrabold text-slate-900 mt-0.5 block tabular-nums">
            {stats.noPrescription} hồ sơ
          </strong>
        </div>
        <div className="p-3.5 bg-indigo-50/70 border border-indigo-200 rounded-xl">
          <span className="text-[11px] font-bold uppercase text-indigo-700 block">
            Có đính kèm ảnh
          </span>
          <strong className="text-lg font-extrabold text-indigo-900 mt-0.5 block tabular-nums">
            {stats.withImages} hồ sơ
          </strong>
        </div>
      </div>

      {/* Records Table */}
      <div className="border border-slate-200 rounded-xl overflow-x-auto overflow-y-auto max-h-[540px] custom-scrollbar-panel">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-slate-600 text-[11px] font-bold uppercase border-b border-slate-200 sticky top-0 z-10 shadow-[0_1px_0_0_#e2e8f0]">
            <tr>
              <th className="py-3 px-3">Mã bệnh án / Ngày khám</th>
              <th className="py-3 px-3">Bệnh nhân</th>
              <th className="py-3 px-3">Khoa / Bác sĩ</th>
              <th className="py-3 px-3">Chẩn đoán lâm sàng</th>
              <th className="py-3 px-3">Đơn thuốc &amp; Ảnh</th>
              <th className="py-3 px-3 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {filteredRecords.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-12 text-center text-slate-400 italic">
                  Không tìm thấy hồ sơ khám bệnh phù hợp với tiêu chí lọc.
                </td>
              </tr>
            ) : (
              filteredRecords.map((b) => (
                <tr key={b.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3 px-3 align-top tabular-nums">
                    <span className="font-mono font-bold text-teal-700 block">{b.id}</span>
                    <span className="text-[11px] text-slate-500 block mt-0.5">
                      {b.appointmentTime} · {b.appointmentDate}
                    </span>
                  </td>

                  <td className="py-3 px-3 align-top">
                    <strong className="text-slate-900 text-sm block">{b.patientName}</strong>
                    <span className="text-[11px] text-slate-500 block mt-0.5 tabular-nums">
                      {b.gender} · {b.dob} · {b.patientPhone}
                    </span>
                    {(b.cccd || b.insuranceCode) && (
                      <span className="text-[10px] font-mono text-slate-400 block mt-0.5 tabular-nums">
                        {b.cccd ? `CCCD: ${b.cccd}` : ''}
                        {b.cccd && b.insuranceCode ? ' · ' : ''}
                        {b.insuranceCode ? `BHYT: ${b.insuranceCode}` : ''}
                      </span>
                    )}
                  </td>

                  <td className="py-3 px-3 align-top">
                    <span className="font-bold text-slate-800 block">{b.departmentName}</span>
                    <span className="text-[11px] text-teal-700 block mt-0.5">
                      {b.doctorName}
                    </span>
                  </td>

                  <td className="py-3 px-3 align-top">
                    <p className="font-bold text-teal-800 line-clamp-2 max-w-[260px]">
                      {b.examinationResult?.diagnosis || 'Chưa ghi nhận chẩn đoán'}
                    </p>
                    {b.examinationResult?.symptoms && (
                      <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-1 max-w-[260px]">
                        Triệu chứng: {b.examinationResult.symptoms}
                      </p>
                    )}
                  </td>

                  <td className="py-3 px-3 align-top">
                    {b.examinationResult?.medicines && b.examinationResult.medicines.length > 0 ? (
                      <span className="text-[11px] text-slate-700 font-semibold block">
                        {b.examinationResult.medicines.length} loại thuốc (
                        {b.examinationResult.medicines
                          .slice(0, 2)
                          .map((m) => m.name)
                          .join(', ')}
                        {b.examinationResult.medicines.length > 2 ? ', ...' : ''})
                      </span>
                    ) : (
                      <span className="text-[11px] text-slate-400 italic block">
                        Không kê đơn
                      </span>
                    )}
                    {b.examinationResult?.images && b.examinationResult.images.length > 0 && (
                      <span className="inline-flex items-center gap-1 mt-1 text-[11px] text-teal-700 font-bold tabular-nums">
                        <Images size={11} />
                        <span>{b.examinationResult.images.length} ảnh bệnh án</span>
                      </span>
                    )}
                  </td>

                  <td className="py-3 px-3 align-top text-right">
                    <div className="inline-flex items-center justify-end gap-1.5 flex-wrap">
                      <button
                        type="button"
                        onClick={() => setViewedRecord(b)}
                        className="px-2.5 py-1.5 border border-teal-200 bg-teal-50 hover:bg-teal-100 text-teal-800 font-bold rounded-lg text-[11px] cursor-pointer whitespace-nowrap"
                      >
                        Xem bệnh án
                      </button>

                      {onPrintSlip && (
                        <button
                          type="button"
                          onClick={() => onPrintSlip(b)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-bold rounded-lg text-[11px] cursor-pointer whitespace-nowrap"
                          title="In phiếu khám"
                        >
                          <Printer size={12} />
                          <span>In</span>
                        </button>
                      )}

                      {onEditRecord && (
                        <button
                          type="button"
                          onClick={() => onEditRecord(b)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-800 font-bold rounded-lg text-[11px] cursor-pointer whitespace-nowrap"
                        >
                          <Edit3 size={12} />
                          <span>Sửa</span>
                        </button>
                      )}

                      {onDeleteRecord && (
                        <button
                          type="button"
                          onClick={() => onDeleteRecord(b)}
                          className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg border border-rose-200 cursor-pointer"
                          title="Xóa hồ sơ bệnh án"
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* VIEW COMPLETED MEDICAL RECORD MODAL */}
      {viewedRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white border border-slate-200 w-full max-w-4xl rounded-2xl overflow-hidden p-6 text-left space-y-4 max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="flex justify-between items-center border-b border-slate-200 pb-3">
              <h4 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
                <FileText size={16} className="text-teal-600" />
                <span>Chi tiết hồ sơ bệnh án ({viewedRecord.id})</span>
              </h4>
              <button
                type="button"
                onClick={() => setViewedRecord(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
                <h5 className="font-bold text-slate-500 uppercase tracking-wider text-[10px]">
                  Hành chính &amp; Bệnh nhân
                </h5>
                <p>
                  <strong>Bệnh nhân:</strong>{' '}
                  <span className="text-sm font-extrabold text-teal-700">
                    {viewedRecord.patientName}
                  </span>
                </p>
                <p className="tabular-nums">
                  <strong>Ngày sinh:</strong> {viewedRecord.dob} · <strong>Giới tính:</strong>{' '}
                  {viewedRecord.gender}
                </p>
                <p className="tabular-nums">
                  <strong>Điện thoại:</strong> {viewedRecord.patientPhone}
                </p>
                <p className="tabular-nums">
                  <strong>Số CCCD:</strong> {viewedRecord.cccd || 'Không ghi nhận'}
                </p>
                <p className="tabular-nums">
                  <strong>Mã BHYT:</strong> {viewedRecord.insuranceCode || 'Không có BHYT'}
                </p>
              </div>

              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
                <h5 className="font-bold text-slate-500 uppercase tracking-wider text-[10px]">
                  Lịch trình &amp; Viện phí
                </h5>
                <p>
                  <strong>Mã bệnh án:</strong>{' '}
                  <span className="font-mono font-bold text-teal-700">{viewedRecord.id}</span>
                </p>
                <p>
                  <strong>Khoa điều trị:</strong> {viewedRecord.departmentName}
                </p>
                <p>
                  <strong>Bác sĩ thăm khám:</strong> {viewedRecord.doctorName}
                </p>
                <p className="tabular-nums">
                  <strong>Thời gian khám:</strong> {viewedRecord.appointmentTime} ·{' '}
                  {viewedRecord.appointmentDate}
                </p>
                <p className="tabular-nums">
                  <strong>Viện phí:</strong>{' '}
                  {(viewedRecord.paymentAmount || 120000).toLocaleString('vi-VN')}đ (
                  {viewedRecord.paymentStatus === 'Paid' ? 'Đã thu tiền' : 'Chưa thu'})
                </p>
              </div>
            </div>

            {viewedRecord.examinationResult && (
              <div className="space-y-3.5 pt-1 text-xs">
                <div className="p-4 border border-teal-100 bg-teal-50/30 rounded-xl space-y-2">
                  <h5 className="font-extrabold text-teal-800 uppercase tracking-wider text-[10px]">
                    Kết quả chẩn đoán lâm sàng
                  </h5>
                  <p className="leading-relaxed">
                    <strong>Triệu chứng:</strong> {viewedRecord.examinationResult.symptoms}
                  </p>
                  <p className="leading-relaxed">
                    <strong className="text-teal-700">Chẩn đoán chính:</strong>{' '}
                    {viewedRecord.examinationResult.diagnosis}
                  </p>
                  {viewedRecord.examinationResult.doctorNote && (
                    <p className="border-t border-teal-100 pt-2 text-[11px] text-slate-600 italic">
                      <strong>Lời dặn của Bác sĩ:</strong> &ldquo;
                      {viewedRecord.examinationResult.doctorNote}&rdquo;
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <h5 className="font-extrabold text-slate-700 uppercase tracking-wider text-[10px]">
                    Đơn thuốc điện tử đã kê
                  </h5>
                  {!viewedRecord.examinationResult.medicines ||
                  viewedRecord.examinationResult.medicines.length === 0 ? (
                    <p className="text-[11px] text-slate-400 italic">
                      Bác sĩ không kê đơn thuốc cho đợt khám này.
                    </p>
                  ) : (
                    <div className="border border-slate-200 rounded-xl overflow-y-auto max-h-[240px] custom-scrollbar-panel">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 text-slate-600 text-[10px] font-bold uppercase border-b border-slate-200 sticky top-0 z-10 shadow-[0_1px_0_0_#e2e8f0]">
                          <tr>
                            <th className="p-2.5">Tên thuốc</th>
                            <th className="p-2.5">SL</th>
                            <th className="p-2.5">Liều lượng &amp; Cách dùng</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 bg-white">
                          {viewedRecord.examinationResult.medicines.map((med, idx) => (
                            <tr key={idx}>
                              <td className="p-2.5 font-bold text-slate-800">{med.name}</td>
                              <td className="p-2.5 font-mono font-bold text-teal-700 tabular-nums">
                                {med.quantity}
                              </td>
                              <td className="p-2.5">
                                <span className="block">{med.dosage}</span>
                                <span className="text-[10px] text-slate-500">
                                  {med.instruction}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                <MedicalRecordImagesViewer
                  images={viewedRecord.examinationResult.images || []}
                />
              </div>
            )}

            <div className="pt-4 border-t border-slate-100 flex justify-end gap-2">
              {onPrintSlip && (
                <button
                  type="button"
                  onClick={() => {
                    const target = viewedRecord;
                    setViewedRecord(null);
                    onPrintSlip(target);
                  }}
                  className="px-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Printer size={13} />
                  <span>In phiếu khám</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setViewedRecord(null)}
                className="px-5 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                Đóng hồ sơ
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
