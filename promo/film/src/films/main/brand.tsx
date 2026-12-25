// The Okavo world: the product's own tokens (orbix.css), its mark, wordmark and surfaces, rebuilt from the real screens.
import React from 'react';
import '@fontsource/space-grotesk/700.css';
import { fonts } from '../../kit';

export const C = {
  bg: '#0B0D12',
  pan: '#12151D',
  pan2: '#0F1218',
  ln: '#222838',
  tx: '#E6E9F0',
  mu: '#8A93A6',
  ac: '#22D3EE',
  ac2: '#8B5CF6',
  up: '#34D399',
  dn: '#FB7185',
  warn: '#FBBF24',
  actx: '#06111A',
} as const;

export const SANS = fonts.inter;
export const NUM: React.CSSProperties = { fontFamily: SANS, fontVariantNumeric: 'tabular-nums', letterSpacing: '-0.01em' };

/** The Okavo eye: a ring in the brand gradient and a pupil looking up and to the right (icon.svg, 48-unit box). */
export const OkavoMark: React.FC<{ size: number; ring?: number; pupil?: number; look?: number; id?: string }> = ({
  size,
  ring = 1,
  pupil = 1,
  look = 1,
  id = 'okm',
}) => {
  const r = 15;
  const len = 2 * Math.PI * r;
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" style={{ display: 'block', overflow: 'visible' }}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={C.ac} />
          <stop offset="1" stopColor={C.ac2} />
        </linearGradient>
      </defs>
      <circle
        cx="24"
        cy="25"
        r={r}
        fill="none"
        stroke={`url(#${id})`}
        strokeWidth="6.6"
        strokeDasharray={`${len * ring} ${len}`}
        transform="rotate(-90 24 25)"
        strokeLinecap={ring < 1 ? 'round' : 'butt'}
      />
      <circle cx={24 + 3.4 * look} cy={25 - 3.4 * look} r={5.4 * pupil} fill={C.tx} />
    </svg>
  );
};

/** The OKAVO wordmark as the app draws it: Space Grotesk 700, tracked 0.16 em, ink to cyan. */
export const Wordmark: React.FC<{ size: number; style?: React.CSSProperties }> = ({ size, style }) => (
  <div
    style={{
      fontFamily: "'Space Grotesk', Inter, sans-serif",
      fontWeight: 700,
      fontSize: size,
      letterSpacing: '0.16em',
      lineHeight: 1,
      background: `linear-gradient(90deg, ${C.tx}, ${C.ac})`,
      WebkitBackgroundClip: 'text',
      backgroundClip: 'text',
      color: 'transparent',
      whiteSpace: 'nowrap',
      ...style,
    }}
  >
    OKAVO
  </div>
);

/** A `.card` panel: the faint top light, the line border, the deep shadow. */
export const Panel: React.FC<{ w: number; h?: number; pad?: number; style?: React.CSSProperties; children?: React.ReactNode; accentTop?: boolean }> = ({
  w,
  h,
  pad = 32,
  style,
  children,
  accentTop,
}) => (
  <div
    style={{
      width: w,
      height: h,
      boxSizing: 'border-box',
      padding: pad,
      borderRadius: 32,
      border: `2px solid ${C.ln}`,
      borderTop: accentTop ? `3px solid rgba(34,211,238,0.4)` : `2px solid ${C.ln}`,
      background: `linear-gradient(180deg, rgba(255,255,255,0.03), rgba(255,255,255,0) 40%), ${C.pan}`,
      boxShadow: '0 2px 0 rgba(255,255,255,0.03) inset, 0 40px 80px -30px rgba(0,0,0,0.85), 0 12px 24px -12px rgba(0,0,0,0.6)',
      color: C.tx,
      fontFamily: SANS,
      position: 'relative',
      ...style,
    }}
  >
    {children}
  </div>
);

