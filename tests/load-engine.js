// Завантажує торговий рушій з модулів src/js і виконує його в ізольованому контексті Node.
// CI окремо перевіряє, що orbix.html зібрано саме з цих модулів (node tools/build.js --check).
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
// Рушій — модулі src/js/engine і src/js/orderbook (01…07) (дані, індикатори, торгова логіка, walk-forward), без інтерфейсу.
function loadEngine() {
  const mods = require('../tools/modules').list().filter(m => /^0\d-/.test(m.name));
  if (!mods.length) throw new Error('не знайдено модулів рушія в src/js');
  const code = mods.map(m => fs.readFileSync(m.file, 'utf8')).join('') + `
;({mfi,willr,stochRsi,crsi,waveTrend,squeeze,ichimoku,adx,Bot,run,summ,ladder,lv,entry,normG,rnd,wfo,wfPlan,wfFold,wfSum,searchWin,lbT,SIG,agg,aggC,ema,rsi,bbands,cci,stoch,macdH,auto,evalC,stress,DEF,PAIRS,DT,MD,STR,
  atr,wma,hma,supertrend,psar,
  bt:typeof bt==='function'?bt:null,aggT:typeof aggT==='function'?aggT:null,closedTf:typeof closedTf==='function'?closedTf:null,
  replay:typeof replay==='function'?replay:null,whale:typeof whale==='function'?whale:null,swings:typeof swings==='function'?swings:null,liqZones:typeof liqZones==='function'?liqZones:null,liq:typeof liq==='function'?liq:null,act:typeof act==='function'?act:null,casc:typeof casc==='function'?casc:null,htf:typeof htf==='function'?htf:null,htfNeed:typeof htfNeed==='function'?htfNeed:null,ocAt,ocArr,ocTf,ocNeed,ocOn,stepAt,volAt,OCI,isM,isF,pairOf,stepK,hrsFor,tfMs,stepA,FI,liqPx,csEval,csMirror,flexPick,flexMut,csName,csNeed,flexNeed,csBad,fiSeries,needOf,qualityA,qMarket,autoSelG,autoSel,ftAll,NOSL,SELMV,GridBot:typeof GridBot==="function"?GridBot:null,regime:typeof regime==="function"?regime:null,SIG,needOf,rgF:typeof rgF==="function"?rgF:null,volF:typeof volF==="function"?volF:null,gridAuto:typeof gridAuto==="function"?gridAuto:null,trendAuto:typeof trendAuto==="function"?trendAuto:null,gridBad:typeof gridBad==="function"?gridBad:null,gridStops:typeof gridStops==="function"?gridStops:null,gridLv:typeof gridLv==="function"?gridLv:null,amFits:typeof amFits==="function"?amFits:null,amDepth:typeof amDepth==="function"?amDepth:null,strCS,selAdd,gzView,ewOf,fiP,csMirror,setMx:typeof setMx==="function"?setMx:null,oiOf:typeof oiOf==="function"?oiOf:null,gridAp:typeof gridAp==="function"?gridAp:null,pfRisk:typeof pfRisk==="function"?pfRisk:null,obNew,obApply,SCW_FEE,scwNet,scwPick,scwPlan,scwKeep,scwAuto,DN_DEF,dnKey,dnNew,dnFind,dnTrades,dnTrack,dnScore,dnEta,dnBounce,obTick,obRow,obGroup,tlAdd,clBuild,obView,obWalls,obImb,CH_TF,CH_CW,chZoom,chXi,chIx,chVis,chAnchor,chClampOff,chPScale,chPShift,CH_TST,chTicks,kRow,kAdd,chAtr,chSR,chDay,chHeat,chLiq,chDrSan,chHit,chPick,chRange,chLevels,LD_DEF,ldSan,ldStore,ldFor,ldCenter,ldRows,ldKey,ldCols,ldTape,ldFmt,ldRuler,mnSide,mnPlan,mnCross,mnStopPick,mnRevPlan,lotFloor,lotSan,lotStore,lotMin,lotFrom,lotCheck,lotFmt,mnTrigSide,mnTrailPlan,tpAdd,tpDelta,tpBig,scDecide,scBlock,scWalls,hist,dk,labBench,labRand,labRng,labVerdict,ptRun,ptWeights,PT_DEF,feeStat,ptSlice,ptTarget,ptOrders,setCorr,setPick,bxOf,driftOf,bxSig,bxLive,stcSig,ptGate,psOf,psOn,runMulti,multiBy,PS_MAX,fineNew,fineStep,fineTouch,fineDiff,finePlan})`;
  const ctx = vm.createContext({ console, Math, Date, JSON, Array, Object, Number, String, Set, Map, Promise, Proxy,
    isFinite, Infinity, NaN, setTimeout, clearTimeout, AbortController, indexedDB: undefined, fetch: undefined });
  return vm.runInContext(code, ctx, { filename: 'orbix-engine.js' });
}
module.exports = { loadEngine };
