// Звіти про помилки JS у Sentry (проєкт okavo-pilot, організація koloss, сервери в ЄС).
// Лише на опублікованому сайті; лише помилки — без запису екрана (Replay), без трасування,
// без даних користувача й IP: налаштування й очищення — у SentryClean (sentry-core.js).
(function () {
    const S = window.Sentry, C = window.SentryClean;
    if (!S || !C || !C.shouldStart(location.hostname)) return;
    try {
        S.init(C.initOptions('https://df9f2b834248d08d19a196c79c7cc21c@o4512438054551552.ingest.de.sentry.io/4512619502370896'));
    } catch (e) { /* звіти про помилки не повинні ламати сторінку */ }
})();
