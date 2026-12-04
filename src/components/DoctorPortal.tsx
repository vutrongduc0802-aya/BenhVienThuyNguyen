/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Users,
  Stethoscope,
  FileCheck,
  Search,
  AlertTriangle,
  History,
  Trash2,
  Plus,
  CalendarClock,
  UserSearch,
  FileText,
  DoorOpen,
  Clock,
  Eye,
  Maximize2,
  RotateCcw,
  CheckCircle2,
  Activity,
  Pill,
  UserCog,
  UserPlus,
  Globe,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  Booking,
  PrescriptionItem,
  DoctorWorkStatus,
  Schedule,
  ScheduleShiftStatus,
} from '../types';
import ConfirmDialog from './ConfirmDialog';
import MedicalRecordImagesField from './MedicalRecordImagesField';
import MedicalRecordImagesViewer from './MedicalRecordImagesViewer';
import PatientSearchPanel from './PatientSearchPanel';
import MedicalRecordsSearchPanel from './MedicalRecordsSearchPanel';
import PrescriptionsTablePanel from './PrescriptionsTablePanel';
import PersonalProfilePanel from './PersonalProfilePanel';
import {
  BHYT_HINT,
  CCCD_HINT,
  COUNTRY_DIAL_CODES,
  FOREIGN_PHONE_HINT,
  PASSPORT_HINT,
  PHONE_HINT,
  formatInternationalPhone,
  sanitizeBhytInput,
  sanitizeCccdInput,
  sanitizeDialCodeInput,
  sanitizeForeignLocalPhoneInput,
  sanitizePassportInput,
  sanitizePhoneInput,
  validateBhyt,
  validateCccd,
  validatePhone,
} from '../utils/validation';

export type DoctorSection = 'exam' | 'schedules' | 'patients' | 'records' | 'prescriptions' | 'profile';

interface DoctorPortalProps {
  onViewScheduleDetail?: (scheduleId: string) => void;
  onViewFullSchedulesTable?: () => void;
}

const DOCTOR_WORK_STATUSES: DoctorWorkStatus[] = [
  'Đang làm việc',
  'Đang trống lịch',
  'Nghỉ phép',
  'Công tác',
  'Tạm nghỉ',
];

const SHIFT_STATUSES: ScheduleShiftStatus[] = ['Đang mở', 'Đã đầy', 'Tạm hoãn', 'Hoàn thành'];

function getWorkStatusBadgeStyle(status?: DoctorWorkStatus) {
  switch (status) {
    case 'Đang trống lịch':
      return 'bg-teal-50 text-teal-800 border-teal-200';
    case 'Đang làm việc':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    case 'Công tác':
      return 'bg-sky-50 text-sky-800 border-sky-200';
    case 'Nghỉ phép':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'Tạm nghỉ':
      return 'bg-orange-50 text-orange-800 border-orange-200';
    case 'Đã nghỉ hưu':
      return 'bg-slate-100 text-slate-600 border-slate-300';
    default:
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
  }
}

function getScheduleStatusStyle(status: string) {
  switch (status) {
    case 'Đang mở':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    case 'Đã đầy':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'Tạm hoãn':
      return 'bg-rose-50 text-rose-700 border-rose-200';
    case 'Hoàn thành':
      return 'bg-slate-100 text-slate-700 border-slate-200';
    default:
      return 'bg-slate-50 text-slate-700 border-slate-200';
  }
}

