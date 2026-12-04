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
  // Course State: null (Home page '/') yoki 'backend', 'biologiya', 'frontend', 'ingliz-tili', 'matematika', 'ona-tili', 'rus-tili', 'savodxonlik'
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
  const [selectedBranchId, setSelectedBranchId] = useState(1); // Default: Yangiqo'rg'on (id=1) hamma fanlarda
  const [selectedModule, setSelectedModule] = useState(null);     // Modul (Dasturlash asoslari, Telegram bot, Web site)
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Qora / Oq fon rejimi (Dark / Light Mode)
  const [isDark, setIsDark] = useState(() => {
    try {
      const saved = localStorage.getItem('al_farganiy_theme');
      if (saved) return saved === 'dark';
      return false;
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('al_farganiy_theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('al_farganiy_theme', 'light');
    }
  }, [isDark]);

  const toggleTheme = () => setIsDark((prev) => !prev);

  // Data State
  const [departments, setDepartments] = useState([]); // Filiallar
  const [students, setStudents] = useState([]);
  const [summary, setSummary] = useState(null);

  // UI State
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState(null);
  const [togglingIds, setTogglingIds] = useState(new Set());

  // Auth State (localStorage da saqlanadi)
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('al_farganiy_user');
      if (!saved) return null;
      const parsed = JSON.parse(saved);
      if (!parsed || parsed.username === 'admin' || parsed.username === 'muhayyoxon') {
        localStorage.removeItem('al_farganiy_user');
        return null;
      }
      if (parsed.username === 'uchkoprik') {
        parsed.allowed_department_id = 2;
        parsed.forbidden_course = 'backend';
      } else if (parsed.username === 'yangiqorgon') {
        parsed.allowed_department_id = 1;
        parsed.forbidden_course = 'backend';
      } else if (parsed.username === 'bogdod') {
        parsed.allowed_department_id = 3;
        parsed.forbidden_course = 'backend';
      }
      if (parsed.name) {
        parsed.name = parsed.name.replace(/\s*\([Kk]o['`ʼ]rish\)/gi, '').trim();
      }
      return parsed;
    } catch {
      return null;
    }
  });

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

  const handleLoginSuccess = (userData) => {
    const cleanUser = {
      ...userData,
      name: (userData.name || '').replace(/\s*\([Kk]o['`ʼ]rish\)/gi, '').trim() || userData.username,
    };
    setUser(cleanUser);
    localStorage.setItem('al_farganiy_user', JSON.stringify(cleanUser));
    showToast(`Xush kelibsiz, ${cleanUser.name || cleanUser.username}!`);
  };

  const handleLogout = () => {
    setUser(null);
    localStorage.removeItem('al_farganiy_user');
    showToast("Tizimdan muvaffaqiyatli chiqildi");
  };

  const handlePromptLogin = () => {
    setIsLoginModalOpen(true);
    showToast("Ushbu amalni bajarish uchun avval tizimga kiring!", "info");
  };

  const canEdit = Boolean(
    user &&
      user.role !== 'viewer' &&
      user.can_edit !== false &&
      (!user.allowed_course || user.allowed_course === currentCourse) &&
      (!user.forbidden_course || user.forbidden_course !== currentCourse)
  );

  const handlePromptReadOnly = (student = null) => {
    if (user?.forbidden_course === currentCourse) {
      showToast("Siz Backend bo'limida faqat ko'rish rejimidasiz, o'zgartirish huquqi yo'q!", 'warning');
      return;
    }
    if (user?.allowed_department_id && student && Number(student.department_id) !== Number(user.allowed_department_id)) {
      const branchLabel = user.allowed_department_id === 1 ? "Yangiqo'rg'on" : (user.allowed_department_id === 2 ? "Uchko'prik" : "Bog'dod");
      showToast(`Siz faqat ${branchLabel} filiali o'quvchilarini o'zgartira olasiz!`, 'warning');
      return;
    }
    if (user?.allowed_course && user.allowed_course !== currentCourse) {
      showToast(`Siz faqat ${user.allowed_course === 'matematika' ? 'Matematika' : 'Backend'} bo'limida o'zgartirish kirita olasiz!`, 'warning');
      return;
    }
    showToast("Siz faqat ko'rish rejimidasiz, ma'lumotlarni o'zgartirish huquqi yo'q!", 'warning');
  };

  // Escape tugmasi bosilganda barcha ochiq modal oynalarni yopish
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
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
  }, []);

  // 1. Filiallarni yuklash (tanlangan oy kesimida)
  const loadDepartments = useCallback(async () => {
    if (!currentCourse) return;
    try {
      const depts = await api.getDepartments({ course: currentCourse, month: selectedMonth });
      setDepartments(depts || []);
    } catch (err) {
      console.error("Filiallarni yuklab bo'lmadi:", err);
    }
  }, [currentCourse, selectedMonth]);

  // 2. O'quvchilar va statistika ma'lumotlarini yuklash
  const loadData = useCallback(async () => {
    if (!currentCourse) return;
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
  }, [selectedMonth, currentCourse, selectedBranchId, selectedModule, searchQuery]);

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
      {!currentCourse ? (
        <HomePage
          onNavigateCourse={navigateToCourse}
          isDark={isDark}
          onToggleTheme={toggleTheme}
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
            onToggleTheme={toggleTheme}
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
              allowedDepartmentId={user?.allowed_department_id || null}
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
            isOpen={isAddModalOpen}
            onClose={() => setIsAddModalOpen(false)}
            departments={departments}
            onAddStudent={handleAddStudent}
            currentCourse={currentCourse}
            allowedDepartmentId={user?.allowed_department_id || null}
          />

          <EditStudentModal
            isOpen={Boolean(editingStudent)}
            onClose={() => setEditingStudent(null)}
            student={editingStudent}
            departments={departments}
            onUpdateStudent={handleUpdateStudent}
            onDeleteStudent={handleDeleteStudent}
            onUpdatePaymentAmount={(payId, newAmt) => handleSaveAmount(editingStudent?.id, payId, newAmt)}
            currentCourse={currentCourse}
            allowedDepartmentId={user?.allowed_department_id || null}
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
            isOpen={Boolean(editAmountData)}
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
        isOpen={isLoginModalOpen}
        onClose={() => setIsLoginModalOpen(false)}
        onLoginSuccess={handleLoginSuccess}
      />

      {/* 5. Toast bildirishnomasi */}
      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
