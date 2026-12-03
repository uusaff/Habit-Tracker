import React, { useMemo } from 'react';
import { motion } from 'framer-motion';

const DAY_LABELS = ['', 'Mon', '', 'Wed', '', 'Fri', ''];

function formatDateKey(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function getIntensityClass(value, maxCount) {
  if (!value) return 'bg-stone-100 dark:bg-stone-800';
  const ratio = value / Math.max(maxCount, 1);
  if (ratio < 0.25) return 'bg-orange-200 dark:bg-orange-950';
  if (ratio < 0.5) return 'bg-orange-400 dark:bg-orange-800';
  if (ratio < 0.75) return 'bg-orange-500 dark:bg-orange-600';
  return 'bg-red-600 dark:bg-red-500';
}

const ContributionHeatmap = React.memo(function ContributionHeatmap({
  data = {},
  startDate,
  endDate,
  maxCount = 1,
  isLoading,
  emptyMessage = 'No activity recorded',
  className = '',
}) {
  const todayKey = useMemo(() => formatDateKey(new Date()), []);

  const weeks = useMemo(() => {
    if (!startDate || !endDate) return [];
    const start = new Date(startDate);
    const end = new Date(endDate);
    const days = [];
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      days.push(formatDateKey(d));
    }
    const pad = start.getDay();
    const padded = Array.from({ length: pad }, (_, i) => {
      const d = new Date(start);
      d.setDate(d.getDate() - (pad - i));
      return formatDateKey(d);
    }).concat(days);
    const result = [];
    for (let i = 0; i < padded.length; i += 7) {
      result.push(padded.slice(i, i + 7));
    }
    return result;
  }, [startDate, endDate]);

  if (isLoading) {
    return (
      <div className={`space-y-1 ${className}`}>
        <div className="flex gap-[2px] animate-pulse">
          {Array.from({ length: 53 }, (_, i) => (
            <div key={i} className="flex flex-col gap-[2px]">
              {Array.from({ length: 7 }, (_, j) => (
                <div key={j} className="w-[12px] h-[12px] rounded-sm bg-stone-100 dark:bg-stone-800" />
              ))}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (weeks.length === 0) {
    return (
      <div className={`flex items-center justify-center h-32 text-sm text-stone-400 ${className}`}>
        {emptyMessage}
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      whileInView={{ opacity: 1 }}
      viewport={{ once: true, amount: 0.1 }}
      transition={{ duration: 0.35 }}
      className={className}
    >
      <div className="flex gap-[2px] overflow-x-auto pb-1">
        <div className="flex flex-col gap-[2px] mr-1 pt-1 shrink-0">
          {DAY_LABELS.map((label, i) => (
            <div key={i} className="h-[12px] text-[8px] font-medium text-stone-400 flex items-center" style={{ lineHeight: '12px' }}>
              {label}
            </div>
          ))}
        </div>
        {weeks.map((week, wi) => (
          <div key={wi} className="flex flex-col gap-[2px] shrink-0">
            {week.map((dk) => {
              const count = data[dk] || 0;
              const isToday = dk === todayKey;
              return (
                <div
                  key={dk}
                  title={`${dk}: ${count > 0 ? `${count} check${count > 1 ? 's' : ''}` : 'No activity'}`}
                  className={`w-[12px] h-[12px] rounded-sm ${getIntensityClass(count, maxCount)} ${isToday ? 'ring-2 ring-red-500' : ''}`}
                />
              );
            })}
          </div>
        ))}
      </div>
      <div className="flex items-center justify-end gap-1 mt-1.5">
        <span className="text-[8px] font-medium text-stone-400">Less</span>
        <div className="w-[10px] h-[10px] rounded-sm bg-stone-100 dark:bg-stone-800" />
        <div className="w-[10px] h-[10px] rounded-sm bg-orange-200 dark:bg-orange-950" />
        <div className="w-[10px] h-[10px] rounded-sm bg-orange-400 dark:bg-orange-800" />
        <div className="w-[10px] h-[10px] rounded-sm bg-orange-500 dark:bg-orange-600" />
        <div className="w-[10px] h-[10px] rounded-sm bg-red-600 dark:bg-red-500" />
        <span className="text-[8px] font-medium text-stone-400">More</span>
      </div>
    </motion.div>
  );
});

export default ContributionHeatmap;
