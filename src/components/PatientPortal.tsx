/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import {
  Calendar,
  CheckCircle2,
  AlertCircle,
  QrCode,
  CreditCard,
  Stethoscope,
  Search,
  UserCog,
  User,
  Phone,
  Mail,
  FileText,
  MapPin,
  KeyRound,
  Eye,
  EyeOff,
  Globe,
  Save,
  ShieldCheck,
  Pill,
  RotateCcw,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Booking } from '../types';
import MedicalRecordImagesViewer from './MedicalRecordImagesViewer';
import VietQrPaymentCard from './VietQrPaymentCard';
import PrescriptionsTablePanel, { PrescriptionDetailModal } from './PrescriptionsTablePanel';
import {
  BHYT_HINT,
  CCCD_HINT,
  COUNTRY_DIAL_CODES,
  FOREIGN_PHONE_HINT,
  PASSPORT_HINT,
  PASSWORD_HINT,
  PHONE_HINT,
  formatInternationalPhone,
  parseInternationalPhone,
  sanitizeBhytInput,
  sanitizeCccdInput,
  sanitizeDialCodeInput,
  sanitizeForeignLocalPhoneInput,
  sanitizePassportInput,
  sanitizePhoneInput,
  validateBhyt,
  validateCccd,
  validatePassword,
  validatePhone,
} from '../utils/validation';

