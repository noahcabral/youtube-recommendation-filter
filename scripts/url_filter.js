console.log('[unholycannoly] url_filter.js: BOOT');
/**
 * YouTube Recommendation Filter - URL Filter
 * Company: unholycannoly
 * 
 * Logic Overview:
 * This script provides a way to verify if the current page is the YouTube homepage.
 * It's isolated to handle URL checks independently.
 * YouTube's single-page app (SPA) nature means we can't just check once on load.
 */

class URLFilter {
    constructor() {
        this.homepagePath = '/';
        this.init();
    }

    async init() {
        if (window.ytLogger) {
            await window.ytLogger.info('URLFilter initialized.', 'url_filter.js', 18);
        }
    }

    /**
     * Determines if the current page is the YouTube root homepage.
     * @returns {boolean}
     */
    isHomepage() {
        const isHome = window.location.pathname === this.homepagePath;
        // Search results usually have ?search_query= or are on /results
        const isSearchResults = window.location.pathname === '/results' || window.location.search.includes('search_query');
        // Videos are on /watch
        const isVideoPage = window.location.pathname === '/watch';

        return isHome && !isSearchResults && !isVideoPage;
    }

    /**
     * Helper to log current state for debugging.
     */
    async logCurrentState() {
        const state = this.isHomepage() ? 'ON HOMEPAGE' : 'NOT ON HOMEPAGE';
        if (window.ytLogger) {
            await window.ytLogger.info(`URL Check: ${state} (Path: ${window.location.pathname})`, 'url_filter.js', 44);
        }
        console.log(`[unholycannoly] URL Filter State: ${state}`);
    }
}

// Global instance for other scripts to use
const ytURLFilter = new URLFilter();
window.ytURLFilter = ytURLFilter;
