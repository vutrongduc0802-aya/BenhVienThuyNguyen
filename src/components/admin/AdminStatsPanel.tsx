/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  TrendingUp,
  Download,
  Printer,
  Search,
  Award,
  CalendarClock,
  CreditCard,
  Building2,
  AlertTriangle,
  Star,
  ArrowUpDown,
  Eye,
  X,
  ClipboardList,
  Pill,
  Users,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';

interface AdminStatsPanelProps {
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

type SortKey = 'totalBookings' | 'completedCount' | 'revenue' | 'completionRate' | 'rating';
type TableModalId = 'doctors' | 'departments' | 'status' | 'payment' | 'shifts' | 'medicines' | null;

type RowDetailState =
  | { kind: 'doctor'; doctorId: string }
  | { kind: 'department'; departmentId: string }
  | { kind: 'status'; statusKey: string; label: string }
  | { kind: 'payment'; paymentKey: string; label: string }
  | { kind: 'shift'; shiftType: string }
  | { kind: 'medicine'; medicineId: string }
  | null;

const BOOKING_STATUS_LABELS: Record<string, string> = {
  Pending: 'Chờ xác nhận',
  Confirmed: 'Đã xác nhận',
  'Checked-In': 'Đã Check-in',
  Completed: 'Hoàn thành',
  Cancelled: 'Đã hủy / Vắng',
};

export default function AdminStatsPanel({ onNotify }: AdminStatsPanelProps) {
  const { bookings, doctors, departments, schedules, medicines } = useApp();

  const [deptFilter, setDeptFilter] = useState<string>('all');
  const [doctorSearch, setDoctorSearch] = useState<string>('');
  const [sortKey, setSortKey] = useState<SortKey>('completedCount');
  const [statsSection, setStatsSection] = useState<
    'all' | 'charts' | 'doctors' | 'departments' | 'bookings_payments' | 'shifts_pharmacy'
  >('all');

  // Table modal (full view) & per-row drill-down modal
  const [activeTableModal, setActiveTableModal] = useState<TableModalId>(null);
  const [rowDetail, setRowDetail] = useState<RowDetailState>(null);

  // Per-table collapse state for ultra-compact overview
  const [collapsedTables, setCollapsedTables] = useState<Record<string, boolean>>({});
  const toggleCollapse = (key: string) => {
    setCollapsedTables((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const filteredBookings = useMemo(() => {
    if (deptFilter === 'all') return bookings;
    return bookings.filter((b) => b.departmentId === deptFilter);
  }, [bookings, deptFilter]);

  const filteredDoctors = useMemo(() => {
    if (deptFilter === 'all') return doctors;
    return doctors.filter((d) => d.specialtyId === deptFilter);
  }, [doctors, deptFilter]);

  const filteredSchedules = useMemo(() => {
    if (deptFilter === 'all') return schedules;
    return schedules.filter((s) => {
      if (s.departmentId) return s.departmentId === deptFilter;
      const doc = doctors.find((d) => d.id === s.doctorId);
      return doc?.specialtyId === deptFilter;
    });
  }, [schedules, doctors, deptFilter]);

  // Core KPIs
  const totalRevenue = useMemo(
    () =>
      filteredBookings
        .filter((b) => b.paymentStatus === 'Paid')
        .reduce((sum, b) => sum + (b.paymentAmount || 120000), 0),
    [filteredBookings]
  );

  const pendingRevenue = useMemo(
    () =>
      filteredBookings
        .filter((b) => b.paymentStatus !== 'Paid' && b.status !== 'Cancelled')
        .reduce((sum, b) => sum + (b.paymentAmount || 120000), 0),
    [filteredBookings]
  );

  const totalCompletedBookings = filteredBookings.filter((b) => b.status === 'Completed').length;
  const noShowBookings = filteredBookings.filter((b) => b.status === 'Cancelled').length;
  const readyDoctorsCount = filteredDoctors.filter(
    (d) => !d.workStatus || d.workStatus === 'Đang làm việc' || d.workStatus === 'Đang trống lịch'
  ).length;
  const openShiftsCount = filteredSchedules.filter(
    (s) => (s.status || 'Đang mở') === 'Đang mở' && s.currentPatients < s.maxPatients
  ).length;
  const lowStockMeds = medicines.filter((m) => m.stock < 120 || m.status !== 'Còn hàng');

  // Weekly distribution (derived from bookings + baseline clinical pattern)
  const weeklyDistribution = useMemo(() => {
    const baseCounts = [12, 18, 15, 24, 21, 8, 2];
    const dayLabels = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ Nhật'];
    const realCounts = [0, 0, 0, 0, 0, 0, 0];

    filteredBookings.forEach((b) => {
      if (!b.appointmentDate) return;
      const dt = new Date(b.appointmentDate);
      if (Number.isNaN(dt.getTime())) return;
      const jsDay = dt.getDay();
      const idx = jsDay === 0 ? 6 : jsDay - 1;
      realCounts[idx] += 1;
    });

    return dayLabels.map((day, idx) => ({
      day,
      count: baseCounts[idx] + realCounts[idx],
      realCount: realCounts[idx],
    }));
  }, [filteredBookings]);
  const maxAppointments = Math.max(...weeklyDistribution.map((d) => d.count), 1);

  // Doctor Productivity Table Data
  const doctorProductivityRows = useMemo(() => {
    const rows = filteredDoctors
      .filter((doc) => {
        if (!doctorSearch.trim()) return true;
        const q = doctorSearch.toLowerCase();
        return (
          doc.name.toLowerCase().includes(q) ||
          (doc.doctorCode || doc.id).toLowerCase().includes(q) ||
          doc.specialtyName.toLowerCase().includes(q)
        );
      })
      .map((doc) => {
        const docBookings = bookings.filter((b) => b.doctorId === doc.id);
        const completedCount = docBookings.filter((b) => b.status === 'Completed').length;
        const activeCount = docBookings.filter(
          (b) => b.status === 'Pending' || b.status === 'Confirmed' || b.status === 'Checked-In'
        ).length;
        const cancelledCount = docBookings.filter((b) => b.status === 'Cancelled').length;
        const totalBookings = docBookings.length;
        const completionRate =
          totalBookings > 0 ? Math.round((completedCount / totalBookings) * 100) : 0;

        const revenue = docBookings
          .filter((b) => b.paymentStatus === 'Paid')
          .reduce((sum, b) => sum + (b.paymentAmount || 120000), 0);

        const docSchedules = schedules.filter((s) => s.doctorId === doc.id);
        const openSchedules = docSchedules.filter(
          (s) => (s.status || 'Đang mở') === 'Đang mở' && s.currentPatients < s.maxPatients
        ).length;
        const totalPatientsInShifts = docSchedules.reduce((sum, s) => sum + s.currentPatients, 0);

        return {
          id: doc.id,
          doctorCode: doc.doctorCode || doc.id.toUpperCase(),
          name: doc.name,
          title: doc.title,
          specialtyName: doc.specialtyName,
          room: doc.room || 'Phòng khám',
          workStatus: doc.workStatus || 'Đang làm việc',
          totalShifts: docSchedules.length,
          openShifts: openSchedules,
          totalPatientsInShifts,
          totalBookings,
          completedCount,
          activeCount,
          cancelledCount,
          completionRate,
          revenue,
          rating: doc.rating || 4.8,
        };
      });

    rows.sort((a, b) => {
      if (sortKey === 'rating') return b.rating - a.rating;
      if (sortKey === 'revenue') return b.revenue - a.revenue;
      if (sortKey === 'completionRate') return b.completionRate - a.completionRate;
      if (sortKey === 'totalBookings') return b.totalBookings - a.totalBookings;
      return b.completedCount - a.completedCount || b.revenue - a.revenue || b.rating - a.rating;
    });

    return rows;
  }, [filteredDoctors, doctorSearch, bookings, schedules, sortKey]);

  // Department Breakdown Table Data
  const departmentBreakdown = useMemo(() => {
    const targetDepts =
      deptFilter === 'all' ? departments : departments.filter((d) => d.id === deptFilter);

    return targetDepts.map((dept) => {
      const deptDoctors = doctors.filter((d) => d.specialtyId === dept.id);
      const deptBookings = bookings.filter((b) => b.departmentId === dept.id);
      const completed = deptBookings.filter((b) => b.status === 'Completed').length;
      const inProgress = deptBookings.filter(
        (b) => b.status === 'Pending' || b.status === 'Confirmed' || b.status === 'Checked-In'
      ).length;
      const cancelled = deptBookings.filter((b) => b.status === 'Cancelled').length;
      const paidCount = deptBookings.filter((b) => b.paymentStatus === 'Paid').length;
      const unpaidCount = deptBookings.filter(
        (b) => b.paymentStatus !== 'Paid' && b.status !== 'Cancelled'
      ).length;
      const revenue = deptBookings
        .filter((b) => b.paymentStatus === 'Paid')
        .reduce((sum, b) => sum + (b.paymentAmount || 120000), 0);
      const deptSchedules = schedules.filter(
        (s) => s.departmentId === dept.id || deptDoctors.some((doc) => doc.id === s.doctorId)
      );
      const rate = deptBookings.length > 0 ? Math.round((completed / deptBookings.length) * 100) : 0;

      return {
        id: dept.id,
        name: dept.name,
        doctorCount: deptDoctors.length,
        shiftCount: deptSchedules.length,
        totalBookings: deptBookings.length,
        completed,
        inProgress,
        cancelled,
        paidCount,
        unpaidCount,
        revenue,
        rate,
      };
    });
  }, [departments, doctors, bookings, schedules, deptFilter]);

  const maxDeptRev = Math.max(...departmentBreakdown.map((d) => d.revenue), 1);

  // Booking Status Breakdown
  const statusBreakdown = useMemo(() => {
    const defs: Array<{ key: string; label: string; tone: string }> = [
      { key: 'Pending', label: 'Chờ xác nhận', tone: 'text-amber-700' },
      { key: 'Confirmed', label: 'Đã xác nhận', tone: 'text-sky-700' },
      { key: 'Checked-In', label: 'Đã Check-in chờ khám', tone: 'text-teal-700' },
      { key: 'Completed', label: 'Hoàn thành khám', tone: 'text-emerald-700' },
      { key: 'Cancelled', label: 'Đã hủy / Vắng', tone: 'text-rose-700' },
    ];
    const total = filteredBookings.length || 1;
    return defs.map((def) => {
      const list = filteredBookings.filter((b) => b.status === def.key);
      const amount = list.reduce((sum, b) => sum + (b.paymentAmount || 120000), 0);
      return {
        ...def,
        count: list.length,
        percent: ((list.length / total) * 100).toFixed(1),
        amount,
      };
    });
  }, [filteredBookings]);

  // Payment Method Breakdown
  const paymentBreakdown = useMemo(() => {
    const groups = [
      { key: 'Chuyển khoản', label: 'Chuyển khoản (QR / Napas 247)' },
      { key: 'Tiền mặt', label: 'Tiền mặt tại quầy' },
      { key: 'Ví điện tử', label: 'Ví điện tử' },
      { key: 'Unpaid', label: 'Chưa thanh toán' },
    ];
    const total = filteredBookings.length || 1;
    return groups.map((g) => {
      const list =
        g.key === 'Unpaid'
          ? filteredBookings.filter((b) => b.paymentStatus !== 'Paid')
          : filteredBookings.filter((b) => b.paymentStatus === 'Paid' && b.paymentMethod === g.key);
      const amount = list.reduce((sum, b) => sum + (b.paymentAmount || 120000), 0);
      return {
        ...g,
        count: list.length,
        percent: ((list.length / total) * 100).toFixed(1),
        amount,
      };
    });
  }, [filteredBookings]);

  // Shift Type Breakdown
  const shiftBreakdown = useMemo(() => {
    const shiftTypes = ['Ca sáng', 'Ca chiều', 'Trực cấp cứu 24/7', 'Trực đêm', 'Trực cuối tuần'];
    return shiftTypes.map((type) => {
      const list = filteredSchedules.filter((s) => (s.shiftType || 'Ca sáng') === type);
      const capacity = list.reduce((sum, s) => sum + s.maxPatients, 0);
      const booked = list.reduce((sum, s) => sum + s.currentPatients, 0);
      const fillRate = capacity > 0 ? Math.round((booked / capacity) * 100) : 0;
      return {
        type,
        shiftCount: list.length,
        capacity,
        booked,
        available: Math.max(0, capacity - booked),
        fillRate,
      };
    });
  }, [filteredSchedules]);

  const escapeCsv = (val: string | number) => {
    const s = String(val ?? '');
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };

  const handleExportCsv = () => {
    const nowStr = new Date().toLocaleString('vi-VN');
    const lines: string[] = [];

    lines.push('BÁO CÁO THỐNG KÊ HOẠT ĐỘNG BỆNH VIỆN ĐA KHOA THỦY NGUYÊN');
    lines.push(`Ngày xuất báo cáo,${escapeCsv(nowStr)}`);
    lines.push(
      `Phạm vi lọc,${escapeCsv(
        deptFilter === 'all'
          ? 'Tất cả chuyên khoa'
          : departments.find((d) => d.id === deptFilter)?.name || deptFilter
      )}`
    );
    lines.push('');

    lines.push('I. TỔNG QUAN CHỈ SỐ CHÍNH');
    lines.push('Chỉ tiêu,Giá trị');
    lines.push(`Tổng doanh thu đã thu (VND),${totalRevenue}`);
    lines.push(`Doanh thu chờ thu (VND),${pendingRevenue}`);
    lines.push(`Tổng lượt đặt khám,${filteredBookings.length}`);
    lines.push(`Số ca hoàn thành,${totalCompletedBookings}`);
    lines.push(`Số ca hủy / vắng,${noShowBookings}`);
    lines.push(`Bác sĩ sẵn sàng / Tổng BS,${readyDoctorsCount}/${filteredDoctors.length}`);
    lines.push(`Ca trực đang mở,${openShiftsCount}`);
    lines.push('');

    lines.push('II. BẢNG THỐNG KÊ BÁC SĨ NĂNG SUẤT');
    lines.push(
      'STT,Mã BS,Họ và tên,Chức danh,Chuyên khoa,Tình trạng làm việc,Số ca trực,Ca mở,Tổng lịch hẹn,Đã hoàn thành,Chờ/Đang khám,Đã hủy,Tỷ lệ hoàn thành (%),Doanh thu ghi nhận (VND),Đánh giá'
    );
    doctorProductivityRows.forEach((r, idx) => {
      lines.push(
        [
          idx + 1,
          r.doctorCode,
          r.name,
          r.title,
          r.specialtyName,
          r.workStatus,
          r.totalShifts,
          r.openShifts,
          r.totalBookings,
          r.completedCount,
          r.activeCount,
          r.cancelledCount,
          `${r.completionRate}%`,
          r.revenue,
          r.rating,
        ]
          .map(escapeCsv)
          .join(',')
      );
    });
    lines.push('');

    lines.push('III. CHI TIẾT HIỆU SUẤT & DOANH THU THEO CHUYÊN KHOA');
    lines.push(
      'Chuyên khoa,Số bác sĩ,Số ca trực,Tổng lịch hẹn,Hoàn thành,Chờ/Đang khám,Đã hủy,Đã thu phí,Chưa thu phí,Doanh thu (VND),Tỷ lệ hoàn thành (%)'
    );
    departmentBreakdown.forEach((d) => {
      lines.push(
        [
          d.name,
          d.doctorCount,
          d.shiftCount,
          d.totalBookings,
          d.completed,
          d.inProgress,
          d.cancelled,
          d.paidCount,
          d.unpaidCount,
          d.revenue,
          `${d.rate}%`,
        ]
          .map(escapeCsv)
          .join(',')
      );
    });
    lines.push('');

    lines.push('IV. CHI TIẾT TRẠNG THÁI LỊCH HẸN');
    lines.push('Trạng thái,Số lượng,Tỷ trọng (%),Tổng giá trị (VND)');
    statusBreakdown.forEach((s) => {
      lines.push([s.label, s.count, `${s.percent}%`, s.amount].map(escapeCsv).join(','));
    });
    lines.push('');

    lines.push('V. CHI TIẾT PHƯƠNG THỨC THANH TOÁN');
    lines.push('Phương thức,Số giao dịch,Tỷ trọng (%),Tổng tiền (VND)');
    paymentBreakdown.forEach((p) => {
      lines.push([p.label, p.count, `${p.percent}%`, p.amount].map(escapeCsv).join(','));
    });
    lines.push('');

    lines.push('VI. CHI TIẾT PHÂN BỔ CA TRỰC');
    lines.push('Loại ca trực,Số ca,Chỉ tiêu BN,Đã đặt,Còn trống,Tỷ lệ lấp đầy (%)');
    shiftBreakdown.forEach((sh) => {
      lines.push(
        [sh.type, sh.shiftCount, sh.capacity, sh.booked, sh.available, `${sh.fillRate}%`]
          .map(escapeCsv)
          .join(',')
      );
    });

    const csvContent = '\uFEFF' + lines.join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const fileDate = new Date().toISOString().split('T')[0];
    link.href = url;
    link.setAttribute('download', `thong-ke-benh-vien-${fileDate}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onNotify('Đã xuất file thống kê CSV (Excel) đầy đủ các bảng chi tiết!', 'success');
  };

  const handlePrintStats = () => {
    window.print();
    onNotify('Đang mở hộp thoại in / xuất PDF báo cáo thống kê.', 'info');
  };

  const getStatusClass = (status: string) => {
    if (status === 'Đang trống lịch') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    if (status === 'Đang làm việc') return 'bg-teal-50 text-teal-700 border-teal-200';
    if (status === 'Công tác') return 'bg-sky-50 text-sky-700 border-sky-200';
    if (status === 'Nghỉ phép' || status === 'Tạm nghỉ')
      return 'bg-amber-50 text-amber-700 border-amber-200';
    return 'bg-slate-100 text-slate-600 border-slate-200';
  };

  // Reusable compact action buttons for table headers
  const renderTableHeaderActions = (tableId: Exclude<TableModalId, null>) => {
    const isCollapsed = !!collapsedTables[tableId];
    return (
      <div className="flex items-center gap-2 shrink-0 print:hidden">
        <button
          type="button"
          onClick={() => toggleCollapse(tableId)}
          className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-lg cursor-pointer flex items-center gap-1 transition-colors"
          title={isCollapsed ? 'Mở bảng' : 'Thu gọn bảng'}
        >
          {isCollapsed ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
          <span>{isCollapsed ? 'Mở bảng' : 'Thu gọn'}</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTableModal(tableId)}
          className="px-3 py-1.5 bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 text-xs font-bold rounded-lg cursor-pointer flex items-center gap-1.5 transition-colors"
        >
          <Eye size={14} />
          <span>Xem chi tiết</span>
        </button>
      </div>
    );
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Export & Filter Toolbar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-extrabold text-slate-900">
            Trung Tâm Báo Cáo &amp; Thống Kê Hoạt Động
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Tổng hợp số liệu thời gian thực. Các bảng được thu gọn kèm thanh kéo và nút Xem chi tiết từng mục.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 print:hidden">
          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            aria-label="Lọc thống kê theo chuyên khoa"
            className="px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:border-teal-600 min-h-[40px]"
          >
            <option value="all">Tất cả chuyên khoa ({departments.length})</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>

          <button
            id="admin-export-csv-btn"
            type="button"
            onClick={handleExportCsv}
            className="px-4 py-2.5 bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs rounded-xl transition-colors cursor-pointer flex items-center gap-2 min-h-[40px] whitespace-nowrap shrink-0"
          >
            <Download size={15} />
            <span>Xuất Thống Kê (Excel / CSV)</span>
          </button>

          <button
            id="admin-print-stats-btn"
            type="button"
            onClick={handlePrintStats}
            className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl transition-colors cursor-pointer flex items-center gap-2 min-h-[40px] whitespace-nowrap shrink-0"
          >
            <Printer size={15} />
            <span>In / Xuất PDF</span>
          </button>
        </div>
      </div>

      {/* KPI Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-1.5">
          <span className="text-xs font-semibold text-slate-500 block">Tổng doanh thu đã thu</span>
          <strong className="text-xl md:text-2xl font-mono tabular-nums font-extrabold text-teal-700 block">
            {totalRevenue.toLocaleString('vi-VN')} đ
          </strong>
          <div className="flex items-center justify-between text-[11px] pt-1">
            <span className="text-emerald-700 font-semibold flex items-center gap-1">
              <TrendingUp size={12} />
              Chờ thu: {pendingRevenue.toLocaleString('vi-VN')} đ
            </span>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-1.5">
          <span className="text-xs font-semibold text-slate-500 block">Lượt khám hoàn thành</span>
          <strong className="text-xl md:text-2xl font-mono tabular-nums font-extrabold text-emerald-700 block">
            {totalCompletedBookings} / {filteredBookings.length} ca
          </strong>
          <span className="text-[11px] text-slate-500 block pt-1">
            Tỷ lệ hoàn thành:{' '}
            <strong className="font-mono text-slate-700">
              {filteredBookings.length > 0
                ? ((totalCompletedBookings / filteredBookings.length) * 100).toFixed(1)
                : '0.0'}
              %
            </strong>
          </span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-1.5">
          <span className="text-xs font-semibold text-slate-500 block">Bác sĩ sẵn sàng &amp; Ca mở</span>
          <strong className="text-xl md:text-2xl font-mono tabular-nums font-extrabold text-slate-900 block">
            {readyDoctorsCount} / {filteredDoctors.length} BS
          </strong>
          <span className="text-[11px] text-teal-700 font-semibold block pt-1">
            {openShiftsCount} ca trực đang mở tiếp nhận
          </span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-1.5">
          <span className="text-xs font-semibold text-slate-500 block">Hủy lịch &amp; Cảnh báo kho</span>
          <strong className="text-xl md:text-2xl font-mono tabular-nums font-extrabold text-rose-700 block">
            {noShowBookings} ca hủy
          </strong>
          <span className="text-[11px] text-amber-700 font-semibold block pt-1">
            {lowStockMeds.length} thuốc cần bổ sung / lưu ý
          </span>
        </div>
      </div>

      {/* Quick Section Switcher Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-2 flex flex-wrap items-center gap-1.5 print:hidden">
        {[
          { id: 'all', label: 'Tất cả tổng hợp' },
          { id: 'charts', label: 'Biểu đồ xu hướng' },
          { id: 'doctors', label: `Bác sĩ năng suất (${doctorProductivityRows.length})` },
          { id: 'departments', label: `Chuyên khoa (${departmentBreakdown.length})` },
          { id: 'bookings_payments', label: 'Lịch hẹn & Thanh toán' },
          { id: 'shifts_pharmacy', label: 'Ca trực & Kho thuốc' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setStatsSection(tab.id as any)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
              statsSection === tab.id
                ? 'bg-teal-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Charts Bento Row */}
      {(statsSection === 'all' || statsSection === 'charts') && (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4">
          <div>
            <h4 className="text-sm font-extrabold text-slate-900">
              Cơ cấu lượt khám theo ngày trong tuần
            </h4>
            <p className="text-xs text-slate-500 mt-0.5">
              Biểu diễn mật độ tiếp nhận khám bệnh qua các ngày làm việc
            </p>
          </div>
          <div className="pt-4 h-[210px] flex items-end justify-between gap-2 md:gap-3 select-none">
            {weeklyDistribution.map((item) => {
              const percent = Math.max(12, (item.count / maxAppointments) * 85);
              return (
                <div key={item.day} className="flex-1 flex flex-col items-center gap-2 group">
                  <div className="w-full relative h-[160px] flex items-end justify-center rounded-xl overflow-hidden bg-slate-50 border border-slate-100">
                    <motion.div
                      initial={{ height: 0 }}
                      animate={{ height: `${percent}%` }}
                      transition={{ duration: 0.6 }}
                      className="w-full bg-gradient-to-t from-teal-600 to-emerald-500 group-hover:from-teal-700 group-hover:to-emerald-600 transition-colors rounded-t-lg relative"
                    >
                      <span className="absolute top-1.5 left-1/2 -translate-x-1/2 text-[10px] text-white font-mono font-bold tabular-nums">
                        {item.count}
                      </span>
                    </motion.div>
                  </div>
                  <span className="text-[11px] font-semibold text-slate-600">{item.day}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h4 className="text-sm font-extrabold text-slate-900">
                Doanh số thực tế theo chuyên khoa
              </h4>
              <p className="text-xs text-slate-500 mt-0.5">
                Kéo thanh cuộn để xem toàn bộ {departmentBreakdown.length} chuyên khoa
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTableModal('departments')}
              className="px-3 py-1.5 bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 text-xs font-bold rounded-lg cursor-pointer flex items-center gap-1.5 shrink-0 print:hidden"
            >
              <Eye size={13} />
              <span>Xem chi tiết</span>
            </button>
          </div>
          <div className="space-y-3.5 pt-1 max-h-[210px] overflow-y-auto pr-2 custom-scrollbar-panel">
            {departmentBreakdown.map((dept) => {
              const percent = dept.revenue > 0 ? Math.max(6, (dept.revenue / maxDeptRev) * 100) : 0;
              return (
                <div key={dept.id} className="space-y-1.5">
                  <div className="flex justify-between items-center text-xs font-semibold text-slate-700">
                    <span className="truncate pr-2">{dept.name}</span>
                    <span className="font-mono tabular-nums text-slate-900 shrink-0">
                      {dept.revenue.toLocaleString('vi-VN')} đ ({dept.paidCount} ca)
                    </span>
                  </div>
                  <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${percent}%` }}
                      transition={{ duration: 0.6 }}
                      className="h-full bg-teal-600 rounded-full"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      )}

      {/* TABLE 1: DOCTOR PRODUCTIVITY TABLE */}
      {(statsSection === 'all' || statsSection === 'doctors') && (
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="p-2.5 bg-teal-50 text-teal-700 rounded-xl shrink-0">
              <Award size={18} />
            </div>
            <div>
              <h4 className="text-sm font-extrabold text-slate-900">
                Bảng Thống Kê Bác Sĩ Năng Suất ({doctorProductivityRows.length})
              </h4>
              <p className="text-xs text-slate-500 mt-0.5">
                Đo lường lượt tiếp đón, tỷ lệ hoàn thành, ca trực và doanh thu đóng góp theo từng bác sĩ.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 print:hidden">
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Tìm bác sĩ, mã BS..."
                value={doctorSearch}
                onChange={(e) => setDoctorSearch(e.target.value)}
                className="pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs w-44 focus:outline-none focus:border-teal-600 min-h-[36px]"
              />
            </div>

            <div className="relative flex items-center">
              <ArrowUpDown size={13} className="absolute left-3 text-slate-400 pointer-events-none" />
              <select
                value={sortKey}
                onChange={(e) => setSortKey(e.target.value as SortKey)}
                aria-label="Sắp xếp năng suất bác sĩ"
                className="pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:border-teal-600 min-h-[36px]"
              >
                <option value="completedCount">Sắp xếp: Ca hoàn thành</option>
                <option value="totalBookings">Sắp xếp: Tổng lượt hẹn</option>
                <option value="revenue">Sắp xếp: Doanh thu cao nhất</option>
                <option value="completionRate">Sắp xếp: Tỷ lệ hoàn thành</option>
                <option value="rating">Sắp xếp: Điểm đánh giá</option>
              </select>
            </div>

            {renderTableHeaderActions('doctors')}
          </div>
        </div>

        {!collapsedTables.doctors && (
          <div className="overflow-y-auto max-h-[320px] custom-scrollbar-panel print:max-h-none print:overflow-visible">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold sticky top-0 z-10 shadow-[0_1px_0_0_#e2e8f0]">
                <tr>
                  <th className="py-2.5 px-2">Hạng</th>
                  <th className="py-2.5 px-2">Mã BS &amp; Bác sĩ</th>
                  <th className="py-2.5 px-2">Chuyên khoa</th>
                  <th className="py-2.5 px-2">Tình trạng</th>
                  <th className="py-2.5 px-2 text-center">Ca trực</th>
                  <th className="py-2.5 px-2 text-right">Tổng hẹn</th>
                  <th className="py-2.5 px-2 text-right">Hoàn thành</th>
                  <th className="py-2.5 px-2 text-right">Tỷ lệ HT</th>
                  <th className="py-2.5 px-2 text-right">Doanh thu</th>
                  <th className="py-2.5 px-2 text-center">Đánh giá</th>
                  <th className="py-2.5 px-2 text-center print:hidden">Chi tiết</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {doctorProductivityRows.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="py-8 text-center text-slate-500">
                      Không có dữ liệu bác sĩ phù hợp với điều kiện lọc hiện tại.
                    </td>
                  </tr>
                ) : (
                  doctorProductivityRows.map((row, idx) => (
                    <tr key={row.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-2.5 px-2 font-mono tabular-nums font-bold text-slate-500">
                        #{idx + 1}
                      </td>
                      <td className="py-2.5 px-2">
                        <div className="font-bold text-slate-900">{row.name}</div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          {row.doctorCode} · {row.room}
                        </div>
                      </td>
                      <td className="py-2.5 px-2 font-medium text-slate-700">
                        {row.specialtyName}
                      </td>
                      <td className="py-2.5 px-2">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-md border text-[11px] font-semibold ${getStatusClass(
                            row.workStatus
                          )}`}
                        >
                          {row.workStatus}
                        </span>
                      </td>
                      <td className="py-2.5 px-2 text-center font-mono tabular-nums text-slate-700">
                        <span className="font-bold text-teal-700">{row.openShifts}</span> / {row.totalShifts}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums font-bold text-slate-900">
                        {row.totalBookings}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums font-bold text-emerald-700">
                        {row.completedCount}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums font-bold text-slate-800">
                        {row.completionRate}%
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums font-bold text-teal-700">
                        {row.revenue.toLocaleString('vi-VN')} đ
                      </td>
                      <td className="py-2.5 px-2 text-center">
                        <span className="inline-flex items-center gap-1 font-mono tabular-nums font-bold text-amber-700">
                          <Star size={12} className="fill-amber-500 text-amber-500 shrink-0" />
                          {row.rating.toFixed(1)}
                        </span>
                      </td>
                      <td className="py-2.5 px-2 text-center print:hidden">
                        <button
                          type="button"
                          onClick={() => setRowDetail({ kind: 'doctor', doctorId: row.id })}
                          className="px-2 py-1 bg-slate-100 hover:bg-teal-50 text-slate-700 hover:text-teal-800 border border-slate-200 hover:border-teal-200 rounded-lg font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <Eye size={12} />
                          <span>Xem</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
      )}

      {/* TABLE 2: DEPARTMENT DETAILED PERFORMANCE */}
      {(statsSection === 'all' || statsSection === 'departments') && (
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="p-2.5 bg-slate-100 text-slate-700 rounded-xl shrink-0">
              <Building2 size={18} />
            </div>
            <div>
              <h4 className="text-sm font-extrabold text-slate-900">
                Bảng Chi Tiết Hiệu Suất &amp; Doanh Thu Theo Chuyên Khoa ({departmentBreakdown.length})
              </h4>
              <p className="text-xs text-slate-500 mt-0.5">
                So sánh nguồn lực bác sĩ, ca trực, lượt khám và doanh thu giữa các khoa chuyên môn.
              </p>
            </div>
          </div>
          {renderTableHeaderActions('departments')}
        </div>

        {!collapsedTables.departments && (
          <div className="overflow-y-auto max-h-[320px] custom-scrollbar-panel print:max-h-none print:overflow-visible">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold sticky top-0 z-10 shadow-[0_1px_0_0_#e2e8f0]">
                <tr>
                  <th className="py-2.5 px-2">Chuyên khoa</th>
                  <th className="py-2.5 px-2 text-right">Số BS</th>
                  <th className="py-2.5 px-2 text-right">Ca trực</th>
                  <th className="py-2.5 px-2 text-right">Tổng lịch hẹn</th>
                  <th className="py-2.5 px-2 text-right">Hoàn thành</th>
                  <th className="py-2.5 px-2 text-right">Đang xử lý</th>
                  <th className="py-2.5 px-2 text-right">Hủy</th>
                  <th className="py-2.5 px-2 text-right">Đã thu / Chờ</th>
                  <th className="py-2.5 px-2 text-right">Doanh thu</th>
                  <th className="py-2.5 px-2 text-right">Tỷ lệ HT</th>
                  <th className="py-2.5 px-2 text-center print:hidden">Chi tiết</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {departmentBreakdown.map((dept) => (
                  <tr key={dept.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-2 font-bold text-slate-900">
                      {dept.name}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums">{dept.doctorCount}</td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums">{dept.shiftCount}</td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums font-bold text-slate-900">
                      {dept.totalBookings}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums text-emerald-700 font-semibold">
                      {dept.completed}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums text-amber-700">
                      {dept.inProgress}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums text-rose-600">
                      {dept.cancelled}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-700">
                      <span className="text-emerald-700 font-bold">{dept.paidCount}</span> /{' '}
                      <span className="text-amber-700">{dept.unpaidCount}</span>
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums font-bold text-teal-700">
                      {dept.revenue.toLocaleString('vi-VN')} đ
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums font-semibold">
                      {dept.rate}%
                    </td>
                    <td className="py-2.5 px-2 text-center print:hidden">
                      <button
                        type="button"
                        onClick={() => setRowDetail({ kind: 'department', departmentId: dept.id })}
                        className="px-2 py-1 bg-slate-100 hover:bg-teal-50 text-slate-700 hover:text-teal-800 border border-slate-200 hover:border-teal-200 rounded-lg font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        <Eye size={12} />
                        <span>Xem</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      )}

      {/* TABLES 3 & 4: STATUS BREAKDOWN & PAYMENT BREAKDOWN */}
      {(statsSection === 'all' || statsSection === 'bookings_payments') && (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="p-5 border-b border-slate-200 flex items-start justify-between gap-3">
            <div>
              <h4 className="text-sm font-extrabold text-slate-900">
                Chi Tiết Trạng Thái Lịch Hẹn Khám
              </h4>
              <p className="text-xs text-slate-500 mt-0.5">
                Phân bổ hồ sơ khám bệnh theo từng bước xử lý
              </p>
            </div>
            {renderTableHeaderActions('status')}
          </div>
          {!collapsedTables.status && (
            <div className="overflow-y-auto max-h-[260px] custom-scrollbar-panel print:max-h-none print:overflow-visible">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold sticky top-0 z-10 shadow-[0_1px_0_0_#e2e8f0]">
                  <tr>
                    <th className="py-2.5 px-3">Trạng thái hồ sơ</th>
                    <th className="py-2.5 px-2.5 text-right">Số ca</th>
                    <th className="py-2.5 px-2.5 text-right">Tỷ trọng</th>
                    <th className="py-2.5 px-2.5 text-right">Giá trị</th>
                    <th className="py-2.5 px-3 text-center print:hidden">Chi tiết</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {statusBreakdown.map((item) => (
                    <tr key={item.key} className="hover:bg-slate-50/70">
                      <td className={`py-2.5 px-3 font-bold ${item.tone}`}>{item.label}</td>
                      <td className="py-2.5 px-2.5 text-right font-mono tabular-nums font-bold text-slate-900">
                        {item.count}
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-600">
                        {item.percent}%
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-800">
                        {item.amount.toLocaleString('vi-VN')} đ
                      </td>
                      <td className="py-2.5 px-3 text-center print:hidden">
                        <button
                          type="button"
                          onClick={() =>
                            setRowDetail({
                              kind: 'status',
                              statusKey: item.key,
                              label: item.label,
                            })
                          }
                          className="px-2 py-1 bg-slate-100 hover:bg-teal-50 text-slate-700 hover:text-teal-800 border border-slate-200 hover:border-teal-200 rounded-lg font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <Eye size={12} />
                          <span>Xem</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="p-5 border-b border-slate-200 flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <CreditCard size={18} className="text-teal-700 mt-0.5 shrink-0" />
              <div>
                <h4 className="text-sm font-extrabold text-slate-900">
                  Chi Tiết Thanh Toán Theo Phương Thức
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  Đối soát số giao dịch và tổng thu viện phí theo kênh thu
                </p>
              </div>
            </div>
            {renderTableHeaderActions('payment')}
          </div>
          {!collapsedTables.payment && (
            <div className="overflow-y-auto max-h-[260px] custom-scrollbar-panel print:max-h-none print:overflow-visible">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold sticky top-0 z-10 shadow-[0_1px_0_0_#e2e8f0]">
                  <tr>
                    <th className="py-2.5 px-3">Phương thức thanh toán</th>
                    <th className="py-2.5 px-2.5 text-right">Số phiếu</th>
                    <th className="py-2.5 px-2.5 text-right">Tỷ trọng</th>
                    <th className="py-2.5 px-2.5 text-right">Tổng tiền</th>
                    <th className="py-2.5 px-3 text-center print:hidden">Chi tiết</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paymentBreakdown.map((item) => (
                    <tr key={item.key} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-3 font-bold text-slate-800">{item.label}</td>
                      <td className="py-2.5 px-2.5 text-right font-mono tabular-nums font-bold text-slate-900">
                        {item.count}
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-600">
                        {item.percent}%
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-mono tabular-nums font-bold text-teal-700">
                        {item.amount.toLocaleString('vi-VN')} đ
                      </td>
                      <td className="py-2.5 px-3 text-center print:hidden">
                        <button
                          type="button"
                          onClick={() =>
                            setRowDetail({
                              kind: 'payment',
                              paymentKey: item.key,
                              label: item.label,
                            })
                          }
                          className="px-2 py-1 bg-slate-100 hover:bg-teal-50 text-slate-700 hover:text-teal-800 border border-slate-200 hover:border-teal-200 rounded-lg font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <Eye size={12} />
                          <span>Xem</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
      )}

      {/* TABLES 5 & 6: SHIFT CAPACITY & PHARMACY ALERTS */}
      {(statsSection === 'all' || statsSection === 'shifts_pharmacy') && (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="p-5 border-b border-slate-200 flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <CalendarClock size={18} className="text-teal-700 mt-0.5 shrink-0" />
              <div>
                <h4 className="text-sm font-extrabold text-slate-900">
                  Chi Tiết Phân Bổ &amp; Công Suất Ca Trực
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  Thống kê số lượng ca trực, định mức tiếp nhận và tỷ lệ lấp đầy
                </p>
              </div>
            </div>
            {renderTableHeaderActions('shifts')}
          </div>
          {!collapsedTables.shifts && (
            <div className="overflow-y-auto max-h-[260px] custom-scrollbar-panel print:max-h-none print:overflow-visible">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold sticky top-0 z-10 shadow-[0_1px_0_0_#e2e8f0]">
                  <tr>
                    <th className="py-2.5 px-3">Loại ca trực</th>
                    <th className="py-2.5 px-2 text-right">Số ca</th>
                    <th className="py-2.5 px-2 text-right">Đã đặt / Chỉ tiêu</th>
                    <th className="py-2.5 px-2 text-right">Còn trống</th>
                    <th className="py-2.5 px-2 text-right">Lấp đầy</th>
                    <th className="py-2.5 px-2.5 text-center print:hidden">Chi tiết</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {shiftBreakdown.map((sh) => (
                    <tr key={sh.type} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-3 font-bold text-slate-800">
                        {sh.type}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums">{sh.shiftCount}</td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                        <span className="font-bold text-teal-700">{sh.booked}</span> / {sh.capacity}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-emerald-700 font-semibold">
                        {sh.available}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums font-bold">
                        {sh.fillRate}%
                      </td>
                      <td className="py-2.5 px-2.5 text-center print:hidden">
                        <button
                          type="button"
                          onClick={() => setRowDetail({ kind: 'shift', shiftType: sh.type })}
                          className="px-2 py-1 bg-slate-100 hover:bg-teal-50 text-slate-700 hover:text-teal-800 border border-slate-200 hover:border-teal-200 rounded-lg font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <Eye size={12} />
                          <span>Xem</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="p-5 border-b border-slate-200 flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle size={18} className="text-amber-600 mt-0.5 shrink-0" />
              <div>
                <h4 className="text-sm font-extrabold text-slate-900">
                  Bảng Cảnh Báo Tồn Kho Dược Phẩm ({lowStockMeds.length})
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  Thuốc dưới ngưỡng an toàn (&lt;120) hoặc đã hết hàng / ngừng cấp
                </p>
              </div>
            </div>
            {renderTableHeaderActions('medicines')}
          </div>
          {!collapsedTables.medicines && (
            <div className="overflow-y-auto max-h-[260px] custom-scrollbar-panel print:max-h-none print:overflow-visible">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold sticky top-0 z-10 shadow-[0_1px_0_0_#e2e8f0]">
                  <tr>
                    <th className="py-2.5 px-3">Mã &amp; Tên thuốc</th>
                    <th className="py-2.5 px-2">Khoa quản lý</th>
                    <th className="py-2.5 px-2 text-right">Tồn kho</th>
                    <th className="py-2.5 px-2">Trạng thái</th>
                    <th className="py-2.5 px-2.5 text-center print:hidden">Chi tiết</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {lowStockMeds.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-emerald-700 font-semibold">
                        Kho dược phẩm đang ở trạng thái dồi dào, chưa có thuốc dưới ngưỡng cảnh báo.
                      </td>
                    </tr>
                  ) : (
                    lowStockMeds.map((m) => (
                      <tr key={m.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-3">
                          <div className="font-bold text-slate-900">{m.name}</div>
                          <div className="text-[11px] font-mono text-slate-500">{m.id}</div>
                        </td>
                        <td className="py-2.5 px-2 text-slate-600">{m.specialtyName || 'Kho chung'}</td>
                        <td className="py-2.5 px-2 text-right font-mono tabular-nums font-bold text-rose-700">
                          {m.stock} {m.unit}
                        </td>
                        <td className="py-2.5 px-2 font-semibold text-amber-700">
                          {m.status || 'Sắp hết hàng'}
                        </td>
                        <td className="py-2.5 px-2.5 text-center print:hidden">
                          <button
                            type="button"
                            onClick={() => setRowDetail({ kind: 'medicine', medicineId: m.id })}
                            className="px-2 py-1 bg-slate-100 hover:bg-teal-50 text-slate-700 hover:text-teal-800 border border-slate-200 hover:border-teal-200 rounded-lg font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                          >
                            <Eye size={12} />
                            <span>Xem</span>
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
      )}

      {/* FULL TABLE DETAIL MODAL (Opened by Table Header "Xem chi tiết") */}
      {activeTableModal && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm print:hidden">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-[1680px] max-h-[88vh] flex flex-col shadow-2xl overflow-hidden text-xs">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 bg-slate-50">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  {activeTableModal === 'doctors' &&
                    `Chi Tiết Bảng Năng Suất Bác Sĩ (${doctorProductivityRows.length} bác sĩ)`}
                  {activeTableModal === 'departments' &&
                    `Chi Tiết Hiệu Suất & Doanh Thu Chuyên Khoa (${departmentBreakdown.length} khoa)`}
                  {activeTableModal === 'status' && 'Chi Tiết Trạng Thái Lịch Hẹn Toàn Viện'}
                  {activeTableModal === 'payment' && 'Chi Tiết Thanh Toán Viện Phí Theo Phương Thức'}
                  {activeTableModal === 'shifts' && 'Chi Tiết Phân Bổ & Công Suất Ca Trực'}
                  {activeTableModal === 'medicines' &&
                    `Chi Tiết Cảnh Báo Tồn Kho Dược Phẩm (${lowStockMeds.length} thuốc)`}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Nhấn nút Xem ở từng dòng để kiểm tra chi tiết danh sách bệnh nhân, ca trực hoặc lô thuốc liên quan.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTableModal(null)}
                className="p-2 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-200 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 overflow-y-auto custom-scrollbar-panel flex-1 space-y-4">
              {activeTableModal === 'doctors' && (
                <div className="border border-slate-200 rounded-xl overflow-y-auto max-h-[60vh] custom-scrollbar-panel">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-100 text-slate-700 font-bold sticky top-0 z-10 shadow-[0_1px_0_0_#e2e8f0]">
                    <tr>
                      <th className="py-2.5 px-2">#</th>
                      <th className="py-2.5 px-2">Bác sĩ &amp; Chức danh</th>
                      <th className="py-2.5 px-2">Khoa / Phòng</th>
                      <th className="py-2.5 px-2">Tình trạng</th>
                      <th className="py-2.5 px-2 text-center">Ca trực</th>
                      <th className="py-2.5 px-2 text-right">Tổng hẹn</th>
                      <th className="py-2.5 px-2 text-right">Hoàn thành</th>
                      <th className="py-2.5 px-2 text-right">Chờ/Khám</th>
                      <th className="py-2.5 px-2 text-right">Hủy</th>
                      <th className="py-2.5 px-2 text-right">Tỷ lệ HT</th>
                      <th className="py-2.5 px-2 text-right">Doanh thu</th>
                      <th className="py-2.5 px-2 text-center">Chi tiết</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {doctorProductivityRows.map((row, idx) => (
                      <tr key={row.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-2 font-mono font-bold text-slate-500">#{idx + 1}</td>
                        <td className="py-2.5 px-2">
                          <strong className="text-slate-900 block">{row.name}</strong>
                          <span className="text-[11px] text-slate-500">
                            {row.doctorCode} · {row.title}
                          </span>
                        </td>
                        <td className="py-2.5 px-2">
                          <span className="block font-semibold text-teal-700">{row.specialtyName}</span>
                          <span className="text-[11px] text-slate-500">{row.room}</span>
                        </td>
                        <td className="py-2.5 px-2">
                          <span
                            className={`inline-block px-2 py-0.5 rounded border text-[11px] font-semibold ${getStatusClass(
                              row.workStatus
                            )}`}
                          >
                            {row.workStatus}
                          </span>
                        </td>
                        <td className="py-2.5 px-2 text-center font-mono">
                          {row.openShifts}/{row.totalShifts}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono font-bold">{row.totalBookings}</td>
                        <td className="py-2.5 px-2 text-right font-mono font-bold text-emerald-700">
                          {row.completedCount}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono text-amber-700">
                          {row.activeCount}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono text-rose-600">
                          {row.cancelledCount}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono font-bold">
                          {row.completionRate}%
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono font-bold text-teal-700">
                          {row.revenue.toLocaleString('vi-VN')} đ
                        </td>
                        <td className="py-2.5 px-2 text-center">
                          <button
                            type="button"
                            onClick={() => setRowDetail({ kind: 'doctor', doctorId: row.id })}
                            className="px-2 py-1 bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 rounded-lg font-bold cursor-pointer"
                          >
                            Chi tiết
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  </table>
                </div>
              )}

              {activeTableModal === 'departments' && (
                <div className="border border-slate-200 rounded-xl overflow-y-auto max-h-[60vh] custom-scrollbar-panel">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-100 text-slate-700 font-bold sticky top-0 z-10 shadow-[0_1px_0_0_#e2e8f0]">
                    <tr>
                      <th className="py-2.5 px-2">Chuyên khoa</th>
                      <th className="py-2.5 px-2 text-right">Bác sĩ</th>
                      <th className="py-2.5 px-2 text-right">Ca trực</th>
                      <th className="py-2.5 px-2 text-right">Tổng hẹn</th>
                      <th className="py-2.5 px-2 text-right">Hoàn thành</th>
                      <th className="py-2.5 px-2 text-right">Đang xử lý</th>
                      <th className="py-2.5 px-2 text-right">Hủy</th>
                      <th className="py-2.5 px-2 text-right">Đã thu / Chờ</th>
                      <th className="py-2.5 px-2 text-right">Doanh thu</th>
                      <th className="py-2.5 px-2 text-right">Tỷ lệ HT</th>
                      <th className="py-2.5 px-2 text-center">Chi tiết</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {departmentBreakdown.map((dept) => (
                      <tr key={dept.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-2 font-bold text-slate-900">{dept.name}</td>
                        <td className="py-2.5 px-2 text-right font-mono">{dept.doctorCount}</td>
                        <td className="py-2.5 px-2 text-right font-mono">{dept.shiftCount}</td>
                        <td className="py-2.5 px-2 text-right font-mono font-bold">{dept.totalBookings}</td>
                        <td className="py-2.5 px-2 text-right font-mono text-emerald-700 font-bold">
                          {dept.completed}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono text-amber-700">
                          {dept.inProgress}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono text-rose-600">
                          {dept.cancelled}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono">
                          {dept.paidCount}/{dept.unpaidCount}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono font-bold text-teal-700">
                          {dept.revenue.toLocaleString('vi-VN')} đ
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono font-bold">{dept.rate}%</td>
                        <td className="py-2.5 px-2 text-center">
                          <button
                            type="button"
                            onClick={() => setRowDetail({ kind: 'department', departmentId: dept.id })}
                            className="px-2 py-1 bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 rounded-lg font-bold cursor-pointer"
                          >
                            Chi tiết
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  </table>
                </div>
              )}

              {activeTableModal === 'status' && (
                <div className="border border-slate-200 rounded-xl overflow-y-auto max-h-[60vh] custom-scrollbar-panel">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-100 text-slate-700 font-bold sticky top-0 z-10 shadow-[0_1px_0_0_#e2e8f0]">
                    <tr>
                      <th className="py-2.5 px-3">Trạng thái hồ sơ</th>
                      <th className="py-2.5 px-3 text-right">Số ca</th>
                      <th className="py-2.5 px-3 text-right">Tỷ trọng</th>
                      <th className="py-2.5 px-3 text-right">Giá trị ước tính</th>
                      <th className="py-2.5 px-3 text-center">Xem danh sách ca</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {statusBreakdown.map((item) => (
                      <tr key={item.key} className="hover:bg-slate-50">
                        <td className={`py-2.5 px-3 font-bold ${item.tone}`}>{item.label}</td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold">{item.count}</td>
                        <td className="py-2.5 px-3 text-right font-mono">{item.percent}%</td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-teal-700">
                          {item.amount.toLocaleString('vi-VN')} đ
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <button
                            type="button"
                            onClick={() =>
                              setRowDetail({ kind: 'status', statusKey: item.key, label: item.label })
                            }
                            className="px-3 py-1 bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 rounded-lg font-bold cursor-pointer"
                          >
                            Xem danh sách ({item.count})
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  </table>
                </div>
              )}

              {activeTableModal === 'payment' && (
                <div className="border border-slate-200 rounded-xl overflow-y-auto max-h-[60vh] custom-scrollbar-panel">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-100 text-slate-700 font-bold sticky top-0 z-10 shadow-[0_1px_0_0_#e2e8f0]">
                    <tr>
                      <th className="py-2.5 px-3">Phương thức thanh toán</th>
                      <th className="py-2.5 px-3 text-right">Số giao dịch</th>
                      <th className="py-2.5 px-3 text-right">Tỷ trọng</th>
                      <th className="py-2.5 px-3 text-right">Tổng số tiền</th>
                      <th className="py-2.5 px-3 text-center">Xem phiếu thu</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {paymentBreakdown.map((item) => (
                      <tr key={item.key} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 font-bold text-slate-900">{item.label}</td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold">{item.count}</td>
                        <td className="py-2.5 px-3 text-right font-mono">{item.percent}%</td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-teal-700">
                          {item.amount.toLocaleString('vi-VN')} đ
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <button
                            type="button"
                            onClick={() =>
                              setRowDetail({
                                kind: 'payment',
                                paymentKey: item.key,
                                label: item.label,
                              })
                            }
                            className="px-3 py-1 bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 rounded-lg font-bold cursor-pointer"
                          >
                            Xem phiếu ({item.count})
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  </table>
                </div>
              )}

              {activeTableModal === 'shifts' && (
                <div className="border border-slate-200 rounded-xl overflow-y-auto max-h-[60vh] custom-scrollbar-panel">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-100 text-slate-700 font-bold sticky top-0 z-10 shadow-[0_1px_0_0_#e2e8f0]">
                    <tr>
                      <th className="py-2.5 px-3">Loại ca trực</th>
                      <th className="py-2.5 px-3 text-right">Số ca</th>
                      <th className="py-2.5 px-3 text-right">Chỉ tiêu BN</th>
                      <th className="py-2.5 px-3 text-right">Đã đặt</th>
                      <th className="py-2.5 px-3 text-right">Còn trống</th>
                      <th className="py-2.5 px-3 text-right">Tỷ lệ lấp đầy</th>
                      <th className="py-2.5 px-3 text-center">Xem ca trực</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {shiftBreakdown.map((sh) => (
                      <tr key={sh.type} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 font-bold text-slate-900">{sh.type}</td>
                        <td className="py-2.5 px-3 text-right font-mono">{sh.shiftCount}</td>
                        <td className="py-2.5 px-3 text-right font-mono">{sh.capacity}</td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-teal-700">
                          {sh.booked}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-700">
                          {sh.available}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold">{sh.fillRate}%</td>
                        <td className="py-2.5 px-3 text-center">
                          <button
                            type="button"
                            onClick={() => setRowDetail({ kind: 'shift', shiftType: sh.type })}
                            className="px-3 py-1 bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 rounded-lg font-bold cursor-pointer"
                          >
                            Xem danh sách ({sh.shiftCount})
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  </table>
                </div>
              )}

              {activeTableModal === 'medicines' && (
                <div className="border border-slate-200 rounded-xl overflow-y-auto max-h-[60vh] custom-scrollbar-panel">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-100 text-slate-700 font-bold sticky top-0 z-10 shadow-[0_1px_0_0_#e2e8f0]">
                    <tr>
                      <th className="py-2.5 px-2.5">Mã thuốc</th>
                      <th className="py-2.5 px-2.5">Tên biệt dược</th>
                      <th className="py-2.5 px-2.5">Nhóm / Khoa</th>
                      <th className="py-2.5 px-2.5">Hạn dùng</th>
                      <th className="py-2.5 px-2.5 text-right">Tồn kho</th>
                      <th className="py-2.5 px-2.5 text-right">Đơn giá</th>
                      <th className="py-2.5 px-2.5">Trạng thái</th>
                      <th className="py-2.5 px-2.5 text-center">Chi tiết</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {lowStockMeds.map((m) => (
                      <tr key={m.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-2.5 font-mono font-bold text-teal-700">{m.id}</td>
                        <td className="py-2.5 px-2.5 font-bold text-slate-900">{m.name}</td>
                        <td className="py-2.5 px-2.5">
                          <span className="block text-slate-700">{m.type}</span>
                          <span className="text-[11px] text-slate-500">
                            {m.specialtyName || 'Kho chung'}
                          </span>
                        </td>
                        <td className="py-2.5 px-2.5 font-mono text-rose-600">{m.expiryDate || '-'}</td>
                        <td className="py-2.5 px-2.5 text-right font-mono font-bold text-rose-700">
                          {m.stock} {m.unit}
                        </td>
                        <td className="py-2.5 px-2.5 text-right font-mono font-bold">
                          {m.price.toLocaleString('vi-VN')} đ
                        </td>
                        <td className="py-2.5 px-2.5 font-semibold text-amber-700">
                          {m.status || 'Sắp hết hàng'}
                        </td>
                        <td className="py-2.5 px-2.5 text-center">
                          <button
                            type="button"
                            onClick={() => setRowDetail({ kind: 'medicine', medicineId: m.id })}
                            className="px-2.5 py-1 bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 rounded-lg font-bold cursor-pointer"
                          >
                            Chi tiết
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex justify-end gap-2">
              <button
                type="button"
                onClick={handleExportCsv}
                className="px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white font-bold rounded-xl cursor-pointer flex items-center gap-1.5"
              >
                <Download size={14} />
                <span>Xuất CSV</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTableModal(null)}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DRILL-DOWN ROW DETAIL MODAL (Opened by any row's "Xem / Chi tiết" button) */}
      {rowDetail && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm print:hidden">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-3xl max-h-[86vh] flex flex-col shadow-2xl overflow-hidden text-xs">
            {/* Header */}
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 bg-slate-50">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-teal-50 text-teal-700 rounded-xl">
                  {rowDetail.kind === 'medicine' ? (
                    <Pill size={18} />
                  ) : rowDetail.kind === 'department' ? (
                    <Building2 size={18} />
                  ) : rowDetail.kind === 'doctor' ? (
                    <Users size={18} />
                  ) : (
                    <ClipboardList size={18} />
                  )}
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    {rowDetail.kind === 'doctor' && 'Chi Tiết Hoạt Động Bác Sĩ'}
                    {rowDetail.kind === 'department' && 'Chi Tiết Chuyên Khoa & Lượt Khám'}
                    {rowDetail.kind === 'status' && `Danh Sách Hồ Sơ: ${rowDetail.label}`}
                    {rowDetail.kind === 'payment' && `Danh Sách Giao Dịch: ${rowDetail.label}`}
                    {rowDetail.kind === 'shift' && `Danh Sách Ca Trực: ${rowDetail.shiftType}`}
                    {rowDetail.kind === 'medicine' && 'Thông Tin Chi Tiết Dược Phẩm'}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Dữ liệu chi tiết trích xuất trực tiếp từ hệ thống vận hành bệnh viện.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRowDetail(null)}
                className="p-2 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-200 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Body */}
            <div className="p-6 overflow-auto custom-scrollbar-panel flex-1 space-y-5">
              {rowDetail.kind === 'doctor' &&
                (() => {
                  const doc = doctors.find((d) => d.id === rowDetail.doctorId);
                  const docBookings = bookings.filter((b) => b.doctorId === rowDetail.doctorId);
                  const docShifts = schedules.filter((s) => s.doctorId === rowDetail.doctorId);
                  if (!doc) return <p className="text-slate-500">Không tìm thấy bác sĩ.</p>;
                  return (
                    <>
                      <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl flex flex-wrap items-center justify-between gap-4">
                        <div className="flex items-center gap-3">
                          <img
                            src={
                              doc.imageUrl ||
                              'https://images.unsplash.com/photo-1559839734-2b71ea197ec2?auto=format&fit=crop&q=80&w=200'
                            }
                            alt={doc.name}
                            referrerPolicy="no-referrer"
                            className="w-12 h-12 rounded-full object-cover border border-slate-200"
                          />
                          <div>
                            <strong className="text-sm text-slate-900 block">{doc.name}</strong>
                            <span className="text-slate-600 block">
                              {doc.title} · {doc.specialtyName} · {doc.room || 'Phòng khám'}
                            </span>
                          </div>
                        </div>
                        <span
                          className={`px-3 py-1 rounded-lg border font-bold ${getStatusClass(
                            doc.workStatus || 'Đang làm việc'
                          )}`}
                        >
                          {doc.workStatus || 'Đang làm việc'}
                        </span>
                      </div>

                      <div className="space-y-2">
                        <h4 className="font-extrabold text-slate-800 uppercase tracking-wider text-[11px]">
                          Ca trực phân công ({docShifts.length})
                        </h4>
                        {docShifts.length === 0 ? (
                          <p className="text-slate-400 italic">Chưa có ca trực được phân công.</p>
                        ) : (
                          <div className="border border-slate-200 rounded-xl overflow-y-auto max-h-[280px] custom-scrollbar-panel">
                            <table className="w-full text-left">
                              <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 sticky top-0 z-10 shadow-[0_1px_0_0_#e2e8f0]">
                                <tr>
                                  <th className="p-2.5">Ngày</th>
                                  <th className="p-2.5">Loại ca</th>
                                  <th className="p-2.5">Khung giờ</th>
                                  <th className="p-2.5">Phòng</th>
                                  <th className="p-2.5 text-center">Đã đặt / Tối đa</th>
                                  <th className="p-2.5">Trạng thái</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100">
                                {docShifts.map((s) => (
                                  <tr key={s.id}>
                                    <td className="p-2.5 font-mono">{s.date}</td>
                                    <td className="p-2.5 font-semibold">{s.shiftType || 'Ca sáng'}</td>
                                    <td className="p-2.5 font-mono">{s.timeSlot}</td>
                                    <td className="p-2.5">{s.room || doc.room || '-'}</td>
                                    <td className="p-2.5 text-center font-mono font-bold">
                                      {s.currentPatients}/{s.maxPatients}
                                    </td>
                                    <td className="p-2.5">{s.status || 'Đang mở'}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>

                      <div className="space-y-2">
                        <h4 className="font-extrabold text-slate-800 uppercase tracking-wider text-[11px]">
                          Lịch sử bệnh nhân khám ({docBookings.length})
                        </h4>
                        {docBookings.length === 0 ? (
                          <p className="text-slate-400 italic">Chưa có lượt đặt khám nào.</p>
                        ) : (
                          <div className="border border-slate-200 rounded-xl overflow-y-auto max-h-[280px] custom-scrollbar-panel">
                            <table className="w-full text-left">
                              <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 sticky top-0 z-10 shadow-[0_1px_0_0_#e2e8f0]">
                                <tr>
                                  <th className="p-2.5">Bệnh nhân</th>
                                  <th className="p-2.5">Ngày &amp; Giờ</th>
                                  <th className="p-2.5">Trạng thái</th>
                                  <th className="p-2.5 text-right">Viện phí</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100">
                                {docBookings.map((b) => (
                                  <tr key={b.id}>
                                    <td className="p-2.5">
                                      <strong className="text-slate-900 block">{b.patientName}</strong>
                                      <span className="text-[11px] text-slate-500">{b.patientPhone}</span>
                                    </td>
                                    <td className="p-2.5 font-mono">
                                      {b.appointmentDate} · {b.appointmentTime}
                                    </td>
                                    <td className="p-2.5 font-semibold">
                                      {BOOKING_STATUS_LABELS[b.status] || b.status}
                                    </td>
                                    <td className="p-2.5 text-right font-mono font-bold text-teal-700">
                                      {(b.paymentAmount || 120000).toLocaleString('vi-VN')} đ (
                                      {b.paymentStatus === 'Paid' ? 'Đã thu' : 'Chưa thu'})
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    </>
                  );
                })()}

              {rowDetail.kind === 'department' &&
                (() => {
                  const dept = departments.find((d) => d.id === rowDetail.departmentId);
                  const deptDocs = doctors.filter((d) => d.specialtyId === rowDetail.departmentId);
                  const deptBookings = bookings.filter((b) => b.departmentId === rowDetail.departmentId);
                  if (!dept) return <p className="text-slate-500">Không tìm thấy chuyên khoa.</p>;
                  return (
                    <>
                      <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
                        <strong className="text-sm text-slate-900 block">{dept.name}</strong>
                        <p className="text-slate-600 leading-relaxed">{dept.description}</p>
                      </div>

                      <div className="space-y-2">
                        <h4 className="font-extrabold text-slate-800 uppercase tracking-wider text-[11px]">
                          Đội ngũ bác sĩ thuộc khoa ({deptDocs.length})
                        </h4>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {deptDocs.map((d) => (
                            <div
                              key={d.id}
                              className="p-3 border border-slate-200 rounded-xl flex items-center justify-between gap-2"
                            >
                              <div>
                                <strong className="text-slate-900 block">{d.name}</strong>
                                <span className="text-[11px] text-slate-500">
                                  {d.title} · {d.room || 'Phòng khám'}
                                </span>
                              </div>
                              <span
                                className={`px-2 py-0.5 rounded border text-[11px] font-semibold ${getStatusClass(
                                  d.workStatus || 'Đang làm việc'
                                )}`}
                              >
                                {d.workStatus || 'Đang làm việc'}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-2">
                        <h4 className="font-extrabold text-slate-800 uppercase tracking-wider text-[11px]">
                          Danh sách hồ sơ khám của khoa ({deptBookings.length})
                        </h4>
                        {deptBookings.length === 0 ? (
                          <p className="text-slate-400 italic">Chưa có hồ sơ khám thuộc khoa này.</p>
                        ) : (
                          <div className="border border-slate-200 rounded-xl overflow-y-auto max-h-[280px] custom-scrollbar-panel">
                            <table className="w-full text-left">
                              <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 sticky top-0 z-10 shadow-[0_1px_0_0_#e2e8f0]">
                                <tr>
                                  <th className="p-2.5">Bệnh nhân</th>
                                  <th className="p-2.5">Bác sĩ</th>
                                  <th className="p-2.5">Ngày khám</th>
                                  <th className="p-2.5">Trạng thái</th>
                                  <th className="p-2.5 text-right">Thanh toán</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100">
                                {deptBookings.map((b) => (
                                  <tr key={b.id}>
                                    <td className="p-2.5 font-bold text-slate-900">{b.patientName}</td>
                                    <td className="p-2.5">{b.doctorName}</td>
                                    <td className="p-2.5 font-mono">{b.appointmentDate}</td>
                                    <td className="p-2.5">
                                      {BOOKING_STATUS_LABELS[b.status] || b.status}
                                    </td>
                                    <td className="p-2.5 text-right font-mono font-bold text-teal-700">
                                      {(b.paymentAmount || 120000).toLocaleString('vi-VN')} đ
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    </>
                  );
                })()}

              {(rowDetail.kind === 'status' || rowDetail.kind === 'payment') &&
                (() => {
                  const list =
                    rowDetail.kind === 'status'
                      ? filteredBookings.filter((b) => b.status === rowDetail.statusKey)
                      : rowDetail.paymentKey === 'Unpaid'
                      ? filteredBookings.filter((b) => b.paymentStatus !== 'Paid')
                      : filteredBookings.filter(
                          (b) => b.paymentStatus === 'Paid' && b.paymentMethod === rowDetail.paymentKey
                        );

                  if (list.length === 0) {
                    return (
                      <div className="p-8 text-center text-slate-400">
                        Không có hồ sơ hoặc giao dịch nào thuộc nhóm này.
                      </div>
                    );
                  }

                  return (
                    <div className="border border-slate-200 rounded-xl overflow-y-auto max-h-[420px] custom-scrollbar-panel">
                      <table className="w-full text-left">
                        <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 sticky top-0 z-10 shadow-[0_1px_0_0_#e2e8f0]">
                          <tr>
                            <th className="p-2.5">Mã / Bệnh nhân</th>
                            <th className="p-2.5">Khoa / Bác sĩ</th>
                            <th className="p-2.5">Ngày &amp; Giờ</th>
                            <th className="p-2.5">Trạng thái</th>
                            <th className="p-2.5 text-right">Số tiền</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {list.map((b) => (
                            <tr key={b.id} className="hover:bg-slate-50">
                              <td className="p-2.5">
                                <strong className="text-slate-900 block">{b.patientName}</strong>
                                <span className="text-[11px] font-mono text-slate-500">
                                  {b.id} · {b.patientPhone}
                                </span>
                              </td>
                              <td className="p-2.5">
                                <span className="block font-semibold text-teal-700">
                                  {b.departmentName}
                                </span>
                                <span className="text-[11px] text-slate-500">{b.doctorName}</span>
                              </td>
                              <td className="p-2.5 font-mono">
                                {b.appointmentDate} · {b.appointmentTime}
                              </td>
                              <td className="p-2.5 font-semibold">
                                {BOOKING_STATUS_LABELS[b.status] || b.status}
                              </td>
                              <td className="p-2.5 text-right font-mono font-bold text-teal-700">
                                {(b.paymentAmount || 120000).toLocaleString('vi-VN')} đ
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  );
                })()}

              {rowDetail.kind === 'shift' &&
                (() => {
                  const list = filteredSchedules.filter(
                    (s) => (s.shiftType || 'Ca sáng') === rowDetail.shiftType
                  );
                  if (list.length === 0) {
                    return (
                      <div className="p-8 text-center text-slate-400">
                        Hiện chưa có ca trực nào thuộc loại "{rowDetail.shiftType}".
                      </div>
                    );
                  }
                  return (
                    <div className="border border-slate-200 rounded-xl overflow-y-auto max-h-[420px] custom-scrollbar-panel">
                      <table className="w-full text-left">
                        <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 sticky top-0 z-10 shadow-[0_1px_0_0_#e2e8f0]">
                          <tr>
                            <th className="p-3">Bác sĩ trực</th>
                            <th className="p-3">Khoa / Phòng</th>
                            <th className="p-3">Ngày trực</th>
                            <th className="p-3">Khung giờ</th>
                            <th className="p-3 text-center">Đã đặt / Tối đa</th>
                            <th className="p-3">Trạng thái</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {list.map((s) => (
                            <tr key={s.id} className="hover:bg-slate-50">
                              <td className="p-3 font-bold text-slate-900">{s.doctorName}</td>
                              <td className="p-3">
                                <span className="block">{s.departmentName || 'Chuyên khoa'}</span>
                                <span className="text-[11px] text-slate-500">{s.room || '-'}</span>
                              </td>
                              <td className="p-3 font-mono">{s.date}</td>
                              <td className="p-3 font-mono">{s.timeSlot}</td>
                              <td className="p-3 text-center font-mono font-bold text-teal-700">
                                {s.currentPatients} / {s.maxPatients}
                              </td>
                              <td className="p-3 font-semibold">{s.status || 'Đang mở'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  );
                })()}

              {rowDetail.kind === 'medicine' &&
                (() => {
                  const med = medicines.find((m) => m.id === rowDetail.medicineId);
                  if (!med) return <p className="text-slate-500">Không tìm thấy thuốc.</p>;
                  return (
                    <div className="space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
                          <span className="text-[11px] font-bold uppercase text-slate-400">
                            Thông tin biệt dược
                          </span>
                          <p className="text-sm font-extrabold text-slate-900">{med.name}</p>
                          <p>
                            <strong>Mã thuốc:</strong>{' '}
                            <span className="font-mono text-teal-700">{med.id}</span>
                          </p>
                          <p>
                            <strong>Nhóm thuốc:</strong> {med.type}
                          </p>
                          <p>
                            <strong>Khoa quản lý:</strong> {med.specialtyName || 'Kho chung'}
                          </p>
                        </div>
                        <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
                          <span className="text-[11px] font-bold uppercase text-slate-400">
                            Tồn kho &amp; Giá bán
                          </span>
                          <p>
                            <strong>Số lượng tồn:</strong>{' '}
                            <span className="font-mono font-extrabold text-rose-700 text-sm">
                              {med.stock} {med.unit}
                            </span>
                          </p>
                          <p>
                            <strong>Đơn giá:</strong>{' '}
                            <span className="font-mono font-bold">
                              {med.price.toLocaleString('vi-VN')} đ / {med.unit}
                            </span>
                          </p>
                          <p>
                            <strong>Ngày nhập / Hạn dùng:</strong> {med.entryDate || '-'} →{' '}
                            <span className="text-rose-600 font-bold">{med.expiryDate || '-'}</span>
                          </p>
                          <p>
                            <strong>Trạng thái:</strong>{' '}
                            <span className="font-bold text-amber-700">
                              {med.status || 'Còn hàng'}
                            </span>
                          </p>
                        </div>
                      </div>
                      <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 space-y-1">
                        <strong>Hướng dẫn sử dụng &amp; Khuyến nghị kho:</strong>
                        <p>{med.usage || 'Chưa có hướng dẫn chi tiết.'}</p>
                        <p className="text-[11px] pt-1">
                          Thuốc đang dưới ngưỡng tồn an toàn (&lt;120 {med.unit}) hoặc cần rà soát bổ sung lô nhập mới.
                        </p>
                      </div>
                    </div>
                  );
                })()}
            </div>

            <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex justify-end">
              <button
                type="button"
                onClick={() => setRowDetail(null)}
                className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl cursor-pointer"
              >
                Đóng chi tiết
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
