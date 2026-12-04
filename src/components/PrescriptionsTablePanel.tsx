/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  Pill,
  Search,
  RotateCcw,
  Calendar,
  Eye,
  Printer,
  X,
  Stethoscope,
  AlertCircle,
  User,
  FileText,
  Clock,
  Info,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Booking, Medicine, PrescriptionItem } from '../types';
import MedicalRecordImagesViewer from './MedicalRecordImagesViewer';

interface PrescriptionDetailModalProps {
  booking: Booking | null;
  medicinesCatalog: Medicine[];
  onClose: () => void;
  allowPrint?: boolean;
}

export function PrescriptionDetailModal({
  booking,
  medicinesCatalog,
  onClose,
  allowPrint = true,
}: PrescriptionDetailModalProps) {
  if (!booking) return null;

  const prescribedItems: PrescriptionItem[] = booking.examinationResult?.medicines || [];
  const prescriptionCode = booking.id.startsWith('DK-')
    ? `DT-${booking.id.slice(3)}`
    : `DT-${booking.id}`;

  const resolveCatalogMedicine = (item: PrescriptionItem): Medicine | undefined => {
    return medicinesCatalog.find(
      (m) =>
        m.id === item.medicineId ||
        m.name.trim().toLowerCase() === item.name.trim().toLowerCase()
    );
  };

  const totalUnits = prescribedItems.reduce((sum, item) => sum + (item.quantity || 0), 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-sm">
      <div className="bg-white border border-slate-200 w-full max-w-4xl rounded-3xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col text-left">
        {/* Modal Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-teal-700 to-emerald-700 text-white flex items-center justify-between gap-3 shrink-0 print:bg-white print:text-slate-900 print:border-b">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2.5 bg-white/15 rounded-xl shrink-0">
              <Pill size={20} className="text-white print:text-teal-700" />
            </div>
            <div className="min-w-0">
              <span className="text-[10px] font-extrabold uppercase tracking-widest text-teal-100 block">
                Bệnh viện Đa khoa Thủy Nguyên · Đơn Thuốc Điện Tử
              </span>
              <h4 className="text-base font-extrabold truncate">
                Chi Tiết Đơn Thuốc &amp; Hướng Dẫn Sử Dụng ({prescriptionCode})
              </h4>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng chi tiết đơn thuốc"
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer shrink-0 print:hidden"
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-5 sm:p-6 overflow-y-auto custom-scrollbar-panel space-y-5 text-xs">
          {/* Patient & Visit Info */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
              <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">
                <User size={13} className="text-teal-600" />
                <span>Thông Tin Bệnh Nhân</span>
              </div>
              <p className="text-sm font-extrabold text-slate-900">{booking.patientName}</p>
              <p className="text-slate-600 font-mono">
                Ngày sinh: <strong>{booking.dob || 'Chưa cập nhật'}</strong> · Giới tính:{' '}
                <strong>{booking.gender}</strong>
              </p>
              <p className="text-slate-600 font-mono">
                Số điện thoại: <strong>{booking.patientPhone}</strong>
              </p>
              {(booking.cccd || booking.insuranceCode) && (
                <p className="text-slate-500 font-mono text-[11px]">
                  {booking.cccd ? `CCCD/HC: ${booking.cccd}` : ''}
                  {booking.cccd && booking.insuranceCode ? ' · ' : ''}
                  {booking.insuranceCode ? `BHYT: ${booking.insuranceCode}` : ''}
                </p>
              )}
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
              <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">
                <Stethoscope size={13} className="text-teal-600" />
                <span>Thông Tin Kê Đơn</span>
              </div>
              <p>
                <strong>Mã đơn thuốc:</strong>{' '}
                <span className="font-mono font-bold text-teal-700">{prescriptionCode}</span>{' '}
                <span className="text-slate-400 font-mono">(Hồ sơ: {booking.id})</span>
              </p>
              <p>
                <strong>Ngày kê đơn:</strong>{' '}
                <span className="font-mono font-semibold text-slate-800">
                  {booking.appointmentTime} · {booking.appointmentDate}
                </span>
              </p>
              <p>
                <strong>Chuyên khoa:</strong>{' '}
                <span className="font-semibold text-slate-800">{booking.departmentName}</span>
              </p>
              <p>
                <strong>Bác sĩ kê đơn:</strong>{' '}
                <span className="font-bold text-teal-800">{booking.doctorName}</span>
              </p>
            </div>
          </div>

          {/* Clinical Diagnosis & Doctor Note */}
          {booking.examinationResult && (
            <div className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-200 space-y-2">
              <div className="flex items-center gap-1.5 text-emerald-800 font-extrabold uppercase tracking-wider text-[11px]">
                <FileText size={14} />
                <span>Chẩn Đoán &amp; Chỉ Dẫn Lâm Sàng</span>
              </div>
              {booking.examinationResult.symptoms && (
                <p className="text-slate-700">
                  <strong>Triệu chứng:</strong> {booking.examinationResult.symptoms}
                </p>
              )}
              <p className="text-slate-800">
                <strong>Chẩn đoán:</strong>{' '}
                <span className="font-extrabold text-emerald-800">
                  {booking.examinationResult.diagnosis}
                </span>
              </p>
              {booking.examinationResult.doctorNote && (
                <div className="p-3 bg-white border border-emerald-100 rounded-xl text-slate-700">
                  <strong className="text-teal-800 block text-[11px] mb-0.5">
                    Lời dặn của Bác sĩ điều trị:
                  </strong>
                  <p className="italic leading-relaxed">"{booking.examinationResult.doctorNote}"</p>
                </div>
              )}
            </div>
          )}

          {/* Dedicated Medicines & Usage Guide Table */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h5 className="text-xs font-extrabold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                <Pill size={15} className="text-teal-600" />
                <span>
                  Danh Sách Thuốc &amp; Hướng Dẫn Sử Dụng ({prescribedItems.length} loại · Tổng{' '}
                  {totalUnits} đơn vị)
                </span>
              </h5>
            </div>

            {prescribedItems.length === 0 ? (
              <div className="p-6 rounded-2xl border border-dashed border-slate-200 bg-slate-50 text-center text-slate-400 italic">
                Bác sĩ không kê toa thuốc tây trong lượt khám này.
              </div>
            ) : (
              <div className="border border-slate-200 rounded-2xl overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 text-[11px] font-bold uppercase border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-3 w-10 text-center">STT</th>
                      <th className="py-3 px-3">Tên Thuốc &amp; Phân Nhóm</th>
                      <th className="py-3 px-3 text-center whitespace-nowrap">Số Lượng</th>
                      <th className="py-3 px-3">Liều Dùng Bác Sĩ Kê</th>
                      <th className="py-3 px-3">Cách Sử Dụng &amp; Lưu Ý Dược Thư</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {prescribedItems.map((med, idx) => {
                      const catalogMed = resolveCatalogMedicine(med);
                      const unitLabel = catalogMed?.unit || 'Viên';
                      return (
                        <tr key={`${med.medicineId}-${idx}`} className="hover:bg-slate-50/70">
                          <td className="py-3 px-3 text-center font-mono font-bold text-slate-500 align-top">
                            {idx + 1}
                          </td>
                          <td className="py-3 px-3 align-top">
                            <strong className="text-slate-900 font-bold block text-[13px]">
                              {med.name}
                            </strong>
                            <div className="flex flex-wrap items-center gap-1.5 mt-1">
                              {med.medicineId && !med.medicineId.startsWith('custom-') && (
                                <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                                  Mã: {med.medicineId}
                                </span>
                              )}
                              {catalogMed?.type && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-teal-50 text-teal-700 font-semibold border border-teal-100">
                                  {catalogMed.type}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-3 text-center align-top whitespace-nowrap">
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-800 border border-indigo-200 font-mono font-extrabold">
                              {med.quantity} {unitLabel}
                            </span>
                          </td>
                          <td className="py-3 px-3 align-top">
                            <p className="font-semibold text-slate-800 leading-relaxed">
                              {med.dosage || 'Theo chỉ dẫn của bác sĩ'}
                            </p>
                          </td>
                          <td className="py-3 px-3 align-top space-y-1.5">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold text-[11px]">
                              <Clock size={11} />
                              <span>{med.instruction || 'Uống theo hướng dẫn'}</span>
                            </span>
                            {catalogMed?.usage && (
                              <p className="text-[11px] text-slate-600 bg-slate-50 p-2 rounded-lg border border-slate-100 leading-relaxed">
                                <span className="font-bold text-slate-700 inline-flex items-center gap-1 mr-1">
                                  <Info size={11} className="text-teal-600" />
                                  HDSD chuẩn:
                                </span>
                                {catalogMed.usage}
                              </p>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Safety Guidance */}
          <div className="p-3.5 rounded-2xl bg-sky-50 border border-sky-200 text-sky-900 flex items-start gap-2.5 text-[11px] leading-relaxed">
            <AlertCircle size={16} className="text-sky-600 shrink-0 mt-0.5" />
            <div>
              <strong className="block font-extrabold mb-0.5">
                Hướng dẫn sử dụng thuốc an toàn cho người bệnh:
              </strong>
              Uống đúng liều lượng, đúng thời điểm (trước ăn / sau ăn) ghi trên đơn. Không tự ý ngưng thuốc kháng sinh hoặc tăng giảm liều khi chưa hỏi ý kiến bác sĩ. Nếu có biểu hiện dị ứng (nổi mẩn, khó thở, chóng mặt), hãy ngừng thuốc và liên hệ ngay cơ sở y tế gần nhất.
            </div>
          </div>

          {booking.examinationResult?.images && booking.examinationResult.images.length > 0 && (
            <MedicalRecordImagesViewer images={booking.examinationResult.images} />
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap justify-between items-center gap-3 shrink-0 print:hidden">
          <span className="text-[11px] text-slate-500">
            Cần cấp lại bản cứng có dấu mộc? Vui lòng liên hệ Quầy Lễ tân Bệnh viện.
          </span>
          <div className="flex items-center gap-2">
            {allowPrint && prescribedItems.length > 0 && (
              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-2 rounded-xl border border-teal-200 bg-teal-50 hover:bg-teal-100 text-teal-800 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Printer size={14} />
                <span>In đơn thuốc</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs cursor-pointer"
            >
              Đóng
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface PrescriptionsTablePanelProps {
  title?: string;
  subtitle?: string;
  patientOnly?: boolean;
  bookingsOverride?: Booking[];
  restrictToDoctor?: {
    doctorIds: string[];
    doctorNames: string[];
  };
  allowPrint?: boolean;
}

export default function PrescriptionsTablePanel({
  title = 'Bảng Đơn Thuốc Điện Tử',
  subtitle = 'Danh sách đơn thuốc đã kê theo từng lượt khám, hỗ trợ tìm kiếm theo ngày, tên thuốc, chẩn đoán và xem chi tiết hướng dẫn sử dụng.',
  patientOnly = false,
  bookingsOverride,
  restrictToDoctor,
  allowPrint = true,
}: PrescriptionsTablePanelProps) {
  const { bookings, medicines, departments, doctors } = useApp();

  const [searchInput, setSearchInput] = useState('');
  const [dateFromInput, setDateFromInput] = useState('');
  const [dateToInput, setDateToInput] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [doctorFilter, setDoctorFilter] = useState('');
  const [onlyWithMeds, setOnlyWithMeds] = useState(true);

  const [appliedQuery, setAppliedQuery] = useState('');
  const [appliedDateFrom, setAppliedDateFrom] = useState('');
  const [appliedDateTo, setAppliedDateTo] = useState('');

  const [selectedPrescription, setSelectedPrescription] = useState<Booking | null>(null);

  const sourceBookings = bookingsOverride ?? bookings;

  const doctorIdSet = useMemo(
    () => new Set((restrictToDoctor?.doctorIds || []).map((v) => v.trim().toLowerCase()).filter(Boolean)),
    [restrictToDoctor]
  );
  const doctorNameSet = useMemo(
    () => new Set((restrictToDoctor?.doctorNames || []).map((v) => v.trim().toLowerCase()).filter(Boolean)),
    [restrictToDoctor]
  );

  const scopedCompletedBookings = useMemo(() => {
    return [...sourceBookings]
      .filter((b) => {
        if (b.status !== 'Completed') return false;
        if (restrictToDoctor) {
          const bDocId = (b.doctorId || '').trim().toLowerCase();
          const bDocName = (b.doctorName || '').trim().toLowerCase();
          if (bDocId) {
            if (!doctorIdSet.has(bDocId)) return false;
          } else if (!doctorNameSet.has(bDocName)) {
            return false;
          }
        }
        return true;
      })
      .sort((a, b) =>
        `${b.appointmentDate} ${b.appointmentTime}`.localeCompare(
          `${a.appointmentDate} ${a.appointmentTime}`
        )
      );
  }, [sourceBookings, restrictToDoctor, doctorIdSet, doctorNameSet]);

  const handleApplySearch = (e: React.FormEvent) => {
    e.preventDefault();
    setAppliedQuery(searchInput);
    setAppliedDateFrom(dateFromInput);
    setAppliedDateTo(dateToInput);
  };

  const handleResetFilters = () => {
    setSearchInput('');
    setDateFromInput('');
    setDateToInput('');
    setAppliedQuery('');
    setAppliedDateFrom('');
    setAppliedDateTo('');
    setDeptFilter('');
    setDoctorFilter('');
    setOnlyWithMeds(true);
  };

  const effectiveQuery = (searchInput || appliedQuery).trim().toLowerCase();
  const effectiveDateFrom = dateFromInput || appliedDateFrom;
  const effectiveDateTo = dateToInput || appliedDateTo;

  const filteredPrescriptions = useMemo(() => {
    return scopedCompletedBookings.filter((b) => {
      const meds = b.examinationResult?.medicines || [];
      if (onlyWithMeds && meds.length === 0) return false;
      if (deptFilter && b.departmentId !== deptFilter && b.departmentName !== deptFilter) {
        return false;
      }
      if (!restrictToDoctor && !patientOnly && doctorFilter) {
        if (b.doctorId !== doctorFilter && b.doctorName !== doctorFilter) return false;
      }
      if (effectiveDateFrom && b.appointmentDate < effectiveDateFrom) return false;
      if (effectiveDateTo && b.appointmentDate > effectiveDateTo) return false;

      if (!effectiveQuery) return true;
      const rxCode = b.id.startsWith('DK-') ? `dt-${b.id.slice(3)}` : `dt-${b.id}`;
      const medsText = meds
        .map((m) => `${m.name} ${m.dosage} ${m.instruction}`)
        .join(' ')
        .toLowerCase();

      return (
        rxCode.includes(effectiveQuery) ||
        b.id.toLowerCase().includes(effectiveQuery) ||
        b.patientName.toLowerCase().includes(effectiveQuery) ||
        b.patientPhone.toLowerCase().includes(effectiveQuery) ||
        (b.cccd || '').toLowerCase().includes(effectiveQuery) ||
        (b.insuranceCode || '').toLowerCase().includes(effectiveQuery) ||
        b.doctorName.toLowerCase().includes(effectiveQuery) ||
        b.departmentName.toLowerCase().includes(effectiveQuery) ||
        (b.examinationResult?.diagnosis || '').toLowerCase().includes(effectiveQuery) ||
        (b.examinationResult?.doctorNote || '').toLowerCase().includes(effectiveQuery) ||
        medsText.includes(effectiveQuery)
      );
    });
  }, [
    scopedCompletedBookings,
    onlyWithMeds,
    deptFilter,
    doctorFilter,
    restrictToDoctor,
    patientOnly,
    effectiveDateFrom,
    effectiveDateTo,
    effectiveQuery,
  ]);

  const stats = useMemo(() => {
    const withRx = filteredPrescriptions.filter(
      (b) => (b.examinationResult?.medicines?.length || 0) > 0
    );
    const totalMedicineLines = withRx.reduce(
      (sum, b) => sum + (b.examinationResult?.medicines?.length || 0),
      0
    );
    const totalUnits = withRx.reduce(
      (sum, b) =>
        sum +
        (b.examinationResult?.medicines || []).reduce((acc, m) => acc + (m.quantity || 0), 0),
      0
    );
    return {
      prescriptionsCount: withRx.length,
      totalRows: filteredPrescriptions.length,
      totalMedicineLines,
      totalUnits,
    };
  }, [filteredPrescriptions]);

  const hasActiveFilter = Boolean(
    searchInput ||
      dateFromInput ||
      dateToInput ||
      deptFilter ||
      doctorFilter ||
      !onlyWithMeds
  );

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5 md:p-6 shadow-sm space-y-5 text-left text-xs">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h3 className="font-extrabold text-base text-slate-900 flex items-center gap-2">
            <Pill size={18} className="text-teal-600 shrink-0" />
            <span>
              {title} (<span className="tabular-nums">{filteredPrescriptions.length}</span>)
            </span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {restrictToDoctor && (
            <span className="inline-flex items-center px-3 py-1.5 rounded-xl bg-teal-50 border border-teal-200 text-teal-800 text-xs font-bold">
              Phạm vi: Đơn thuốc của bệnh nhân tôi khám
            </span>
          )}
          <div className="inline-flex items-center p-1 bg-slate-100 rounded-xl border border-slate-200">
            <button
              type="button"
              onClick={() => setOnlyWithMeds(true)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                onlyWithMeds ? 'bg-white text-teal-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Có kê đơn thuốc
            </button>
            <button
              type="button"
              onClick={() => setOnlyWithMeds(false)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                !onlyWithMeds ? 'bg-white text-teal-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Tất cả lượt đã khám
            </button>
          </div>
        </div>
      </div>

      {/* Search & Date Filter Bar with explicit Search button */}
      <form
        onSubmit={handleApplySearch}
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 items-center"
      >
        <div className="relative sm:col-span-2 lg:col-span-4 min-w-0">
          <Search
            size={14}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="text"
            placeholder={
              patientOnly
                ? 'Tìm tên thuốc, mã đơn, chẩn đoán, bác sĩ...'
                : 'Tìm mã đơn, tên thuốc, bệnh nhân, SĐT, chẩn đoán...'
            }
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="w-full pl-8.5 pr-3.5 py-2.5 border border-slate-200 bg-slate-50 focus:bg-white rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
        </div>

        <select
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          className="lg:col-span-2 min-w-0 px-3 py-2.5 border border-slate-200 bg-white rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-teal-500 text-slate-700"
        >
          <option value="">Tất cả chuyên khoa</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>

        {!restrictToDoctor && !patientOnly && (
          <select
            value={doctorFilter}
            onChange={(e) => setDoctorFilter(e.target.value)}
            className="lg:col-span-2 min-w-0 px-3 py-2.5 border border-slate-200 bg-white rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-teal-500 text-slate-700"
          >
            <option value="">Tất cả bác sĩ</option>
            {doctors.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        )}

        <div
          className={`sm:col-span-2 ${
            !restrictToDoctor && !patientOnly ? 'lg:col-span-4' : 'lg:col-span-6'
          } min-w-0 flex flex-wrap sm:flex-nowrap items-center gap-1.5`}
        >
          <div className="relative flex-1 min-w-[120px]">
            <Calendar
              size={13}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
            />
            <input
              type="date"
              title="Từ ngày khám"
              value={dateFromInput}
              onChange={(e) => setDateFromInput(e.target.value)}
              className="w-full pl-8 pr-2 py-2.5 border border-slate-200 bg-white rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-teal-500 text-slate-700"
            />
          </div>
          <div className="relative flex-1 min-w-[120px]">
            <Calendar
              size={13}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
            />
            <input
              type="date"
              title="Đến ngày khám"
              value={dateToInput}
              onChange={(e) => setDateToInput(e.target.value)}
              className="w-full pl-8 pr-2 py-2.5 border border-slate-200 bg-white rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-teal-500 text-slate-700"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2.5 bg-teal-600 hover:bg-teal-700 text-white font-bold rounded-xl text-xs inline-flex items-center gap-1.5 cursor-pointer shrink-0 shadow-xs"
          >
            <Search size={13} />
            <span>Tìm kiếm</span>
          </button>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={handleResetFilters}
              title="Xóa toàn bộ bộ lọc"
              className="p-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 cursor-pointer shrink-0"
            >
              <RotateCcw size={13} />
            </button>
          )}
        </div>
      </form>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-3.5 bg-teal-50/70 border border-teal-200 rounded-xl">
          <span className="text-[11px] font-bold uppercase text-teal-700 block">
            Tổng đơn thuốc hiển thị
          </span>
          <strong className="text-lg font-extrabold text-teal-900 mt-0.5 block tabular-nums">
            {stats.prescriptionsCount} đơn thuốc
          </strong>
        </div>
        <div className="p-3.5 bg-emerald-50/70 border border-emerald-200 rounded-xl">
          <span className="text-[11px] font-bold uppercase text-emerald-700 block">
            Số lượt thuốc đã kê
          </span>
          <strong className="text-lg font-extrabold text-emerald-900 mt-0.5 block tabular-nums">
            {stats.totalMedicineLines} mục thuốc
          </strong>
        </div>
        <div className="p-3.5 bg-indigo-50/70 border border-indigo-200 rounded-xl">
          <span className="text-[11px] font-bold uppercase text-indigo-700 block">
            Tổng số đơn vị thuốc
          </span>
          <strong className="text-lg font-extrabold text-indigo-900 mt-0.5 block tabular-nums">
            {stats.totalUnits} đơn vị
          </strong>
        </div>
      </div>

      {/* Dedicated Prescriptions Table */}
      <div className="border border-slate-200 rounded-xl overflow-x-auto overflow-y-auto max-h-[560px] custom-scrollbar-panel">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-slate-600 text-[11px] font-bold uppercase border-b border-slate-200 sticky top-0 z-10 shadow-[0_1px_0_0_#e2e8f0]">
            <tr>
              <th className="py-3 px-3">Mã Đơn / Ngày Kê</th>
              <th className="py-3 px-3">Bệnh Nhân</th>
              <th className="py-3 px-3">Bác Sĩ &amp; Chuyên Khoa</th>
              <th className="py-3 px-3">Chẩn Đoán Lâm Sàng</th>
              <th className="py-3 px-3">Chi Tiết Thuốc &amp; Liều Dùng</th>
              <th className="py-3 px-3 text-right">Thao Tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {filteredPrescriptions.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-12 text-center text-slate-400 italic">
                  Không tìm thấy đơn thuốc nào phù hợp với ngày hoặc từ khóa tìm kiếm.
                </td>
              </tr>
            ) : (
              filteredPrescriptions.map((b) => {
                const meds = b.examinationResult?.medicines || [];
                const rxCode = b.id.startsWith('DK-') ? `DT-${b.id.slice(3)}` : `DT-${b.id}`;
                return (
                  <tr
                    key={b.id}
                    className="hover:bg-slate-50/70 transition-colors cursor-pointer"
                    onClick={() => setSelectedPrescription(b)}
                  >
                    <td className="py-3 px-3 align-top tabular-nums whitespace-nowrap">
                      <span className="font-mono font-extrabold text-teal-700 block">
                        {rxCode}
                      </span>
                      <span className="font-mono text-[10px] text-slate-400 block">
                        Hồ sơ: {b.id}
                      </span>
                      <span className="text-[11px] text-slate-600 block mt-0.5 font-medium">
                        {b.appointmentDate} · {b.appointmentTime}
                      </span>
                    </td>

                    <td className="py-3 px-3 align-top min-w-[160px]">
                      <strong className="text-slate-900 text-sm block">{b.patientName}</strong>
                      <span className="text-[11px] text-slate-500 block mt-0.5 tabular-nums">
                        {b.gender} · {b.dob || '—'} · {b.patientPhone}
                      </span>
                      {(b.insuranceCode || b.cccd) && (
                        <span className="text-[10px] font-mono text-slate-400 block mt-0.5">
                          {b.insuranceCode ? `BHYT: ${b.insuranceCode}` : ''}
                          {b.insuranceCode && b.cccd ? ' · ' : ''}
                          {b.cccd ? `CCCD: ${b.cccd}` : ''}
                        </span>
                      )}
                    </td>

                    <td className="py-3 px-3 align-top min-w-[155px]">
                      <strong className="text-teal-800 block">{b.doctorName}</strong>
                      <span className="text-[11px] text-slate-500 block mt-0.5">
                        {b.departmentName}
                      </span>
                    </td>

                    <td className="py-3 px-3 align-top min-w-[190px]">
                      <p className="font-bold text-slate-800 line-clamp-2 max-w-[240px]">
                        {b.examinationResult?.diagnosis || 'Chưa ghi nhận chẩn đoán'}
                      </p>
                      {b.examinationResult?.doctorNote && (
                        <p className="text-[11px] text-slate-500 italic mt-0.5 line-clamp-1 max-w-[240px]">
                          Dặn dò: {b.examinationResult.doctorNote}
                        </p>
                      )}
                    </td>

                    <td className="py-3 px-3 align-top min-w-[250px]">
                      {meds.length === 0 ? (
                        <span className="text-[11px] text-slate-400 italic">
                          Không kê đơn thuốc
                        </span>
                      ) : (
                        <div className="space-y-1.5">
                          {meds.slice(0, 3).map((m, idx) => (
                            <div
                              key={`${b.id}-med-${idx}`}
                              className="p-2 rounded-lg bg-slate-50 border border-slate-200/80 text-[11px]"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <strong className="text-slate-800 truncate">{m.name}</strong>
                                <span className="font-mono font-bold text-indigo-700 shrink-0">
                                  SL: {m.quantity}
                                </span>
                              </div>
                              <p className="text-[10px] text-slate-500 truncate mt-0.5">
                                {m.dosage} · <span className="text-teal-700 font-semibold">{m.instruction}</span>
                              </p>
                            </div>
                          ))}
                          {meds.length > 3 && (
                            <span className="inline-block text-[10px] font-bold text-teal-700 bg-teal-50 px-2 py-0.5 rounded">
                              +{meds.length - 3} loại thuốc khác trong đơn
                            </span>
                          )}
                        </div>
                      )}
                    </td>

                    <td
                      className="py-3 px-3 align-top text-right whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedPrescription(b)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 border border-teal-200 bg-teal-50 hover:bg-teal-100 text-teal-800 font-bold rounded-xl text-[11px] cursor-pointer"
                      >
                        <Eye size={13} />
                        <span>Chi tiết &amp; HDSD</span>
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Prescription Detail & Usage Guide Modal */}
      <PrescriptionDetailModal
        booking={selectedPrescription}
        medicinesCatalog={medicines}
        onClose={() => setSelectedPrescription(null)}
        allowPrint={allowPrint}
      />
    </div>
  );
}
