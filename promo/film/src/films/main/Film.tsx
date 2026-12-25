// Okavo Pilot: one bot from the live chart to the demo account at night. Real BTC/USDT candles from Binance
// (data-api.binance.vision, 2026-12), the product's own wording; no profit figures by the owner's choice.
import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { accel, approach, at, chain, ease, Icon, live, logMix, mix, Pointer, RiseLine, settle, Brand, Cues, Music, db, Words } from '../../kit';
import { sfx } from '../../sfx';
import { Btn, C, Field, Header, NUM, OkavoMark, Panel, SANS, StatusPill, Wordmark } from './brand';
import { Chart, type Level } from './chart';
import openData from './open.json';

export const T = {
  open: 0,
  line1: 58,
  fabIn: 84,
  fabTap: 112,
  iris: 114,
  irisLen: 24,
  f1: 142,
  f2: 152,
  f3: 162,
  pick: 182,
  rows: 194,
  pushOut: 270,
  pushLen: 18,
  ladder: 300,
  qualIn: 420,
  q1: 438,
  q2: 466,
  q3: 494,
  q4: 520,
  morph: 552,
  morphLen: 22,
  srv: 596,
  tn: 630,
  night: 664,
  inDeal: 690,
  ev1: 702,
  ev2: 726,
  tg: 752,
  line2: 780,
  sync: 816,
  syncOk: 834,
  dive: 846,
  eye: 884,
  claim: 900,
  lockup: 930,
  end: 990,
} as const;

export const JOINS = [
  { at: 112, len: 26 },
  { at: 270, len: 18 },
  { at: 410, len: 20 },
  { at: 552, len: 22 },
  { at: 846, len: 50 },
];
export const LOCKUP = 930;

const W = 1920;
const H = 1080;

// ---------- data ----------
const CANDLES: number[][] = (openData as { h1: number[][] }).h1;
const LAST = CANDLES[CANDLES.length - 1][3];
const round = (v: number) => Math.round(v * 100) / 100;
// the ladder of the picked config: market entry, then limit buys each step wider (1.6 %, x1.2), TP above, SL below
const LADDER = (() => {
  const out: { price: number; label: string }[] = [{ price: LAST, label: '#1' }];
  let p = LAST;
  let step = 0.03;
  for (let k = 2; k <= 5; k++) {
    p = p * (1 - step);
    out.push({ price: round(p), label: `#${k}` });
    step *= 1.2;
  }
  return out;
})();
const TP = round(LAST * 1.03);
const LADDER_DATA = CANDLES.slice(-56);
const MINI_DATA = CANDLES.slice(-24);
const SL = round(LADDER[LADDER.length - 1].price * 0.96);

// ---------- helpers ----------
const vis = (f: number, a: number, b: number) => f >= a && f < b;
const camStyle = (x: number, y: number, z: number): React.CSSProperties => ({
  position: 'absolute',
  left: 0,
  top: 0,
  width: W,
  height: H,
  transformOrigin: '0 0',
  transform: `translate(${W / 2}px, ${H / 2}px) scale(${z}) translate(${-x}px, ${-y}px)`,
});

/** The Okavo ring as a working indicator: an arc that runs, then closes and draws a check inside. */
const RingCheck: React.FC<{ size: number; start: number; doneAt: number; color?: string }> = ({ size, start, doneAt, color = C.ac }) => {
  const f = useCurrentFrame();
  if (f < start) return <div style={{ width: size, height: size }} />;
  const r = 15;
  const len = 2 * Math.PI * r;
  const close = at(f, doneAt, 10, ease.out);
  const run = (f - start) * 14;
  const arc = mix(close, 0.28, 1);
  const chk = at(f, doneAt + 6, 9, ease.out);
  const pop = approach(f, start, 4);
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" style={{ overflow: 'visible', transform: `scale(${mix(pop, 0.7, 1)})` }}>
      <circle cx="24" cy="24" r={r} fill="none" stroke={C.ln} strokeWidth="5" />
      <circle
        cx="24"
        cy="24"
        r={r}
        fill="none"
        stroke={color}
        strokeWidth="5"
        strokeLinecap="round"
        strokeDasharray={`${len * arc} ${len}`}
        transform={`rotate(${-90 + run * (1 - close)} 24 24)`}
      />
      <path d="M17 24.5l4.6 4.6L31 19.6" fill="none" stroke={color} strokeWidth="4.6" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="22" strokeDashoffset={22 * (1 - chk)} />
    </svg>
  );
};