/** A `.b` button; primary is the cyan gradient with dark ink. `press` 0..1 dips it, `hover` darkens. */
export const Btn: React.FC<{ label: React.ReactNode; primary?: boolean; size?: number; press?: number; danger?: boolean; style?: React.CSSProperties; lit?: number }> = ({
  label,
  primary,
  size = 30,
  press = 0,
  danger,
  style,
  lit = 0,
}) => (
  <div
    style={{
      height: size * 3,
      padding: `0 ${size * 1.1}px`,
      display: 'inline-flex',
      alignItems: 'center',
      gap: size * 0.45,
      borderRadius: size * 0.8,
      border: primary ? '2px solid transparent' : `2px solid ${danger ? 'rgba(251,113,133,0.45)' : lit ? `rgba(34,211,238,${0.25 + 0.5 * lit})` : C.ln}`,
      background: primary
        ? `linear-gradient(135deg, ${C.ac}, #3AB4E6)`
        : danger
          ? 'rgba(251,113,133,0.06)'
          : `rgba(34,211,238,${0.02 + 0.08 * lit})`,
      color: primary ? C.actx : danger ? C.dn : C.tx,
      fontFamily: SANS,
      fontWeight: primary ? 600 : 500,
      fontSize: size,
      whiteSpace: 'nowrap',
      transform: `scale(${1 - 0.04 * press})`,
      filter: `brightness(${1 - 0.1 * press})`,
      boxShadow: primary ? `0 14px 36px -14px ${C.ac}` : 'none',
      boxSizing: 'border-box',
      ...style,
    }}
  >
    {label}
  </div>
);

/** A status pill like «ОЧІКУЄ СИГНАЛ» on a bot card (the app writes it in capitals itself). */
export const StatusPill: React.FC<{ label: string; color: string; size?: number; dot?: number }> = ({ label, color, size = 22, dot = 0 }) => (
  <div
    style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: size * 0.5,
      height: size * 2,
      padding: `0 ${size * 0.8}px`,
      borderRadius: size,
      border: `2px solid ${color}`,
      color,
      fontFamily: SANS,
      fontWeight: 600,
      fontSize: size,
      letterSpacing: '0.04em',
      whiteSpace: 'nowrap',
      boxSizing: 'border-box',
    }}
  >
    {dot > 0 && <div style={{ width: size * 0.5, height: size * 0.5, borderRadius: '50%', background: color, opacity: 0.5 + 0.5 * dot, boxShadow: `0 0 ${10 * dot}px ${color}` }} />}
    {label}
  </div>
);

/** The app header: the eye, OKAVO and the data badge. */
export const Header: React.FC<{ scale?: number; badge?: string }> = ({ scale = 1, badge = 'LIVE · BINANCE' }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 18 * scale }}>
    <OkavoMark size={64 * scale} id="hdr" />
    <Wordmark size={38 * scale} />
    <div
      style={{
        marginLeft: 22 * scale,
        height: 46 * scale,
        padding: `0 ${16 * scale}px`,
        display: 'flex',
        alignItems: 'center',
        borderRadius: 12 * scale,
        border: `2px solid rgba(34,211,238,0.45)`,
        background: 'rgba(34,211,238,0.07)',
        color: C.ac,
        fontFamily: SANS,
        fontWeight: 600,
        fontSize: 22 * scale,
        letterSpacing: '0.06em',
      }}
    >
      {badge}
    </div>
  </div>
);

/** One labelled field as in the builder: a muted label and a dark select with its value. */
export const Field: React.FC<{ label: string; value: React.ReactNode; w: number; lit?: number; size?: number }> = ({ label, value, w, lit = 0, size = 30 }) => (
  <div style={{ width: w, display: 'flex', flexDirection: 'column', gap: 12 }}>
    <div style={{ color: C.mu, fontSize: size * 0.82, fontFamily: SANS }}>{label}</div>
    <div
      style={{
        height: size * 2.9,
        borderRadius: 20,
        border: `2px solid ${lit > 0 ? `rgba(34,211,238,${0.2 + 0.7 * lit})` : C.ln}`,
        background: C.pan2,
        boxShadow: lit > 0 ? `0 0 0 ${6 * lit}px rgba(34,211,238,${0.12 * lit})` : 'none',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: `0 ${size * 0.8}px`,
        color: C.tx,
        fontFamily: SANS,
        fontWeight: 500,
        fontSize: size,
        boxSizing: 'border-box',
        overflow: 'hidden',
        whiteSpace: 'nowrap',
      }}
    >
      <span>{value}</span>
      <svg width={size * 0.7} height={size * 0.7} viewBox="0 0 24 24" fill="none" stroke={C.mu} strokeWidth={2.4} strokeLinecap="round">
        <path d="M6 9l6 6 6-6" />
      </svg>
    </div>
  </div>
);
