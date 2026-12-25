# Beats: Okavo Pilot (33 s, 990 f @ 30 fps)

## Story
A trader watches a falling BTC/USDT market. They open Okavo Pilot; it runs through the real strategy list and picks one DCA config. The ladder lands on the same chart. The strategy goes through the quality checks; the bot card is switched to «Сервер 24/7» and «Тестнет». At 03:12, browser closed, the bot enters, places докупівля #2 on Bybit Demo, sends a Telegram alert and reconciles with the exchange. Claim, then the eye lockup.

**Concept:** one artefact through many verbs (one BTC/USDT bot: picked -> placed -> checked -> launched -> working at night), because the value is the path of one bot to a demo account; rejected: before/after (needs a profit "after" we may not show), a day (thin without results).

## Devices
- **Signature:** the Okavo eye ring: the floating Pilot button that opens act two, the working ring on every check, the sync ring we dive into, the lockup mark.
- **Opening:** frame 0 is a close view of the live price tag, already falling; the camera pulls back to the full card (`logMix`, `live`).
- **Type:** `RiseLine` (library), Inter 500, 64-66 px, one centred line: «Ринок не спить», «Поки ти спиш», «Перевір, перш ніж ризикнути».
- **Joins:** 112 iris from the Pilot button; 270 push up to the chart; 410 push up to quality; 552 morph quality panel -> bot card; 846 dive into the sync ring -> the eye (scale jump).
- **Spectacle:** 194-260, 12 real strategy names cascade with a counter to 3 337 backtest runs (labels 28 px).
- **Integration:** Bybit Demo in the card and events; Telegram's real mark on the alert (`Brand`).
- **Ending:** the sync check becomes the pupil; the eye pulls back and «OKAVO Pilot» joins it.
- **Pointer:** library `Pointer` for every press. The product's buttons change label («Сервер 24/7» -> «Сервер 24/7: увімк.»), so no toggle.

## Beats
| frames | tag | sees | moves | joins next | sound |
|---|---|---|---|---|---|
| 0-112 | macro -> full-ui | live BTC/USDT chart, price tag falling; «Ринок не спить» | zoom 2.3x -> 1x, candles stream, Pilot button arrives | iris from the button | bed from 0 |
| 112-270 | split, spectacle | Pilot picker; press «Підібрати й перевірити»; 12 strategies cascade, counter | panel slides left, rows rise, rings close | push up | click 112, 182 |
| 270-410 | full-ui (poster 400) | the ladder #1-#5, TP, SL on the real chart, config chips | levels draw from the right, camera pushes in | push up | - |
| 410-552 | panels | «Якість стратегії»: four checks, walk-forward 8 cells | rows arrive, ring -> check | morph | - |
| 552-664 | object | bot card; «Сервер 24/7» on, «Тестнет» on | morph, two presses | card slides, clock in | click 596, 630 |
| 664-846 | stack | 03:12; В УГОДІ; entry, докупівля #2; Telegram; «Поки ти спиш»; sync | events stack, alert slides in | dive into sync ring | - |
| 846-930 | macro -> statement | sync ring fills the frame, check -> pupil; claim | dive 1x -> 6x, pull back | the eye becomes the mark | - |
| 930-990 | output-big | eye + «OKAVO Pilot» | wordmark slides in, idle push | end | music only |

**Poster frame:** 400, the ladder on the real chart.

## Join test
| at | carries | ok |
|---|---|---|
| 112 | the Pilot button is the iris centre | yes |
| 270 | push carries the chosen config up; chips land on the chart | yes |
| 410 | push direction continues upward | yes |
| 552 | the quality panel becomes the bot card (box morph) | yes |
| 846 | the sync ring fills the frame and becomes the eye | yes |

## Polish
- Axis labels under order tags hidden (chart.tsx).
- Strategy column clipped below the counter.
- Pointer lands on button centres; event rows moved below the buttons.
- Night scene: a live mini chart of the last candles with the #2 order level; the night camera goes to each event and is at rest before the dive.
- Quality checks: the camera leans in while the checks run.
- The claim arrives by blur (`Words`), the two statements by `RiseLine`.
- Dive: the target accounts for the card's scale and idle drift, so the sync ring lands at frame centre and becomes the eye.
- Morph 552: the bot card's content arrives as the quality content leaves; no empty panel, no ghost line.
- Telegram alert and the mini chart moved inside the frame margins; axis labels give way to order tags.
