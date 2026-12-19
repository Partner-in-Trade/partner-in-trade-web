import React, { useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  Award, CalendarDays, Flame, PlusCircle,
  RefreshCw, Target, TrendingUp, Wallet, Zap,
} from 'lucide-react';
import {
  setSelectedMarketId,
  setSelectedTrade,
  selectRawTrades,
  selectAnalytics,
  selectAnalyticsLoading,
  selectAnalyticsError,
  selectMarkets,
  selectSelectedMarketId,
  selectUser,
} from '@/app/store';
import {
  ResponsiveContainer, RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  Tooltip,
} from 'recharts';

const currencySymbol = (currency) => ({ INR: '₹', EUR: '€', GBP: '£' }[currency] || '$');
const money = (value, currency = 'USD', digits = 2) =>
  `${currencySymbol(currency)}${Number(value || 0).toLocaleString(undefined, {
    minimumFractionDigits: digits, maximumFractionDigits: digits,
  })}`;
const shortDate = (date) => new Date(`${date}T00:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
const localDateKey = (date = new Date()) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};
const marketLabel = (market) =>
  `${market.name} · ${currencySymbol(market.currency)}${Number(market.funds || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;

function MetricCard({ label, value, detail, tone = 'neutral', icon: Icon }) {
  const toneClass = tone === 'positive' ? 'text-emerald-400' : tone === 'negative' ? 'text-rose-400' : 'text-white';
  return (
    <div className="min-w-0 rounded-xl border border-white/[0.07] bg-[#111318] p-3.5 transition hover:border-white/[0.14]">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="truncate text-[10px] font-semibold uppercase tracking-[0.13em] text-slate-500">{label}</span>
        {Icon && <Icon className="h-3.5 w-3.5 shrink-0 text-slate-600" />}
      </div>
      <div className={`truncate font-mono text-xl font-bold tracking-tight ${toneClass}`}>{value}</div>
      {detail && <div className="mt-1 truncate text-[10px] text-slate-500">{detail}</div>}
    </div>
  );
}

function Panel({ title, subtitle, action, children, className = '' }) {
  return (
    <section className={`overflow-hidden rounded-2xl border border-white/[0.07] bg-[#101114] ${className}`}>
      <div className="flex items-center justify-between gap-3 border-b border-white/[0.06] px-4 py-3.5">
        <div>
          <h2 className="text-sm font-semibold text-slate-100">{title}</h2>
          {subtitle && <p className="mt-0.5 text-[11px] text-slate-500">{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function getStreak(days) {
  const ordered = [...days].sort((a, b) => String(b.date).localeCompare(String(a.date)));
  if (!ordered.length) return '—';
  const first = Number(ordered[0].netPnl || 0);
  if (first === 0) return '0';
  const direction = first > 0 ? 'W' : 'L';
  let count = 0;
  for (const day of ordered) {
    const pnl = Number(day.netPnl || 0);
    if ((direction === 'W' && pnl > 0) || (direction === 'L' && pnl < 0)) count += 1;
    else if (pnl !== 0) break;
  }
  return `${count}${direction}`;
}

function getMaxDrawdown(equity) {
  let peak = 0;
  let max = 0;
  for (const point of equity || []) {
    const value = Number(point.cumulativePnl || 0);
    peak = Math.max(peak, value);
    if (peak > 0) max = Math.max(max, (peak - value) / peak * 100);
  }
  return max;
}

function TradingHeatmap({ trades }) {
  const { cells, months } = useMemo(() => {
    const byDate = new Map();
    for (const trade of trades || []) {
      const date = trade.date;
      if (!date) continue;
      const current = byDate.get(date) || { pnl: 0, count: 0 };
      current.pnl += Number(trade.netPnl || 0);
      current.count += 1;
      byDate.set(date, current);
    }
    const end = new Date();
    const start = new Date(end);
    start.setDate(end.getDate() - 363);
    start.setDate(start.getDate() - start.getDay());
    const result = [];
    const monthLabels = [];
    let previousMonth = -1;
    for (let cursor = new Date(start); cursor <= end; cursor.setDate(cursor.getDate() + 1)) {
      const key = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}-${String(cursor.getDate()).padStart(2, '0')}`;
      if (cursor.getMonth() !== previousMonth) {
        monthLabels.push({ label: cursor.toLocaleDateString(undefined, { month: 'short' }), week: Math.floor(result.length / 7) });
        previousMonth = cursor.getMonth();
      }
      result.push({ key, ...(byDate.get(key) || { pnl: 0, count: 0 }) });
    }
    return { cells: result, months: monthLabels };
  }, [trades]);

  const maxAbs = Math.max(1, ...cells.map((cell) => Math.abs(cell.pnl)));
  return (
    <div className="px-4 pb-4 pt-3">
      <div className="mb-2 flex justify-between text-[10px] text-slate-500">
        {months.map((month) => <span key={`${month.label}-${month.week}`} style={{ marginLeft: month.week === 0 ? 0 : 'auto' }}>{month.label}</span>)}
      </div>
      <div className="grid grid-rows-7 grid-flow-col auto-cols-[minmax(7px,1fr)] gap-[3px] overflow-x-auto pb-1">
        {cells.map((cell) => {
          const intensity = cell.count ? Math.max(0.25, Math.abs(cell.pnl) / maxAbs) : 0;
          const background = !cell.count ? '#1a1c21' : cell.pnl >= 0
            ? `rgba(16,185,129,${0.18 + intensity * 0.78})`
            : `rgba(244,63,94,${0.18 + intensity * 0.78})`;
          return (
            <div key={cell.key} title={cell.count ? `${cell.key}: ${cell.pnl.toFixed(2)} · ${cell.count} trades` : cell.key}
              className="h-[10px] min-w-[7px] rounded-[2px]" style={{ background }} />
          );
        })}
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-3 text-[10px] text-slate-500">
        <span>{trades.length} closed trades with recorded performance</span>
        <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-sm bg-rose-500" /> Loss <i className="ml-2 h-2 w-2 rounded-sm bg-emerald-500" /> Profit</span>
      </div>
    </div>
  );
}

function TradeScore({ analytics, currency }) {
  const days = analytics?.dailySeries || [];
  const positiveDays = days.filter((day) => Number(day.netPnl) > 0).length;
  const consistency = days.length ? positiveDays / days.length * 100 : 0;
  const drawdown = getMaxDrawdown(analytics?.equityCurve || []);
  const scoreData = [
    { metric: 'Win rate', value: Math.min(100, Number(analytics?.winRate || 0)) },
    { metric: 'Risk / reward', value: Math.min(100, Math.max(0, Number(analytics?.avgRMultiple || 0) * 25)) },
    { metric: 'Consistency', value: consistency },
    { metric: 'Drawdown', value: Math.max(0, 100 - drawdown) },
    { metric: 'Profitability', value: Number(analytics?.totalNetPnl || 0) > 0 ? 100 : 25 },
    { metric: 'Recovery', value: analytics?.profitFactor == null ? 0 : Math.min(100, Number(analytics.profitFactor) * 25) },
  ];
  const score = Math.round(scoreData.reduce((sum, item) => sum + item.value, 0) / scoreData.length);
  return (
    <Panel title="Trade Score" subtitle="A snapshot of your trading performance">
      <div className="grid grid-cols-1 items-center gap-2 p-3 sm:grid-cols-[1fr_150px]">
        <div className="h-[210px] min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <RadarChart data={scoreData} outerRadius="68%">
              <PolarGrid stroke="#292b32" />
              <PolarAngleAxis dataKey="metric" tick={{ fill: '#858995', fontSize: 9 }} />
              <PolarRadiusAxis angle={90} domain={[0, 100]} tick={false} axisLine={false} />
              <Radar dataKey="value" stroke="#8b5cf6" fill="#8b5cf6" fillOpacity={0.42} strokeWidth={2} />
              <Tooltip contentStyle={{ background: '#17191f', border: '1px solid #343741', borderRadius: 8, fontSize: 11 }}
                formatter={(value) => [`${Math.round(value)} / 100`, 'Score']} />
            </RadarChart>
          </ResponsiveContainer>
        </div>
        <div className="border-t border-white/[0.06] pt-3 text-center sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0">
          <p className="text-[10px] uppercase tracking-[0.15em] text-slate-500">Your trade score</p>
          <p className="mt-1 font-mono text-4xl font-bold text-white">{analytics?.closedTradesCount ? score : '—'}</p>
          <p className={`mt-1 text-[10px] font-semibold ${score >= 70 ? 'text-emerald-400' : 'text-amber-400'}`}>
            {analytics?.closedTradesCount ? (score >= 70 ? 'Strong progress' : 'Room to improve') : 'Add closed trades'}
          </p>
          <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/[0.08]">
            <div className="h-full rounded-full bg-gradient-to-r from-rose-500 via-amber-400 to-emerald-400" style={{ width: `${analytics?.closedTradesCount ? score : 0}%` }} />
          </div>
          <p className="mt-1 text-right text-[9px] text-slate-600">0 — 100</p>
          <p className="mt-2 text-[10px] text-slate-500">Net P&amp;L: {money(analytics?.totalNetPnl, currency)}</p>
        </div>
      </div>
    </Panel>
  );
}

export function DashboardView({ onNavigate }) {
  const dispatch = useDispatch();
  const trades = useSelector(selectRawTrades);
  const analytics = useSelector(selectAnalytics);
  const loading = useSelector(selectAnalyticsLoading);
  const error = useSelector(selectAnalyticsError);
  const markets = useSelector(selectMarkets);
  const selectedMarketId = useSelector(selectSelectedMarketId);
  const user = useSelector(selectUser);

  if (!markets.length) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center space-y-4 text-center">
        <p className="max-w-md text-sm text-slate-400">You don&apos;t have any markets yet. Create one (Stocks, Forex, Crypto, etc.) and add initial capital to start journaling trades.</p>
        <button type="button" onClick={() => onNavigate?.('markets')} className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500">
          <PlusCircle className="h-4 w-4" /> Add your first market
        </button>
      </div>
    );
  }

  const market = markets.find((item) => item.id === selectedMarketId) || markets[0];
  const currency = analytics?.currency || market.currency || 'USD';
  const ready = analytics?.marketId === selectedMarketId;
  const data = ready ? analytics : null;
  const daily = data?.dailySeries || [];
  const performance = data?.tradePerformance || [];
  const bestDay = daily.length ? daily.reduce((best, day) => Number(day.netPnl) > Number(best.netPnl) ? day : best) : null;
  const biggestWin = performance.filter((trade) => Number(trade.netPnl) > 0).sort((a, b) => Number(b.netPnl) - Number(a.netPnl))[0];
  const today = localDateKey();
  const todayPnl = performance.filter((trade) => trade.date === today).reduce((sum, trade) => sum + Number(trade.netPnl || 0), 0);
  const thisMonth = daily.filter((day) => String(day.date).slice(0, 7) === today.slice(0, 7)).reduce((sum, day) => sum + Number(day.netPnl || 0), 0);
  const currentBalance = Number(market.funds || 0) + Number(data?.totalNetPnl || 0);
  const streak = getStreak(daily);
  const avgWin = Number(data?.avgWin || 0);
  const avgLoss = Number(data?.avgLoss || 0);
  const winLossRatio = avgLoss > 0 ? avgWin / avgLoss : 0;
  const firstName = user?.fullName?.split(' ')[0] || user?.name?.split(' ')[0] || 'Trader';

  return (
    <div className="space-y-3.5 text-slate-200">
      <section className="relative overflow-hidden rounded-2xl border border-white/[0.07] bg-[#101114] p-4 sm:p-5">
        <div className="pointer-events-none absolute -right-12 -top-24 h-64 w-64 rounded-full bg-emerald-500/[0.06] blur-3xl" />
        <div className="relative flex flex-col justify-between gap-4 xl:flex-row xl:items-center">
          <div className="min-w-0">
            <p className="text-[11px] text-slate-500">Good evening,</p>
            <h1 className="mt-0.5 text-xl font-bold tracking-tight text-white sm:text-2xl">{firstName}</h1>
            <div className="mt-4 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-400"><TrendingUp className="h-3 w-3" /></span>
              Today&apos;s P&amp;L
            </div>
            <p className={`mt-1 font-mono text-4xl font-extrabold tracking-tight sm:text-5xl ${Number(data?.totalNetPnl || 0) >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              {data ? money(todayPnl, currency) : loading ? '…' : '—'}
            </p>
          </div>
          <div className="flex flex-col gap-3 xl:items-end">
            <div className="flex flex-wrap items-center gap-2">
              <label className="sr-only" htmlFor="dashboard-market">Active market</label>
              <select id="dashboard-market" value={market.id} onChange={(event) => dispatch(setSelectedMarketId(Number(event.target.value)))}
                className="max-w-full rounded-lg border border-white/[0.1] bg-[#17191f] px-3 py-2 text-xs text-slate-200 outline-none focus:border-emerald-500/50">
                {markets.map((item) => <option key={item.id} value={item.id}>{marketLabel(item)}</option>)}
              </select>
              <button type="button" onClick={() => onNavigate?.('analytics')} className="inline-flex items-center gap-2 rounded-lg border border-white/[0.1] bg-white/[0.04] px-3 py-2 text-xs font-semibold text-slate-300 transition hover:bg-white/[0.08]">
                <RefreshCw className="h-3.5 w-3.5" /> View analytics
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div className="min-w-[88px] rounded-xl border border-white/[0.07] bg-white/[0.025] px-3 py-2.5">
                <p className="flex items-center gap-1 text-[9px] uppercase tracking-wider text-slate-500"><Wallet className="h-3 w-3" /> Balance</p>
                <p className="mt-1 font-mono text-sm font-bold text-white">{money(currentBalance, currency, 0)}</p>
              </div>
              <div className="min-w-[88px] rounded-xl border border-white/[0.07] bg-white/[0.025] px-3 py-2.5">
                <p className="flex items-center gap-1 text-[9px] uppercase tracking-wider text-slate-500"><TrendingUp className="h-3 w-3" /> Total P&amp;L</p>
                <p className={`mt-1 font-mono text-sm font-bold ${Number(data?.totalNetPnl || 0) >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>{data ? money(data.totalNetPnl, currency) : '—'}</p>
              </div>
              <div className="min-w-[88px] rounded-xl border border-white/[0.07] bg-white/[0.025] px-3 py-2.5">
                <p className="flex items-center gap-1 text-[9px] uppercase tracking-wider text-amber-400/70"><Award className="h-3 w-3" /> Best day</p>
                <p className="mt-1 font-mono text-sm font-bold text-amber-300">{bestDay ? money(bestDay.netPnl, currency, 0) : '—'}</p>
              </div>
              <div className="min-w-[88px] rounded-xl border border-white/[0.07] bg-white/[0.025] px-3 py-2.5">
                <p className="flex items-center gap-1 text-[9px] uppercase tracking-wider text-slate-500"><Flame className="h-3 w-3" /> Streak</p>
                <p className="mt-1 font-mono text-sm font-bold text-rose-300">{data ? streak : '—'}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {error && <p role="alert" className="rounded-lg border border-rose-500/20 bg-rose-500/[0.06] px-3 py-2 text-xs text-rose-300">{error}</p>}
      {loading && !ready && <p className="text-xs text-slate-500">Loading market analytics…</p>}

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
        <MetricCard label="Trade win %" value={data ? `${Number(data.winRate || 0).toFixed(2)}%` : '—'} detail={data ? `${data.winsCount} wins · ${data.lossesCount} losses` : 'Closed trades'} tone="positive" icon={Target} />
        <MetricCard label="Day win %" value={daily.length ? `${(daily.filter((day) => Number(day.netPnl) > 0).length / daily.length * 100).toFixed(2)}%` : '—'} detail={`${daily.filter((day) => Number(day.netPnl) > 0).length} green · ${daily.filter((day) => Number(day.netPnl) < 0).length} red`} icon={CalendarDays} />
        <MetricCard label="Avg win / loss" value={data ? winLossRatio.toFixed(2) : '—'} detail={data ? `${money(avgWin, currency)} avg win · ${money(avgLoss, currency)} avg loss` : 'Payoff ratio'} tone="positive" icon={Zap} />
        <MetricCard label="Biggest win" value={biggestWin ? `+${money(biggestWin.netPnl, currency)}` : '—'} detail={biggestWin ? `${biggestWin.symbol} · ${shortDate(biggestWin.date)}` : 'Best closed trade'} tone="positive" icon={Award} />
        <MetricCard label="This month" value={data ? money(thisMonth, currency, 0) : '—'} detail={data?.analyticsPeriod || 'Monthly realized P&L'} tone={thisMonth >= 0 ? 'positive' : 'negative'} icon={TrendingUp} />
      </div>

      <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
        <TradeScore analytics={data} currency={currency} />
        <Panel title="Trading Activity" subtitle={`${performance.length} closed trades · last 12 months`}>
          <TradingHeatmap trades={performance} />
          <div className="grid grid-cols-4 divide-x divide-white/[0.06] border-t border-white/[0.06] px-2 py-3 text-center">
            <div><p className="font-mono text-lg font-bold text-white">{daily.length}</p><p className="text-[9px] text-slate-500">Days</p></div>
            <div><p className="font-mono text-lg font-bold text-emerald-400">{daily.filter((day) => Number(day.netPnl) > 0).length}</p><p className="text-[9px] text-slate-500">Green</p></div>
            <div><p className="font-mono text-lg font-bold text-rose-400">{daily.filter((day) => Number(day.netPnl) < 0).length}</p><p className="text-[9px] text-slate-500">Red</p></div>
            <div><p className="font-mono text-lg font-bold text-white">{data?.closedTradesCount || 0}</p><p className="text-[9px] text-slate-500">Closed</p></div>
          </div>
          <div className="border-t border-white/[0.06] px-4 py-3">
            <div className="mb-2 flex justify-between text-[10px]"><span className="text-slate-500">Daily win rate</span><span className="font-mono text-emerald-400">{daily.length ? `${(daily.filter((day) => Number(day.netPnl) > 0).length / daily.length * 100).toFixed(1)}%` : '—'}</span></div>
            <div className="flex h-1.5 overflow-hidden rounded-full bg-rose-500/50"><div className="bg-emerald-500" style={{ width: `${daily.length ? daily.filter((day) => Number(day.netPnl) > 0).length / daily.length * 100 : 0}%` }} /></div>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-lg bg-emerald-500/[0.07] p-2"><p className="font-mono text-sm font-bold text-emerald-400">{bestDay ? money(bestDay.netPnl, currency, 0) : '—'}</p><p className="mt-0.5 text-[9px] text-slate-500">Best day</p></div>
              <div className="rounded-lg bg-rose-500/[0.07] p-2"><p className="font-mono text-sm font-bold text-rose-400">{daily.length ? money(Math.min(...daily.map((day) => Number(day.netPnl || 0))), currency, 0) : '—'}</p><p className="mt-0.5 text-[9px] text-slate-500">Worst day</p></div>
              <div className="rounded-lg bg-white/[0.035] p-2"><p className="font-mono text-sm font-bold text-slate-200">{daily.length ? money(daily.reduce((sum, day) => sum + Number(day.netPnl || 0), 0) / daily.length, currency, 0) : '—'}</p><p className="mt-0.5 text-[9px] text-slate-500">Avg / day</p></div>
            </div>
          </div>
        </Panel>
      </div>

      <Panel title="Recent Trades" subtitle="Your latest journal activity"
        action={<button type="button" onClick={() => onNavigate?.('trades')} className="text-[11px] font-semibold text-emerald-400 hover:text-emerald-300">View all trades</button>}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-xs">
            <thead className="bg-white/[0.02] text-[9px] uppercase tracking-wider text-slate-500">
              <tr><th className="px-4 py-3">Date</th><th className="px-4 py-3">Symbol</th><th className="px-4 py-3">Side</th><th className="px-4 py-3">Setup</th><th className="px-4 py-3 text-right">Result</th><th className="px-4 py-3 text-right">Status</th></tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {trades.slice().sort((a, b) => `${b.date} ${b.entryTime}`.localeCompare(`${a.date} ${a.entryTime}`)).slice(0, 6).map((trade) => {
                const result = performance.find((item) => String(item.tradeId) === String(trade.id));
                return (
                  <tr key={trade.id} onClick={() => dispatch(setSelectedTrade(trade))} className="cursor-pointer transition hover:bg-white/[0.025]">
                    <td className="whitespace-nowrap px-4 py-3 text-slate-400">{trade.date}</td>
                    <td className="px-4 py-3 font-semibold text-white">{trade.symbol}</td>
                    <td className="px-4 py-3"><span className={`rounded-md px-2 py-1 text-[9px] font-bold ${trade.direction === 'LONG' ? 'bg-emerald-500/10 text-emerald-400' : 'bg-rose-500/10 text-rose-400'}`}>{trade.direction}</span></td>
                    <td className="max-w-[160px] truncate px-4 py-3 text-slate-400">{trade.setup || '—'}</td>
                    <td className={`whitespace-nowrap px-4 py-3 text-right font-mono font-semibold ${Number(result?.netPnl || 0) >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>{result ? money(result.netPnl, currency) : '—'}</td>
                    <td className="px-4 py-3 text-right"><span className={`rounded-md px-2 py-1 text-[9px] ${trade.exitPrice !== '' ? 'bg-white/[0.06] text-slate-300' : 'bg-amber-500/10 text-amber-300'}`}>{trade.exitPrice !== '' ? 'CLOSED' : 'OPEN'}</span></td>
                  </tr>
                );
              })}
              {!trades.length && <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-500">No trades yet. Add your first trade to bring this dashboard to life.</td></tr>}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