// ---------- 1. the live chart ----------
const CHART_PANEL = { x: 200, y: 40, w: 1520, h: 790 };
const CHART_W = 1440;
const CHART_H = 520;
const lo0 = 40000;
const hi0 = 62000;

const ChartPanel: React.FC<{ show: number; levels?: Level[]; lo: number; hi: number; config?: number; fab?: number; fabPress?: number; data?: number[][]; tag?: number }> = ({
  show,
  data = CANDLES,
  tag = 1,
  levels,
  lo,
  hi,
  config = 0,
  fab = 0,
  fabPress = 0,
}) => (
  <div style={{ position: 'absolute', left: CHART_PANEL.x, top: CHART_PANEL.y }}>
    <Panel w={CHART_PANEL.w} h={CHART_PANEL.h} pad={40}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: 64 }}>
        <Header scale={0.95} />
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 16, fontFamily: SANS }}>
          <span style={{ fontSize: 40, fontWeight: 600, color: C.tx }}>BTC/USDT</span>
          <span style={{ fontSize: 30, color: C.mu }}>· 1 год</span>
        </div>
      </div>
      <div style={{ position: 'relative', height: 70, marginTop: 26 }}>
        <div
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            display: 'flex',
            gap: 14,
            opacity: config,
            transform: `translateY(${(1 - config) * 24}px)`,
          }}
        >
          {['DCA', '1 год', 'Long', '1×', '12 ордерів'].map((t) => (
            <div key={t} style={{ height: 56, padding: '0 22px', display: 'flex', alignItems: 'center', borderRadius: 14, border: `2px solid ${C.ln}`, background: C.pan2, color: C.tx, fontSize: 28, fontWeight: 500, fontFamily: SANS }}>
              {t}
            </div>
          ))}
        </div>
      </div>
      <div style={{ marginTop: 10 }}>
        <Chart data={data} w={CHART_W} h={CHART_H} show={show} lo={lo} hi={hi} levels={levels} tag={tag} />
      </div>
      {fab > 0 && (
        <div
          style={{
            position: 'absolute',
            right: -40,
            bottom: -40,
            width: 150,
            height: 150,
            borderRadius: '50%',
            background: `radial-gradient(circle at 50% 40%, #1A2230, ${C.pan2})`,
            border: '2px solid rgba(34,211,238,0.5)',
            boxShadow: `0 0 ${50 * fab}px rgba(34,211,238,0.35), 0 20px 40px -10px rgba(0,0,0,0.8)`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transform: `scale(${mix(fab, 0.5, 1) * (1 - 0.06 * fabPress)})`,
            opacity: Math.min(1, fab * 1.6),
          }}
        >
          <OkavoMark size={92} id="fab" />
        </div>
      )}
    </Panel>
  </div>
);

const Open: React.FC = () => {
  const f = useCurrentFrame();
  const show = mix(settle(f, -24, 30), 52, 92);
  const p = at(f, -12, 84, ease.inOut);
  const z = logMix(p, 2.3, 1);
  const tagX = CHART_PANEL.x + 40 + CHART_W - 140;
  const tagY = CHART_PANEL.y + 40 + 64 + 26 + 70 + 10 + ((hi0 - 47000) / (hi0 - lo0)) * CHART_H;
  const cx = mix(p, tagX, W / 2);
  const cy = mix(p, tagY, H / 2 - 30);
  const l = live(f, { start: 70, drift: 3, push: 0.004 });
  const fab = approach(f, T.fabIn, 5);
  const press = at(f, T.fabTap, 3) * (1 - at(f, T.fabTap + 3, 8));
  return (
    <AbsoluteFill>
      <div style={{ ...camStyle(cx, cy, z), transform: `${camStyle(cx, cy, z).transform} ${f > 70 ? l.transform : ''}` }}>
        <ChartPanel show={show} lo={lo0} hi={hi0} fab={f >= T.fabIn ? fab : 0} fabPress={press} />
      </div>
      <RiseLine text="Ринок не спить" at={T.line1} size={66} weight={500} color={C.tx} y={940} leaveAt={T.iris - 6} />
    </AbsoluteFill>
  );
};

