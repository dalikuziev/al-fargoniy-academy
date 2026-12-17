import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Send } from 'lucide-react';
import Navbar, { getCurrentMonth } from './components/Navbar';
import HomePage from './components/HomePage';
import StatsCards from './components/StatsCards';
import DepartmentTabs from './components/DepartmentTabs';
import StudentTable from './components/StudentTable';
import AddStudentModal from './components/AddStudentModal';
import EditStudentModal from './components/EditStudentModal';
import PaymentHistoryModal from './components/PaymentHistoryModal';
import PhoneActionModal from './components/PhoneActionModal';
import EditAmountModal from './components/EditAmountModal';
import AuthorContactModal from './components/AuthorContactModal';
import LoginModal from './components/LoginModal';
import Toast from './components/Toast';
import { api } from './api';
import { COURSE_LABELS, getCourseFromUrl } from './constants/courses';

export default function App() {
  const [currentCourse, setCurrentCourse] = useState(() => getCourseFromUrl());

  useEffect(() => {
    const label = currentCourse ? COURSE_LABELS[currentCourse] : null;
    document.title = label
      ? `${label} | Al-Farg'oniy Academy`
      : "Al-Farg'oniy Academy | Zamonaviy O'quv Markazi";
  }, [currentCourse]);

  useEffect(() => {
    const handlePopState = () => {
      const nextCourse = getCourseFromUrl();
      setCurrentCourse(nextCourse);
      setSelectedBranchId(1);
      setSelectedModule(null);
      setSearchQuery('');
      setStatusFilter('all');
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigateToHome = () => {
    if (window.location.pathname !== '/') {
      window.history.pushState(null, '', '/');
    }
    setCurrentCourse(null);
    setSelectedModule(null);
    setSearchQuery('');
    setStatusFilter('all');
  };

  const navigateToCourse = (course) => {
    if (!course) {
      navigateToHome();
      return;
    }
    const targetUrl = `/${course}`;
    if (window.location.pathname !== targetUrl) {
      window.history.pushState(null, '', targetUrl);
    }
    setCurrentCourse(course);
    setSelectedBranchId(departments[0]?.id || 1);
    setSelectedModule(null);
    setSearchQuery('');
    setStatusFilter('all');
  };

  const teacherName = "Diyorbek Aliqo'ziyev";

  // Global & Filter State
  const [selectedMonth, setSelectedMonth] = useState(() => getCurrentMonth());
  const [selectedBranchId, setSelectedBranchId] = useState(1); // Default: Yangiqo'rg'on (id=1)
  const [selectedModule, setSelectedModule] = useState(null);     // Modul (Dasturlash asoslari, Telegram bot, Web site)
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Faqat qora fon (Dark Mode) — oq fon rejimi olib tashlangan
  const isDark = true;

  useEffect(() => {
    document.documentElement.classList.add('dark');
    try {
      localStorage.removeItem('al_farganiy_theme');
    } catch {
      /* ignore */
    }
  }, []);

  // Data State
  const [departments, setDepartments] = useState([]); // Filiallar
  const [students, setStudents] = useState([]);
  const [summary, setSummary] = useState(null);

  // UI State
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState(null);
  const [togglingIds, setTogglingIds] = useState(new Set());

  const [user, setUser] = useState(null);
  const [checkingSession, setCheckingSession] = useState(() => Boolean(sessionStorage.getItem('crm_token')));

  useEffect(() => {
    localStorage.removeItem('al_farganiy_user');
    const expire = () => setUser(null);
    window.addEventListener('crm-expired', expire);
    let active = true;
    if (sessionStorage.getItem('crm_token')) {
      api.me().then(profile => {
        if (active) setUser(profile);
      }).catch(() => {
        if (active) setUser(null);
      }).finally(() => {
        if (active) setCheckingSession(false);
      });
    } else {
      setCheckingSession(false);
    }
    return () => {
      active = false;
      window.removeEventListener('crm-expired', expire);
    };
  }, []);

  // Modals State
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState(null);
  const [historyStudent, setHistoryStudent] = useState(null);
  const [phoneActionStudent, setPhoneActionStudent] = useState(null);
  const [editAmountData, setEditAmountData] = useState(null); // { student, payment }
  const [isAuthorModalOpen, setIsAuthorModalOpen] = useState(false);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
  };

  const handleLoginSuccess = ({ token, ...profile }) => {
    sessionStorage.setItem('crm_token', token);
    setUser(profile);
    setIsLoginModalOpen(false);
    showToast(`Xush kelibsiz, ${profile.name}!`);
  };

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch {
      showToast("Server bilan aloqa yo'q. Faqat brauzerdan chiqildi.", 'warning');
    } finally {
      sessionStorage.removeItem('crm_token');
      setUser(null);
      navigateToHome();
    }
  };

  const handlePromptLogin = () => {
    setIsLoginModalOpen(true);
    showToast("Ushbu amalni bajarish uchun avval tizimga kiring!", "info");
  };

  const canEdit = user?.role === 'admin' && user.can_edit === true;
  const handlePromptReadOnly = () => {
    showToast("Siz faqat ko'rish rejimidasiz, ma'lumotlarni o'zgartirish huquqi yo'q!", 'warning');
  };

  // Escape tugmasi bosilganda barcha ochiq modal oynalarni yopish
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (!user && currentCourse) navigateToHome();
        setIsLoginModalOpen(false);
        setIsAddModalOpen(false);
        setEditingStudent(null);
        setHistoryStudent(null);
        setPhoneActionStudent(null);
        setEditAmountData(null);
        setIsAuthorModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentCourse, user]);

  // 1. Filiallarni yuklash (tanlangan oy kesimida)
  const loadDepartments = useCallback(async () => {
    if (!currentCourse || !user) return;
    try {
      const depts = await api.getDepartments({ course: currentCourse, month: selectedMonth });
      setDepartments(depts || []);
    } catch (err) {
      console.error("Filiallarni yuklab bo'lmadi:", err);
    }
  }, [currentCourse, selectedMonth, user]);

  // 2. O'quvchilar va statistika ma'lumotlarini yuklash
  const loadData = useCallback(async () => {
    if (!currentCourse || !user) return;
    try {
      setLoading(true);

      const params = {
        month: selectedMonth,
        course: currentCourse,
      };
      if (selectedBranchId) params.department_id = selectedBranchId;
      if (selectedModule) params.module = selectedModule;
      if (searchQuery.trim()) params.search = searchQuery.trim();

      const [studentsData, summaryData] = await Promise.all([
        selectedBranchId
          ? api.getDepartmentStudents(selectedBranchId, params)
          : api.getStudents(params),
        api.getPaymentSummary({
          month: selectedMonth,
          course: currentCourse,
          ...(selectedBranchId ? { department_id: selectedBranchId } : {}),
        }),
      ]);

      setStudents(studentsData || []);
      setSummary(summaryData || null);
    } catch (err) {
      console.error("Ma'lumotlarni yuklab bo'lmadi:", err);
      showToast("Server bilan aloqa uzildi. Qayta urinib ko'ring.", 'error');
    } finally {
      setLoading(false);
    }
  }, [selectedMonth, currentCourse, selectedBranchId, selectedModule, searchQuery, user]);

  useEffect(() => {
    loadDepartments();
  }, [loadDepartments]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Holat bo'yicha filtrlash (client-side)
  const filteredStudents = useMemo(() => {
    return students.filter((s) => {
      const p = s.latest_payment;
      if (statusFilter === 'paid') return p?.is_paid === true;
      if (statusFilter === 'unpaid') return !p?.is_paid;
      if (statusFilter === 'admin') return p?.is_paid === true && p?.is_taken_by_admin === true;
      if (statusFilter === 'teacher') return p?.is_paid === true && p?.is_taken_by_teacher === true;
      return true;
    });
  }, [students, statusFilter]);

  const totalStudentsCount = useMemo(() => {
    return departments.reduce((acc, d) => acc + (d.students_count || 0), 0);
  }, [departments]);

  // ========================================================
  // 1-KLIK TEZKOR TO'LOV TUGMASI (QUICK TOGGLE)
  // ========================================================
  const handleQuickTogglePayment = async (studentId) => {
    if (!user) {
      handlePromptLogin();
      return;
    }
    if (!canEdit) {
      handlePromptReadOnly();
      return;
    }

    const student = students.find((s) => s.id === studentId);
    if (!student) return;

    const currentPaid = Boolean(student.latest_payment?.is_paid);
    const newPaidStatus = !currentPaid;

    // Optimistik yangilash:
    // To'lov qilmagan bo'lsa hech kimda emas!
    // To'lov qilsa majburiy admin (default)
    setStudents((prev) =>
      prev.map((s) => {
        if (s.id !== studentId) return s;
        const currentPay = s.latest_payment || {
          id: 0,
          student_id: studentId,
          month: selectedMonth,
          amount: 300000.0,
          created_at: new Date().toISOString(),
        };
        return {
          ...s,
          latest_payment: {
            ...currentPay,
            is_paid: newPaidStatus,
            is_taken_by_teacher: newPaidStatus ? false : false,
            is_taken_by_admin: newPaidStatus ? true : false,
          },
        };
      })
    );

    setTogglingIds((prev) => new Set(prev).add(studentId));

    try {
      const updatedPayment = await api.quickTogglePayment(studentId, {
        month: selectedMonth,
        recipient: 'admin',
      });

      setStudents((prev) =>
        prev.map((s) =>
          s.id === studentId ? { ...s, latest_payment: updatedPayment } : s
        )
      );

      const newSummary = await api.getPaymentSummary({
        month: selectedMonth,
        course: currentCourse,
        ...(selectedBranchId ? { department_id: selectedBranchId } : {}),
      });
      setSummary(newSummary);

      showToast(
        newPaidStatus
          ? `${student.full_name}: To'lov qabul qilindi!`
          : `${student.full_name}: To'lov bekor qilindi!`
      );
    } catch (err) {
      console.error("To'lovni o'zgartirishda xatolik:", err);
      showToast("To'lovni saqlab bo'lmadi. Qayta urinib ko'ring.", 'error');
      loadData();
    } finally {
      setTogglingIds((prev) => {
        const next = new Set(prev);
        next.delete(studentId);
        return next;
      });
    }
  };

  // ========================================================
  // KIM OLDI (ADMIN / DOMLA) ALMASHTIRISH (MUTUALLY EXCLUSIVE)
  // ========================================================
  const handleSwitchRecipient = async (student, payment, newRecipient) => {
    if (!user) {
      handlePromptLogin();
      return;
    }
    if (!canEdit) {
      handlePromptReadOnly();
      return;
    }

    // Agar to'lov qilinmagan bo'lsa, kimdaligini belgilab bo'lmaydi!
    if (!payment?.is_paid) return;

    const paymentId = payment?.id;
    const isTeacher = newRecipient === 'domla';
    const isAdmin = newRecipient === 'admin';

    // Optimistik yangilash
    setStudents((prev) =>
      prev.map((s) => {
        if (s.id !== student.id) return s;
        return {
          ...s,
          latest_payment: {
            ...(s.latest_payment || {}),
            is_taken_by_teacher: isTeacher,
            is_taken_by_admin: isAdmin,
          },
        };
      })
    );

    try {
      if (paymentId) {
        const res = await api.togglePaymentStatus(paymentId, {
          recipient: newRecipient,
        });
        setStudents((prev) =>
          prev.map((s) => (s.id === student.id ? { ...s, latest_payment: res } : s))
        );
      }

      const newSummary = await api.getPaymentSummary({
        month: selectedMonth,
        course: currentCourse,
        ...(selectedBranchId ? { department_id: selectedBranchId } : {}),
      });
      setSummary(newSummary);

      showToast(`Kim oldi: ${newRecipient === 'domla' ? 'Domla' : 'Admin'} tanlandi`);
    } catch (err) {
      console.error('Holatni yangilab bo‘lmadi:', err);
      showToast('Xatolik yuz berdi', 'error');
      loadData();
    }
  };

  // ========================================================
  // TO'LOV SUMMASINI TAHRIRLASH
  // ========================================================
  const handleSaveAmount = async (studentId, paymentId, newAmount) => {
    if (!canEdit) {
      handlePromptReadOnly();
      return;
    }

    // Optimistik yangilash
    setStudents((prev) =>
      prev.map((s) => {
        if (s.id !== studentId) return s;
        return {
          ...s,
          latest_payment: {
            ...(s.latest_payment || {}),
            amount: newAmount,
          },
        };
      })
    );

    try {
      if (paymentId) {
        await api.updatePayment(paymentId, { amount: newAmount });
      } else {
        await api.quickTogglePayment(studentId, {
          month: selectedMonth,
          amount: newAmount,
        });
      }

      const newSummary = await api.getPaymentSummary({
        month: selectedMonth,
        course: currentCourse,
        ...(selectedBranchId ? { department_id: selectedBranchId } : {}),
      });
      setSummary(newSummary);

      showToast(`To'lov summasi yangilandi: ${new Intl.NumberFormat('uz-UZ').format(newAmount)} so'm`);
    } catch (err) {
      console.error('Summani saqlab bo‘lmadi:', err);
      showToast('Summani saqlashda xatolik yuz berdi', 'error');
      loadData();
    }
  };

  // ========================================================
  // YANGI O'QUVCHI QO'SHISH
  // ========================================================
  const handleAddStudent = async (studentData) => {
    if (!canEdit) {
      handlePromptReadOnly();
      return;
    }
    try {
      await api.createStudent({ ...studentData, course: currentCourse }, selectedMonth);
      showToast("Yangi o'quvchi muvaqqiyatli qo'shildi!");
      await loadDepartments();
      await loadData();
    } catch (err) {
      console.error("O'quvchi qo'shishda xatolik:", err);
      showToast("O'quvchini qo'shib bo'lmadi", 'error');
      throw err;
    }
  };

  // ========================================================
  // O'QUVCHINI TAHRIRLASH (faqat tanlangan oyda)
  // ========================================================
  const handleUpdateStudent = async (studentId, updatedData) => {
    if (!canEdit) {
      handlePromptReadOnly();
      return;
    }
    try {
      await api.updateStudent(studentId, updatedData, selectedMonth);
      showToast("O'quvchi ma'lumotlari yangilandi!");
      await loadDepartments();
      await loadData();
    } catch (err) {
      console.error("O'quvchini tahrirlashda xatolik:", err);
      showToast('Tahrirlashda xatolik yuz berdi', 'error');
      throw err;
    }
  };

  // ========================================================
  // O'QUVCHINI O'CHIRISH (faqat tanlangan oydan)
  // ========================================================
  const handleDeleteStudent = async (studentId) => {
    if (!canEdit) {
      handlePromptReadOnly();
      return;
    }
    try {
      await api.deleteStudent(studentId, selectedMonth);
      showToast("O'quvchi ushbu oydan o'chirildi!");
      await loadDepartments();
      await loadData();
    } catch (err) {
      console.error("O'quvchini o'chirishda xatolik:", err);
      showToast("O'chirishda xatolik yuz berdi", 'error');
      throw err;
    }
  };

  return (
    <div className={`min-h-screen flex flex-col w-full max-w-full overflow-x-hidden ${isDark ? 'dark bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'} transition-colors duration-200`}>
      {!currentCourse || !user ? (
        <HomePage
          onNavigateCourse={navigateToCourse}
          isDark={isDark}
          onOpenAuthorContact={() => setIsAuthorModalOpen(true)}
          user={user}
          onOpenLogin={() => setIsLoginModalOpen(true)}
          onLogout={handleLogout}
          teacherName={teacherName}
        />
      ) : (
        <>
          {/* 1. Header / Navbar */}
          <Navbar
            selectedMonth={selectedMonth}
            setSelectedMonth={setSelectedMonth}
            isDark={isDark}
            onOpenAuthorContact={() => setIsAuthorModalOpen(true)}
            user={user}
            onOpenLogin={() => setIsLoginModalOpen(true)}
            onLogout={handleLogout}
            teacherName={teacherName}
            currentCourse={currentCourse}
            onNavigateHome={navigateToHome}
          />

          {/* 2. Asosiy mazmun */}
          <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-4 sm:space-y-6">
            {/* Statistika kartalari - domla oldi, admin oldi, yig'ilgan tushim faqat login qilinganda ko'rinadi */}
            {user.role === 'viewer' && (
              <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                Faqat ko'rish rejimi
              </p>
            )}
            <StatsCards
              summary={summary}
              loading={loading}
              isLoggedIn={Boolean(user)}
              currentCourse={currentCourse}
            />

            {/* Filial va Modul filtrlari */}
            <DepartmentTabs
              departments={departments}
              selectedBranchId={selectedBranchId}
              setSelectedBranchId={setSelectedBranchId}
              selectedModule={selectedModule}
              setSelectedModule={setSelectedModule}
              statusFilter={statusFilter}
              setStatusFilter={setStatusFilter}
              searchQuery={searchQuery}
              setSearchQuery={setSearchQuery}
              onOpenAddModal={() => setIsAddModalOpen(true)}
              totalStudentsCount={totalStudentsCount}
              isLoggedIn={Boolean(user)}
              canEdit={canEdit}
              onPromptLogin={handlePromptLogin}
              onPromptReadOnly={handlePromptReadOnly}
              currentCourse={currentCourse}
            />

            {/* O'quvchilar jadvali va mobil kartalari */}
            <StudentTable
              students={filteredStudents}
              loading={loading}
              selectedMonth={selectedMonth}
              isLoggedIn={Boolean(user)}
              canEdit={canEdit}
              onPromptLogin={handlePromptLogin}
              onPromptReadOnly={handlePromptReadOnly}
              onQuickTogglePayment={handleQuickTogglePayment}
              onSwitchRecipient={handleSwitchRecipient}
              onOpenEditStudent={(student) => setEditingStudent(student)}
              onOpenHistory={(student) => setHistoryStudent(student)}
              onOpenPhoneAction={(student) => setPhoneActionStudent(student)}
              onOpenEditAmount={(student, payment) => setEditAmountData({ student, payment })}
              togglingIds={togglingIds}
              currentCourse={currentCourse}
              statusFilter={statusFilter}
            />
          </main>

          {/* 3. Footer */}
          <footer className="bg-white dark:bg-slate-900/90 border-t border-slate-200/80 dark:border-slate-800 py-4 mt-auto transition-colors">
            <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2.5 text-xs text-slate-500 dark:text-slate-400">
              <span>© {new Date().getFullYear()} Al-Farg'oniy Academy. Barcha huquqlar himoyalangan.</span>
              <a
                href="https://t.me/al_farganiy_bot"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-50 dark:bg-sky-950/50 border border-sky-200/80 dark:border-sky-800/60 text-sky-700 dark:text-sky-300 font-bold hover:bg-sky-100 dark:hover:bg-sky-900/60 transition"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Rasmiy Bot: @al_farganiy_bot</span>
              </a>
            </div>
          </footer>

          {/* 4. CRM Modals */}
          <AddStudentModal
            isOpen={canEdit && isAddModalOpen}
            onClose={() => setIsAddModalOpen(false)}
            departments={departments}
            onAddStudent={handleAddStudent}
            currentCourse={currentCourse}
          />

          <EditStudentModal
            isOpen={canEdit && Boolean(editingStudent)}
            onClose={() => setEditingStudent(null)}
            student={editingStudent}
            departments={departments}
            onUpdateStudent={handleUpdateStudent}
            onDeleteStudent={handleDeleteStudent}
            onUpdatePaymentAmount={(payId, newAmt) => handleSaveAmount(editingStudent?.id, payId, newAmt)}
            currentCourse={currentCourse}
          />

          <PaymentHistoryModal
            isOpen={Boolean(historyStudent)}
            onClose={() => setHistoryStudent(null)}
            student={historyStudent}
          />

          <PhoneActionModal
            isOpen={Boolean(phoneActionStudent)}
            onClose={() => setPhoneActionStudent(null)}
            student={phoneActionStudent}
          />

          <EditAmountModal
            isOpen={canEdit && Boolean(editAmountData)}
            onClose={() => setEditAmountData(null)}
            student={editAmountData?.student}
            payment={editAmountData?.payment}
            onSaveAmount={handleSaveAmount}
          />
        </>
      )}

      {/* Umumiy Modals (Home Page va Fan sahifalarida) */}
      <AuthorContactModal
        isOpen={isAuthorModalOpen}
        onClose={() => setIsAuthorModalOpen(false)}
        teacherName={teacherName}
        course={currentCourse}
      />

      <LoginModal
        isOpen={isLoginModalOpen || Boolean(currentCourse && !user && !checkingSession)}
        onClose={() => {
          setIsLoginModalOpen(false);
          if (!user && currentCourse) navigateToHome();
        }}
        onLoginSuccess={handleLoginSuccess}
      />

      {/* 5. Toast bildirishnomasi */}
      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