export default function PatientPortal() {
  const { currentUser, bookings, medicines, confirmPayment, updateOwnProfile, notify } = useApp();
  const [activeTab, setActiveTab] = useState<'appointments' | 'prescriptions' | 'profile'>('appointments');
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const [detailModalBooking, setDetailModalBooking] = useState<Booking | null>(null);
  const [historySearchInput, setHistorySearchInput] = useState('');
  const [historyDateInput, setHistoryDateInput] = useState('');
  const [historySearchApplied, setHistorySearchApplied] = useState('');
  const [historyDateApplied, setHistoryDateApplied] = useState('');
  const [showPayModal, setShowPayModal] = useState<Booking | null>(null);
  const [payMethod, setPayMethod] = useState<'Chuyển khoản' | 'Ví điện tử'>('Chuyển khoản');
  const [isProcessingPay, setIsProcessingPay] = useState(false);
  const [paySuccessMsg, setPaySuccessMsg] = useState('');
  const isMountedRef = useRef(true);

  // Personal account management form state
  const [isForeignProfile, setIsForeignProfile] = useState(false);
  const [profileDialCode, setProfileDialCode] = useState('+82');
  const [customProfileDialCode, setCustomProfileDialCode] = useState('+');
  const [profileFullName, setProfileFullName] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [profileDob, setProfileDob] = useState('');
  const [profileGender, setProfileGender] = useState<'Nam' | 'Nữ' | 'Khác'>('Nam');
  const [profileCccd, setProfileCccd] = useState('');
  const [profileInsurance, setProfileInsurance] = useState('');
  const [profileEmail, setProfileEmail] = useState('');
  const [profileAddress, setProfileAddress] = useState('');

  // Optional password change state
  const [wantChangePassword, setWantChangePassword] = useState(false);
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmNewPw, setConfirmNewPw] = useState('');
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [profileSuccess, setProfileSuccess] = useState('');
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Sync form fields from currentUser whenever currentUser changes
  useEffect(() => {
    if (!currentUser) return;
    const parsed = parseInternationalPhone(currentUser.phone || currentUser.username || '');
    setIsForeignProfile(parsed.isForeign);
    if (parsed.isForeign) {
      const inPreset = COUNTRY_DIAL_CODES.some((c) => c.code === parsed.dialCode);
      setProfileDialCode(inPreset ? parsed.dialCode : 'custom');
      if (!inPreset) setCustomProfileDialCode(parsed.dialCode);
    } else {
      setProfileDialCode('+82');
      setCustomProfileDialCode('+');
    }
    setProfileFullName(currentUser.fullName || '');
    setProfilePhone(parsed.localNumber);
    setProfileDob(currentUser.dob || '');
    setProfileGender(currentUser.gender || 'Nam');
    setProfileCccd(currentUser.cccd || '');
    setProfileInsurance(currentUser.insuranceCode || '');
    setProfileEmail(currentUser.email || '');
    setProfileAddress(currentUser.address || '');
  }, [currentUser]);

  // Strictly filter bookings belonging ONLY to current logged-in patient (account ID, phone, username, or CCCD)
  const patientBookings = bookings.filter((b) => {
    if (!currentUser) return false;
    if (b.patientAccountId && b.patientAccountId === currentUser.id) return true;
    const userPhone = (currentUser.phone || '').trim().toLowerCase();
    const userName = (currentUser.username || '').trim().toLowerCase();
    const bPhone = (b.patientPhone || '').trim().toLowerCase();
    if (userPhone && bPhone && bPhone === userPhone) return true;
    if (userName && bPhone && bPhone === userName) return true;
    const userCccd = (currentUser.cccd || '').trim().toUpperCase();
    const bCccd = (b.cccd || '').trim().toUpperCase();
    if (userCccd && bCccd && bCccd === userCccd) return true;
    return false;
  });

  const activeAppointments = patientBookings.filter(b => b.status !== 'Completed' && b.status !== 'Cancelled');
  const pastAppointments = patientBookings
    .filter(b => b.status === 'Completed' || b.status === 'Cancelled')
    .sort((a, b) => `${b.appointmentDate} ${b.appointmentTime}`.localeCompare(`${a.appointmentDate} ${a.appointmentTime}`));

  const patientPrescriptionsCount = patientBookings.filter(
    (b) => b.status === 'Completed' && (b.examinationResult?.medicines?.length || 0) > 0
  ).length;

  const effectiveHistoryQuery = (historySearchInput || historySearchApplied).trim().toLowerCase();
  const effectiveHistoryDate = historyDateInput || historyDateApplied;

  const filteredPastAppointments = pastAppointments.filter((b) => {
    if (effectiveHistoryDate && b.appointmentDate !== effectiveHistoryDate) return false;
    if (!effectiveHistoryQuery) return true;
    const medsText = (b.examinationResult?.medicines || []).map((m) => m.name).join(' ').toLowerCase();
    return (
      b.id.toLowerCase().includes(effectiveHistoryQuery) ||
      b.departmentName.toLowerCase().includes(effectiveHistoryQuery) ||
      b.doctorName.toLowerCase().includes(effectiveHistoryQuery) ||
      b.appointmentDate.toLowerCase().includes(effectiveHistoryQuery) ||
      (b.examinationResult?.diagnosis || '').toLowerCase().includes(effectiveHistoryQuery) ||
      medsText.includes(effectiveHistoryQuery)
    );
  });

  const handleSearchHistory = (e: React.FormEvent) => {
    e.preventDefault();
    setHistorySearchApplied(historySearchInput);
    setHistoryDateApplied(historyDateInput);
  };

  const handleResetHistoryFilter = () => {
    setHistorySearchInput('');
    setHistoryDateInput('');
    setHistorySearchApplied('');
    setHistoryDateApplied('');
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingProfile) return;
    setProfileError('');
    setProfileSuccess('');

    if (!profileFullName.trim()) {
      setProfileError('Vui lòng nhập họ và tên bệnh nhân!');
      return;
    }

    const activeDial = profileDialCode === 'custom' ? customProfileDialCode : profileDialCode;
    const formattedPhone = isForeignProfile
      ? formatInternationalPhone(activeDial, profilePhone)
      : profilePhone.trim();

    const phoneErr = validatePhone(formattedPhone, isForeignProfile);
    if (phoneErr) {
      setProfileError(phoneErr);
      return;
    }

    if (profileCccd.trim()) {
      const cccdErr = validateCccd(profileCccd, false, isForeignProfile);
      if (cccdErr) {
        setProfileError(cccdErr);
        return;
      }
    }

    if (profileInsurance.trim()) {
      const bhytErr = validateBhyt(profileInsurance, false);
      if (bhytErr) {
        setProfileError(bhytErr);
        return;
      }
    }

    if (wantChangePassword) {
      if (!currentPw) {
        setProfileError('Vui lòng nhập mật khẩu hiện tại để đổi mật khẩu mới!');
        return;
      }
      const pwErr = validatePassword(newPw);
      if (pwErr) {
        setProfileError(pwErr);
        return;
      }
      if (newPw !== confirmNewPw) {
        setProfileError('Xác nhận mật khẩu mới chưa khớp!');
        return;
      }
    }

    setIsSavingProfile(true);
    try {
      await updateOwnProfile({
        fullName: profileFullName.trim(),
        phone: formattedPhone,
        email: profileEmail.trim(),
        dob: profileDob,
        gender: profileGender,
        cccd: profileCccd.trim().toUpperCase(),
        insuranceCode: profileInsurance.trim().toUpperCase(),
        address: profileAddress.trim(),
        currentPassword: wantChangePassword ? currentPw : undefined,
        newPassword: wantChangePassword ? newPw.trim() : undefined,
      });
      if (!isMountedRef.current) return;
      setProfileSuccess('Đã cập nhật thông tin tài khoản cá nhân và đồng bộ với hồ sơ khám!');
      notify('Cập nhật thông tin tài khoản cá nhân thành công!', 'success');
      if (wantChangePassword) {
        setWantChangePassword(false);
        setCurrentPw('');
        setNewPw('');
        setConfirmNewPw('');
      }
    } catch (err: any) {
      if (!isMountedRef.current) return;
      setProfileError(err?.message || 'Không thể cập nhật thông tin tài khoản.');
    } finally {
      if (isMountedRef.current) setIsSavingProfile(false);
    }
  };

  const handleOnlinePaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!showPayModal || isProcessingPay) return;
    setIsProcessingPay(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 600));
      await confirmPayment(showPayModal.id, payMethod, showPayModal.paymentAmount || 120000);
      if (!isMountedRef.current) return;
      setIsProcessingPay(false);
      setPaySuccessMsg('Thanh toán viện phí trực tuyến thành công!');
      setTimeout(() => {
        if (!isMountedRef.current) return;
        setPaySuccessMsg('');
        setShowPayModal(null);
      }, 1400);
    } catch (err: any) {
      if (!isMountedRef.current) return;
      setIsProcessingPay(false);
      notify(err?.message || 'Không thể xác nhận thanh toán. Vui lòng thử lại.', 'error');
    }
  };

  const getStatusBadge = (status: Booking['status']) => {
    switch (status) {
      case 'Pending':
        return <span className="px-2 py-0.5 rounded-full text-[10px] bg-amber-50 text-amber-700 font-bold border border-amber-100">Chờ duyệt</span>;
      case 'Confirmed':
        return <span className="px-2 py-0.5 rounded-full text-[10px] bg-blue-50 text-blue-700 font-bold border border-blue-100">Đã xác nhận</span>;
      case 'Checked-In':
        return <span className="px-2 py-0.5 rounded-full text-[10px] bg-indigo-50 text-indigo-700 font-bold border border-indigo-100">Đã Check-in ({status})</span>;
      case 'Completed':
        return <span className="px-2 py-0.5 rounded-full text-[10px] bg-emerald-50 text-emerald-700 font-bold border border-emerald-100">Hoàn thành</span>;
      case 'Cancelled':
        return <span className="px-2 py-0.5 rounded-full text-[10px] bg-red-50 text-red-700 font-bold border border-red-100">Đã hủy</span>;
      default:
        return null;
    }
  };

  const formatPrice = (num?: number) => {
    if (!num) return '120.000 đ';
    return num.toLocaleString('vi-VN') + ' đ';
  };

  const todayStr = new Date().toISOString().split('T')[0];
  const isMissingKeyDemographics = !currentUser?.dob || !currentUser?.cccd;

  return (
    <div className="space-y-6 text-left">
      {/* Header Welcome Block */}
      <div className="bg-gradient-to-r from-teal-700 to-emerald-700 p-6 md:p-8 rounded-3xl text-white shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-2">
          <span className="text-[10px] font-extrabold uppercase bg-white/20 px-2.5 py-1 rounded-full text-white tracking-widest w-fit block">
            Cổng Thông Tin Bệnh Nhân
          </span>
          <h2 className="text-xl md:text-2xl font-extrabold">Chào mừng trở lại, {currentUser?.fullName}!</h2>
          <p className="text-xs text-teal-100/90 leading-relaxed max-w-2xl">
            Nơi quản lý thông tin tài khoản cá nhân, theo dõi lịch khám, hồ sơ bệnh án điện tử, nhận đơn thuốc và thanh toán viện phí trực tuyến tại Bệnh viện Đa khoa Thủy Nguyên.
          </p>
          <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] text-teal-50">
            <span className="bg-white/15 px-2.5 py-1 rounded-lg font-mono">
              SĐT: {currentUser?.phone || currentUser?.username}
            </span>
            <span className="bg-white/15 px-2.5 py-1 rounded-lg font-mono">
              Ngày sinh: {currentUser?.dob || 'Chưa cập nhật'}
            </span>
            <span className="bg-white/15 px-2.5 py-1 rounded-lg font-mono">
              CCCD/HC: {currentUser?.cccd || 'Chưa cập nhật'}
            </span>
            {currentUser?.insuranceCode && (
              <span className="bg-white/15 px-2.5 py-1 rounded-lg font-mono">
                BHYT: {currentUser.insuranceCode}
              </span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <div className="bg-white/10 p-4 rounded-2xl flex flex-col items-center justify-center border border-white/10 text-center min-w-[130px]">
            <span className="text-[10px] uppercase font-bold tracking-wider text-teal-200">Mã Bệnh Nhân</span>
            <strong className="text-sm font-mono tracking-tight mt-1">{currentUser?.id?.replace('ACC-', 'BN')}</strong>
          </div>
        </div>
      </div>

      {/* Prompt banner if patient hasn't completed DOB or ID */}
      {isMissingKeyDemographics && activeTab !== 'profile' && (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-900">
          <div className="flex items-start gap-2.5">
            <AlertCircle size={17} className="text-amber-600 shrink-0 mt-0.5" />
            <div>
              <strong className="block font-extrabold">Hồ sơ cá nhân của bạn chưa đầy đủ thông tin hành chính</strong>
              <span className="text-[11px] text-amber-800">
                Cập nhật sẵn ngày tháng năm sinh, số CCCD/Hộ chiếu, thẻ BHYT và địa chỉ để tự động điền khi đặt lịch khám nhanh chóng.
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl text-xs cursor-pointer shrink-0 transition-colors"
          >
            Cập nhật ngay →
          </button>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="bg-white p-1.5 rounded-2xl border border-slate-200 shadow-xs inline-flex flex-wrap gap-1.5">
        <button
          id="patient-tab-appointments"
          type="button"
          onClick={() => setActiveTab('appointments')}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
            activeTab === 'appointments'
              ? 'bg-teal-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
          }`}
        >
          <Calendar size={15} />
          <span>Lịch Khám &amp; Hồ Sơ Bệnh Án ({patientBookings.length})</span>
        </button>
        <button
          id="patient-tab-prescriptions"
          type="button"
          onClick={() => setActiveTab('prescriptions')}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
            activeTab === 'prescriptions'
              ? 'bg-teal-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
          }`}
        >
          <Pill size={15} />
          <span>Bảng Đơn Thuốc &amp; HDSD ({patientPrescriptionsCount})</span>
        </button>
        <button
          id="patient-tab-profile"
          type="button"
          onClick={() => {
            setProfileError('');
            setProfileSuccess('');
            setActiveTab('profile');
          }}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
            activeTab === 'profile'
              ? 'bg-teal-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
          }`}
        >
          <UserCog size={15} />
          <span>Quản Lý Tài Khoản Cá Nhân</span>
        </button>
      </div>

      {/* TAB 1: APPOINTMENTS & MEDICAL RECORDS */}
      {activeTab === 'appointments' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left column: List of Bookings */}
          <div className="lg:col-span-7 min-w-0 space-y-6">
            {/* Active Appointments panel */}
            <div className="bg-white p-4 sm:p-6 rounded-3xl border border-gray-200 shadow-sm space-y-4">
              <h3 className="text-xs font-extrabold text-gray-800 uppercase tracking-wider flex items-center gap-1.5">
                <Calendar size={15} className="text-teal-600" />
                <span>Lịch Khám Đang Chờ ({activeAppointments.length})</span>
              </h3>

              {activeAppointments.length === 0 ? (
                <div className="py-8 text-center text-gray-400 text-xs">
                  Không có lịch khám nào đang chờ thực hiện.
                </div>
              ) : (
                <div className="space-y-3">
                  {activeAppointments.map((b) => (
                    <div key={b.id} className="p-4 bg-slate-50 hover:bg-slate-100/70 border border-slate-200 rounded-2xl transition-all">
                      <div className="flex justify-between items-start mb-2.5">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[9px] bg-slate-200 text-gray-700 px-1.5 py-0.5 rounded font-bold">
                            {b.id}
                          </span>
                          {b.queueNumber && (
                            <span className="font-mono text-[9px] bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded font-bold">
                              STT: {b.queueNumber}
                            </span>
                          )}
                        </div>
                        {getStatusBadge(b.status)}
                      </div>
                      <div className="text-xs space-y-1.5 text-gray-600">
                        <p className="font-bold text-gray-800 text-sm">{b.patientName}</p>
                        <p><span className="text-gray-400">Khoa khám:</span> <strong className="text-teal-700 font-semibold">{b.departmentName}</strong></p>
                        <p><span className="text-gray-400">Bác sĩ:</span> {b.doctorName}</p>
                        <p className="font-mono text-indigo-700"><span className="text-gray-400 font-sans">Thời gian:</span> {b.appointmentTime} - {b.appointmentDate}</p>
                      </div>

                      {/* Action buttons (Pay only if billed at hospital after check-in/exam) */}
                      <div className="mt-3.5 pt-3 border-t border-slate-200 flex flex-wrap justify-between items-center gap-2">
                        <span className="text-[10px] text-gray-400">
                          {b.paymentStatus === 'Paid' ? (
                            <span className="text-emerald-600 font-bold flex items-center gap-0.5">✔ Đã nộp viện phí</span>
                          ) : (b.status === 'Checked-In' || b.status === 'Completed') && (b.paymentAmount || 0) > 0 ? (
                            <span className="text-red-500 font-bold flex items-center gap-0.5">● Chưa nộp phí: {formatPrice(b.paymentAmount)}</span>
                          ) : (
                            <span className="text-teal-700 font-semibold">✓ Đăng ký miễn phí · Thanh toán tại bệnh viện nếu phát sinh</span>
                          )}
                        </span>
                        <div className="flex flex-wrap gap-2">
                          {b.paymentStatus === 'Unpaid' &&
                            (b.status === 'Checked-In' || b.status === 'Completed') &&
                            (b.paymentAmount || 0) > 0 && (
                              <button
                                onClick={() => setShowPayModal(b)}
                                className="px-3.5 py-1.5 bg-teal-600 hover:bg-teal-700 text-white text-[10px] font-bold rounded-lg cursor-pointer transition-colors shadow-sm shadow-teal-50"
                              >
                                Đóng phí trực tuyến
                              </button>
                            )}
                          <button
                            onClick={() => {
                              setSelectedBooking(b);
                            }}
                            className="px-3 py-1.5 border border-slate-200 hover:bg-slate-100 text-slate-700 text-[10px] font-bold rounded-lg cursor-pointer transition-colors"
                          >
                            Chi tiết
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Past/Completed Appointments panel */}
            <div className="bg-white p-4 sm:p-6 rounded-3xl border border-gray-200 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <h3 className="text-xs font-extrabold text-gray-800 uppercase tracking-wider flex items-center gap-1.5">
                  <CheckCircle2 size={15} className="text-emerald-600" />
                  <span>
                    Lịch Sử Khám &amp; Nhận Đơn Thuốc ({filteredPastAppointments.length}
                    {filteredPastAppointments.length !== pastAppointments.length
                      ? `/${pastAppointments.length}`
                      : ''}
                    )
                  </span>
                </h3>
                {patientPrescriptionsCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('prescriptions')}
                    className="text-[11px] font-bold text-teal-700 hover:text-teal-800 inline-flex items-center gap-1 cursor-pointer self-start sm:self-auto"
                  >
                    <Pill size={13} />
                    <span>Mở bảng đơn thuốc riêng →</span>
                  </button>
                )}
              </div>

              {/* Search by keyword & date in History */}
              <form
                onSubmit={handleSearchHistory}
                className="p-3 bg-slate-50 border border-slate-200 rounded-2xl flex flex-col sm:flex-row items-stretch sm:items-center gap-2 text-xs"
              >
                <div className="relative flex-1 min-w-0">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    id="patient-history-search-input"
                    type="text"
                    placeholder="Tìm tên thuốc, bác sĩ, chẩn đoán, mã phiếu..."
                    value={historySearchInput}
                    onChange={(e) => setHistorySearchInput(e.target.value)}
                    className="w-full pl-8.5 pr-3 py-2 bg-white border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <input
                    id="patient-history-date-input"
                    type="date"
                    title="Tìm lịch sử theo ngày khám"
                    value={historyDateInput}
                    onChange={(e) => setHistoryDateInput(e.target.value)}
                    className="px-2.5 py-2 bg-white border border-slate-200 rounded-xl text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                  <button
                    id="patient-history-search-btn"
                    type="submit"
                    className="px-3.5 py-2 bg-teal-600 hover:bg-teal-700 text-white font-bold rounded-xl text-xs inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <Search size={13} />
                    <span>Tìm kiếm</span>
                  </button>
                  {(historySearchInput || historyDateInput) && (
                    <button
                      type="button"
                      onClick={handleResetHistoryFilter}
                      title="Xóa bộ lọc tìm kiếm"
                      className="p-2 bg-white border border-slate-200 hover:bg-slate-100 text-slate-600 rounded-xl cursor-pointer shrink-0"
                    >
                      <RotateCcw size={13} />
                    </button>
                  )}
                </div>
              </form>

              {pastAppointments.length === 0 ? (
                <div className="py-8 text-center text-gray-400 text-xs text-left">
                  Chưa có lịch sử kết luận khám hoặc đơn thuốc nào được ghi nhận.
                </div>
              ) : filteredPastAppointments.length === 0 ? (
                <div className="py-8 text-center text-slate-400 text-xs">
                  Không tìm thấy lịch sử khám phù hợp với ngày hoặc từ khóa đã nhập.
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredPastAppointments.map((b) => (
                    <div
                      key={b.id}
                      id={`past-booking-${b.id}`}
                      onClick={() => setSelectedBooking(b)}
                      className={`p-4 border rounded-2xl transition-all text-left cursor-pointer ${
                        selectedBooking && selectedBooking.id === b.id
                          ? 'border-emerald-500 bg-emerald-50/20'
                          : 'border-slate-200 hover:border-slate-300 bg-slate-50/40'
                      }`}
                    >
                      <div className="flex justify-between items-start gap-2 mb-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-[9px] bg-slate-200 text-gray-600 px-1.5 py-0.5 rounded font-bold">
                            HĐ: {b.id}
                          </span>
                          <span className="font-mono text-[10px] bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded font-semibold">
                            {b.appointmentDate} · {b.appointmentTime}
                          </span>
                        </div>
                        {getStatusBadge(b.status)}
                      </div>
                      <div className="text-xs space-y-1 text-gray-700">
                        <p className="font-bold text-gray-800 text-sm">{b.patientName}</p>
                        <p><span className="text-gray-400">Khoa khám:</span> {b.departmentName}</p>
                        <p><span className="text-gray-400">Bác sĩ kết luận:</span> <strong>{b.doctorName}</strong></p>
                        {b.examinationResult?.diagnosis && (
                          <p className="text-emerald-800 bg-emerald-50/50 p-2 rounded-lg mt-1 border border-emerald-100/50">
                            <span className="font-bold block text-[10px]">Chẩn đoán:</span>
                            <span className="text-[11px] font-medium">{b.examinationResult.diagnosis}</span>
                          </p>
                        )}
                      </div>
                      {b.status === 'Completed' && b.examinationResult && (
                        <div className="mt-3 pt-2.5 border-t border-slate-200/70 flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] text-slate-500 font-medium">
                            {b.examinationResult.medicines && b.examinationResult.medicines.length > 0
                              ? `Có ${b.examinationResult.medicines.length} loại thuốc trong đơn`
                              : 'Khám không kê đơn thuốc'}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedBooking(b);
                              setDetailModalBooking(b);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-[11px] font-bold cursor-pointer shadow-xs"
                          >
                            <Pill size={12} />
                            <span>Xem chi tiết đơn thuốc &amp; HDSD</span>
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right column: E-Ticket or Prescription View */}
          <div className="lg:col-span-5 min-w-0 space-y-6">
            {selectedBooking ? (
              <div className="bg-white border-2 border-indigo-100 rounded-3xl p-4 sm:p-6 shadow-sm space-y-6 relative overflow-hidden">
                <div className="absolute top-0 right-0 w-24 h-24 bg-indigo-50 rounded-bl-full -z-10 opacity-70" />

                <div className="flex justify-between items-center border-b border-gray-100 pb-3">
                  <span className="text-xs font-bold text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-full uppercase tracking-wider">
                    Chi Tiết Hồ Sơ Y Tế
                  </span>
                  <button
                    onClick={() => setSelectedBooking(null)}
                    className="text-xs text-gray-400 hover:text-gray-600 cursor-pointer"
                  >
                    Đóng [x]
                  </button>
                </div>

                {/* Patient Basic Info */}
                <div className="space-y-3.5">
                  <div className="space-y-1">
                    <span className="text-[9px] font-bold text-gray-400 uppercase tracking-widest">Tiền sử / Bệnh nhân</span>
                    <p className="text-sm font-extrabold text-gray-800">{selectedBooking.patientName}</p>
                    <p className="text-xs text-gray-500 font-mono">Sinh ngày: {selectedBooking.dob} | Giới tính: {selectedBooking.gender}</p>
                    {selectedBooking.cccd && <p className="text-[11px] text-slate-500 font-mono">CCCD/HC: {selectedBooking.cccd}</p>}
                    {selectedBooking.insuranceCode && <p className="text-[11px] text-slate-500 font-mono">Thẻ BHYT: {selectedBooking.insuranceCode}</p>}
                  </div>

                  {selectedBooking.status === 'Completed' && selectedBooking.examinationResult ? (
                    <div className="space-y-4 pt-3 border-t border-gray-100">
                      <div className="p-3.5 bg-emerald-50/50 border border-emerald-100 rounded-2xl text-xs space-y-2 text-slate-700">
                        <div className="flex items-center gap-1 text-emerald-800 font-bold">
                          <Stethoscope size={14} />
                          <span>KẾT LUẬN LÂM SÀNG BÁC SĨ</span>
                        </div>
                        <p><strong>Triệu chứng:</strong> {selectedBooking.examinationResult.symptoms}</p>
                        <p><strong>Chẩn đoán:</strong> <span className="text-emerald-700 font-extrabold">{selectedBooking.examinationResult.diagnosis}</span></p>
                        {selectedBooking.examinationResult.doctorNote && (
                          <p className="p-2 bg-white rounded-lg border border-slate-100 text-slate-500 italic">
                            "Dặn dò: {selectedBooking.examinationResult.doctorNote}"
                          </p>
                        )}
                      </div>

                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2 text-xs font-bold text-gray-800">
                          <span>ĐƠN THUỐC &amp; HƯỚNG DẪN SỬ DỤNG</span>
                          <button
                            type="button"
                            onClick={() => setDetailModalBooking(selectedBooking)}
                            className="text-[11px] font-bold text-teal-700 hover:text-teal-800 bg-teal-50 border border-teal-200 px-2.5 py-1 rounded-lg cursor-pointer"
                          >
                            Mở bảng chi tiết
                          </button>
                        </div>

                        {selectedBooking.examinationResult.medicines && selectedBooking.examinationResult.medicines.length > 0 ? (
                          <div className="space-y-2.5 max-h-[260px] overflow-y-auto pr-1">
                            {selectedBooking.examinationResult.medicines.map((m, idx) => {
                              const catalogMed = medicines.find(
                                (item) =>
                                  item.id === m.medicineId ||
                                  item.name.trim().toLowerCase() === m.name.trim().toLowerCase()
                              );
                              return (
                                <div key={idx} className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
                                  <div className="flex justify-between items-center text-xs gap-2">
                                    <strong className="text-gray-800 font-bold block">{idx + 1}. {m.name}</strong>
                                    <span className="font-mono text-gray-500 shrink-0">
                                      SL: <strong className="text-indigo-600 font-extrabold">{m.quantity}</strong> {catalogMed?.unit || 'viên'}
                                    </span>
                                  </div>
                                  <div className="text-[11px] text-gray-600 flex flex-wrap justify-between gap-2">
                                    <span>Liều lượng: <strong className="text-slate-800">{m.dosage}</strong></span>
                                    <span className="bg-emerald-50 text-emerald-800 border border-emerald-200 px-2 py-0.5 rounded font-semibold shrink-0">{m.instruction}</span>
                                  </div>
                                  {catalogMed?.usage && (
                                    <p className="text-[10px] text-slate-500 bg-white p-2 rounded-lg border border-slate-100 leading-relaxed">
                                      <strong className="text-teal-700">HDSD thuốc:</strong> {catalogMed.usage}
                                    </p>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        ) : (
                          <p className="text-[11px] text-gray-400 italic">Không kê toa thuốc tây hoặc đã hoàn thành khám cơ bản.</p>
                        )}
                      </div>

                      <div className="pt-1">
                        <MedicalRecordImagesViewer images={selectedBooking.examinationResult.images || []} />
                      </div>

                      <div className="p-3 bg-blue-50/50 border border-blue-200 rounded-2xl text-[10px] leading-relaxed text-blue-800 flex gap-2">
                        <AlertCircle size={15} className="text-blue-600 shrink-0 mt-0.5" />
                        <div>
                          <strong>Hướng dẫn sử dụng thuốc an toàn:</strong> Sử dụng đúng liều và thời gian quy định phía trên. Không tự ý tăng giảm liều hoặc bỏ dở thuốc kháng sinh khi chưa hết hạn điều trị.
                        </div>
                      </div>

                      <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-[11px] text-slate-600 text-center">
                        Cần bản in có dấu xác nhận? Vui lòng liên hệ trực tiếp <strong>Quầy Lễ tân</strong> để được hỗ trợ cấp phiếu bản cứng.
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4 pt-3 border-t border-gray-100 text-xs">
                      <div className="p-3 px-4 bg-teal-50/40 border border-teal-100 rounded-2xl space-y-2">
                        <div className="flex justify-between gap-2">
                          <span className="text-gray-400 shrink-0">Trạng thái phiếu:</span>
                          <span className="font-semibold text-teal-800 text-right">{selectedBooking.status === 'Checked-In' ? 'Bệnh nhân đã Check-in' : 'Lịch hẹn trực tuyến'}</span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-gray-400 font-sans shrink-0">Thời gian hẹn:</span>
                          <span className="font-bold text-gray-800 text-right">{selectedBooking.appointmentTime} - {selectedBooking.appointmentDate}</span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-gray-400 shrink-0">Khoa khám bệnh:</span>
                          <span className="font-semibold text-teal-700 text-right">{selectedBooking.departmentName}</span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-gray-400 shrink-0">Bác sĩ thăm khám:</span>
                          <span className="font-medium text-gray-800 text-right">{selectedBooking.doctorName}</span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-gray-400 font-mono shrink-0">ID Đặt lịch:</span>
                          <span className="font-mono font-medium text-gray-500 text-right">{selectedBooking.id}</span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-gray-400 shrink-0">Tiền khám:</span>
                          <span className="font-mono font-bold text-indigo-600 text-right">
                            {(selectedBooking.paymentAmount || 0) > 0
                              ? formatPrice(selectedBooking.paymentAmount)
                              : 'Chưa phát sinh (đăng ký miễn phí)'}
                          </span>
                        </div>
                      </div>

                      <div className="border border-dashed border-gray-200 rounded-2xl p-4 text-center space-y-2 bg-slate-50/60">
                        <span className="text-[10px] uppercase font-bold text-gray-400 tracking-wider">Mã Quét Tiếp Đón</span>
                        <div className="flex justify-center py-2">
                          <QrCode size={90} className="text-slate-800 bg-white p-2 rounded-xl border border-slate-100 shadow-sm" />
                        </div>
                        <p className="text-[10px] text-gray-400">
                          Xuất trình mã này tại quầy tiếp đón số 01 của lễ tân để thực hiện Check-In & in số thứ tự trực tiếp.
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="bg-slate-50 border border-dashed border-slate-200 rounded-3xl p-12 text-center text-gray-400 space-y-3">
                <Search className="mx-auto text-slate-300" size={32} />
                <p className="text-xs max-w-xs mx-auto">
                  Chọn một lịch hẹn của bạn bên danh sách để xem hồ sơ kết luận lâm sàng, đơn thuốc tây chi tiết hoặc theo dõi hướng dẫn tiếp đón.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: DEDICATED PRESCRIPTIONS TABLE */}
      {activeTab === 'prescriptions' && (
        <PrescriptionsTablePanel
          title="Bảng Đơn Thuốc & Hướng Dẫn Sử Dụng Của Tôi"
          subtitle="Theo dõi toàn bộ đơn thuốc điện tử đã được bác sĩ kê cho bạn, tìm kiếm theo ngày khám hoặc tên thuốc và xem hướng dẫn sử dụng chi tiết."
          patientOnly={true}
          bookingsOverride={patientBookings}
        />
      )}

      {/* TAB 3: PERSONAL ACCOUNT MANAGEMENT */}
      {activeTab === 'profile' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Profile Edit Form */}
          <form
            onSubmit={handleSaveProfile}
            className="lg:col-span-8 bg-white border border-slate-200 rounded-3xl p-6 md:p-8 shadow-sm space-y-6"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                  <UserCog size={18} className="text-teal-600" />
                  <span>Cập Nhật Thông Tin Tài Khoản Cá Nhân</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Chỉ bạn và Quản trị viên hệ thống có quyền xem toàn bộ hồ sơ tài khoản cá nhân này. Bác sĩ chỉ xem được thông tin khi bạn đặt khám hoặc đã từng khám với bác sĩ đó.
                </p>
              </div>
            </div>

            {profileError && (
              <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 font-semibold">
                {profileError}
              </div>
            )}

            {profileSuccess && (
              <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 font-semibold flex items-center gap-2">
                <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                <span>{profileSuccess}</span>
              </div>
            )}

            {/* Nationality Switch */}
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="text-xs font-bold text-slate-800 block">Quốc tịch / Định dạng SĐT &amp; Giấy tờ</span>
                <span className="text-[11px] text-slate-500">
                  Chuyển sang “Nước ngoài (+...)” nếu bạn sử dụng số điện thoại quốc tế và Hộ chiếu.
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setIsForeignProfile(false);
                    setProfilePhone(sanitizePhoneInput(profilePhone));
                    setProfileCccd(sanitizeCccdInput(profileCccd));
                    setProfileError('');
                  }}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                    !isForeignProfile
                      ? 'bg-teal-600 border-teal-600 text-white shadow-sm'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  Việt Nam (+84)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsForeignProfile(true);
                    setProfilePhone(sanitizeForeignLocalPhoneInput(profilePhone));
                    setProfileCccd(sanitizePassportInput(profileCccd));
                    setProfileError('');
                  }}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                    isForeignProfile
                      ? 'bg-teal-600 border-teal-600 text-white shadow-sm'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <Globe size={14} />
                  <span>Nước ngoài (+...)</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
              {/* Full Name */}
              <div className="space-y-1.5">
                <label className="font-bold text-slate-700 block">
                  Họ và tên bệnh nhân <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <User size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    id="profile-fullname-input"
                    type="text"
                    required
                    value={profileFullName}
                    onChange={(e) => setProfileFullName(e.target.value)}
                    placeholder="VD: Nguyễn Văn Mạnh"
                    className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500 min-h-11"
                  />
                </div>
              </div>

              {/* Phone (Syncs login username too) */}
              <div className="space-y-1.5">
                <label className="font-bold text-slate-700 block">
                  Số điện thoại (cũng là Tên đăng nhập) <span className="text-rose-500">*</span>
                </label>
                {isForeignProfile ? (
                  <div className="space-y-1">
                    <div className="flex gap-2">
                      <select
                        id="profile-dialcode-select"
                        value={profileDialCode}
                        onChange={(e) => setProfileDialCode(e.target.value)}
                        className="w-36 shrink-0 px-2.5 py-2.5 border border-slate-200 rounded-xl font-mono bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500 min-h-11"
                      >
                        {COUNTRY_DIAL_CODES.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.label}
                          </option>
                        ))}
                        <option value="custom">Đầu số khác (+...)</option>
                      </select>
                      {profileDialCode === 'custom' && (
                        <input
                          type="text"
                          maxLength={5}
                          placeholder="+84"
                          value={customProfileDialCode}
                          onChange={(e) => setCustomProfileDialCode(sanitizeDialCodeInput(e.target.value))}
                          className="w-20 shrink-0 px-2.5 py-2.5 border border-slate-200 rounded-xl font-mono text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500 min-h-11"
                        />
                      )}
                      <input
                        id="profile-phone-input"
                        type="tel"
                        inputMode="numeric"
                        maxLength={12}
                        required
                        value={profilePhone}
                        onChange={(e) => setProfilePhone(sanitizeForeignLocalPhoneInput(e.target.value))}
                        placeholder="1012345678"
                        className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500 min-h-11"
                      />
                    </div>
                    <p className="text-[11px] text-slate-400">{FOREIGN_PHONE_HINT}</p>
                  </div>
                ) : (
                  <>
                    <div className="relative">
                      <Phone size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        id="profile-phone-input"
                        type="tel"
                        inputMode="numeric"
                        maxLength={10}
                        required
                        value={profilePhone}
                        onChange={(e) => setProfilePhone(sanitizePhoneInput(e.target.value))}
                        placeholder="0912345678"
                        className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500 min-h-11"
                      />
                    </div>
                    <p className="text-[11px] text-slate-400">{PHONE_HINT} — Đổi SĐT mới sẽ tự động cập nhật cho tài khoản &amp; các lịch hẹn.</p>
                  </>
                )}
              </div>

              {/* DOB */}
              <div className="space-y-1.5">
                <label className="font-bold text-slate-700 block">Ngày tháng năm sinh</label>
                <input
                  id="profile-dob-input"
                  type="date"
                  max={todayStr}
                  value={profileDob}
                  onChange={(e) => setProfileDob(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500 min-h-11 cursor-pointer"
                />
              </div>

              {/* Gender */}
              <div className="space-y-1.5">
                <label className="font-bold text-slate-700 block">Giới tính</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['Nam', 'Nữ', 'Khác'] as const).map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setProfileGender(g)}
                      className={`py-2.5 rounded-xl font-bold border transition-all text-center cursor-pointer min-h-11 ${
                        profileGender === g
                          ? 'bg-teal-600 border-teal-600 text-white shadow-sm'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              </div>

              {/* CCCD / Passport */}
              <div className="space-y-1.5">
                <label className="font-bold text-slate-700 block">
                  {isForeignProfile ? 'Số Hộ chiếu (Passport)' : 'Số CCCD / Mã định danh'}
                </label>
                <div className="relative">
                  <FileText size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    id="profile-cccd-input"
                    type="text"
                    inputMode={isForeignProfile ? 'text' : 'numeric'}
                    maxLength={isForeignProfile ? 15 : 12}
                    value={profileCccd}
                    onChange={(e) =>
                      setProfileCccd(
                        isForeignProfile
                          ? sanitizePassportInput(e.target.value)
                          : sanitizeCccdInput(e.target.value)
                      )
                    }
                    placeholder={isForeignProfile ? 'VD: M12345678' : 'VD: 031095012345'}
                    className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500 min-h-11"
                  />
                </div>
                <p className="text-[11px] text-slate-400">{isForeignProfile ? PASSPORT_HINT : CCCD_HINT}</p>
              </div>

              {/* BHYT */}
              <div className="space-y-1.5">
                <label className="font-bold text-slate-700 block">Mã số Thẻ Bảo hiểm y tế (BHYT)</label>
                <div className="relative">
                  <ShieldCheck size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    id="profile-bhyt-input"
                    type="text"
                    maxLength={15}
                    value={profileInsurance}
                    onChange={(e) => setProfileInsurance(sanitizeBhytInput(e.target.value))}
                    placeholder="VD: GD4797912345678"
                    className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl font-mono uppercase text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500 min-h-11"
                  />
                </div>
                <p className="text-[11px] text-slate-400">{BHYT_HINT}</p>
              </div>

              {/* Email */}
              <div className="space-y-1.5">
                <label className="font-bold text-slate-700 block">Địa chỉ Email</label>
                <div className="relative">
                  <Mail size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    id="profile-email-input"
                    type="email"
                    value={profileEmail}
                    onChange={(e) => setProfileEmail(e.target.value)}
                    placeholder="VD: manhnguyen@gmail.com"
                    className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500 min-h-11"
                  />
                </div>
              </div>

              {/* Address */}
              <div className="space-y-1.5">
                <label className="font-bold text-slate-700 block">Địa chỉ thường trú / Nơi ở hiện tại</label>
                <div className="relative">
                  <MapPin size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    id="profile-address-input"
                    type="text"
                    value={profileAddress}
                    onChange={(e) => setProfileAddress(e.target.value)}
                    placeholder="VD: Thôn Bạch Đằng, Thủy Sơn, Thủy Nguyên, Hải Phòng"
                    className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500 min-h-11"
                  />
                </div>
              </div>
            </div>

            {/* Optional Password Change Box */}
            <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-4">
              <label className="flex items-center justify-between gap-3 cursor-pointer select-none">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                  <KeyRound size={15} className="text-teal-600" />
                  <span>Đổi mật khẩu đăng nhập tài khoản</span>
                </div>
                <input
                  type="checkbox"
                  checked={wantChangePassword}
                  onChange={(e) => {
                    setWantChangePassword(e.target.checked);
                    setProfileError('');
                  }}
                  className="w-4 h-4 accent-teal-600 rounded cursor-pointer"
                />
              </label>

              {wantChangePassword && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-slate-200 text-xs">
                  <div className="space-y-1.5">
                    <label className="font-bold text-slate-700 block">Mật khẩu hiện tại *</label>
                    <div className="relative">
                      <input
                        type={showCurrentPw ? 'text' : 'password'}
                        value={currentPw}
                        onChange={(e) => setCurrentPw(e.target.value)}
                        placeholder="Nhập mật khẩu hiện tại"
                        className="w-full pl-3.5 pr-9 py-2.5 border border-slate-200 bg-white rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500"
                      />
                      <button
                        type="button"
                        onClick={() => setShowCurrentPw((p) => !p)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                      >
                        {showCurrentPw ? <EyeOff size={14} /> : <Eye size={14} />}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="font-bold text-slate-700 block">Mật khẩu mới *</label>
                    <div className="relative">
                      <input
                        type={showNewPw ? 'text' : 'password'}
                        value={newPw}
                        onChange={(e) => setNewPw(e.target.value)}
                        placeholder="VD: Abcd@1234"
                        className="w-full pl-3.5 pr-9 py-2.5 border border-slate-200 bg-white rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPw((p) => !p)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                      >
                        {showNewPw ? <EyeOff size={14} /> : <Eye size={14} />}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="font-bold text-slate-700 block">Nhập lại mật khẩu mới *</label>
                    <input
                      type={showNewPw ? 'text' : 'password'}
                      value={confirmNewPw}
                      onChange={(e) => setConfirmNewPw(e.target.value)}
                      placeholder="Nhập lại mật khẩu mới"
                      className="w-full px-3.5 py-2.5 border border-slate-200 bg-white rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>
                  <p className="md:col-span-3 text-[11px] text-slate-500">{PASSWORD_HINT}</p>
                </div>
              )}
            </div>

            <div className="pt-2 flex flex-wrap justify-end gap-3 border-t border-slate-100">
              <button
                id="save-patient-profile-btn"
                type="submit"
                disabled={isSavingProfile}
                className="px-6 py-3 bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 disabled:opacity-60 text-white font-extrabold text-xs rounded-xl shadow-md cursor-pointer inline-flex items-center gap-2 transition-all"
              >
                <Save size={15} />
                <span>{isSavingProfile ? 'Đang lưu thay đổi...' : 'Lưu Thay Đổi Hồ Sơ Cá Nhân'}</span>
              </button>
            </div>
          </form>

          {/* Right Summary Card */}
          <div className="lg:col-span-4 space-y-5">
            <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <span className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                  Tóm Tắt Tài Khoản
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  {currentUser?.status === 'Active' ? 'Đang hoạt động' : 'Đã khóa'}
                </span>
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400">Mã tài khoản:</span>
                  <span className="font-mono font-bold text-slate-800">{currentUser?.id}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400">Tên đăng nhập:</span>
                  <span className="font-mono font-bold text-teal-700">{currentUser?.username}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400">Họ và tên:</span>
                  <span className="font-bold text-slate-800 text-right">{currentUser?.fullName}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400">Ngày sinh / Giới tính:</span>
                  <span className="font-medium text-slate-700 text-right">
                    {currentUser?.dob || 'Chưa cập nhật'} · {currentUser?.gender || 'Chưa chọn'}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400">Số CCCD / Hộ chiếu:</span>
                  <span className="font-mono text-slate-700 text-right">{currentUser?.cccd || 'Chưa cập nhật'}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400">Thẻ BHYT:</span>
                  <span className="font-mono text-slate-700 text-right">{currentUser?.insuranceCode || 'Chưa cập nhật'}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400 shrink-0">Địa chỉ:</span>
                  <span className="text-slate-700 text-right">{currentUser?.address || 'Chưa cập nhật'}</span>
                </div>
              </div>
            </div>

            <div className="bg-teal-50/70 border border-teal-100 rounded-3xl p-5 space-y-2 text-xs text-teal-900">
              <strong className="font-extrabold flex items-center gap-1.5 text-teal-800">
                <ShieldCheck size={16} className="text-teal-600 shrink-0" />
                <span>Quyền riêng tư &amp; Đồng bộ thông tin</span>
              </strong>
              <ul className="space-y-1.5 text-[11px] text-teal-800/90 list-disc pl-4 leading-relaxed">
                <li>Khi bạn đổi số điện thoại mới tại đây, tên đăng nhập và các phiếu hẹn khám của bạn sẽ tự động cập nhật theo SĐT mới.</li>
                <li>Thông tin ngày sinh, CCCD/Hộ chiếu, mã thẻ BHYT được tự động điền sẵn khi bạn đăng ký lịch khám mới.</li>
                <li>Chỉ mình bạn và Quản trị viên xem được trang thông tin cá nhân này; Bác sĩ chỉ xem được thông tin khi bạn đặt lịch hoặc đã từng khám với bác sĩ đó.</li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* ONLINE PAYMENT MODAL (GATEWAY MOCK-SIMULATION) */}
      {showPayModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white w-full max-w-3xl rounded-2xl max-h-[92vh] overflow-y-auto shadow-2xl border border-slate-100 text-left p-6 space-y-4"
          >
            {paySuccessMsg ? (
              <div className="py-8 text-center space-y-3">
                <CheckCircle2 size={40} className="text-emerald-500 mx-auto animate-bounce" />
                <h4 className="font-bold text-sm text-gray-800">{paySuccessMsg}</h4>
                <p className="text-xs text-gray-400">Viện phí đã được ghi nhận trên hệ thống và chuyển phòng khám.</p>
              </div>
            ) : (
              <>
                <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                  <h4 className="font-extrabold text-sm text-gray-800 flex items-center gap-1.5">
                    <CreditCard size={16} className="text-teal-600" />
                    <span>Thanh Toán Viện Phí Trực Tuyến</span>
                  </h4>
                  <button
                    type="button"
                    onClick={() => setShowPayModal(null)}
                    className="px-2.5 py-1 rounded-lg border border-slate-200 text-slate-500 text-xs font-bold hover:text-slate-800 hover:bg-slate-50 cursor-pointer"
                  >
                    Đóng
                  </button>
                </div>

                <form onSubmit={handleOnlinePaySubmit} className="text-xs font-sans text-left">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
                    <div className="space-y-4">
                      <div className="bg-teal-50/60 border border-teal-100 p-4 rounded-xl space-y-2 text-xs text-teal-900">
                        <p><strong>Mã phiếu:</strong> <span className="font-mono font-bold">{showPayModal.id}</span></p>
                        <p><strong>Bệnh nhân:</strong> {showPayModal.patientName}</p>
                        <p><strong>Dịch vụ:</strong> Khám {showPayModal.departmentName}</p>
                        <p className="pt-1 border-t border-teal-200/70">
                          <strong>Số tiền cần đóng:</strong>{' '}
                          <strong className="text-teal-700 font-extrabold font-mono text-base">
                            {formatPrice(showPayModal.paymentAmount || 120000)}
                          </strong>
                        </p>
                      </div>

                      {/* Select Payment gateway method */}
                      <div className="space-y-2">
                        <label className="font-black text-gray-700 block text-xs">Phương thức thanh toán</label>
                        <div className="grid grid-cols-2 gap-3">
                          {[
                            { key: 'Chuyển khoản', label: 'QR Chuyển khoản', sub: 'Miễn phí, an toàn' },
                            { key: 'Ví điện tử', label: 'Ví điện tử', sub: 'MoMo, ZaloPay...' }
                          ].map((m) => (
                            <button
                              key={m.key}
                              type="button"
                              onClick={() => setPayMethod(m.key as any)}
                              className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${
                                payMethod === m.key ? 'border-teal-500 bg-teal-50/40 text-teal-800' : 'border-slate-200 hover:bg-slate-50 text-gray-600'
                              }`}
                            >
                              <strong className="block text-[11px] font-bold">{m.label}</strong>
                              <span className="text-[10px] text-gray-400 block mt-0.5">{m.sub}</span>
                            </button>
                          ))}
                        </div>
                      </div>

                      <button
                        id="confirm-portal-payment-btn"
                        type="submit"
                        disabled={isProcessingPay}
                        className="w-full py-3 bg-gradient-to-r from-teal-600 to-emerald-600 text-white text-xs font-bold rounded-xl shadow-md cursor-pointer hover:opacity-90 flex justify-center items-center gap-1.5"
                      >
                        {isProcessingPay ? (
                          <>
                            <span className="animate-spin h-3.5 w-3.5 border-2 border-white border-t-transparent rounded-full block" />
                            <span>Đang xử lý kết nối, vui lòng chờ...</span>
                          </>
                        ) : (
                          <span>Tôi Đã Hoàn Tất Chuyển Khoản</span>
                        )}
                      </button>
                    </div>

                    {/* Dynamic VietQR Payment Card (prefills exact amount & memo on scan) */}
                    <VietQrPaymentCard
                      amount={showPayModal.paymentAmount || 120000}
                      bookingId={showPayModal.id}
                      patientName={showPayModal.patientName}
                      memo={`VP ${showPayModal.id}`}
                      accentLabel={
                        payMethod === 'Ví điện tử'
                          ? 'MoMo / ZaloPay / Ngân hàng'
                          : 'Chuyển khoản Napas 24/7'
                      }
                    />
                  </div>
                </form>
              </>
            )}
          </motion.div>
        </div>
      )}
      <PrescriptionDetailModal
        booking={detailModalBooking}
        medicinesCatalog={medicines}
        onClose={() => setDetailModalBooking(null)}
        allowPrint={true}
      />
    </div>
  );
}