// ---------- 2. Okavo Pilot: the pick ----------
const STRATS: [string, string, string][] = [
  ['MACD + Stochastic', '1 год', 'Short'],
  ['Keltner + RSI', '1 год', 'Short'],
  ['% зміни ціни + Bollinger', '1 год', 'Short'],
  ['Патерн + рівень підтримки', '1 год', 'Short'],
  ['RSI + Bollinger', '1 год', 'Short'],
  ['Hull MA + Stochastic', '1 год', 'Short'],
  ['Осцилятори RSI, CCI', '1 год', 'Short'],
  ['Parabolic SAR + MACD', '1 год', 'Long'],
  ['Тренд + відкат', '1 год', 'Long'],
  ['Fibonacci + RSI', '1 год', 'Long'],
  ['TA-консенсус + Bollinger', '1 год', 'Long'],
  ['SuperTrend + RSI', '1 год', 'Long'],
];
const ROW_T = [0, 11, 20, 28, 35, 41, 46, 50, 54, 57, 60, 63].map((d) => T.rows + d);
const ROW_H = 112;

const Pilot: React.FC = () => {
  const f = useCurrentFrame();
  const press = at(f, T.pick, 3) * (1 - at(f, T.pick + 3, 8));
  const side = settle(f, T.pick + 4, 9);
  const out = accel(f, T.pushOut, T.pushLen);
  const l = live(f, { start: T.iris, drift: 3, push: 0.003, seed: 3 });
  const working = f >= T.pick + 2;
  const panelX = mix(side, W / 2, 680);
  const panelS = mix(side, 1, 0.78);
  // the column of strategies, newest at the bottom; the column rides up as rows arrive
  const arrived = ROW_T.filter((t) => f >= t).length;
  const ride = ROW_T.reduce((acc, t, i) => (i < 5 ? acc : acc + approach(f, t, 3) * ROW_H), 0);
  return (
    <AbsoluteFill style={{ transform: `translateY(${-out * H}px)` }}>
      <div style={{ position: 'absolute', left: panelX - 650, top: 150, transform: `scale(${panelS}) ${l.transform}`, transformOrigin: '50% 40%' }}>
        <Panel w={1300} h={700} pad={52}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 22 }}>
            <OkavoMark size={68} id="pil" />
            <div style={{ fontSize: 46, fontWeight: 600 }}>Okavo Pilot — підбір ботів</div>
          </div>
          <div style={{ display: 'flex', gap: 30, marginTop: 56 }}>
            <Field label="Тип бота" value="DCA" w={380} lit={at(f, T.f1, 6) * (1 - at(f, T.f1 + 16, 12))} />
            <Field label="Біржа" value="Bybit" w={380} lit={at(f, T.f2, 6) * (1 - at(f, T.f2 + 16, 12))} />
            <Field label="Пара" value="BTC/USDT" w={380} lit={at(f, T.f3, 6) * (1 - at(f, T.f3 + 16, 12))} />
          </div>
          <div style={{ display: 'flex', gap: 30, marginTop: 34 }}>
            <Field label="Період бектесту" value="1 рік" w={380} />
            <Field label="Таймфрейм свічок" value="Авто" w={380} />
            <Field label="Напрямок" value="Авто" w={380} />
          </div>
          <div style={{ position: 'absolute', left: 52, bottom: 52 }}>
            <Btn
              primary
              size={32}
              press={press}
              label={
                working ? (
                  <>
                    <RingCheck size={44} start={T.pick + 2} doneAt={9999} color={C.actx} />
                    <span>Підбираю й перевіряю</span>
                  </>
                ) : (
                  'Підібрати й перевірити'
                )
              }
            />
          </div>
        </Panel>
      </div>
      {f >= T.rows - 8 && (
        <div style={{ position: 'absolute', left: 1200, top: 0, width: 600, height: H, overflow: 'hidden' }}>
          <div style={{ position: 'absolute', left: 0, top: 120, display: 'flex', flexDirection: 'column', gap: 10, opacity: at(f, T.rows - 8, 8) }}>
            <div style={{ color: C.mu, fontSize: 30, fontFamily: SANS }}>Розрахунків бектесту</div>
            <div style={{ color: C.tx, fontSize: 64, fontWeight: 600, ...NUM }}>
              {Math.round(3337 * at(f, T.rows - 6, ROW_T[11] + 14 - T.rows, ease.inOut)).toLocaleString('uk-UA').replace(/\u00a0/g, ' ')}
            </div>
          </div>
          <div style={{ position: 'absolute', left: 0, top: 300, width: 600, height: H - 300, overflow: 'hidden' }}>
          <div style={{ position: 'absolute', left: 0, top: 30, transform: `translateY(${-ride}px)` }}>
            {STRATS.slice(0, arrived).map(([name, tf, dir], i) => {
              const a = approach(f, ROW_T[i], 3.5);
              return (
                <div
                  key={name}
                  style={{
                    position: 'absolute',
                    top: i * ROW_H,
                    width: 590,
                    height: ROW_H - 14,
                    color: C.tx,
                    borderRadius: 20,
                    border: `2px solid ${C.ln}`,
                    background: C.pan,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 20,
                    padding: '0 24px',
                    boxSizing: 'border-box',
                    transform: `translateY(${(1 - a) * 60}px)`,
                    opacity: Math.min(1, a * 1.5),
                    fontFamily: SANS,
                  }}
                >
                  <RingCheck size={44} start={ROW_T[i]} doneAt={ROW_T[i] + 8} />
                  <div style={{ flex: 1, fontSize: 28, fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{name}</div>
                  <div style={{ fontSize: 26, color: C.mu, whiteSpace: 'nowrap' }}>
                    {dir}
                  </div>
                </div>
              );
            })}
          </div>
          </div>
        </div>
      )}
    </AbsoluteFill>
  );
};

