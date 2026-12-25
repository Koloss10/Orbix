// The Okavo candle chart (Lightweight Charts look): candles, a right price axis, dashed order lines with tags.
import React from 'react';
import { C, NUM, SANS } from './brand';

export type Candle = number[]; // [open, high, low, close]
export type Level = { price: number; label: string; color: string; ink?: string; p: number; dash?: boolean; strong?: boolean };

export const fmtPrice = (v: number) =>
  v.toLocaleString('uk-UA', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).replace(/\u00a0/g, ' ');

export const Chart: React.FC<{
  data: Candle[];
  w: number;
  h: number;
  show: number; // candles revealed (fractional: the last one grows)
  lo: number;
  hi: number;
  levels?: Level[];
  axis?: number; // width of the price axis
  tag?: number; // 0..1 the current-price tag
  candleGap?: number;
  ticks?: number;
}> = ({ data, w, h, show, lo, hi, levels = [], axis = 210, tag = 1, candleGap = 0.28, ticks = 5 }) => {
  const plotW = w - axis;
  const n = data.length;
  const cw = plotW / n;
  const y = (v: number) => ((hi - v) / (hi - lo)) * h;
  const full = Math.floor(show);
  const part = show - full;
  const shown = data.slice(0, Math.min(n, full + (part > 0 ? 1 : 0)));
  const last = shown[shown.length - 1];
  const lastClose = last ? (full < n && part > 0 ? last[0] + (last[3] - last[0]) * part : last[3]) : 0;
  const step = (hi - lo) / ticks;
  const tickVals = Array.from({ length: ticks + 1 }, (_, i) => lo + step * i);
  const fs = 24;
  return (
    <div style={{ position: 'relative', width: w, height: h }}>
      <svg width={w} height={h} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
        {tickVals.map((v, i) => (
          <line key={i} x1={0} x2={plotW} y1={y(v)} y2={y(v)} stroke="rgba(138,147,166,0.09)" strokeWidth={1.5} />
        ))}
        {shown.map((c, i) => {
          const isLast = i === shown.length - 1 && part > 0 && full < n;
          const k = isLast ? part : 1;
          const close = c[0] + (c[3] - c[0]) * k;
          const high = c[0] + (c[1] - c[0]) * k;
          const low = c[0] + (c[2] - c[0]) * k;
          const up = close >= c[0];
          const col = up ? C.up : C.dn;
          const x = i * cw + cw / 2;
          const top = y(Math.max(c[0], close));
          const bh = Math.max(2, Math.abs(y(c[0]) - y(close)));
          return (
            <g key={i} opacity={isLast ? 0.6 + 0.4 * k : 1}>
              <line x1={x} x2={x} y1={y(Math.max(high, c[0], close))} y2={y(Math.min(low, c[0], close))} stroke={col} strokeWidth={Math.max(1.5, cw * 0.12)} />
              <rect x={x - (cw * (1 - candleGap)) / 2} y={top} width={cw * (1 - candleGap)} height={bh} fill={col} rx={Math.min(3, cw * 0.1)} />
            </g>
          );
        })}
        {levels.map((l, i) => {
          if (l.p <= 0) return null;
          const yy = y(l.price);
          return (
            <line
              key={`l${i}`}
              x1={plotW - plotW * l.p}
              x2={plotW}
              y1={yy}
              y2={yy}
              stroke={l.color}
              strokeOpacity={0.85}
              strokeWidth={l.strong ? 3 : 2.2}
              strokeDasharray={l.dash === false ? undefined : '10 9'}
            />
          );
        })}
      </svg>
      {tickVals.map((v, i) => (
        <div
          key={`t${i}`}
          style={{
            position: 'absolute',
            left: plotW + 22,
            top: y(v) - fs * 0.62,
            color: C.mu,
            fontSize: fs,
            ...NUM,
            whiteSpace: 'nowrap',
            // a tick label gives way to any order tag or the price tag drawn over it
            opacity: 1 - Math.max(0, ...levels.map((l) => (Math.abs(y(l.price) - y(v)) < 40 ? Math.min(1, l.p * 3) : 0)), last && Math.abs(y(lastClose) - y(v)) < 40 ? tag : 0),
          }}
        >
          {fmtPrice(v)}
        </div>
      ))}
      {levels.map((l, i) => {
        if (l.p <= 0) return null;
        const yy = y(l.price);
        const a = Math.min(1, l.p * 3);
        return (
          <div
            key={`lt${i}`}
            style={{
              position: 'absolute',
              left: plotW + 8,
              top: yy - 21,
              height: 42,
              display: 'flex',
              alignItems: 'center',
              gap: 0,
              opacity: a,
              transform: `translateX(${(1 - a) * 30}px)`,
              ...NUM,
              fontSize: 23,
              fontWeight: 600,
              whiteSpace: 'nowrap',
            }}
          >
            <div style={{ position: 'absolute', right: axis - 8, height: 42, padding: '0 12px', display: 'flex', alignItems: 'center', borderRadius: 8, background: l.color, color: l.ink ?? C.actx, fontFamily: SANS }}>
              {l.label}
            </div>
            <div style={{ height: 42, padding: '0 12px', display: 'flex', alignItems: 'center', borderRadius: 8, background: l.color, color: l.ink ?? C.actx }}>
              {fmtPrice(l.price)}
            </div>
          </div>
        );
      })}
      {last && tag > 0 && (
        <div
          style={{
            position: 'absolute',
            left: plotW + 8,
            top: y(lastClose) - 23,
            height: 46,
            padding: '0 14px',
            display: 'flex',
            alignItems: 'center',
            borderRadius: 8,
            background: lastClose >= (shown.length > 1 ? shown[shown.length - 2][3] : last[0]) ? C.up : C.dn,
            color: C.actx,
            fontSize: 25,
            fontWeight: 700,
            opacity: tag,
            ...NUM,
          }}
        >
          {fmtPrice(lastClose)}
        </div>
      )}
    </div>
  );
};
