import type { PollOption } from './types';

const COLORS = ['#1463db', '#0f9d76', '#d9822b', '#8e44ad', '#c0392b', '#2c7a7b'];

/** One horizontal bar per option, width = share of the votes. Plain divs, no chart library. */
export function ResultBars({ options, totals, highlight = [] }: { options: PollOption[]; totals: Record<string, number>; highlight?: string[] }) {
  const total = options.reduce((sum, o) => sum + (totals[o.id] ?? 0), 0);
  return (
    <div>
      {options.map((option, index) => {
        const count = totals[option.id] ?? 0;
        const percent = total ? Math.round((count / total) * 100) : 0;
        return (
          <div key={option.id} style={{ margin: '.55rem 0' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '.92rem' }}>
              <span>{highlight.includes(option.id) ? <b>🏆 {option.text}</b> : option.text}</span>
              <span className="muted">{count} vote{count === 1 ? '' : 's'} · {percent}%</span>
            </div>
            <div style={{ background: '#e6ecf5', borderRadius: 6, height: 14, overflow: 'hidden' }}>
              <div
                style={{
                  width: `${percent}%`,
                  height: '100%',
                  background: COLORS[index % COLORS.length],
                  transition: 'width .5s ease',
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