const Iris: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const f = useCurrentFrame();
  const p = at(f, T.iris, T.irisLen, ease.inOut);
  const ox = CHART_PANEL.x + CHART_PANEL.w + 40 - 75;
  const oy = CHART_PANEL.y + CHART_PANEL.h + 40 - 75;
  const r = logMix(p, 60, 2400);
  if (f < T.iris) return null;
  if (f >= T.iris + T.irisLen) return <AbsoluteFill>{children}</AbsoluteFill>;
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ clipPath: `circle(${r}px at ${ox}px ${oy}px)`, background: C.bg }}>{children}</AbsoluteFill>
      <svg width={W} height={H} style={{ position: 'absolute', inset: 0 }}>
        <circle cx={ox} cy={oy} r={r} fill="none" stroke={C.ac} strokeOpacity={0.7 * (1 - p)} strokeWidth={3} />
      </svg>
    </AbsoluteFill>
  );
};

// ---------- 3. the ladder on the chart ----------
const LadderScene: React.FC = () => {
  const f = useCurrentFrame();
  const inP = 1 - approach(f, T.pushOut + 2, 5);
  const t0 = T.ladder;
  const levels: Level[] = [
    { price: TP, label: 'TP', color: C.up, p: at(f, t0 + 48, 14, ease.out) },
    ...LADDER.map((l, i) => ({ price: l.price, label: l.label, color: i === 0 ? C.ac : '#5B6478', ink: i === 0 ? C.actx : C.tx, p: at(f, t0 + i * 6, 14, ease.out), strong: i === 0 })),
    { price: SL, label: 'SL', color: C.dn, p: at(f, t0 + 56, 14, ease.out) },
  ];
  const fit = settle(f, t0 - 6, 12);
  const lo = mix(fit, 38500, 33500);
  const hi = mix(fit, 52500, 47500);
  const cfg = approach(f, T.ladder - 22, 5);
  const push = at(f, t0, 110, ease.glide);
  const z = logMix(push, 1, 1.07);
  const out = accel(f, T.qualIn - 10, 20);
  const l = live(f, { start: t0, drift: 3, push: 0.002, seed: 5 });
  return (
    <AbsoluteFill style={{ transform: `translateY(${inP * H - out * H}px)` }}>
      <div style={{ ...camStyle(mix(push, W / 2, 1060), mix(push, H / 2 - 30, 540), z), transform: `${camStyle(mix(push, W / 2, 1060), mix(push, H / 2 - 30, 540), z).transform} ${l.transform}` }}>
        <ChartPanel data={LADDER_DATA} show={LADDER_DATA.length} lo={lo} hi={hi} levels={levels} config={cfg} tag={1 - at(f, t0, 6)} />
      </div>
    </AbsoluteFill>
  );
};

