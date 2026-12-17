// Звіти про помилки JS у Sentry (проєкт okavo-pilot, організація koloss, сервери в ЄС).
// Лише на опублікованому сайті; лише помилки — без запису екрана (Replay), без трасування,
// без даних користувача: усе проходить через SentryClean (sentry/sentry-core.js).
(function () {
    const S = window.Sentry, C = window.SentryClean;
    if (!S || !C || !C.shouldStart(location.hostname)) return;
    try {
        S.init({
            dsn: 'https://df9f2b834248d08d19a196c79c7cc21c@o4512438054551552.ingest.de.sentry.io/4512619502370896',
            environment: 'production',
            sendDefaultPii: false,
            tracesSampleRate: 0,
            maxBreadcrumbs: 30,
            beforeBreadcrumb: b => C.cleanBreadcrumb(b),
            beforeSend: ev => C.cleanEvent(ev)
        });
    } catch (e) { /* звіти про помилки не повинні ламати сторінку */ }
})();
