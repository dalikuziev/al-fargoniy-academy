import React from 'react';
import { Users, CheckCircle, AlertTriangle, Banknote } from 'lucide-react';

export default function StatsCards({ summary, loading, isLoggedIn = false }) {
  const formatMoney = (amount) => {
    return new Intl.NumberFormat('uz-UZ').format(amount || 0) + " so'm";
  };

  const total = summary?.total_students || 0;
  const paidCount = summary?.paid_count || 0;
  const unpaidCount = summary?.unpaid_count || 0;

  const paidPercentage = total > 0 ? Math.round((paidCount / total) * 100) : 0;
  const unpaidPercentage = total > 0 ? Math.round((unpaidCount / total) * 100) : 0;

  return (
    <div
      className={`grid gap-2 sm:gap-2.5 ${
        isLoggedIn
          ? 'grid-cols-2 sm:grid-cols-4'
          : 'grid-cols-1 sm:grid-cols-3'
      }`}
    >
      {/* 1. Jami O'quvchilar */}
      <div className="bg-white dark:bg-slate-800 px-3 py-2.5 rounded-xl border border-slate-200/80 dark:border-slate-700/80 shadow-xs hover:shadow-md transition flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider">Jami O'quvchilar</span>
            <div className="w-6 h-6 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <Users className="w-3 h-3" />
            </div>
          </div>
          <div className="text-base sm:text-lg font-black text-slate-900 dark:text-white leading-tight">
            {loading ? '...' : total}
          </div>
        </div>
        <div className="w-full bg-indigo-100 dark:bg-indigo-950/40 h-1 rounded-full mt-1.5 overflow-hidden">
          <div className="bg-indigo-600 dark:bg-indigo-500 h-full w-full rounded-full" />
        </div>
      </div>

      {/* 2. To'landi */}
      <div className="bg-white dark:bg-slate-800 px-3 py-2.5 rounded-xl border border-emerald-100 dark:border-emerald-950/60 shadow-xs hover:shadow-md transition flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">To'landi</span>
            <div className="w-6 h-6 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <CheckCircle className="w-3 h-3" />
            </div>
          </div>
          <div className="flex items-baseline gap-1.5 leading-tight">
            <span className="text-base sm:text-lg font-black text-emerald-600 dark:text-emerald-400">
              {loading ? '...' : paidCount}
            </span>
            <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-1.5 py-0.5 rounded">
              {paidPercentage}%
            </span>
          </div>
        </div>
        <div className="w-full bg-slate-100 dark:bg-slate-700 h-1 rounded-full mt-1.5 overflow-hidden">
          <div
            className="bg-emerald-500 h-full rounded-full transition-all duration-500"
            style={{ width: `${Math.min(100, paidPercentage)}%` }}
          />
        </div>
      </div>

      {/* 3. To'lanmadi */}
      <div className="bg-white dark:bg-slate-800 px-3 py-2.5 rounded-xl border border-rose-100 dark:border-rose-950/60 shadow-xs hover:shadow-md transition flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-rose-700 dark:text-rose-400">To'lanmadi</span>
            <div className="w-6 h-6 rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 flex items-center justify-center">
              <AlertTriangle className="w-3 h-3" />
            </div>
          </div>
          <div className="flex items-baseline gap-1.5 leading-tight">
            <span className="text-base sm:text-lg font-black text-rose-600 dark:text-rose-400">
              {loading ? '...' : unpaidCount}
            </span>
            <span className="text-[10px] font-bold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 px-1.5 py-0.5 rounded">
              {unpaidPercentage}%
            </span>
          </div>
        </div>
        <div className="w-full bg-slate-100 dark:bg-slate-700 h-1 rounded-full mt-1.5 overflow-hidden">
          <div
            className="bg-rose-500 h-full rounded-full transition-all duration-500"
            style={{ width: `${Math.min(100, unpaidPercentage)}%` }}
          />
        </div>
      </div>

      {/* 4. Yig'ilgan tushim - faqat login qilganda ko'rinadi */}
      {isLoggedIn && (
        <div className="col-span-2 sm:col-span-1 bg-gradient-to-br from-indigo-950 via-slate-900 to-slate-950 text-white px-3 py-2.5 rounded-xl shadow-sm border border-indigo-700/40 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-indigo-200 mb-1">
              <span className="text-[10px] font-bold uppercase tracking-wider">Yig'ilgan tushim</span>
              <div className="w-6 h-6 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
                <Banknote className="w-3 h-3" />
              </div>
            </div>
            <div className="text-sm sm:text-base font-black text-emerald-400 tracking-tight leading-tight">
              {loading ? '...' : formatMoney(summary?.total_collected_sum)}
            </div>
          </div>

          <div className="mt-1.5 pt-1 border-t border-white/10">
            <div className="flex items-center justify-between text-[10px] text-slate-300">
              <span className="text-slate-400">Kutilgan:</span>
              <span className="font-bold text-white whitespace-nowrap">
                {loading ? '...' : formatMoney(summary?.total_expected_sum)}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