// ---------- 4. quality ----------
const QROWS: { t: number; title: string; sub: string }[] = [
  { t: T.q1, title: 'Подвоєні витрати', sub: 'комісії ×2, прослизання' },
  { t: T.q2, title: 'Ринкові умови', sub: 'ріст · падіння · бічний' },
  { t: T.q3, title: 'Дані, яких підбір не бачив', sub: 'останні 30 % періоду' },
  { t: T.q4, title: 'Walk-forward', sub: '8 кроків' },
];
const QUAL_BOX = { x: 360, y: 150, w: 1200, h: 780, r: 32 };
const BOT_BOX = { x: 340, y: 200, w: 1240, h: 680, r: 28 };
const EV_TOP = 410;
const PTR = { srv: [516, 535], tn: [940, 535] } as const;
const DIVE_LEN = 34;
const DIVE_Z = 6;

const Quality: React.FC = () => {
  const f = useCurrentFrame();
  const inP = 1 - approach(f, T.qualIn - 8, 5);
  const l = live(f, { start: T.qualIn, drift: 3, push: 0.003, seed: 9 });
  const fadeContent = 1 - at(f, T.morph, 6, ease.out);
  // the camera leans in as the checks run, then hands back to 1 for the morph
  const qPush = logMix(at(f, T.q1 - 10, T.q4 - T.q1 + 10, ease.inOut), 1, 1.09) / logMix(at(f, T.q4, T.morph - T.q4 - 2, ease.inOut), 1, 1.09);
  return (
    <AbsoluteFill style={{ transform: `translateY(${inP * H}px)` }}>
      <div style={{ position: 'absolute', left: QUAL_BOX.x, top: QUAL_BOX.y, opacity: fadeContent, transform: `${l.transform} scale(${qPush})`, transformOrigin: '50% 70%' }}>
        <Panel w={QUAL_BOX.w} h={QUAL_BOX.h} pad={54}>
          <div style={{ opacity: fadeContent }}>
            <div style={{ fontSize: 46, fontWeight: 600 }}>Якість стратегії</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18, marginTop: 40 }}>
              {QROWS.map((r, i) => {
                const a = approach(f, r.t - 4, 4);
                if (f < r.t - 4) return <div key={r.title} style={{ height: 128 }} />;
                const active = at(f, r.t - 4, 6) * (1 - at(f, (QROWS[i + 1]?.t ?? T.morph) - 4, 8));
                return (
                  <div
                    key={r.title}
                    style={{
                      height: 128,
                      borderRadius: 22,
                      border: `2px solid ${active > 0.01 ? `rgba(34,211,238,${0.2 + 0.4 * active})` : C.ln}`,
                      background: C.pan2,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 28,
                      padding: '0 30px',
                      boxSizing: 'border-box',
                      transform: `translateY(${(1 - a) * 40}px)`,
                      opacity: Math.min(1, a * 1.4),
                    }}
                  >
                    <RingCheck size={60} start={r.t} doneAt={r.t + 12} />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 36, fontWeight: 500 }}>{r.title}</div>
                      <div style={{ fontSize: 28, color: C.mu, marginTop: 4 }}>{r.sub}</div>
                    </div>
                    {i === 3 && (
                      <div style={{ display: 'flex', gap: 8 }}>
                        {Array.from({ length: 8 }, (_, k) => {
                          const c = at(f, r.t + 2 + k * 2, 5);
                          return <div key={k} style={{ width: 30, height: 44, borderRadius: 8, border: `2px solid ${C.ln}`, background: `rgba(34,211,238,${0.75 * c})` }} />;
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </Panel>
      </div>
    </AbsoluteFill>
  );
};

// ---------- 5-7. the bot card: launch, night, sync ----------
const BotCard: React.FC = () => {
  const f = useCurrentFrame();
  const m = at(f, T.morph, T.morphLen, ease.inOut);
  const box = {
    x: mix(m, QUAL_BOX.x, BOT_BOX.x),
    y: mix(m, QUAL_BOX.y, BOT_BOX.y),
    w: mix(m, QUAL_BOX.w, BOT_BOX.w),
    h: mix(m, QUAL_BOX.h, BOT_BOX.h),
  };
  const content = at(f, T.morph + 4, 10, ease.out);
  const night = settle(f, T.night, 10);
  const sx = mix(night, 0, -190);
  const ns = mix(night, 1, 0.84);
  const srvP = at(f, T.srv, 3) * (1 - at(f, T.srv + 3, 8));
  const tnP = at(f, T.tn, 3) * (1 - at(f, T.tn + 3, 8));
  const srvOn = f >= T.srv + 3;
  const tnOn = f >= T.tn + 3;
  const inDeal = f >= T.inDeal;
  const l = live(f, { start: T.qualIn, drift: 3, push: 0.003, seed: 9 });
  const nightPush = logMix(at(f, T.morph + 10, T.dive - T.morph - 10, ease.inOut), 1, 1.12);
  const events: { t: number; text: string }[] = [
    { t: T.ev1, text: 'Вхід Long · ринком · Bybit Demo' },
    { t: T.ev2, text: 'Докупівля #2 · лімітний ордер на біржі' },
    { t: T.sync, text: 'Звірка з Bybit Demo · збігається' },
  ];
  // the dive into the sync ring
  const dive = at(f, T.dive, DIVE_LEN, ease.inOut);
  // where the sync ring sits once the card's scale and idle drift are applied (origin 0 0)
  const ringX = BOT_BOX.x + sx + ns * (l.x + l.scale * (54 + 30));
  const ringY = BOT_BOX.y + ns * (l.y + l.scale * (EV_TOP + 2 * 78 + 30));
  const z = logMix(dive, 1, DIVE_Z) * nightPush;
  const cam = camStyle(mix(dive, W / 2 - 60, ringX), mix(dive, H / 2, ringY), z);
  return (
    <AbsoluteFill>
      <div style={{ ...cam, transform: `${cam.transform}` }}>
        <div style={{ position: 'absolute', left: box.x + (f >= T.night ? sx : 0), top: box.y, transform: `scale(${f >= T.night ? ns : 1}) ${l.transform}`, transformOrigin: '0 0' }}>
          <Panel w={box.w} h={box.h} pad={54}>
            <div style={{ opacity: content }}>
              <div style={{ position: 'absolute', left: 0, top: 54, bottom: 54, width: 6, borderRadius: 3, background: C.ac }} />
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 16 }}>
                    <span style={{ fontSize: 50, fontWeight: 600 }}>BTC/USDT</span>
                    <span style={{ fontSize: 34, color: C.mu }}>Long 1×</span>
                  </div>
                  <div style={{ fontSize: 28, color: C.mu, marginTop: 8 }}>Bybit · 1 год</div>
                </div>
                <div style={{ transform: `scale(${inDeal ? mix(approach(f, T.inDeal, 4), 1.12, 1) : 1})` }}>
                  <StatusPill label={inDeal ? 'В УГОДІ' : 'ОЧІКУЄ СИГНАЛ'} color={inDeal ? C.up : C.ac} size={24} dot={inDeal ? 0.6 + 0.4 * Math.sin(f / 6) : 0} />
                </div>
              </div>
              <div style={{ fontSize: 30, color: C.mu, marginTop: 40 }}>{inDeal ? 'В угоді · ордери на Bybit Demo' : 'Чекає на сигнал · перевірка після закриття свічки 1 год'}</div>
              <div style={{ display: 'flex', gap: 22, marginTop: 46 }}>
                <Btn size={30} press={srvP} lit={srvOn ? 1 : 0} label={<>{srvOn && <Icon name="Server" size={32} color={C.ac} />}{srvOn ? 'Сервер 24/7: увімк.' : 'Сервер 24/7'}</>} />
                <Btn size={30} press={tnP} lit={tnOn ? 1 : 0} label={<>{tnOn && <Icon name="FlaskConical" size={32} color={C.ac} />}{tnOn ? 'Тестнет: увімк.' : 'Тестнет'}</>} />
              </div>
              {f >= T.night - 6 && (
                <div style={{ position: 'absolute', left: 790, top: 330, opacity: at(f, T.night - 6, 12), transform: `translateY(${(1 - approach(f, T.night - 6, 5)) * 30}px)` }}>
                  <Chart
                    data={MINI_DATA}
                    w={380}
                    h={240}
                    tag={0}
                    show={mix(at(f, T.night - 6, T.dive - T.night, ease.inOut), 12, MINI_DATA.length)}
                    lo={38500}
                    hi={54000}
                    axis={138}
                    ticks={3}
                    levels={[
                      { price: LADDER[1].price, label: '#2', color: '#5B6478', ink: C.tx, p: at(f, T.ev2, 12, ease.out) },
                    ]}
                  />
                </div>
              )}
              <div style={{ position: 'absolute', left: 54, top: EV_TOP, display: 'flex', flexDirection: 'column', gap: 18 }}>
                {f >= T.tn + 6 && f < T.ev1 && (
                  <div style={{ fontSize: 30, color: C.mu, opacity: at(f, T.tn + 6, 8) }}>Ордери дублюються на Bybit Demo</div>
                )}
                {events.map((e, i) => {
                  if (f < e.t) return null;
                  const a = approach(f, e.t, 4);
                  return (
                    <div key={e.text} style={{ height: 60, display: 'flex', alignItems: 'center', gap: 20, transform: `translateY(${(1 - a) * 30}px)`, opacity: Math.min(1, a * 1.5), position: 'absolute', top: i * 78, whiteSpace: 'nowrap' }}>
                      <RingCheck size={60} start={e.t} doneAt={i === 2 ? T.syncOk : e.t + 8} color={i === 2 ? C.ac : C.up} />
                      <span style={{ fontSize: 30, fontWeight: 500, color: C.tx }}>{e.text}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </Panel>
        </div>
      </div>
    </AbsoluteFill>
  );
};

const NightClock: React.FC = () => {
  const f = useCurrentFrame();
  if (f < T.night) return null;
  const a = approach(f, T.night, 5);
  const out = at(f, T.dive, 12, ease.in);
  return (
    <div style={{ position: 'absolute', left: 150, top: 120, display: 'flex', alignItems: 'center', gap: 18, opacity: Math.min(1, a * 1.4) * (1 - out), transform: `translateY(${(1 - a) * -20}px)` }}>
      <Icon name="Moon" size={44} color={C.mu} />
      <span style={{ fontSize: 48, color: C.tx, fontWeight: 500, ...NUM }}>03:12</span>
      <span style={{ fontSize: 30, color: C.mu, fontFamily: SANS }}>браузер закрито</span>
    </div>
  );
};

const Telegram: React.FC = () => {
  const f = useCurrentFrame();
  if (f < T.tg) return null;
  const a = approach(f, T.tg, 5);
  const out = accel(f, T.dive - 4, 16);
  return (
    <div style={{ position: 'absolute', left: 1380, top: 330, transform: `translateX(${(1 - a) * 260 + out * 700}px)`, opacity: Math.min(1, a * 1.6) }}>
      <Panel w={450} pad={28} style={{ borderRadius: 26 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <Brand name="telegram" size={52} />
          <span style={{ fontSize: 30, fontWeight: 600 }}>Okavo</span>
          <span style={{ fontSize: 26, color: C.mu, marginLeft: 'auto', ...NUM }}>03:12</span>
        </div>
        <div style={{ fontSize: 30, lineHeight: 1.35, marginTop: 18, color: C.tx }}>Докупівля #2 виставлена на Bybit Demo</div>
      </Panel>
    </div>
  );
};

/** The night camera: it goes to each event (the entry, the alert, the sync) and is back at rest before the dive. */
const NIGHT_KEYS = {
  x: [[T.morph + T.morphLen, W / 2], [T.srv - 4, 760], [T.tn + 6, 900], [T.ev1 + 6, 860], [T.tg + 8, 1240], [T.line2 + 14, 920], [T.dive - 6, W / 2]],
  y: [[T.morph + T.morphLen, H / 2], [T.srv - 4, 540], [T.tn + 6, 540], [T.ev1 + 6, 560], [T.tg + 8, 500], [T.line2 + 14, 580], [T.dive - 6, H / 2]],
  z: [[T.morph + T.morphLen, 1], [T.srv - 4, 1.16], [T.tn + 6, 1.16], [T.ev1 + 6, 1.12], [T.tg + 8, 1.2], [T.line2 + 14, 1.1], [T.dive - 6, 1]],
} as const;
const NightCam: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const f = useCurrentFrame();
  const x = chain(f, NIGHT_KEYS.x);
  const y = chain(f, NIGHT_KEYS.y);
  const z = Math.exp(chain(f, NIGHT_KEYS.z.map(([k, v]) => [k, Math.log(v)] as const)));
  return <AbsoluteFill style={camStyle(x, y, z)}>{children}</AbsoluteFill>;
};

// ---------- 8. the eye ----------
const Eye: React.FC = () => {
  const f = useCurrentFrame();
  if (f < T.dive + DIVE_LEN - 2) return null;
  const morph = at(f, T.eye - 8, 16, ease.inOut);
  const back = at(f, T.eye, 46, ease.inOut);
  const size = logMix(back, DIVE_Z * 60 * 1.12, 230);
  const y = mix(back, H / 2, 560);
  const look = settle(f, T.eye + 4, 8);
  const word = approach(f, T.lockup, 6);
  const l = live(f, { start: T.lockup, drift: 2, push: 0.004, seed: 2 });
  const groundIn = at(f, T.dive + DIVE_LEN - 2, 12);
  const shift = mix(word, 0, -250);
  return (
    <AbsoluteFill style={{ background: `rgba(11,13,18,${groundIn})` }}>
      <div style={{ position: 'absolute', left: W / 2 - size / 2 + shift, top: y - size / 2, transform: l.transform }}>
        <OkavoMark size={size} id="eye" pupil={morph} look={look} />
        {morph < 1 && (
          <svg width={size} height={size} viewBox="0 0 48 48" style={{ position: 'absolute', left: 0, top: 0, opacity: 1 - morph }}>
            <path d="M17 24.5l4.6 4.6L31 19.6" fill="none" stroke={C.ac} strokeWidth="4.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </div>
      {f >= T.lockup && (
        <div style={{ position: 'absolute', left: W / 2 + shift + 150, top: y - 60, display: 'flex', alignItems: 'baseline', gap: 24, opacity: Math.min(1, word * 1.5), transform: `translateX(${(1 - word) * -40}px) ${l.transform}` }}>
          <Wordmark size={104} />
          <span style={{ fontFamily: SANS, fontWeight: 500, fontSize: 96, color: C.tx, letterSpacing: '-0.02em' }}>Pilot</span>
        </div>
      )}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 210, display: 'flex', justifyContent: 'center' }}>
        <Words text="Перевір, перш ніж ризикнути" start={T.claim} arrive="blur" gap={4} dur={14} style={{ fontFamily: SANS, fontWeight: 500, fontSize: 64, color: C.tx, letterSpacing: '-0.02em' }} />
      </div>
    </AbsoluteFill>
  );
};

// ---------- the film ----------
export const Film: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: C.bg, fontFamily: SANS }}>
      {vis(f, 0, T.iris + T.irisLen) && <Open />}
      <Iris>
        {vis(f, T.iris, T.pushOut + T.pushLen + 2) && <Pilot />}
      </Iris>
      {vis(f, T.pushOut, T.qualIn + 12) && <LadderScene />}
      <NightCam>
        {vis(f, T.morph, T.dive + 42) && <BotCard />}
        {vis(f, T.night, T.dive + 14) && <NightClock />}
        {vis(f, T.tg, T.dive + 14) && <Telegram />}
        <Pointer keys={[{ f: 572, x: 980, y: 930 }, { f: 590, x: PTR.srv[0], y: PTR.srv[1] }, { f: 618, x: PTR.tn[0], y: PTR.tn[1] }]} clicks={[T.srv, T.tn]} size={52} exitAt={T.tn + 8} exitDur={12} ring={C.ac} />
      </NightCam>
      {vis(f, T.qualIn - 10, T.morph + 10) && <Quality />}
      {vis(f, T.line2, T.dive) && <RiseLine text="Поки ти спиш" at={T.line2} size={64} weight={500} color={C.tx} y={960} leaveAt={T.dive - 2} />}
      <Eye />
      <Pointer keys={[{ f: 90, x: 1560, y: 1010 }, { f: 108, x: 1690, y: 800 }]} clicks={[T.fabTap]} size={60} exitAt={T.fabTap + 6} exitDur={10} ring={C.ac} />
      <Pointer keys={[{ f: 150, x: 1180, y: 960 }, { f: 176, x: 600, y: 752 }]} clicks={[T.pick]} size={60} exitAt={T.pick + 6} exitDur={10} ring={C.ac} />
      <Music src="music/bed.mp3" startFrom={9.24} volume={0.6} fadeIn={6} fadeOut={36} endAt={T.end} />
      <Cues
        cues={[
          { at: T.fabTap, ...sfx['mixkit-3124'], volume: db(-14) },
          { at: T.pick, ...sfx['mixkit-3124'], volume: db(-14) },
          { at: T.srv, ...sfx['mixkit-2585'], volume: db(-16) },
          { at: T.tn, ...sfx['mixkit-2585'], volume: db(-16) },
          { at: T.ev1, ...sfx['mixkit-3124'], volume: db(-20) },
          { at: T.ev2, ...sfx['mixkit-3124'], volume: db(-20) },
          { at: T.tg, ...sfx['mixkit-3124'], volume: db(-17) },
          { at: T.syncOk, ...sfx['mixkit-3124'], volume: db(-18) },
        ]}
      />
    </AbsoluteFill>
  );
};

export const duration = T.end;
