import React, { useMemo } from 'react';

function dateKey(d) {
  const p = (n) => (n < 10 ? '0' : '') + n;
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

const BAR_COLORS = {
  orange: 'bg-orange-500',
  red: 'bg-red-600',
  black: 'bg-black dark:bg-stone-950',
  white: 'bg-stone-800 dark:bg-white',
  teal: 'bg-orange-500',
  sky: 'bg-black dark:bg-stone-950',
  emerald: 'bg-orange-500',
  green: 'bg-orange-500',
  rose: 'bg-red-600',
  purple: 'bg-stone-800 dark:bg-white',
  amber: 'bg-orange-500',
  sand: 'bg-orange-500',
};

const HabitTrendMiniChart = React.memo(function HabitTrendMiniChart({ habitId, checkins, days = 28, colorKey = 'orange', isLoading }) {
  const barColor = BAR_COLORS[colorKey] || 'bg-orange-500';

  const bars = useMemo(() => {
    const now = new Date();
    const result = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const dk = dateKey(d);
      const e = (checkins || {})[dk]?.[habitId];
      const checked = e && (e === true || e.status === 'checked');
      result.push({ day: dk, checked });
    }
    return result;
  }, [habitId, checkins, days]);

  const checkedCount = bars.filter((b) => b.checked).length;
  const rate = Math.round((checkedCount / days) * 100);

  if (isLoading) {
    return (
      <div className="animate-pulse space-y-2">
        <div className="flex gap-[1px]">
          {Array.from({ length: 28 }, (_, i) => (
            <div key={i} className="flex-1 h-8 bg-stone-100 dark:bg-stone-800 rounded-sm" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-end gap-[1px] h-8 mb-1.5">
        {bars.map((b) => (
          <div key={b.day} className="flex-1 h-full flex items-end justify-center">
            <div
              style={{ height: b.checked ? '100%' : '15%' }}
              className={`w-full rounded-sm transition-[height] duration-200 ${b.checked ? barColor : 'bg-stone-100 dark:bg-stone-800'}`}
            />
          </div>
        ))}
      </div>
      <p className="text-[10px] font-semibold text-stone-500 dark:text-stone-400">
        {checkedCount}/{days} days ({rate}%)
      </p>
    </div>
  );
});

export default HabitTrendMiniChart;