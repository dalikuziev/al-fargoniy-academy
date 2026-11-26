import React from 'react';
import { Users, CheckCircle, AlertTriangle, Banknote } from 'lucide-react';

export default function StatsCards({ summary, loading, isLoggedIn = false }) {
  const formatMoney = (amount) => {
    return new Intl.NumberFormat('uz-UZ').format(amount || 0) + " so'm";
  };

  const total = summary?.total_students || 0;
  const paidCount = summary?.paid_count || 0;
  const unpaidCount = summary?.unpaid_count || 0;

  const paidRatio = total > 0 ? Math.round((paidCount / total) * 100) : 0;
  const unpaidRatio = total > 0 ? Math.round((unpaidCount / total) * 100) : 0;

  return (
    <div
      className={`grid gap-1.5 sm:gap-2 ${
        isLoggedIn
          ? 'grid-cols-2 sm:grid-cols-4'
          : 'grid-cols-3'
      }`}
    >
      {/* 1. Jami O'quvchilar */}
      <div className="bg-white dark:bg-slate-800 px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-xl border border-slate-200/80 dark:border-slate-700/80 shadow-xs flex flex-col justify-between min-w-0">
        <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 gap-1">
          <span className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider truncate">
            Jami O'quvchilar
          </span>
          <div className="w-5 h-5 rounded-md bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
            <Users className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
          </div>
        </div>
        <div className="text-sm sm:text-base font-black text-slate-900 dark:text-white leading-tight mt-0.5">
          {loading ? '...' : total}
        </div>
        <div className="w-full bg-indigo-100 dark:bg-indigo-950/40 h-0.5 rounded-full mt-1 overflow-hidden">
          <div className="bg-indigo-600 dark:bg-indigo-500 h-full w-full rounded-full" />
        </div>
      </div>

      {/* 2. To'landi */}
      <div className="bg-white dark:bg-slate-800 px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-xl border border-emerald-100 dark:border-emerald-950/60 shadow-xs flex flex-col justify-between min-w-0">
        <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 gap-1">
          <span className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 truncate">
            To'landi
          </span>
          <div className="w-5 h-5 rounded-md bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <CheckCircle className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
          </div>
        </div>
        <div className="text-sm sm:text-base font-black text-emerald-600 dark:text-emerald-400 leading-tight mt-0.5">
          {loading ? '...' : paidCount}
        </div>
        <div className="w-full bg-slate-100 dark:bg-slate-700 h-0.5 rounded-full mt-1 overflow-hidden">
          <div
            className="bg-emerald-500 h-full rounded-full transition-all duration-500"
            style={{ width: `${Math.min(100, paidRatio)}%` }}
          />
        </div>
      </div>

      {/* 3. To'lanmadi */}
      <div className="bg-white dark:bg-slate-800 px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-xl border border-rose-100 dark:border-rose-950/60 shadow-xs flex flex-col justify-between min-w-0">
        <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 gap-1">
          <span className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-rose-700 dark:text-rose-400 truncate">
            To'lanmadi
          </span>
          <div className="w-5 h-5 rounded-md bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
          </div>
        </div>
        <div className="text-sm sm:text-base font-black text-rose-600 dark:text-rose-400 leading-tight mt-0.5">
          {loading ? '...' : unpaidCount}
        </div>
        <div className="w-full bg-slate-100 dark:bg-slate-700 h-0.5 rounded-full mt-1 overflow-hidden">
          <div
            className="bg-rose-500 h-full rounded-full transition-all duration-500"
            style={{ width: `${Math.min(100, unpaidRatio)}%` }}
          />
        </div>
      </div>

      {/* 4. Yig'ilgan tushim - faqat login qilganda ko'rinadi */}
      {isLoggedIn && (
        <div className="bg-gradient-to-br from-indigo-950 via-slate-900 to-slate-950 text-white px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-xl shadow-sm border border-indigo-700/40 flex flex-col justify-between min-w-0">
          <div className="flex items-center justify-between text-indigo-200 gap-1">
            <span className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider truncate">
              Yig'ilgan tushim
            </span>
            <div className="w-5 h-5 rounded-md bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
              <Banknote className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
            </div>
          </div>
          <div className="text-xs sm:text-sm font-black text-emerald-400 tracking-tight leading-tight mt-0.5 truncate">
            {loading ? '...' : formatMoney(summary?.total_collected_sum)}
          </div>
          <div className="mt-1 pt-0.5 border-t border-white/10 flex items-center justify-between text-[9px] sm:text-[10px] text-slate-300 gap-1">
            <span className="text-slate-400 shrink-0">Kutilgan:</span>
            <span className="font-bold text-white truncate">
              {loading ? '...' : formatMoney(summary?.total_expected_sum)}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
