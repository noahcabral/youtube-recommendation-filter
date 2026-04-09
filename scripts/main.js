console.log('[unholycannoly] main.js: BOOT');

// Global error listener to catch issues in any loaded script
window.addEventListener('error', (event) => {
    console.error('[unholycannoly] Global script error detected:', event.error || event.message);
});

(async () => {
    // Wait for the next tick to ensure all scripts have finished their basic load
    // Using a longer timeout to account for dynamic YouTube loading
    await new Promise(resolve => setTimeout(resolve, 1000));

    try {
        if (window.ytLogger) {
            await window.ytLogger.info('YouTube Recommendation Filter Extension orchestration started.', 'main.js', 16);

            const status = {
                logger: !!window.ytLogger,
                storage: !!window.ytStorage,
                urlFilter: !!window.ytURLFilter,
                observer: !!window.ytObserver,
                badgeManager: !!window.ytBadgeManager,
                actionHandler: !!window.ytActionHandler,
                ui: !!document.getElementById('yt-filter-download-logs')
            };

            await window.ytLogger.info(`System validation check: ${JSON.stringify(status)}`, 'main.js', 25);

            if (!status.urlFilter || !status.storage || !status.observer || !status.actionHandler || !status.badgeManager) {
                console.error('[unholycannoly] Core extension modules are missing:', status);
                throw new Error('Core extension modules are missing or failed to initialize.');
            }

            await window.ytLogger.info('All systems operational. unholycannoly YouTube Filter is active.', 'main.js', 32);
        } else {
            console.error('[unholycannoly] Error: Logger module failed to load. Core functionality may be compromised.');
        }
    } catch (error) {
        if (window.ytLogger) {
            await window.ytLogger.error('General integration error detected in main.js', error, 'main.js', 37);
        } else {
            console.error('[unholycannoly] Critical Integration Error:', error);
        }
    }
})();