export default function DoctorPortal({
  onViewScheduleDetail,
  onViewFullSchedulesTable,
}: DoctorPortalProps = {}) {
  const {
    currentUser,
    bookings,
    medicines,
    doctors,
    schedules,
    recordExamination,
    addBooking,
    checkInPatient,
    departments,
    updateDoctor,
    updateSchedule,
    notify,
  } = useApp();

  const [activeSection, setActiveSection] = useState<DoctorSection>('exam');
  const [activeExam, setActiveExam] = useState<Booking | null>(null);
  const [searchTermHistory, setSearchTermHistory] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showCancelExamConfirm, setShowCancelExamConfirm] = useState(false);
  const [showDirectWalkInModal, setShowDirectWalkInModal] = useState(false);
  const [directPatientName, setDirectPatientName] = useState('');
  const [directIsForeign, setDirectIsForeign] = useState(false);
  const [directDialCode, setDirectDialCode] = useState('+82');
  const [directCustomDialCode, setDirectCustomDialCode] = useState('+');
  const [directPhone, setDirectPhone] = useState('');
  const [directDob, setDirectDob] = useState('1990-01-01');
  const [directGender, setDirectGender] = useState<'Nam' | 'Nữ' | 'Khác'>('Nam');
  const [directCccd, setDirectCccd] = useState('');
  const [directInsurance, setDirectInsurance] = useState('');
  const [directReason, setDirectReason] = useState('');
  const [directFee, setDirectFee] = useState(120000);
  const [isSavingDirectWalkIn, setIsSavingDirectWalkIn] = useState(false);
  const [admittingBookingId, setAdmittingBookingId] = useState<string | null>(null);
  const [confirmState, setConfirmState] = useState<{
    title: string;
    message: string;
    tone?: 'danger' | 'primary';
    onConfirm: () => Promise<void> | void;
  } | null>(null);
  const [isConfirmLoading, setIsConfirmLoading] = useState(false);

  // Schedule & assignment filters (defaults to hospital-wide overview so doctors can check other specialists e.g. X-Quang)
  const [schScope, setSchScope] = useState<'all' | 'department' | 'mine'>('all');
  const [schSearch, setSchSearch] = useState('');
  const [schDateFilter, setSchDateFilter] = useState('');
  const [schDeptFilter, setSchDeptFilter] = useState('');
  const [schStatusFilter, setSchStatusFilter] = useState('');

  const openConfirm = (
    title: string,
    message: string,
    onConfirm: () => Promise<void> | void,
    tone?: 'danger' | 'primary'
  ) => {
    setConfirmState({ title, message, onConfirm, tone });
  };

  const handleRunConfirm = async () => {
    if (!confirmState || isConfirmLoading) return;
    setIsConfirmLoading(true);
    try {
      await confirmState.onConfirm();
      setConfirmState(null);
    } catch (err: any) {
      notify(err?.message || 'Thao tác không thành công. Vui lòng thử lại.', 'error');
    } finally {
      setIsConfirmLoading(false);
    }
  };

  // Exam clinical record form
  const [symptoms, setSymptoms] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [note, setNote] = useState('');
  const [examImages, setExamImages] = useState<string[]>([]);
  const [prescriptionItems, setPrescriptionItems] = useState<PrescriptionItem[]>([]);

  // Drug selection assist states
  const [selectedMedId, setSelectedMedId] = useState('');
  const [customMedName, setCustomMedName] = useState('');
  const [prescriptionMode, setPrescriptionMode] = useState<'select' | 'type'>('select');
  const [medQuantity, setMedQuantity] = useState(1);
  const [medDosage, setMedDosage] = useState('Ngày uống 2 lần, mỗi lần 1 viên sau ăn');
  const [medInstruction, setMedInstruction] = useState('Uống sau ăn no');
  const [warningMsg, setWarningMsg] = useState('');
  const [viewedRecord, setViewedRecord] = useState<Booking | null>(null);

  // Medicine filters for prescribing
  const [medFilterDept, setMedFilterDept] = useState('all');
  const [medFilterName, setMedFilterName] = useState('');
  const [medFilterType, setMedFilterType] = useState('');
  const [medFilterId, setMedFilterId] = useState('');

  const clearMedFilters = () => {
    setMedFilterDept('all');
    setMedFilterName('');
    setMedFilterType('');
    setMedFilterId('');
  };

  // Match logged-in account to Doctor entity reliably
  const currentDoctorProfile = useMemo(() => {
    if (!currentUser) return undefined;
    const uname = currentUser.username.trim().toLowerCase();
    const fname = currentUser.fullName.trim().toLowerCase();
    return doctors.find(
      (d) =>
        d.id.toLowerCase() === uname ||
        (d.doctorCode && d.doctorCode.toLowerCase() === uname) ||
        d.name.trim().toLowerCase() === fname
    );
  }, [doctors, currentUser]);

  const isBookingForCurrentDoctor = (b: Booking) => {
    if (!currentUser) return false;
    const uname = currentUser.username.trim().toLowerCase();
    const fname = currentUser.fullName.trim().toLowerCase();
    if (b.doctorId) {
      if (b.doctorId.trim().toLowerCase() === uname) return true;
      if (currentDoctorProfile && b.doctorId === currentDoctorProfile.id) return true;
      return false;
    }
    if (
      b.doctorName &&
      (b.doctorName.trim().toLowerCase() === fname ||
        (currentDoctorProfile &&
          b.doctorName.trim().toLowerCase() === currentDoctorProfile.name.trim().toLowerCase()))
    ) {
      return true;
    }
    return false;
  };

  const isScheduleForCurrentDoctor = (s: Schedule) => {
    if (!currentUser) return false;
    const uname = currentUser.username.trim().toLowerCase();
    const fname = currentUser.fullName.trim().toLowerCase();
    if (s.doctorId) {
      if (s.doctorId.trim().toLowerCase() === uname) return true;
      if (currentDoctorProfile && s.doctorId === currentDoctorProfile.id) return true;
      return false;
    }
    if (
      s.doctorName &&
      (s.doctorName.trim().toLowerCase() === fname ||
        (currentDoctorProfile &&
          s.doctorName.trim().toLowerCase() === currentDoctorProfile.name.trim().toLowerCase()))
    ) {
      return true;
    }
    return false;
  };

  // 1. Patient Queues for this Doctor
  const queuePatients = bookings.filter(
    (b) => b.status === 'Checked-In' && isBookingForCurrentDoctor(b)
  );

  const pendingConfirmationPatients = bookings.filter(
    (b) => b.status === 'Confirmed' && isBookingForCurrentDoctor(b)
  );

  const pendingApprovalPatients = bookings.filter(
    (b) => b.status === 'Pending' && isBookingForCurrentDoctor(b)
  );

  const assignedActiveBookings = useMemo(
    () =>
      [...queuePatients, ...pendingConfirmationPatients, ...pendingApprovalPatients].sort((a, b) =>
        `${a.appointmentDate} ${a.appointmentTime}`.localeCompare(
          `${b.appointmentDate} ${b.appointmentTime}`
        )
      ),
    [queuePatients, pendingConfirmationPatients, pendingApprovalPatients]
  );

  // 2. Duty Schedules & Assignment Stats for Doctor
  const mySchedules = useMemo(
    () =>
      [...schedules]
        .filter(isScheduleForCurrentDoctor)
        .sort((a, b) => `${a.date} ${a.timeSlot}`.localeCompare(`${b.date} ${b.timeSlot}`)),
    [schedules, currentUser, currentDoctorProfile]
  );

  const effectiveDeptId = currentDoctorProfile?.specialtyId || currentUser?.specialtyId || '';

  const filteredSchedules = useMemo(() => {
    const base =
      schScope === 'mine'
        ? mySchedules
        : schScope === 'department'
        ? [...schedules]
            .filter((s) => {
              if (!effectiveDeptId) return true;
              const docObj = doctors.find((d) => d.id === s.doctorId);
              return (s.departmentId || docObj?.specialtyId) === effectiveDeptId;
            })
            .sort((a, b) => `${a.date} ${a.timeSlot}`.localeCompare(`${b.date} ${b.timeSlot}`))
        : [...schedules].sort((a, b) =>
            `${a.date} ${a.timeSlot}`.localeCompare(`${b.date} ${b.timeSlot}`)
          );

    return base.filter((s) => {
      if (schDateFilter && s.date !== schDateFilter) return false;
      if (schDeptFilter) {
        const docObj = doctors.find((d) => d.id === s.doctorId);
        if ((s.departmentId || docObj?.specialtyId) !== schDeptFilter) return false;
      }
      const computedStatus =
        s.status || (s.currentPatients >= s.maxPatients ? 'Đã đầy' : 'Đang mở');
      if (schStatusFilter && computedStatus !== schStatusFilter) return false;
      if (!schSearch.trim()) return true;
      const q = schSearch.toLowerCase();
      return (
        s.doctorName.toLowerCase().includes(q) ||
        (s.room && s.room.toLowerCase().includes(q)) ||
        (s.departmentName && s.departmentName.toLowerCase().includes(q)) ||
        (s.note && s.note.toLowerCase().includes(q)) ||
        (s.shiftType && s.shiftType.toLowerCase().includes(q))
      );
    });
  }, [
    schScope,
    mySchedules,
    schedules,
    doctors,
    effectiveDeptId,
    schDateFilter,
    schDeptFilter,
    schStatusFilter,
    schSearch,
  ]);

  const openHospitalSchedulesCount = useMemo(
    () =>
      schedules.filter(
        (s) => (s.status || 'Đang mở') === 'Đang mở' && s.currentPatients < s.maxPatients
      ).length,
    [schedules]
  );

  const filteredDoctorsAvailability = useMemo(() => {
    const q = schSearch.trim().toLowerCase();
    return doctors.filter((d) => {
      if (schScope === 'department' && effectiveDeptId && d.specialtyId !== effectiveDeptId) {
        return false;
      }
      if (schScope === 'mine' && currentDoctorProfile && d.id !== currentDoctorProfile.id) {
        return false;
      }
      if (schDeptFilter && d.specialtyId !== schDeptFilter) return false;
      if (q) {
        return (
          d.name.toLowerCase().includes(q) ||
          d.specialtyName.toLowerCase().includes(q) ||
          (d.room || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [doctors, schScope, effectiveDeptId, currentDoctorProfile, schDeptFilter, schSearch]);

  const scheduleSummary = useMemo(() => {
    const openCount = mySchedules.filter(
      (s) => (s.status || 'Đang mở') === 'Đang mở' && s.currentPatients < s.maxPatients
    ).length;
    const totalBooked = mySchedules.reduce((acc, s) => acc + (s.currentPatients || 0), 0);
    const totalCapacity = mySchedules.reduce((acc, s) => acc + (s.maxPatients || 0), 0);
    return {
      totalShifts: mySchedules.length,
      openCount,
      totalBooked,
      totalCapacity,
    };
  }, [mySchedules]);

  const handleChangeMyWorkStatus = (nextStatus: DoctorWorkStatus) => {
    if (!currentDoctorProfile) {
      notify('Không tìm thấy hồ sơ bác sĩ liên kết với tài khoản hiện tại.', 'error');
      return;
    }
    if ((currentDoctorProfile.workStatus || 'Đang làm việc') === nextStatus) return;

    openConfirm(
      'Xác nhận cập nhật tình trạng làm việc',
      `Bạn có chắc chắn muốn chuyển tình trạng công tác của "${currentDoctorProfile.name}" sang "${nextStatus}" không?`,
      async () => {
        await updateDoctor({
          ...currentDoctorProfile,
          workStatus: nextStatus,
        });
        notify(`Đã cập nhật tình trạng bác sĩ sang: ${nextStatus}`, 'success');
      },
      'primary'
    );
  };

  const handleChangeMyShiftStatus = (sch: Schedule, nextStatus: ScheduleShiftStatus) => {
    const currentStatus = sch.status || (sch.currentPatients >= sch.maxPatients ? 'Đã đầy' : 'Đang mở');
    if (currentStatus === nextStatus) return;
    openConfirm(
      'Xác nhận cập nhật trạng thái ca trực',
      `Bạn có chắc chắn muốn đổi trạng thái ca trực ngày ${sch.date} (${sch.timeSlot}) sang "${nextStatus}" không?`,
      async () => {
        await updateSchedule({
          ...sch,
          status: nextStatus,
        });
        notify(`Đã cập nhật trạng thái ca trực (${sch.date} · ${sch.timeSlot}) thành ${nextStatus}.`, 'success');
      },
      'primary'
    );
  };

  // 3. Patient historical lookups restricted to patients who booked or were examined by this doctor
  const historyResults = bookings.filter((b) => {
    if (!searchTermHistory.trim()) return false;
    if (!isBookingForCurrentDoctor(b) || b.status === 'Cancelled') return false;
    const q = searchTermHistory.toLowerCase();
    return (
      b.patientName.toLowerCase().includes(q) ||
      b.patientPhone.toLowerCase().includes(q) ||
      (b.cccd && b.cccd.toLowerCase().includes(q)) ||
      (b.insuranceCode && b.insuranceCode.toLowerCase().includes(q))
    );
  });

  // 4. Advanced medicine filters for prescribing
  const filteredPrescriptionMeds = medicines.filter((m) => {
    if (medFilterName && !m.name.toLowerCase().includes(medFilterName.toLowerCase())) return false;
    if (medFilterType && !m.type.toLowerCase().includes(medFilterType.toLowerCase())) return false;
    if (medFilterId && !m.id.toLowerCase().includes(medFilterId.toLowerCase())) return false;
    if (medFilterDept !== 'all') {
      if (m.specialtyId !== medFilterDept) return false;
    }
    return true;
  });

  const handleStartExam = (b: Booking) => {
    setActiveExam(b);
    setSymptoms(b.reason || '');
    setDiagnosis('');
    setNote('');
    setExamImages([]);
    setPrescriptionItems([]);
    setWarningMsg('');
    setSelectedMedId('');
    setCustomMedName('');
    setPrescriptionMode('select');
    setMedQuantity(1);
  };

  const openDirectWalkInModal = () => {
    setDirectPatientName('');
    setDirectIsForeign(false);
    setDirectDialCode('+82');
    setDirectCustomDialCode('+');
    setDirectPhone('');
    setDirectDob('1990-01-01');
    setDirectGender('Nam');
    setDirectCccd('');
    setDirectInsurance('');
    setDirectReason('');
    setDirectFee(120000);
    setShowDirectWalkInModal(true);
  };

  const handleSubmitDirectWalkIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingDirectWalkIn) return;
    if (!directPatientName.trim()) {
      notify('Vui lòng nhập họ và tên bệnh nhân!', 'error');
      return;
    }
    const activeDial = directDialCode === 'custom' ? directCustomDialCode : directDialCode;
    const fullPhone = directIsForeign
      ? formatInternationalPhone(activeDial, directPhone)
      : directPhone.trim();
    const phoneErr = validatePhone(fullPhone, directIsForeign);
    if (phoneErr) {
      notify(phoneErr, 'error');
      return;
    }
    if (directCccd.trim()) {
      const cccdErr = validateCccd(directCccd, false, directIsForeign);
      if (cccdErr) {
        notify(cccdErr, 'error');
        return;
      }
    }
    if (directInsurance.trim()) {
      const bhytErr = validateBhyt(directInsurance, false);
      if (bhytErr) {
        notify(bhytErr, 'error');
        return;
      }
    }

    const deptId = currentDoctorProfile?.specialtyId || currentUser?.specialtyId || departments[0]?.id || 'kham-benh';
    const deptName =
      currentDoctorProfile?.specialtyName ||
      departments.find((d) => d.id === deptId)?.name ||
      'Khoa Khám Bệnh';
    const docId = currentDoctorProfile?.id || currentUser?.username || '';
    const docName = currentDoctorProfile?.name || currentUser?.fullName || 'Bác sĩ trực chuyên khoa';
    const nowDate = new Date().toISOString().split('T')[0];
    const nowTime = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

    setIsSavingDirectWalkIn(true);
    try {
      const created = addBooking({
        patientName: directPatientName.trim(),
        patientPhone: fullPhone,
        patientEmail: 'khamtructiep@bvthuynguyen.vn',
        dob: directDob || '1990-01-01',
        gender: directGender,
        cccd: directCccd.trim().toUpperCase() || undefined,
        insuranceCode: directInsurance.trim().toUpperCase() || undefined,
        departmentId: deptId,
        departmentName: deptName,
        doctorId: docId,
        doctorName: docName,
        appointmentDate: nowDate,
        appointmentTime: nowTime,
        reason: directReason.trim() || 'Khám trực tiếp không qua đặt lịch trước',
        paymentAmount: directFee || 120000,
      });
      const checkedIn = await checkInPatient(created.id, created);
      setShowDirectWalkInModal(false);
      handleStartExam(checkedIn);
      notify(
        `Đã tiếp nhận bệnh nhân khám trực tiếp "${checkedIn.patientName}" (STT: ${checkedIn.queueNumber}).`,
        'success'
      );
    } catch (err: any) {
      notify(err?.message || 'Không thể tiếp nhận bệnh nhân trực tiếp. Vui lòng thử lại.', 'error');
    } finally {
      setIsSavingDirectWalkIn(false);
    }
  };

  const handleAdmitBookingNow = async (b: Booking) => {
    if (admittingBookingId) return;
    setAdmittingBookingId(b.id);
    try {
      const checkedIn = await checkInPatient(b.id, b);
      handleStartExam(checkedIn);
      notify(`Đã tiếp nhận "${checkedIn.patientName}" vào khám ngay (STT: ${checkedIn.queueNumber}).`, 'success');
    } catch (err: any) {
      notify(err?.message || 'Không thể tiếp nhận ca khám lúc này.', 'error');
    } finally {
      setAdmittingBookingId(null);
    }
  };

  const handleAddMedicineToPre = () => {
    setWarningMsg('');
    if (prescriptionMode === 'select') {
      if (!selectedMedId) return;
      const med = medicines.find((m) => m.id === selectedMedId);
      if (!med) return;

      // Check if quantity exceeds stock
      if (med.stock < medQuantity) {
        setWarningMsg(`Lỗi tồn kho: Thuốc "${med.name}" hiện chỉ còn [ ${med.stock} ] viên trong kho. Không thể kê ${medQuantity} viên!`);
        return;
      }

      // Check if medicine already existed in the prescription list
      const existsIdx = prescriptionItems.findIndex((itm) => itm.medicineId === selectedMedId);
      if (existsIdx > -1) {
        const existingItem = prescriptionItems[existsIdx];
        const newTotalQuantity = existingItem.quantity + medQuantity;
        if (med.stock < newTotalQuantity) {
          setWarningMsg(`Lỗi tổng gộp: Tổng số lượng thuốc "${med.name}" sau gộp là [ ${newTotalQuantity} ] viên, vượt quá tồn kho còn lại [ ${med.stock} ] viên.`);
          return;
        }
        openConfirm(
          'Xác nhận cộng thêm thuốc vào đơn',
          `Thuốc "${med.name}" đã có trong đơn. Bạn có muốn cộng thêm ${medQuantity} (tổng ${newTotalQuantity}) vào đơn thuốc không?`,
          () => {
            const updated = [...prescriptionItems];
            updated[existsIdx].quantity = newTotalQuantity;
            setPrescriptionItems(updated);
            setSelectedMedId('');
            setMedQuantity(1);
            setMedDosage('Ngày uống 2 lần, mỗi lần 1 viên sau ăn');
            setMedInstruction('Uống sau ăn no');
          },
          'primary'
        );
      } else {
        openConfirm(
          'Xác nhận thêm thuốc vào đơn',
          `Bạn có chắc chắn muốn thêm "${med.name}" (SL: ${medQuantity}) vào đơn thuốc cho bệnh nhân không?`,
          () => {
            const newItem: PrescriptionItem = {
              medicineId: med.id,
              name: med.name,
              quantity: medQuantity,
              dosage: medDosage,
              instruction: medInstruction,
            };
            setPrescriptionItems([...prescriptionItems, newItem]);
            setSelectedMedId('');
            setMedQuantity(1);
            setMedDosage('Ngày uống 2 lần, mỗi lần 1 viên sau ăn');
            setMedInstruction('Uống sau ăn no');
          },
          'primary'
        );
      }
    } else {
      // Manual typing mode
      if (!customMedName.trim()) {
        setWarningMsg('Lỗi điền thuốc: Vui lòng nhập rõ Tên thuốc tự kê!');
        return;
      }
      const trimmedName = customMedName.trim();
      openConfirm(
        'Xác nhận thêm thuốc ngoài kho',
        `Bạn có chắc chắn muốn thêm "${trimmedName}" (SL: ${medQuantity}) vào đơn thuốc không?`,
        () => {
          const customId = `custom-${Date.now()}`;
          const newItem: PrescriptionItem = {
            medicineId: customId,
            name: trimmedName,
            quantity: medQuantity,
            dosage: medDosage,
            instruction: medInstruction,
          };
          setPrescriptionItems([...prescriptionItems, newItem]);
          setCustomMedName('');
          setSelectedMedId('');
          setMedQuantity(1);
          setMedDosage('Ngày uống 2 lần, mỗi lần 1 viên sau ăn');
          setMedInstruction('Uống sau ăn no');
        },
        'primary'
      );
    }
  };

  const handleRemoveMedicineFromPre = (mId: string) => {
    const targetItem = prescriptionItems.find((itm) => itm.medicineId === mId);
    openConfirm(
      'Xác nhận xóa thuốc khỏi đơn',
      `Bạn có chắc chắn muốn xóa "${targetItem?.name || 'thuốc này'}" khỏi đơn thuốc hiện tại không?`,
      () => {
        setPrescriptionItems(prescriptionItems.filter((itm) => itm.medicineId !== mId));
      },
      'danger'
    );
  };

  const handleSubmitExam = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeExam || isSubmitting) return;
    if (!diagnosis.trim()) {
      notify('Vui lòng điền Chẩn đoán bệnh trước khi lưu bệnh án!', 'error');
      return;
    }

    const examTarget = activeExam;
    openConfirm(
      'Xác nhận lưu hồ sơ khám & đơn thuốc',
      `Bạn có chắc chắn muốn hoàn tất và lưu hồ sơ khám bệnh (${prescriptionItems.length} loại thuốc${examImages.length > 0 ? `, ${examImages.length} ảnh bệnh án` : ''}) cho bệnh nhân "${examTarget.patientName}" không?`,
      async () => {
        setIsSubmitting(true);
        setWarningMsg('');
        try {
          await recordExamination(
            examTarget.id,
            symptoms.trim(),
            diagnosis.trim(),
            note.trim(),
            prescriptionItems,
            examImages
          );
          notify(
            `Hoàn thành kê đơn & lưu hồ sơ bệnh án thành công cho bệnh nhân: ${examTarget.patientName}`,
            'success'
          );
          setActiveExam(null);
        } catch (err: any) {
          const msg =
            err?.message ||
            'Không thể lưu hồ sơ bệnh án. Vui lòng kiểm tra tồn kho thuốc hoặc kết nối!';
          setWarningMsg(msg);
          notify(msg, 'error');
        } finally {
          setIsSubmitting(false);
        }
      },
      'primary'
    );
  };

  const myWorkStatus: DoctorWorkStatus = currentDoctorProfile?.workStatus || 'Đang làm việc';

  return (
    <div className="space-y-6 text-left">
      {/* Welcome doctor layout */}
      <div className="bg-gradient-to-r from-blue-700 to-teal-700 p-6 md:p-7 rounded-3xl text-white shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-extrabold uppercase bg-white/20 px-2.5 py-1 rounded-lg text-white tracking-widest">
              Cổng nghiệp vụ bác sĩ lâm sàng
            </span>
            <span className="text-[11px] font-bold bg-emerald-400/20 border border-emerald-300/30 px-2.5 py-0.5 rounded-lg text-emerald-100">
              Tình trạng: {myWorkStatus}
            </span>
          </div>
          <h2 className="text-xl md:text-2xl font-extrabold">Chào Bác sĩ, {currentUser?.fullName}!</h2>
          <p className="text-xs text-blue-100/90 leading-relaxed max-w-2xl">
            {currentDoctorProfile
              ? `${currentDoctorProfile.specialtyName} · ${currentDoctorProfile.room || 'Phòng khám chuyên khoa'} · Mã BS: ${currentDoctorProfile.doctorCode || currentDoctorProfile.id}. Theo dõi hàng đợi khám, lịch trực phân công, tình trạng ca và tra cứu hồ sơ bệnh nhân.`
              : 'Theo dõi hàng đợi khám, lịch trực phân công, tình trạng làm việc và tra cứu hồ sơ bệnh nhân, bệnh án lâm sàng.'}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2.5 shrink-0">
          <div className="bg-white/10 p-3.5 rounded-2xl border border-white/10 text-center">
            <span className="text-[10px] uppercase font-bold text-teal-200 block">Đang đợi khám</span>
            <strong className="text-xl font-black text-white mt-0.5 block tabular-nums">
              {queuePatients.length}
            </strong>
          </div>
          <div className="bg-white/10 p-3.5 rounded-2xl border border-white/10 text-center">
            <span className="text-[10px] uppercase font-bold text-teal-200 block">Lịch hẹn / Chờ duyệt</span>
            <strong className="text-xl font-black text-white mt-0.5 block tabular-nums">
              {pendingConfirmationPatients.length + pendingApprovalPatients.length}
            </strong>
          </div>
          <div className="bg-white/10 p-3.5 rounded-2xl border border-white/10 text-center">
            <span className="text-[10px] uppercase font-bold text-teal-200 block">Ca trực</span>
            <strong className="text-xl font-black text-white mt-0.5 block tabular-nums">
              {mySchedules.length}
            </strong>
          </div>
        </div>
      </div>

      {/* Top Section Navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-2 rounded-2xl border border-slate-200 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveSection('exam')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeSection === 'exam'
                ? 'bg-teal-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Stethoscope size={15} />
            <span>Khám bệnh &amp; Hàng đợi</span>
            <span
              className={`px-2 py-0.5 rounded-md text-[11px] font-extrabold tabular-nums ${
                activeSection === 'exam'
                  ? 'bg-white/20 text-white'
                  : 'bg-slate-100 text-slate-700'
              }`}
            >
              {queuePatients.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSection('schedules')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeSection === 'schedules'
                ? 'bg-teal-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <CalendarClock size={15} />
            <span>Lịch trực &amp; Ca khám</span>
            <span
              className={`px-2 py-0.5 rounded-md text-[11px] font-extrabold tabular-nums ${
                activeSection === 'schedules'
                  ? 'bg-white/20 text-white'
                  : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              }`}
            >
              {openHospitalSchedulesCount} ca mở
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSection('patients')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeSection === 'patients'
                ? 'bg-teal-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <UserSearch size={15} />
            <span>Tìm kiếm Bệnh nhân</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSection('records')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeSection === 'records'
                ? 'bg-teal-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <FileText size={15} />
            <span>Tìm kiếm Hồ sơ khám bệnh</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSection('prescriptions')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeSection === 'prescriptions'
                ? 'bg-teal-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Pill size={15} />
            <span>Bảng Đơn thuốc</span>
            <span
              className={`px-2 py-0.5 rounded-md text-[11px] font-extrabold tabular-nums ${
                activeSection === 'prescriptions'
                  ? 'bg-white/20 text-white'
                  : 'bg-slate-100 text-slate-700'
              }`}
            >
              {
                bookings.filter(
                  (b) =>
                    b.status === 'Completed' &&
                    isBookingForCurrentDoctor(b) &&
                    (b.examinationResult?.medicines?.length || 0) > 0
                ).length
              }
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSection('profile')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeSection === 'profile'
                ? 'bg-teal-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <UserCog size={15} />
            <span>Thông tin cá nhân</span>
          </button>
        </div>

        <span className="text-[11px] text-slate-500 px-3 hidden xl:inline">
          Phân công: <strong className="text-slate-700">{currentDoctorProfile?.room || 'Theo lịch trực'}</strong>
        </span>
      </div>

      {activeSection === 'exam' && (
      <div className="space-y-6">
        {/* Merged Personal Assignment & Work Status Bar */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 md:p-5 shadow-sm flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 flex-1 text-xs">
            <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-xl space-y-0.5">
              <span className="text-[10px] font-bold uppercase text-slate-500 block">
                Phòng khám phân công
              </span>
              <strong className="text-xs font-extrabold text-slate-900 block">
                {currentDoctorProfile?.room || 'Chưa gán phòng cố định'}
              </strong>
              <span className="text-[11px] text-teal-700 font-medium block">
                {currentDoctorProfile?.specialtyName || 'Chuyên khoa bệnh viện'}
              </span>
            </div>

            <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-xl space-y-0.5">
              <span className="text-[10px] font-bold uppercase text-slate-500 block">
                Lịch trực cố định tuần
              </span>
              <strong className="text-xs font-extrabold text-slate-900 block">
                {currentDoctorProfile?.currentSchedule && currentDoctorProfile.currentSchedule.length > 0
                  ? currentDoctorProfile.currentSchedule.join(' · ')
                  : 'Thứ 2 – Thứ 6'}
              </strong>
              <span className="text-[11px] text-slate-500 block">
                {scheduleSummary.totalShifts} ca phân công ({scheduleSummary.openCount} ca mở)
              </span>
            </div>

            <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-xl space-y-0.5">
              <span className="text-[10px] font-bold uppercase text-slate-500 block">
                Định mức lượt khám của tôi
              </span>
              <strong className="text-xs font-extrabold text-slate-900 block tabular-nums">
                {scheduleSummary.totalBooked} / {scheduleSummary.totalCapacity} BN
              </strong>
              <span className="text-[11px] text-slate-500 block">
                {assignedActiveBookings.length} bệnh nhân chờ &amp; hẹn sắp tới
              </span>
            </div>
          </div>

          {currentDoctorProfile && (
            <div className="flex flex-wrap items-center gap-2 shrink-0 xl:border-l xl:border-slate-200 xl:pl-4">
              <span className="text-xs font-bold text-slate-600 flex items-center gap-1.5">
                <Activity size={14} className="text-teal-600" />
                <span>Tình trạng của tôi:</span>
              </span>
              <select
                id="doctor-self-workstatus-select"
                aria-label="Cập nhật tình trạng làm việc của bác sĩ"
                value={myWorkStatus}
                onChange={(e) => handleChangeMyWorkStatus(e.target.value as DoctorWorkStatus)}
                className={`px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer focus:outline-none focus:ring-2 focus:ring-teal-500 ${getWorkStatusBadgeStyle(
                  myWorkStatus
                )}`}
              >
                {DOCTOR_WORK_STATUSES.map((st) => (
                  <option key={st} value={st} className="bg-white text-slate-800">
                    {st}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Side: Queues and History */}
        <div className="lg:col-span-4 space-y-6">
          {/* Active Examination Queue */}
          <div className="bg-white p-6 rounded-3xl border border-gray-200 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-black text-gray-800 uppercase tracking-wider flex items-center gap-1.5">
                <Users size={16} className="text-blue-500" />
                <span>Hàng đợi khám trực tiếp ({queuePatients.length})</span>
              </h3>
              <button
                type="button"
                onClick={openDirectWalkInModal}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-[11px] font-bold shadow-xs cursor-pointer transition-colors"
              >
                <UserPlus size={13} />
                <span>Khám trực tiếp</span>
              </button>
            </div>

            {queuePatients.length === 0 ? (
              <div className="py-6 text-center text-gray-400 text-xs space-y-2">
                <p>Chưa có bệnh nhân nào đang đợi trong phòng khám của bạn.</p>
                <p className="text-[11px] text-slate-400">
                  Bệnh nhân đến khám ngay không cần đặt lịch? Bấm <strong className="text-teal-700">+ Khám trực tiếp</strong> ở trên để tiếp nhận &amp; khám ngay.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {queuePatients.map((p) => {
                  const isActive = activeExam?.id === p.id;
                  return (
                    <div
                      key={p.id}
                      className={`p-4 border rounded-2xl transition-all text-left ${
                        isActive
                          ? 'border-blue-500 bg-blue-50/20'
                          : 'border-slate-200 hover:border-slate-300 bg-slate-50/30'
                      }`}
                    >
                      <div className="flex justify-between items-center mb-2">
                        <span className="font-mono text-[9px] bg-blue-100 text-blue-800 px-1.5 py-0.5 rounded font-black">
                          STT: {p.queueNumber}
                        </span>
                        <span className="text-[10px] text-gray-400 font-mono">{p.appointmentTime}</span>
                      </div>
                      <h4 className="text-xs font-extrabold text-slate-800 leading-tight block">{p.patientName}</h4>
                      <p className="text-[10px] text-gray-500 mt-1 line-clamp-2">Lý do: &ldquo;{p.reason}&rdquo;</p>
                      
                      {!isActive && (
                        <button
                          onClick={() => handleStartExam(p)}
                          className="mt-3.5 w-full py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold text-[10px] cursor-pointer"
                        >
                          Bắt đầu khám bệnh →
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {pendingConfirmationPatients.length > 0 && (
              <div className="pt-3 border-t border-slate-100 space-y-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-700 block">
                  Lịch hẹn sắp tới được phân công ({pendingConfirmationPatients.length})
                </span>
                <div className="space-y-2 max-h-[200px] overflow-y-auto custom-scrollbar-panel pr-0.5">
                  {pendingConfirmationPatients.map((p) => (
                    <div key={p.id} className="p-2.5 rounded-xl bg-indigo-50/50 border border-indigo-100 text-[11px] space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <strong className="text-slate-800 font-bold">{p.patientName}</strong>
                        <span className="font-mono text-[10px] text-indigo-700 font-bold">
                          {p.appointmentTime} · {p.appointmentDate}
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-500 truncate">Đã duyệt · {p.reason}</p>
                      <button
                        type="button"
                        disabled={admittingBookingId === p.id}
                        onClick={() => handleAdmitBookingNow(p)}
                        className="w-full py-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white rounded-lg font-bold text-[10px] cursor-pointer"
                      >
                        {admittingBookingId === p.id ? 'Đang tiếp nhận...' : 'Tiếp nhận & Khám ngay →'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {pendingApprovalPatients.length > 0 && (
              <div className="pt-3 border-t border-slate-100 space-y-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 block">
                  Yêu cầu đặt khám mới chờ Lễ tân duyệt ({pendingApprovalPatients.length})
                </span>
                <div className="space-y-2 max-h-[220px] overflow-y-auto custom-scrollbar-panel pr-0.5">
                  {pendingApprovalPatients.map((p) => (
                    <div key={p.id} className="p-2.5 rounded-xl bg-amber-50/70 border border-amber-200 text-[11px] space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <strong className="text-slate-900 font-bold">{p.patientName}</strong>
                        <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[9px] font-extrabold uppercase">
                          Chờ duyệt
                        </span>
                      </div>
                      <p className="text-[10px] font-mono text-amber-800 font-semibold">
                        {p.appointmentTime} · {p.appointmentDate} · SĐT: {p.patientPhone}
                      </p>
                      <p className="text-[10px] text-slate-600 truncate">Lý do: {p.reason}</p>
                      <button
                        type="button"
                        disabled={admittingBookingId === p.id}
                        onClick={() => handleAdmitBookingNow(p)}
                        className="w-full py-1.5 bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white rounded-lg font-bold text-[10px] cursor-pointer"
                      >
                        {admittingBookingId === p.id ? 'Đang tiếp nhận...' : 'Nhận vào khám ngay →'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Historical records quick lookup */}
          <div className="bg-white p-6 rounded-3xl border border-gray-200 shadow-sm space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-black text-gray-800 uppercase tracking-wider flex items-center gap-1.5">
                <History size={16} className="text-slate-500" />
                <span>Tra cứu nhanh bệnh án</span>
              </h3>
              <button
                type="button"
                onClick={() => setActiveSection('records')}
                className="text-[11px] font-bold text-teal-700 hover:underline cursor-pointer"
              >
                Tìm nâng cao →
              </button>
            </div>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={14} />
              <input
                type="text"
                placeholder="Nhập tên, SĐT, CCCD, BHYT..."
                value={searchTermHistory}
                onChange={(e) => setSearchTermHistory(e.target.value)}
                className="w-full pl-8.5 pr-4 py-2 border border-gray-200 rounded-xl text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none"
              />
            </div>

            {searchTermHistory.trim() && (
              <div className="space-y-2 mt-2 max-h-[180px] overflow-y-auto">
                {historyResults.length === 0 ? (
                  <p className="text-[10px] text-gray-400 italic text-center py-2">Không tìm thấy bệnh nhân phù hợp</p>
                ) : (
                  historyResults.map((hs) => (
                    <div key={hs.id} className="p-2 border border-slate-100 rounded-lg text-[11px] bg-slate-50/40 flex justify-between items-center gap-2">
                      <div className="space-y-0.5">
                        <p className="font-bold text-gray-800">{hs.patientName} ({hs.dob})</p>
                        <p className="text-teal-700">Chẩn đoán: {hs.examinationResult?.diagnosis || 'Chưa khám hoàn thành'}</p>
                        <p className="text-[10px] text-gray-400">Khám ngày: {hs.appointmentDate}</p>
                      </div>
                      {hs.status === 'Completed' && (
                        <button
                          type="button"
                          onClick={() => setViewedRecord(hs)}
                          className="bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 font-bold p-1 px-1.5 rounded text-[10px] cursor-pointer shrink-0"
                        >
                          Xem bệnh án
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right Side: Active Examination Form & Pedigree Prescription */}
        <div className="lg:col-span-8">
          {activeExam ? (
            <form onSubmit={handleSubmitExam} className="bg-white border border-gray-200 shadow-sm rounded-3xl p-6 md:p-8 space-y-6">
              <div className="flex justify-between items-center border-b border-gray-100 pb-3 flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <span className="p-1.5 bg-blue-50 text-blue-700 rounded-lg">
                    <Stethoscope size={18} />
                  </span>
                  <div>
                    <h3 className="font-extrabold text-sm text-gray-800">Khám bệnh & Kê đơn thuốc</h3>
                    <p className="text-[11px] text-gray-400 mt-0.5">Bệnh nhân: <strong className="text-slate-700">{activeExam.patientName}</strong> ({activeExam.dob})</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCancelExamConfirm(true)}
                  className="px-3 py-1 bg-red-50 text-red-600 font-bold text-[10px] rounded-lg cursor-pointer hover:bg-red-100"
                >
                  Hủy khám
                </button>
              </div>

              {/* Form Areas */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs text-left">
                {/* Symptoms and Signs of patient */}
                <div className="space-y-1.5">
                  <label className="font-bold text-gray-700 block">Triệu chứng & Biểu hiện lâm sàng <span className="text-red-500">*</span></label>
                  <textarea
                    required
                    rows={3}
                    placeholder="VD: Bệnh nhân đau đầu thái dương trái liên tục, sốt cao 38.5 độ C..."
                    value={symptoms}
                    onChange={(e) => setSymptoms(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-200 focus:outline-none focus:border-blue-500 rounded-xl bg-slate-50/20"
                  />
                </div>

                {/* Final Diagnostic conclusions */}
                <div className="space-y-1.5">
                  <label className="font-bold text-gray-700 block">Chẩn đoán tóm tắt / Bệnh lý chính <span className="text-red-500">*</span></label>
                  <textarea
                    required
                    rows={3}
                    placeholder="VD: Sốt xuất huyết Dengue ngày thứ 3, cơ địa mệt mỏi nhẹ..."
                    value={diagnosis}
                    onChange={(e) => setDiagnosis(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-200 focus:outline-none focus:border-blue-500 rounded-xl bg-slate-50/20"
                  />
                </div>
              </div>

              <div className="space-y-1.5 text-left text-xs">
                <label className="font-bold text-gray-700 block">Lời dặn bổ sung của Bác sĩ</label>
                <input
                  type="text"
                  placeholder="VD: Ăn cháo ấm, uống nhiều Oresol bù nước điện giải. Tái khám sau 3 ngày lâm sàng."
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 focus:outline-none focus:border-blue-500 rounded-xl bg-slate-50/20"
                />
              </div>

              <MedicalRecordImagesField
                images={examImages}
                onChange={setExamImages}
                onNotify={notify}
                onRequestDelete={(idx, performDelete) =>
                  openConfirm(
                    'Xác nhận xóa ảnh bệnh án',
                    `Bạn có chắc chắn muốn xóa ảnh bệnh án #${idx + 1} khỏi phiên khám hiện tại không?`,
                    performDelete,
                    'danger'
                  )
                }
              />

               {/* DRUG PRESCRIPTION COMPONENT (CORE COMPLIANT WITH PAGE 48, 52) */}
              <div className="pt-4 border-t border-gray-200 space-y-4">
                <div className="bg-slate-50/80 p-4.5 rounded-2xl border border-slate-200 space-y-4 text-left">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-blue-800 uppercase tracking-widest">
                      KÊ ĐƠN THUỐC ĐIỆN TỬ
                    </span>
                    <span className="text-[10px] text-gray-400">Kiểm tra tồn kho tự động</span>
                  </div>

                  {/* Mode Selector Tabs */}
                  <div className="flex gap-2 p-1 bg-gray-200/60 rounded-xl max-w-md">
                    <button
                      type="button"
                      onClick={() => {
                        setPrescriptionMode('select');
                        setWarningMsg('');
                      }}
                      className={`flex-1 py-1.5 text-center text-[11px] font-bold rounded-lg transition-all cursor-pointer ${
                        prescriptionMode === 'select'
                          ? 'bg-white text-blue-800 shadow-sm'
                          : 'text-gray-500 hover:text-gray-800'
                      }`}
                    >
                      🏥 Thuốc trong danh mục kho
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPrescriptionMode('type');
                        setWarningMsg('');
                      }}
                      className={`flex-1 py-1.5 text-center text-[11px] font-bold rounded-lg transition-all cursor-pointer ${
                        prescriptionMode === 'type'
                          ? 'bg-white text-teal-800 shadow-sm'
                          : 'text-gray-500 hover:text-gray-800'
                      }`}
                    >
                      ✍️ Tự gõ tên thuốc ngoài kho
                    </button>
                  </div>

                  {warningMsg && (
                    <div className="p-3 bg-amber-50 text-amber-700 rounded-xl border border-amber-100 font-bold text-[11px] flex gap-2">
                      <AlertTriangle size={16} className="shrink-0" />
                      <span>{warningMsg}</span>
                    </div>
                  )}

                  {prescriptionMode === 'select' && (
                    <div className="p-3 bg-slate-50 border border-slate-200/60 rounded-xl space-y-2 text-xs">
                      <span className="text-[10px] uppercase font-bold text-slate-500 block">🔍 Bộ lọc tìm kiếm thuốc nhanh (Tìm theo Khoa, Tên, Loại, Mã thuốc)</span>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                        <div>
                          <label className="text-[10px] text-gray-400 block font-bold mb-0.5">Tìm mã thuốc</label>
                          <input
                            type="text"
                            placeholder="VD: MED-001"
                            value={medFilterId}
                            onChange={(e) => setMedFilterId(e.target.value)}
                            className="w-full px-2 py-1 border border-gray-200 bg-white rounded-lg text-[11px]"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-gray-400 block font-bold mb-0.5">Tìm tên thuốc</label>
                          <input
                            type="text"
                            placeholder="VD: Paracetamol"
                            value={medFilterName}
                            onChange={(e) => setMedFilterName(e.target.value)}
                            className="w-full px-2 py-1 border border-gray-200 bg-white rounded-lg text-[11px]"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-gray-400 block font-bold mb-0.5">Tìm loại thuốc</label>
                          <input
                            type="text"
                            placeholder="VD: Kháng sinh, hạ sốt"
                            value={medFilterType}
                            onChange={(e) => setMedFilterType(e.target.value)}
                            className="w-full px-2 py-1 border border-gray-200 bg-white rounded-lg text-[11px]"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-gray-400 block font-bold mb-0.5">Khoa chuyên trị</label>
                          <select
                            value={medFilterDept}
                            onChange={(e) => setMedFilterDept(e.target.value)}
                            className="w-full px-2 py-1 border border-gray-200 bg-white rounded-lg text-[11px]"
                          >
                            <option value="all">-- Tất cả khoa --</option>
                            {departments.map((d) => (
                              <option key={d.id} value={d.id}>{d.name}</option>
                            ))}
                          </select>
                        </div>
                      </div>
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={clearMedFilters}
                          className="text-[10px] font-bold text-red-500 hover:underline cursor-pointer"
                        >
                          Xóa các bộ lọc
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Drug search list box selection or custom name typing */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 text-xs">
                    <div className="space-y-1.5">
                      <label className="font-bold text-gray-600 block">
                        {prescriptionMode === 'select' ? 'Tên biệt dược / Hoạt chất' : 'Tự nhập tên thuốc biệt dược/hoạt chất'}
                      </label>
                      {prescriptionMode === 'select' ? (
                        <select
                          value={selectedMedId}
                          onChange={(e) => {
                            setSelectedMedId(e.target.value);
                            setWarningMsg('');
                            setMedQuantity(1);
                            const chosen = medicines.find(m => m.id === e.target.value);
                            if (chosen) {
                              setMedDosage(chosen.usage);
                            }
                          }}
                          className="w-full px-3 py-2 border border-gray-200 rounded-lg bg-white"
                        >
                          <option value="">-- Chọn thuốc trong danh mục ({filteredPrescriptionMeds.length}) --</option>
                          {filteredPrescriptionMeds.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.id} - {m.name} [Tồn: {m.stock} {m.unit}] - {m.price.toLocaleString('vi-VN')}đ
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type="text"
                          required
                          placeholder="VD: Paracetamol 500mg, Augmentin..."
                          value={customMedName}
                          onChange={(e) => {
                            setCustomMedName(e.target.value);
                            setWarningMsg('');
                          }}
                          className="w-full px-3 py-2 border border-teal-300 rounded-lg bg-white focus:ring-1 focus:ring-teal-500 min-h-9"
                        />
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <label className="font-bold text-gray-600 block">Số lượng kê (Viên/Chai/Hộp)</label>
                      <input
                        type="number"
                        min={1}
                        value={medQuantity}
                        onChange={(e) => setMedQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                        className="w-full px-3 py-1.5 border border-gray-200 rounded-lg min-h-9"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="font-bold text-gray-600 block">Cách dùng của thuốc</label>
                      <select
                        value={medInstruction}
                        onChange={(e) => setMedInstruction(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-200 rounded-lg bg-white"
                      >
                        <option value="Uống sau ăn no">Uống sau ăn no</option>
                        <option value="Uống trước ăn 30 phút">Uống trước ăn 30 phút</option>
                        <option value="Uống trước khi đi ngủ">Uống trước khi đi ngủ</option>
                        <option value="Hòa nước sủi uống">Hòa nước sủi uống</option>
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1.5 text-xs text-left">
                    <label className="font-bold text-gray-600 block">Cách phân bổ liều dùng chi tiết</label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="VD: Sáng uống 1 viên, tối uống 1 viên sau khi ăn no"
                        value={medDosage}
                        onChange={(e) => setMedDosage(e.target.value)}
                        className="w-full px-3 py-1.5 border border-gray-200 rounded-lg"
                      />
                      <button
                        type="button"
                        onClick={handleAddMedicineToPre}
                        className={`font-bold px-4 rounded-lg flex items-center gap-1 shrink-0 text-xs cursor-pointer text-white transition-colors ${
                          prescriptionMode === 'select'
                            ? 'bg-blue-600 hover:bg-blue-700'
                            : 'bg-teal-600 hover:bg-teal-700'
                        }`}
                      >
                        <Plus size={14} />
                        <span>Thêm</span>
                      </button>
                    </div>
                  </div>

                  {/* Added Medicines Table list representation */}
                  <div className="space-y-2 mt-4">
                    <span className="text-[10px] font-bold text-gray-400 block uppercase">Danh sách thuốc kê trên đơn ({prescriptionItems.length})</span>
                    {prescriptionItems.length === 0 ? (
                      <p className="text-[11px] text-gray-400 italic py-2 text-center">Chưa có loại thuốc nào được kê cho bệnh nhân.</p>
                    ) : (
                      <div className="border border-slate-200 rounded-xl overflow-y-auto max-h-[260px] custom-scrollbar-panel text-xs">
                        <table className="w-full text-left font-sans">
                          <thead className="bg-slate-100 text-slate-700 text-[10px] font-extrabold uppercase sticky top-0 z-10 shadow-[0_1px_0_0_#e2e8f0]">
                            <tr>
                              <th className="p-2.5">#</th>
                              <th className="p-2.5">Tên Thuốc</th>
                              <th className="p-2.5">SL</th>
                              <th className="p-2.5">Liều dùng &amp; Hướng dẫn</th>
                              <th className="p-2.5 text-center">Xóa</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 bg-white">
                            {prescriptionItems.map((itm, idx) => (
                              <tr key={itm.medicineId} className="hover:bg-slate-50">
                                <td className="p-3 text-gray-400 font-mono">{idx + 1}</td>
                                <td className="font-bold text-slate-800">{itm.name}</td>
                                <td className="font-mono text-indigo-600 font-black">{itm.quantity}</td>
                                <td>
                                  <span className="block text-[11px] text-gray-700">{itm.dosage}</span>
                                  <span className="text-[9px] bg-slate-100 text-slate-700 px-1 rounded font-medium inline-block mt-0.5">{itm.instruction}</span>
                                </td>
                                <td className="p-3 text-center">
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveMedicineFromPre(itm.medicineId)}
                                    className="text-gray-400 hover:text-red-500 p-1 rounded-lg"
                                  >
                                    <Trash2 size={13} />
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
              </div>

              {/* Submit panel */}
              <div className="pt-4 border-t border-gray-200 flex justify-end gap-3">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-6 py-3 bg-gradient-to-r from-blue-600 to-teal-500 hover:from-blue-700 hover:to-teal-600 disabled:opacity-60 text-white font-extrabold text-xs rounded-xl shadow-md cursor-pointer flex items-center gap-1.5 transition-all"
                >
                  <FileCheck size={16} />
                  <span>{isSubmitting ? 'Đang lưu hồ sơ...' : 'Xác nhận & Lưu hồ sơ kê đơn'}</span>
                </button>
              </div>
            </form>
          ) : (
            <div className="bg-slate-50 border border-dashed border-slate-200 rounded-3xl p-12 text-center text-gray-400 space-y-4">
              <Stethoscope className="mx-auto text-slate-300 animate-bounce" size={40} />
              <p className="text-xs max-w-sm mx-auto">
                Chọn một bệnh nhân đang chờ trực tiếp ở hàng đợi bên trái để khởi tạo hồ sơ khám bệnh, chuẩn đoán bệnh lý và kê đơn thuốc điện tử.
              </p>
            </div>
          )}
        </div>
      </div>
      </div>
      )}

      {/* SECTION 2: HOSPITAL-WIDE DUTY SCHEDULES & DOCTOR AVAILABILITY */}
      {activeSection === 'schedules' && (
        <div className="space-y-6">
          {/* Quick Doctor Availability Overview Across All Specialties */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 md:p-6 shadow-sm space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                  <CalendarClock size={18} className="text-teal-600" />
                  <span>Lịch trực &amp; Ca khám Toàn bệnh viện ({filteredSchedules.length})</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Xem tổng quát lịch trực, tình trạng làm việc của các bác sĩ toàn viện (như Chẩn đoán hình ảnh / X-Quang, Xét nghiệm, các chuyên khoa) để phối hợp chỉ định và hướng dẫn bệnh nhân kịp thời.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex p-1 bg-slate-100 rounded-xl border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setSchScope('all')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                      schScope === 'all'
                        ? 'bg-white text-teal-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Toàn bệnh viện ({schedules.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setSchScope('department')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                      schScope === 'department'
                        ? 'bg-white text-teal-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Khoa của tôi
                  </button>
                  <button
                    type="button"
                    onClick={() => setSchScope('mine')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                      schScope === 'mine'
                        ? 'bg-white text-teal-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Ca trực của tôi ({mySchedules.length})
                  </button>
                </div>

                {onViewFullSchedulesTable && (
                  <button
                    type="button"
                    onClick={onViewFullSchedulesTable}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-teal-200 bg-teal-50 hover:bg-teal-100 text-teal-800 text-xs font-bold cursor-pointer"
                  >
                    <Maximize2 size={13} />
                    <span>Xem chi tiết cả bảng</span>
                  </button>
                )}
              </div>
            </div>

            {/* Filter Bar */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search
                  size={14}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="text"
                  placeholder="Tìm bác sĩ, khoa, phòng trực..."
                  value={schSearch}
                  onChange={(e) => setSchSearch(e.target.value)}
                  className="pl-8 pr-3 py-2 border border-slate-200 bg-slate-50 focus:bg-white rounded-xl text-xs w-56 focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>

              <select
                value={schDeptFilter}
                onChange={(e) => setSchDeptFilter(e.target.value)}
                aria-label="Lọc theo chuyên khoa"
                className="px-3 py-2 border border-slate-200 bg-white rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-teal-500 text-slate-700 font-medium"
              >
                <option value="">Tất cả chuyên khoa</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>

              <input
                type="date"
                value={schDateFilter}
                onChange={(e) => setSchDateFilter(e.target.value)}
                className="px-3 py-2 border border-slate-200 bg-white rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-teal-500 text-slate-700"
              />

              <select
                value={schStatusFilter}
                onChange={(e) => setSchStatusFilter(e.target.value)}
                className="px-3 py-2 border border-slate-200 bg-white rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-teal-500 text-slate-700"
              >
                <option value="">Tất cả tình trạng ca</option>
                {SHIFT_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>

              {(schSearch || schDeptFilter || schDateFilter || schStatusFilter) && (
                <button
                  type="button"
                  onClick={() => {
                    setSchSearch('');
                    setSchDeptFilter('');
                    setSchDateFilter('');
                    setSchStatusFilter('');
                  }}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 text-xs font-bold cursor-pointer"
                >
                  <RotateCcw size={12} />
                  <span>Xóa lọc</span>
                </button>
              )}
            </div>

            {/* Live Colleague Availability Quick Strip */}
            <div className="bg-slate-50/80 border border-slate-200 rounded-xl p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                  <Activity size={13} className="text-teal-600" />
                  <span>Tình trạng làm việc bác sĩ toàn viện ({filteredDoctorsAvailability.length})</span>
                </span>
                <span className="text-[11px] text-slate-500">
                  Cập nhật trực tiếp từ các bác sĩ &amp; phòng ban
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2 max-h-[168px] overflow-y-auto custom-scrollbar-panel pr-1">
                {filteredDoctorsAvailability.map((d) => {
                  const st = d.workStatus || 'Đang làm việc';
                  return (
                    <div
                      key={d.id}
                      className="bg-white border border-slate-200 rounded-lg px-3 py-2 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <strong className="block text-slate-900 font-bold truncate">{d.name}</strong>
                        <span className="block text-[10px] text-slate-500 truncate">
                          {d.specialtyName} · {d.room || 'Phòng khám'}
                        </span>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-md border text-[10px] font-bold shrink-0 whitespace-nowrap ${getWorkStatusBadgeStyle(
                          st
                        )}`}
                      >
                        {st}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Duty Schedules Table */}
            <div className="border border-slate-200 rounded-xl overflow-x-auto overflow-y-auto max-h-[520px] custom-scrollbar-panel">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 text-[11px] font-bold uppercase border-b border-slate-200 sticky top-0 z-10 shadow-[0_1px_0_0_#e2e8f0]">
                  <tr>
                    <th className="py-3 px-3">Ngày trực &amp; Ca</th>
                    <th className="py-3 px-2.5">Khung giờ</th>
                    <th className="py-3 px-2.5">Bác sĩ trực</th>
                    <th className="py-3 px-2.5">Chuyên khoa &amp; Phòng khám</th>
                    <th className="py-3 px-2.5">Số lượt đặt</th>
                    <th className="py-3 px-2.5">Tình trạng ca</th>
                    <th className="py-3 px-3 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {filteredSchedules.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-slate-400 italic">
                        Không có lịch trực nào phù hợp với bộ lọc hiện tại.
                      </td>
                    </tr>
                  ) : (
                    filteredSchedules.map((s) => {
                      const isMine = isScheduleForCurrentDoctor(s);
                      const computedStatus: ScheduleShiftStatus =
                        s.status || (s.currentPatients >= s.maxPatients ? 'Đã đầy' : 'Đang mở');
                      const ratio = Math.min(
                        100,
                        Math.round((s.currentPatients / Math.max(1, s.maxPatients)) * 100)
                      );
                      const docObj = doctors.find((d) => d.id === s.doctorId);
                      const docWorkStatus: DoctorWorkStatus = docObj?.workStatus || 'Đang làm việc';

                      return (
                        <tr key={s.id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-3 align-top tabular-nums">
                            <span className="font-mono font-bold text-slate-900 block">
                              {s.date}
                            </span>
                            <span className="text-[11px] text-teal-700 font-semibold block">
                              {s.shiftType || 'Ca hành chính'}
                            </span>
                          </td>
                          <td className="py-3 px-2.5 align-top font-mono font-bold text-slate-800 tabular-nums">
                            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 text-slate-800">
                              <Clock size={12} className="text-teal-600 shrink-0" />
                              <span>{s.timeSlot}</span>
                            </span>
                          </td>
                          <td className="py-3 px-2.5 align-top">
                            <strong className="block text-slate-900 font-bold">
                              {s.doctorName}
                              {isMine ? ' (Tôi)' : ''}
                            </strong>
                            <span
                              className={`inline-block mt-0.5 px-1.5 py-0.5 rounded border text-[10px] font-bold ${getWorkStatusBadgeStyle(
                                docWorkStatus
                              )}`}
                            >
                              {docWorkStatus}
                            </span>
                          </td>
                          <td className="py-3 px-2.5 align-top">
                            <span className="font-semibold text-teal-700 block">
                              {s.departmentName || docObj?.specialtyName || 'Khoa Khám Bệnh'}
                            </span>
                            <span className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-600 mt-0.5">
                              <DoorOpen size={11} className="text-slate-400 shrink-0" />
                              <span>{s.room || docObj?.room || 'Phòng khám'}</span>
                            </span>
                            {s.note && (
                              <span className="block text-[11px] text-slate-500 mt-0.5 max-w-[210px]">
                                {s.note}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-2.5 align-top tabular-nums">
                            <div className="flex items-center justify-between text-[11px] font-mono mb-1">
                              <span className="font-bold text-slate-800">
                                {s.currentPatients}/{s.maxPatients} BN
                              </span>
                              <span className="text-slate-400">{ratio}%</span>
                            </div>
                            <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  ratio >= 100
                                    ? 'bg-rose-500'
                                    : ratio >= 70
                                    ? 'bg-amber-500'
                                    : 'bg-teal-600'
                                }`}
                                style={{ width: `${ratio}%` }}
                              />
                            </div>
                          </td>
                          <td className="py-3 px-2.5 align-top">
                            {isMine ? (
                              <select
                                value={computedStatus}
                                onChange={(e) =>
                                  handleChangeMyShiftStatus(
                                    s,
                                    e.target.value as ScheduleShiftStatus
                                  )
                                }
                                className={`px-2 py-1 rounded-lg border text-[11px] font-bold cursor-pointer focus:outline-none ${getScheduleStatusStyle(
                                  computedStatus
                                )}`}
                              >
                                {SHIFT_STATUSES.map((st) => (
                                  <option key={st} value={st} className="bg-white text-slate-800">
                                    {st}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <span
                                className={`inline-flex items-center px-2 py-1 rounded-lg border text-[11px] font-bold ${getScheduleStatusStyle(
                                  computedStatus
                                )}`}
                              >
                                {computedStatus}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-3 align-top text-right">
                            {onViewScheduleDetail && (
                              <button
                                type="button"
                                onClick={() => onViewScheduleDetail(s.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-teal-50 text-slate-700 hover:text-teal-800 border border-slate-200 hover:border-teal-200 font-bold text-[11px] cursor-pointer whitespace-nowrap"
                              >
                                <Eye size={12} />
                                <span>Xem chi tiết</span>
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 3: PATIENT SEARCH (RESTRICTED TO THIS DOCTOR'S PATIENTS) */}
      {activeSection === 'patients' && (
        <PatientSearchPanel
          title="Bệnh Nhân Đặt Khám &amp; Đã Từng Khám"
          subtitle="Chỉ hiển thị thông tin hành chính và lịch sử khám của những bệnh nhân đã đặt lịch hoặc đã từng được bạn trực tiếp thăm khám."
          restrictToDoctor={{
            doctorIds: [
              currentUser?.username || '',
              currentDoctorProfile?.id || '',
              currentDoctorProfile?.doctorCode || '',
            ].filter(Boolean),
            doctorNames: [
              currentUser?.fullName || '',
              currentDoctorProfile?.name || '',
            ].filter(Boolean),
          }}
        />
      )}

      {/* SECTION 4: MEDICAL RECORDS SEARCH (RESTRICTED TO THIS DOCTOR) */}
      {activeSection === 'records' && (
        <MedicalRecordsSearchPanel
          title="Hồ Sơ Bệnh Án Của Bệnh Nhân Tôi Khám"
          subtitle="Tra cứu hồ sơ bệnh án đã hoàn tất của các bệnh nhân do bạn phụ trách thăm khám."
          currentDoctorId={currentDoctorProfile?.id || currentUser?.username}
          currentDoctorName={currentDoctorProfile?.name || currentUser?.fullName}
          restrictToDoctorOnly={true}
        />
      )}

      {/* SECTION 5: DEDICATED PRESCRIPTIONS TABLE (RESTRICTED TO THIS DOCTOR) */}
      {activeSection === 'prescriptions' && (
        <PrescriptionsTablePanel
          title="Bảng Đơn Thuốc Bệnh Nhân Tôi Khám"
          subtitle="Danh sách đơn thuốc điện tử do bạn kê đơn, hỗ trợ tìm kiếm theo ngày, tên thuốc, chẩn đoán và xem chi tiết hướng dẫn sử dụng."
          restrictToDoctor={{
            doctorIds: [
              currentUser?.username || '',
              currentDoctorProfile?.id || '',
              currentDoctorProfile?.doctorCode || '',
            ].filter(Boolean),
            doctorNames: [
              currentUser?.fullName || '',
              currentDoctorProfile?.name || '',
            ].filter(Boolean),
          }}
        />
      )}

      {/* SECTION 6: DOCTOR PERSONAL PROFILE */}
      {activeSection === 'profile' && (
        <PersonalProfilePanel
          title="Quản Lý Thông Tin Cá Nhân Bác Sĩ"
          subtitle="Cập nhật số điện thoại, ngày sinh, giới tính, CCCD/Hộ chiếu, địa chỉ liên hệ và đổi mật khẩu tài khoản bác sĩ."
        />
      )}

      {/* Non-blocking Cancel Exam Confirmation Modal */}
      {showCancelExamConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white border border-slate-200 w-full max-w-sm rounded-3xl p-6 text-left space-y-4 shadow-xl">
            <div className="flex items-center gap-3 border-b border-slate-100 pb-3 text-amber-600">
              <div className="p-2 bg-amber-50 rounded-xl shrink-0">
                <AlertTriangle size={18} />
              </div>
              <h4 className="font-extrabold text-sm text-slate-800 uppercase tracking-wider">
                Xác nhận hủy phiên khám
              </h4>
            </div>
            <p className="text-xs text-gray-600 leading-relaxed">
              Dữ liệu khám bệnh hiện tại chưa được lưu. Bạn có chắc chắn muốn thoát khỏi phiên khám này không?
            </p>
            <div className="pt-2 border-t border-slate-100 flex justify-end gap-2 text-xs">
              <button
                type="button"
                onClick={() => setShowCancelExamConfirm(false)}
                className="px-4 py-2 border border-slate-200 text-slate-600 hover:bg-slate-50 font-bold rounded-xl cursor-pointer"
              >
                Tiếp tục khám
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowCancelExamConfirm(false);
                  setActiveExam(null);
                }}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white font-bold rounded-xl cursor-pointer"
              >
                Thoát phiên khám
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VIEW COMPLETED MEDICAL RECORD MODAL */}
      {viewedRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white border w-full max-w-4xl rounded-2xl overflow-hidden p-6 text-left space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex justify-between items-center border-b border-gray-200 pb-3">
              <h4 className="font-extrabold text-sm text-gray-800 flex items-center gap-1.5 uppercase tracking-wide">
                <span>📄 CHI TIẾT HỒ SƠ BỆNH ÁN CŨ (BÁC SĨ TRA CỨU)</span>
              </h4>
              <button onClick={() => setViewedRecord(null)} className="text-gray-400 hover:text-gray-600 text-sm font-black">[x]</button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-sans">
              <div className="p-3.5 bg-slate-50 rounded-xl space-y-2">
                <h5 className="font-bold text-gray-800 uppercase tracking-wider text-[10px]">HÀNH CHÍNH & BỆNH NHÂN</h5>
                <p><strong>Bệnh nhân:</strong> <span className="text-sm font-extrabold text-indigo-700">{viewedRecord.patientName}</span></p>
                <p><strong>Ngày sinh:</strong> {viewedRecord.dob} | <strong>Giới tính:</strong> {viewedRecord.gender}</p>
                <p><strong>Điện thoại:</strong> {viewedRecord.patientPhone}</p>
                <p><strong>Số CCCD:</strong> {viewedRecord.cccd || 'Không ghi nhận'}</p>
                <p><strong>Mã bảo hiểm y tế:</strong> {viewedRecord.insuranceCode || 'Không có BHYT'}</p>
              </div>

              <div className="p-3.5 bg-slate-50 rounded-xl space-y-2">
                <h5 className="font-bold text-gray-800 uppercase tracking-wider text-[10px]">LỊCH TRÌNH KHÁM</h5>
                <p><strong>Mã bệnh án:</strong> <span className="font-mono font-bold text-indigo-600">{viewedRecord.id}</span></p>
                <p><strong>Khoa điều trị:</strong> {viewedRecord.departmentName}</p>
                <p><strong>Bác sĩ thăm khám:</strong> {viewedRecord.doctorName}</p>
                <p><strong>Thời gian khám:</strong> {viewedRecord.appointmentTime} ngày {viewedRecord.appointmentDate}</p>
                <p><strong>Doanh thu viện phí:</strong> {viewedRecord.paymentAmount ? viewedRecord.paymentAmount.toLocaleString('vi-VN') + 'đ' : 'Miễn phí'} ({viewedRecord.paymentStatus === 'Paid' ? 'Đã thu tiền' : 'Chưa thu'})</p>
              </div>
            </div>

            {viewedRecord.examinationResult && (
              <div className="space-y-3.5 pt-2 text-xs">
                <div className="p-4 border border-indigo-100 bg-indigo-50/10 rounded-xl space-y-2 text-left">
                  <h5 className="font-black text-indigo-800 uppercase tracking-widest text-[10px]">KẾT QUẢ CHẨN ĐOÁN LÂM SÀNG</h5>
                  <p className="leading-relaxed"><strong>Triệu chứng lâm sàng:</strong> {viewedRecord.examinationResult.symptoms}</p>
                  <p className="leading-relaxed"><strong className="text-teal-700">Chẩn đoán bệnh lý chính:</strong> {viewedRecord.examinationResult.diagnosis}</p>
                  {viewedRecord.examinationResult.doctorNote && (
                    <p className="border-t border-slate-100 pt-2 text-[11px] text-gray-500 italic"><strong>Lời dặn của Bác sĩ:</strong> "{viewedRecord.examinationResult.doctorNote}"</p>
                  )}
                </div>

                <div className="space-y-2">
                  <h5 className="font-black text-gray-700 uppercase tracking-widest text-[10px]">💊 ĐƠN THUỐC ĐIỆN TỬ ĐÃ KÊ</h5>
                  {!viewedRecord.examinationResult.medicines || viewedRecord.examinationResult.medicines.length === 0 ? (
                    <p className="text-[11px] text-gray-400 italic">Bác sĩ không ra chỉ định kê đơn thuốc cho đợt khám này.</p>
                  ) : (
                    <div className="border border-slate-200 rounded-xl overflow-y-auto max-h-[260px] custom-scrollbar-panel font-sans">
                      <table className="w-full text-left font-sans text-xs">
                        <thead className="bg-slate-50 text-slate-700 text-[9px] font-bold uppercase select-none sticky top-0 z-10 shadow-[0_1px_0_0_#e2e8f0]">
                          <tr className="border-b border-slate-200">
                            <th className="p-2.5">Tên Thuốc</th>
                            <th className="p-2.5">Số lượng</th>
                            <th className="p-2.5">Liều lượng &amp; Cách dùng</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 bg-white">
                          {viewedRecord.examinationResult.medicines.map((med, idx) => (
                            <tr key={idx} className="hover:bg-slate-50">
                              <td className="p-2 text-gray-800 font-bold">{med.name}</td>
                              <td className="font-mono text-indigo-600 font-bold">{med.quantity}</td>
                              <td>
                                <span className="block">{med.dosage}</span>
                                <span className="text-[10px] text-gray-400 font-medium">{med.instruction}</span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                <div className="pt-1">
                  <MedicalRecordImagesViewer images={viewedRecord.examinationResult.images || []} />
                </div>
              </div>
            )}

            <div className="pt-4 border-t border-gray-100 flex justify-end">
              <button
                onClick={() => setViewedRecord(null)}
                className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold font-sans cursor-pointer animate-none"
              >
                Đóng hồ sơ bệnh án
              </button>
            </div>
          </motion.div>
        </div>
      )}
      {/* DIRECT WALK-IN EXAMINATION MODAL FOR DOCTOR (No Prior Online Booking Required) */}
      {showDirectWalkInModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white border border-slate-200 w-full max-w-3xl rounded-2xl overflow-hidden shadow-2xl max-h-[92vh] flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-teal-50/70">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-teal-100 text-teal-700">
                  <UserPlus size={18} />
                </div>
                <div>
                  <h4 className="font-extrabold text-sm text-slate-900">
                    Tiếp nhận khám trực tiếp tại phòng khám (Không qua đặt lịch)
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    Tạo phiếu khám &amp; mở ngay hồ sơ khám cho bệnh nhân đến trực tiếp lúc này.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowDirectWalkInModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form
              onSubmit={handleSubmitDirectWalkIn}
              className="p-6 overflow-y-auto custom-scrollbar-panel space-y-4 text-xs"
            >
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-slate-700">
                  <Globe size={15} className="text-teal-600" />
                  <span className="font-bold">Đối tượng bệnh nhân:</span>
                </div>
                <div className="inline-flex rounded-lg bg-white border border-slate-200 p-0.5 gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setDirectIsForeign(false);
                      setDirectPhone((prev) => sanitizePhoneInput(prev));
                      setDirectCccd((prev) => sanitizeCccdInput(prev));
                    }}
                    className={`px-3 py-1.5 rounded-md text-[11px] font-bold cursor-pointer transition-colors ${
                      !directIsForeign
                        ? 'bg-teal-600 text-white'
                        : 'text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    Việt Nam (+84)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDirectIsForeign(true);
                      setDirectPhone((prev) => sanitizeForeignLocalPhoneInput(prev));
                    }}
                    className={`px-3 py-1.5 rounded-md text-[11px] font-bold cursor-pointer transition-colors ${
                      directIsForeign
                        ? 'bg-teal-600 text-white'
                        : 'text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    Nước ngoài (+...)
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700 block">Họ và tên bệnh nhân *</label>
                  <input
                    type="text"
                    required
                    placeholder={directIsForeign ? 'VD: Kim Min Jun / John Smith' : 'VD: Nguyễn Văn An'}
                    value={directPatientName}
                    onChange={(e) => setDirectPatientName(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-700 block">
                    Số điện thoại liên hệ * {directIsForeign && '(Có đầu số quốc gia)'}
                  </label>
                  {directIsForeign ? (
                    <div className="flex gap-1.5">
                      <select
                        value={directDialCode}
                        onChange={(e) => setDirectDialCode(e.target.value)}
                        className="w-[140px] shrink-0 px-2.5 py-2.5 border border-slate-200 rounded-xl bg-white font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500"
                      >
                        {COUNTRY_DIAL_CODES.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.label}
                          </option>
                        ))}
                        <option value="custom">Khác (+...)</option>
                      </select>
                      {directDialCode === 'custom' && (
                        <input
                          type="text"
                          value={directCustomDialCode}
                          onChange={(e) => setDirectCustomDialCode(sanitizeDialCodeInput(e.target.value))}
                          placeholder="+60"
                          maxLength={5}
                          className="w-20 shrink-0 px-2.5 py-2.5 border border-slate-200 rounded-xl font-mono text-center focus:outline-none focus:ring-2 focus:ring-teal-500"
                        />
                      )}
                      <input
                        type="tel"
                        inputMode="numeric"
                        maxLength={12}
                        required
                        placeholder="1012345678"
                        value={directPhone}
                        onChange={(e) => setDirectPhone(sanitizeForeignLocalPhoneInput(e.target.value))}
                        className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl font-mono focus:outline-none focus:ring-2 focus:ring-teal-500"
                      />
                    </div>
                  ) : (
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      required
                      placeholder="VD: 0912345678"
                      value={directPhone}
                      onChange={(e) => setDirectPhone(sanitizePhoneInput(e.target.value))}
                      className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl font-mono focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  )}
                  <p className="text-[10px] text-slate-400">
                    {directIsForeign ? FOREIGN_PHONE_HINT : PHONE_HINT}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700 block">Ngày sinh *</label>
                  <input
                    type="date"
                    required
                    value={directDob}
                    onChange={(e) => setDirectDob(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-700 block">Giới tính *</label>
                  <select
                    value={directGender}
                    onChange={(e) => setDirectGender(e.target.value as 'Nam' | 'Nữ' | 'Khác')}
                    className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                  >
                    <option value="Nam">Nam</option>
                    <option value="Nữ">Nữ</option>
                    <option value="Khác">Khác</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-700 block">Viện phí dự kiến (VNĐ)</label>
                  <input
                    type="number"
                    min={0}
                    step={10000}
                    value={directFee}
                    onChange={(e) => setDirectFee(Math.max(0, parseInt(e.target.value, 10) || 0))}
                    className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl font-mono font-bold text-teal-800 focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700 block">
                    {directIsForeign ? 'Số Hộ chiếu (tùy chọn)' : 'Số CCCD (tùy chọn)'}
                  </label>
                  <input
                    type="text"
                    inputMode={directIsForeign ? 'text' : 'numeric'}
                    maxLength={directIsForeign ? 15 : 12}
                    placeholder={directIsForeign ? 'VD: M12345678' : 'VD: 031088012345'}
                    value={directCccd}
                    onChange={(e) =>
                      setDirectCccd(
                        directIsForeign
                          ? sanitizePassportInput(e.target.value)
                          : sanitizeCccdInput(e.target.value)
                      )
                    }
                    className={`w-full px-3.5 py-2.5 border border-slate-200 rounded-xl font-mono focus:outline-none focus:ring-2 focus:ring-teal-500 ${
                      directIsForeign ? 'uppercase' : ''
                    }`}
                  />
                  <p className="text-[10px] text-slate-400">
                    {directIsForeign ? PASSPORT_HINT : CCCD_HINT}
                  </p>
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-700 block">Mã thẻ BHYT (tùy chọn)</label>
                  <input
                    type="text"
                    maxLength={15}
                    placeholder="VD: GD4797912345678"
                    value={directInsurance}
                    onChange={(e) => setDirectInsurance(sanitizeBhytInput(e.target.value))}
                    className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl font-mono uppercase focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                  <p className="text-[10px] text-slate-400">{BHYT_HINT}</p>
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700 block">Lý do khám / Triệu chứng ban đầu</label>
                <textarea
                  rows={2}
                  placeholder="Nhập triệu chứng hoặc lý do bệnh nhân đến khám trực tiếp..."
                  value={directReason}
                  onChange={(e) => setDirectReason(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>

              <div className="p-3 rounded-xl bg-teal-50/70 border border-teal-100 text-[11px] text-teal-900">
                Bác sĩ phụ trách: <strong>{currentDoctorProfile?.name || currentUser?.fullName}</strong> ·{' '}
                <span>{currentDoctorProfile?.specialtyName || 'Chuyên khoa bệnh viện'}</span> ·{' '}
                <span>Khám ngay thời điểm hiện tại</span>
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  disabled={isSavingDirectWalkIn}
                  onClick={() => setShowDirectWalkInModal(false)}
                  className="px-4 py-2.5 border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold rounded-xl cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isSavingDirectWalkIn}
                  className="px-5 py-2.5 bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white font-bold rounded-xl cursor-pointer inline-flex items-center gap-1.5"
                >
                  <UserPlus size={14} />
                  <span>{isSavingDirectWalkIn ? 'Đang tiếp nhận...' : 'Tiếp nhận & Bắt đầu khám ngay'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(confirmState)}
        title={confirmState?.title || ''}
        message={confirmState?.message || ''}
        tone={confirmState?.tone}
        isLoading={isConfirmLoading}
        onConfirm={handleRunConfirm}
        onCancel={() => {
          if (!isConfirmLoading) setConfirmState(null);
        }}
      />
    </div>
  );
}
