import React, { useEffect, useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, TrendingDown, TrendingUp } from 'lucide-react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchJournalRange, selectEnrichedTrades, selectJournalSummariesByDate, selectSelectedMarket, setActiveTab } from '@/app/store';
import { openJournalDayView } from '@/app/store/slices/journalSlice';

const pad = (value) => String(value).padStart(2, '0');
const dateKey = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const money = (value, currency) => new Intl.NumberFormat(undefined, { style: 'currency', currency: currency || 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(value) || 0);

export function CalendarView() {
  const dispatch = useDispatch();
  const trades = useSelector(selectEnrichedTrades);
  const journalByDate = useSelector(selectJournalSummariesByDate);
  const selectedMarket = useSelector(selectSelectedMarket);
  const currency = selectedMarket?.currency || 'USD';
  const [currentMonth, setCurrentMonth] = useState(() => { const now = new Date(); return new Date(now.getFullYear(), now.getMonth(), 1); });
  const year = currentMonth.getFullYear();
  const month = currentMonth.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstWeekday = new Date(year, month, 1).getDay();
  const todayKey = dateKey(new Date());

  useEffect(() => {
    dispatch(fetchJournalRange({ from: `${year}-${pad(month + 1)}-01`, to: `${year}-${pad(month + 1)}-${pad(daysInMonth)}` }));
  }, [dispatch, year, month, daysInMonth]);

  const byDate = useMemo(() => {
    const grouped = {};
    trades.forEach((trade) => {
      if (!trade.date || !trade.date.startsWith(`${year}-${pad(month + 1)}`)) return;
      const day = grouped[trade.date] || (grouped[trade.date] = { pnl: 0, count: 0, wins: 0 });
      day.pnl += Number(trade.netPnl) || 0;
      day.count += 1;
      if (trade.outcome === 'WIN') day.wins += 1;
    });
    Object.values(grouped).forEach((day) => { day.pnl = Number(day.pnl.toFixed(2)); });
    return grouped;
  }, [trades, year, month]);

  const cells = useMemo(() => {
    const result = Array(firstWeekday).fill(null);
    for (let day = 1; day <= daysInMonth; day += 1) {
      const date = `${year}-${pad(month + 1)}-${pad(day)}`;
      result.push({ day, date, summary: byDate[date] || null });
    }
    while (result.length % 7) result.push(null);
    return result;
  }, [firstWeekday, daysInMonth, year, month, byDate]);

  const monthly = useMemo(() => {
    const days = Object.values(byDate);
    return { pnl: days.reduce((sum, day) => sum + day.pnl, 0), trades: days.reduce((sum, day) => sum + day.count, 0), activeDays: days.length, wins: days.reduce((sum, day) => sum + day.wins, 0) };
  }, [byDate]);

  const weeks = useMemo(() => {
    const result = [];
    for (let i = 0; i < cells.length; i += 7) {
      const summaries = cells.slice(i, i + 7).filter(Boolean).map((cell) => cell.summary).filter(Boolean);
      result.push({ label: `Week ${result.length + 1}`, pnl: summaries.reduce((sum, day) => sum + day.pnl, 0), days: summaries.length, trades: summaries.reduce((sum, day) => sum + day.count, 0) });
    }
    return result;
  }, [cells]);

  const openDay = (date) => { dispatch(openJournalDayView(date)); dispatch(setActiveTab('journal')); };
  const monthTitle = currentMonth.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  const changeMonth = (amount) => setCurrentMonth(new Date(year, month + amount, 1));

  return (
    <section className="space-y-5" aria-label="Trading calendar">
      <header className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-300"><CalendarDays className="h-4 w-4 text-indigo-400" /> Trading Calendar</div>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-white">Monthly P&amp;L overview</h2>
          <p className="mt-1 text-sm text-slate-400">Review your trading performance day by day.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="rounded-xl border border-pit-border bg-pit-card px-4 py-2"><p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">Monthly P&amp;L</p><p className={`mt-0.5 text-lg font-bold tabular-nums ${monthly.pnl > 0 ? 'text-pit-profit' : monthly.pnl < 0 ? 'text-pit-loss' : 'text-slate-200'}`}>{money(monthly.pnl, currency)}</p></div>
          <div className="rounded-xl border border-pit-border bg-pit-card px-4 py-2"><p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">Trading days</p><p className="mt-0.5 text-lg font-bold tabular-nums text-white">{monthly.activeDays}</p></div>
          <div className="flex items-center gap-1 rounded-xl border border-pit-border bg-pit-card p-1">
            <button type="button" onClick={() => changeMonth(-1)} aria-label="Previous month" className="rounded-lg p-2 text-slate-300 transition hover:bg-pit-bg hover:text-white"><ChevronLeft className="h-4 w-4" /></button>
            <span className="min-w-32 text-center text-sm font-semibold text-white">{monthTitle}</span>
            <button type="button" onClick={() => changeMonth(1)} aria-label="Next month" className="rounded-lg p-2 text-slate-300 transition hover:bg-pit-bg hover:text-white"><ChevronRight className="h-4 w-4" /></button>
            <button type="button" onClick={() => { const now = new Date(); setCurrentMonth(new Date(now.getFullYear(), now.getMonth(), 1)); }} className="ml-1 rounded-lg border border-pit-border px-3 py-2 text-xs font-semibold text-slate-300 transition hover:bg-pit-bg hover:text-white">Today</button>
          </div>
        </div>
      </header>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_220px]">
        <div className="overflow-hidden rounded-2xl border border-pit-border bg-pit-card">
          <div className="grid grid-cols-7 border-b border-pit-border bg-pit-bg/60">{['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => <div key={day} className="py-3 text-center text-[11px] font-semibold uppercase tracking-wider text-slate-400">{day}</div>)}</div>
          <div className="grid grid-cols-7 gap-px bg-pit-border">
            {cells.map((cell, index) => {
              if (!cell) return <div key={`empty-${index}`} className="min-h-28 bg-pit-card/70 sm:min-h-32" />;
              const summary = cell.summary;
              const positive = summary?.pnl > 0;
              const negative = summary?.pnl < 0;
              const winRate = summary?.count ? Math.round(summary.wins / summary.count * 100) : 0;
              return <button key={cell.date} type="button" onClick={() => openDay(cell.date)} className={`group flex min-h-28 flex-col justify-between p-2.5 text-left transition hover:bg-pit-bg/80 focus:z-10 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-indigo-400 sm:min-h-32 sm:p-3 ${todayKey === cell.date ? 'bg-indigo-500/5' : 'bg-pit-card'}`}>
                <div className="flex items-center justify-between"><span className={`flex h-7 w-7 items-center justify-center rounded-lg text-xs font-semibold ${todayKey === cell.date ? 'bg-indigo-500 text-white' : 'text-slate-300'}`}>{cell.day}</span>{journalByDate[cell.date]?.hasEntry && <span className="h-1.5 w-1.5 rounded-full bg-sky-400" title="Journal entry" />}</div>
                {summary && <div className={`rounded-lg border p-2 ${positive ? 'border-emerald-500/25 bg-emerald-500/10' : negative ? 'border-rose-500/25 bg-rose-500/10' : 'border-pit-border bg-pit-bg/60'}`}><p className={`truncate text-xs font-bold tabular-nums sm:text-sm ${positive ? 'text-pit-profit' : negative ? 'text-pit-loss' : 'text-slate-200'}`}>{money(summary.pnl, currency)}</p><p className="mt-0.5 text-[10px] text-slate-400">{summary.count} trades</p><p className="text-[10px] text-slate-500">{winRate}% win rate</p></div>}
              </button>;
            })}
          </div>
        </div>
        <aside className="space-y-3">
          <div className="flex min-h-[40px] items-center justify-between px-1"><h3 className="text-sm font-semibold text-white">Weekly summary</h3><span className="text-[10px] uppercase tracking-wide text-slate-500">This month</span></div>
          {weeks.map((week) => <div key={week.label} className="min-h-[132px] rounded-xl border border-pit-border bg-pit-card p-4"><div className="flex items-center justify-between"><span className="text-xs font-medium text-slate-400">{week.label}</span>{week.pnl > 0 ? <TrendingUp className="h-3.5 w-3.5 text-pit-profit" /> : week.pnl < 0 ? <TrendingDown className="h-3.5 w-3.5 text-pit-loss" /> : <span className="text-xs text-slate-500">—</span>}</div><p className={`mt-1 text-base font-bold tabular-nums ${week.pnl > 0 ? 'text-pit-profit' : week.pnl < 0 ? 'text-pit-loss' : 'text-slate-300'}`}>{week.days ? money(week.pnl, currency) : 'No trades'}</p><p className="mt-1 text-[11px] text-slate-500">{week.days} trading days · {week.trades} trades</p></div>)}
          <div className="rounded-xl border border-pit-border bg-pit-card p-3"><p className="text-xs font-medium text-slate-400">Monthly activity</p><p className="mt-1 text-sm font-semibold text-white">{monthly.trades} trades</p><p className="text-[11px] text-slate-500">{monthly.wins} winning trades</p></div>
        </aside>
      </div>
      <p className="text-xs text-slate-500">Select any date to open its journal entry and trades.</p>
    </section>
  );
}
