import React, { useMemo, useState } from 'react';
import clsx from 'clsx';

const DAYS_OF_WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const ActivityHeatmap = ({ logs = [], daysToShow = 91, createdAt }) => {
  const [hoveredDay, setHoveredDay] = useState(null);

  const { grid, monthLabels, stats } = useMemo(() => {
    // Build a lookup map: date string → status
    const logMap = {};
    logs.forEach(l => {
      logMap[l.date] = l.status;
    });

    const today = new Date();
    const cells = [];
    let currentStreak = 0;
    let longestStreak = 0;
    let tempStreak = 0;
    let totalCompleted = 0;
    let totalMissed = 0;
    let totalSkipped = 0;

    // Generate all days from (today - daysToShow) to today
    for (let i = daysToShow - 1; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const dateStr = d.toISOString().split('T')[0];
      const status = logMap[dateStr] || null;
      const dayOfWeek = d.getDay();
      const month = d.getMonth();

      const todayAtMidnight = new Date(today.getFullYear(), today.getMonth(), today.getDate());
      const isPast = d < todayAtMidnight;
      
      let finalStatus = status;
      if (!status && isPast) {
          // Only mark as missed if the day is AFTER the habit was created
          if (createdAt) {
              const createdDate = new Date(createdAt);
              const createdMidnight = new Date(createdDate.getFullYear(), createdDate.getMonth(), createdDate.getDate());
              if (d >= createdMidnight) {
                  finalStatus = 'missed';
              }
          } else {
              // Fallback if no createdAt provided (though ideally it should be)
              finalStatus = 'missed';
          }
      }

      cells.push({ date: dateStr, status: finalStatus, dayOfWeek, month, dayObj: d });

      if (finalStatus === 'completed') {
        totalCompleted++;
        tempStreak++;
        if (tempStreak > longestStreak) longestStreak = tempStreak;
      } else {
        if (finalStatus === 'missed') totalMissed++;
        if (finalStatus === 'skipped') totalSkipped++;
        tempStreak = 0;
      }
    }

    // Current streak: count backwards from today
    currentStreak = 0;
    for (let i = cells.length - 1; i >= 0; i--) {
      if (cells[i].status === 'completed') currentStreak++;
      else break;
    }

    // Organize into columns (weeks) for the grid
    // Pad the start so the first column starts on Sunday
    const firstDayOfWeek = cells[0]?.dayOfWeek || 0;
    const paddedCells = [];
    for (let i = 0; i < firstDayOfWeek; i++) {
      paddedCells.push(null); // empty padding
    }
    paddedCells.push(...cells);

    // Split into weeks (columns of 7)
    const weeks = [];
    for (let i = 0; i < paddedCells.length; i += 7) {
      weeks.push(paddedCells.slice(i, i + 7));
    }

    // Month labels — track where each month starts
    const labels = [];
    let lastMonth = -1;
    weeks.forEach((week, colIdx) => {
      for (const cell of week) {
        if (cell && cell.month !== lastMonth) {
          labels.push({ month: MONTHS[cell.month], col: colIdx });
          lastMonth = cell.month;
          break;
        }
      }
    });

    return {
      grid: weeks,
      monthLabels: labels,
      stats: { currentStreak, longestStreak, totalCompleted, totalMissed, totalSkipped, totalDays: cells.length }
    };
  }, [logs, daysToShow, createdAt]);

  const getCellColor = (status) => {
    if (!status) return 'bg-white/[0.03] border-white/[0.04]';
    if (status === 'completed') return 'bg-emerald-500/70 border-emerald-400/30';
    if (status === 'missed') return 'bg-rose-500/60 border-rose-400/30';
    if (status === 'skipped') return 'bg-yellow-500/40 border-yellow-400/20';
    return 'bg-white/[0.03] border-white/[0.04]';
  };

  const getCellGlow = (status) => {
    if (status === 'completed') return 'shadow-emerald-500/20';
    if (status === 'missed') return 'shadow-rose-500/20';
    return '';
  };

  const formatDate = (dateStr) => {
    const d = new Date(dateStr + 'T00:00:00');
    return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  };

  const statusLabel = (status) => {
    if (status === 'completed') return '✓ Completed';
    if (status === 'missed') return '✗ Missed';
    if (status === 'skipped') return '⊘ Skipped';
    return 'No data';
  };

  return (
    <div className="glass-panel p-6 space-y-5">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-lg">Activity Timeline</h3>
        <span className="text-xs text-muted">Last {daysToShow} days</span>
      </div>

      {/* Streak Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white/[0.03] rounded-xl p-3 text-center border border-white/5">
          <p className="text-2xl font-bold text-emerald-400">{stats.currentStreak}</p>
          <p className="text-[10px] text-muted uppercase tracking-wider mt-1">Current Streak</p>
        </div>
        <div className="bg-white/[0.03] rounded-xl p-3 text-center border border-white/5">
          <p className="text-2xl font-bold text-cyan-400">{stats.longestStreak}</p>
          <p className="text-[10px] text-muted uppercase tracking-wider mt-1">Best Streak</p>
        </div>
        <div className="bg-white/[0.03] rounded-xl p-3 text-center border border-white/5">
          <p className="text-2xl font-bold text-emerald-400">{stats.totalCompleted}</p>
          <p className="text-[10px] text-muted uppercase tracking-wider mt-1">Days Done</p>
        </div>
        <div className="bg-white/[0.03] rounded-xl p-3 text-center border border-white/5">
          <p className="text-2xl font-bold text-rose-400">{stats.totalMissed}</p>
          <p className="text-[10px] text-muted uppercase tracking-wider mt-1">Days Missed</p>
        </div>
      </div>

      {/* Heatmap Grid */}
      <div className="overflow-x-auto pb-2">
        <div className="min-w-[500px]">
          {/* Month labels */}
          <div className="flex ml-9 mb-1 text-[10px] text-muted h-4 relative">
            {monthLabels.map((label, i) => (
              <span
                key={i}
                className="absolute uppercase tracking-wider font-medium"
                style={{ left: `${label.col * 15}px` }}
              >
                {label.month}
              </span>
            ))}
          </div>

          <div className="flex gap-[1px]">
            {/* Day-of-week labels */}
            <div className="flex flex-col gap-[1px] mr-1 shrink-0">
              {DAYS_OF_WEEK.map((day, i) => (
                <div key={i} className="h-[13px] w-7 flex items-center justify-end pr-1">
                  {i % 2 === 1 && (
                    <span className="text-[9px] text-muted/60">{day}</span>
                  )}
                </div>
              ))}
            </div>

            {/* Week columns */}
            {grid.map((week, colIdx) => (
              <div key={colIdx} className="flex flex-col gap-[1px] animate-fade" style={{ animationDelay: `${colIdx * 15}ms`, animationFillMode: 'both' }}>
                {week.map((cell, rowIdx) => (
                  <div
                    key={rowIdx}
                    className={clsx(
                      'w-[13px] h-[13px] rounded-[2px] border transition-all duration-150 cursor-default',
                      cell ? getCellColor(cell.status) : 'bg-transparent border-transparent',
                      cell?.status && 'hover:scale-[1.6] hover:z-10 hover:shadow-md',
                      cell?.status && getCellGlow(cell.status)
                    )}
                    onMouseEnter={() => cell && setHoveredDay(cell)}
                    onMouseLeave={() => setHoveredDay(null)}
                  />
                ))}
                {/* Pad remaining if week is incomplete */}
                {week.length < 7 && Array.from({ length: 7 - week.length }).map((_, i) => (
                  <div key={`pad-${i}`} className="w-[13px] h-[13px]" />
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Tooltip / Hover Info */}
      <div className="h-5 flex items-center justify-between">
        <div className="flex items-center gap-4 text-[10px] text-muted" >
          <span className="flex items-center gap-1"><span className="w-[10px] h-[10px] rounded-sm bg-white/[0.05]" /> No data</span>
          <span className="flex items-center gap-1"><span className="w-[10px] h-[10px] rounded-sm bg-emerald-500/70" /> Done</span>
          <span className="flex items-center gap-1"><span className="w-[10px] h-[10px] rounded-sm bg-rose-500/60" /> Missed</span>
          <span className="flex items-center gap-1"><span className="w-[10px] h-[10px] rounded-sm bg-yellow-500/40" /> Skipped</span>
        </div>
        {hoveredDay && (
          <div className="text-xs text-muted animate-fade">
            <span className="font-medium text-text">{formatDate(hoveredDay.date)}</span>
            {' — '}
            <span className={clsx(
              hoveredDay.status === 'completed' && 'text-emerald-400',
              hoveredDay.status === 'missed' && 'text-rose-400',
              hoveredDay.status === 'skipped' && 'text-yellow-400',
            )}>
              {statusLabel(hoveredDay.status)}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};

export default ActivityHeatmap;
