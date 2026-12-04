import React, { useState } from 'react';
import {
  Server,
  Dna,
  Code2,
  Globe,
  Calculator,
  BookText,
  Languages,
  Monitor,
  Send,
  Bot,
  Sparkles,
  ArrowRight,
  MapPin,
  PhoneCall,
  Sun,
  Moon,
  LogIn,
  LogOut,
  ShieldCheck,
  Copy,
  Check,
  GraduationCap,
} from 'lucide-react';
import { COURSES } from '../constants/courses';

const ICON_MAP = {
  Server,
  Dna,
  Code2,
  Globe,
  Calculator,
  BookText,
  Languages,
  Monitor,
};

const BRANCHES = [
  {
    name: "Yangiqo'rg'on filiali",
    subtitle: "IT va asosiy fanlar markazi",
    badge: "1-filial",
  },
  {
    name: "Uchko'prik filiali",
    subtitle: "Zamonaviy o'quv auditoriyalari",
    badge: "2-filial",
  },
  {
    name: "Bog'dod filiali",
    subtitle: "Yangi avlod ta'lim maskani",
    badge: "3-filial",
  },
];

export default function HomePage({
  onNavigateCourse,
  isDark,
  onToggleTheme,
  onOpenAuthorContact,
  user,
  onOpenLogin,
  onLogout,
  teacherName = "Diyorbek Aliqo'ziyev",
}) {
  const [copiedBot, setCopiedBot] = useState(false);

  const handleCopyBot = () => {
    try {
      navigator.clipboard.writeText('@al_farganiy_bot');
      setCopiedBot(true);
      setTimeout(() => setCopiedBot(false), 2000);
    } catch {}
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors duration-200">
      {/* 1. Bosh sahifa Navbar */}
      <header className="sticky top-0 z-30 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 shadow-xs">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 sm:h-20 flex items-center justify-between gap-2 sm:gap-4">
          {/* Logo & Brand */}
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="flex items-center gap-2.5 sm:gap-3 shrink-0 group cursor-pointer"
          >
            <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-slate-950 flex items-center justify-center p-1.5 shadow-md shadow-indigo-500/10 ring-1 ring-slate-800 group-hover:scale-105 transition">
              <img
                src="/logo.png"
                alt="Al-Farg'oniy Logo"
                className="w-full h-full object-contain filter drop-shadow"
              />
            </div>
            <div>
              <span className="block text-base sm:text-xl font-black bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-800 dark:from-white dark:via-slate-100 dark:to-slate-300 bg-clip-text text-transparent tracking-tight">
                Al-Farg'oniy
              </span>
              <span className="hidden sm:block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                O'quv Markazi
              </span>
            </div>
          </a>

          {/* O'ng boshqaruvlar */}
          <div className="flex items-center gap-1.5 sm:gap-2.5">
            {/* Telegram Bot header tugmasi */}
            <a
              href="https://t.me/al_farganiy_bot"
              target="_blank"
              rel="noopener noreferrer"
              title="Rasmiy Telegram botimiz: @al_farganiy_bot"
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-600 hover:to-blue-700 text-white text-xs sm:text-sm font-bold shadow-sm shadow-sky-500/25 active:scale-95 transition"
            >
              <Send className="w-3.5 h-3.5" />
              <span className="hidden xs:inline sm:inline">@al_farganiy_bot</span>
              <span className="xs:hidden sm:hidden">Bot</span>
            </a>

            {/* Ustoz bilan bog'lanish */}
            <button
              type="button"
              onClick={onOpenAuthorContact}
              className="hidden md:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 border border-indigo-200/80 dark:border-indigo-800/60 text-indigo-700 dark:text-indigo-300 text-xs sm:text-sm font-bold transition cursor-pointer"
            >
              <PhoneCall className="w-3.5 h-3.5" />
              <span>{teacherName}</span>
            </button>

            {/* Theme toggle */}
            <button
              onClick={onToggleTheme}
              type="button"
              title={isDark ? "Yorug' (Oq) rejimga o'tish" : "Qorong'i (Qora) rejimga o'tish"}
              className="p-2 sm:p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-amber-400 transition shadow-xs active:scale-95 cursor-pointer"
            >
              {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-700" />}
            </button>

            {/* Auth */}
            {user ? (
              <div className="flex items-center gap-1.5">
                <span className="hidden lg:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200/80 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 text-xs font-bold">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>{(user.name || 'Administrator').replace(/\s*\([Kk]o['`ʼ]rish\)/gi, '').trim()}</span>
                </span>
                <button
                  type="button"
                  onClick={onLogout}
                  title="Tizimdan chiqish"
                  className="px-2.5 sm:px-3 py-2 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/40 hover:bg-rose-100 text-rose-700 dark:text-rose-300 text-xs sm:text-sm font-semibold transition cursor-pointer flex items-center gap-1.5"
                >
                  <LogOut className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  <span className="hidden sm:inline">Chiqish</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={onOpenLogin}
                className="px-3 sm:px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white text-xs sm:text-sm font-bold shadow-sm shadow-indigo-500/25 transition cursor-pointer flex items-center gap-1.5"
              >
                <LogIn className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                <span>Kirish</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* 2. Hero Section */}
        <section className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white border-b border-slate-800">
          {/* Dekorativ fon effektlari */}
          <div className="absolute inset-0 pointer-events-none">
            <div className="absolute -top-24 -left-24 w-80 h-80 rounded-full bg-indigo-600/20 blur-3xl" />
            <div className="absolute -bottom-24 right-0 w-96 h-96 rounded-full bg-sky-500/15 blur-3xl" />
          </div>

          <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
              {/* Chap: Asosiy taqdimot */}
              <div className="lg:col-span-7 space-y-6">
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/15 backdrop-blur-sm text-xs sm:text-sm font-semibold text-indigo-200">
                  <Sparkles className="w-4 h-4 text-amber-400" />
                  <span>Yangiqo'rg'on • Uchko'prik • Bog'dod</span>
                </div>

                <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight leading-tight">
                  Al-Farg'oniy Academy —{' '}
                  <span className="bg-gradient-to-r from-sky-400 via-indigo-300 to-cyan-300 bg-clip-text text-transparent">
                    Zamonaviy Bilim va IT Maskani
                  </span>
                </h1>

                <p className="text-sm sm:text-base lg:text-lg text-slate-300 leading-relaxed max-w-2xl">
                  Dasturlashdan tortib aniq va gumanitar fanlargacha — tajribali ustozlar bilan
                  sifatli ta'lim, amaliy natijalar va har bir o'quvchi uchun shaffof oylik nazorat tizimi.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <a
                    href="#courses"
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white text-slate-900 hover:bg-indigo-50 font-bold text-sm shadow-lg shadow-black/20 active:scale-95 transition"
                  >
                    <GraduationCap className="w-4 h-4 text-indigo-600" />
                    <span>Barcha Fanlar</span>
                    <ArrowRight className="w-4 h-4" />
                  </a>

                  <a
                    href="https://t.me/al_farganiy_bot"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white font-bold text-sm shadow-lg shadow-sky-500/30 active:scale-95 transition ring-1 ring-white/20"
                  >
                    <Send className="w-4 h-4" />
                    <span>@al_farganiy_bot</span>
                  </a>

                  <button
                    type="button"
                    onClick={onOpenAuthorContact}
                    className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-semibold text-sm transition cursor-pointer"
                  >
                    <PhoneCall className="w-4 h-4 text-sky-300" />
                    <span>Bog'lanish</span>
                  </button>
                </div>
              </div>

              {/* O'ng: @al_farganiy_bot Reklama Kartasi */}
              <div className="lg:col-span-5">
                <div className="relative rounded-3xl bg-gradient-to-br from-sky-500/20 via-indigo-500/15 to-blue-600/20 p-[1px] shadow-2xl">
                  <div className="rounded-3xl bg-slate-900/90 backdrop-blur-xl p-6 sm:p-7 space-y-5 border border-white/10">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-center gap-3.5">
                        <div className="w-13 h-13 rounded-2xl bg-gradient-to-br from-sky-400 to-blue-600 flex items-center justify-center shadow-lg shadow-sky-500/30 shrink-0">
                          <Bot className="w-7 h-7 text-white" />
                        </div>
                        <div>
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-[11px] font-bold mb-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                            <span>Rasmiy Telegram Bot</span>
                          </div>
                          <h2 className="text-lg sm:text-xl font-black text-white tracking-tight">
                            @al_farganiy_bot
                          </h2>
                        </div>
                      </div>
                    </div>

                    <p className="text-sm text-slate-300 leading-relaxed">
                      Kurslarimizga tezkor yozilish, yangiliklardan xabardor bo'lish va markazimiz bilan
                      onlayn bog'lanish uchun rasmiy Telegram botimizga qo'shiling!
                    </p>

                    <div className="grid grid-cols-2 gap-2.5 text-xs text-slate-300">
                      <div className="px-3 py-2 rounded-xl bg-white/5 border border-white/10 font-medium">
                        Tezkor ro'yxatdan o'tish
                      </div>
                      <div className="px-3 py-2 rounded-xl bg-white/5 border border-white/10 font-medium">
                        24/7 Onlayn ma'lumot
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                      <a
                        href="https://t.me/al_farganiy_bot"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white font-extrabold text-sm shadow-lg shadow-sky-500/25 active:scale-95 transition"
                      >
                        <Send className="w-4 h-4" />
                        <span>Botni Ochish</span>
                        <ArrowRight className="w-4 h-4" />
                      </a>
                      <button
                        type="button"
                        onClick={handleCopyBot}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-bold text-xs sm:text-sm transition cursor-pointer"
                      >
                        {copiedBot ? (
                          <>
                            <Check className="w-4 h-4 text-emerald-400" />
                            <span>Nusxalandi</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-4 h-4 text-sky-300" />
                            <span>Nusxa olish</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. Barcha Fanlar Ro'yxati (Alifbo bo'yicha) */}
        <section id="courses" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <span className="inline-block text-xs font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 mb-1">
                Yo'nalishlar
              </span>
              <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
                Barcha Fanlar va Kurslar
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                Kerakli yo'nalishni tanlab, o'quvchilar va oylik to'lovlar bo'limiga o'ting
              </p>
            </div>
            <div className="text-xs font-bold text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-900 px-3.5 py-2 rounded-xl border border-slate-200/80 dark:border-slate-800 shadow-xs self-start sm:self-auto">
              Jami {COURSES.length} ta fan yo'nalishi
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            {COURSES.map((course) => {
              const IconComponent = ICON_MAP[course.iconName] || Server;
              return (
                <a
                  key={course.slug}
                  href={`/${course.slug}`}
                  onClick={(e) => {
                    e.preventDefault();
                    if (onNavigateCourse) onNavigateCourse(course.slug);
                  }}
                  className={`group relative flex flex-col justify-between p-5 sm:p-6 rounded-2xl bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 ${course.ringHover} shadow-xs hover:shadow-xl hover:-translate-y-1 transition-all duration-200 cursor-pointer overflow-hidden`}
                >
                  {/* Yuqori dekorativ chiziq */}
                  <div className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${course.accent} opacity-80 group-hover:opacity-100 transition`} />

                  <div>
                    <div className="flex items-center justify-between gap-2 mb-4">
                      <div className={`w-12 h-12 rounded-2xl border flex items-center justify-center ${course.iconBg} group-hover:scale-105 transition`}>
                        <IconComponent className="w-6 h-6" />
                      </div>
                      <span className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                        {course.category}
                      </span>
                    </div>

                    <h3 className="text-lg font-black text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition">
                      {course.name}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                      {course.description}
                    </p>
                  </div>

                  <div className="mt-5 pt-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-bold text-indigo-600 dark:text-indigo-400">
                    <span>Bo'limga o'tish</span>
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </div>
                </a>
              );
            })}
          </div>
        </section>

        {/* 4. Filiallarimiz & Telegram Bot CTA */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-12 sm:pb-16 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {BRANCHES.map((b) => (
              <div
                key={b.name}
                className="p-5 rounded-2xl bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 shadow-xs flex items-center gap-4"
              >
                <div className="w-11 h-11 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200/70 dark:border-indigo-800/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                  <MapPin className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                    {b.badge}
                  </span>
                  <h4 className="font-bold text-slate-900 dark:text-white text-sm sm:text-base">{b.name}</h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{b.subtitle}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>

      {/* 5. Footer */}
      <footer className="bg-white dark:bg-slate-900/90 border-t border-slate-200/80 dark:border-slate-800 py-5 transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
          <span>© {new Date().getFullYear()} Al-Farg'oniy Academy. Barcha huquqlar himoyalangan.</span>
          <a
            href="https://t.me/al_farganiy_bot"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-50 dark:bg-sky-950/50 border border-sky-200/80 dark:border-sky-800/60 text-sky-700 dark:text-sky-300 font-bold hover:bg-sky-100 dark:hover:bg-sky-900/60 transition"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Telegram Bot: @al_farganiy_bot</span>
          </a>
        </div>
      </footer>
    </div>
  );
}
