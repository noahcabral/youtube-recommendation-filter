console.log('[unholycannoly] youtube_dom_observer.js: BOOT v1.0.1');
/**
 * YouTube Recommendation Filter - DOM Observer
 * Company: unholycannoly
 * 
 * Logic Overview:
 * This script observes the YouTube DOM for video tiles using MutationObserver.
 * When a new video tile is detected, it extracts the title and calls the storage manager to track it.
 * If a video's appearance count reaches the threshold (3), it triggers the action handler.
 */

class YouTubeObserver {
    constructor() {
        this.observedTitles = new Set();
        this.activeIntersectionObserver = null;
        this.domMutationObserver = null;
        this.scanCount = 0;
        this.init();

        // SPA Support: Reset session-burst cache when navigating
        window.addEventListener('yt-navigate-finish', () => {
            console.log('[unholycannoly] SPA Navigation detected. Clearing observed titles cache and DOM state.');
            this.observedTitles.clear();

            // Force re-evaluation of all elements on screen
            document.querySelectorAll('[data-yt-filter-observed]').forEach(el => {
                delete el.dataset.ytFilterObserved;
                delete el.dataset.ytFilterProcessed;
                delete el.dataset.ytFilterHideAttempted;
            });

            this.scanForVideos();
        });

        // Heartbeat to confirm it's alive if no videos are found
        setInterval(() => {
            if (this.observedTitles.size === 0) {
                console.log('[unholycannoly] Heartbeat: Observer active but 0 videos processed yet.');
            }
        }, 10000);
    }

    async init() {
        console.log('[unholycannoly] YouTubeObserver.init() starting...');
        if (window.ytLogger) {
            await window.ytLogger.info('YouTubeObserver init started.', 'youtube_dom_observer.js', 31);
        }

        try {
            // IntersectionObserver - Detects when a tile is actually seen by the user
            this.activeIntersectionObserver = new IntersectionObserver(this.handleIntersections.bind(this), {
                root: null, // Viewport
                threshold: 0.0 // Higher sensitivity: fire as soon as 1 pixel is visible
            });
            console.log('[unholycannoly] IntersectionObserver created.');

            // MutationObserver - Detects when new tiles are added to the page
            this.domMutationObserver = new MutationObserver(this.handleMutations.bind(this));
            this.domMutationObserver.observe(document.body, {
                childList: true,
                subtree: true
            });
            console.log('[unholycannoly] MutationObserver active.');

            if (window.ytLogger) {
                await window.ytLogger.info('DOM Observer and Intersection Observer initialized.', 'youtube_dom_observer.js', 47);
            }
            console.log('[unholycannoly] YouTubeObserver.init() SUCCESS.');

            this.scanForVideos();
        } catch (error) {
            console.error('[unholycannoly] CRITICAL: YouTubeObserver.init() failed:', error);
            if (window.ytLogger) {
                await window.ytLogger.error('YouTubeObserver initialization failed.', error, 'youtube_dom_observer.js', 54);
            }
        }
    }

    /**
     * Callback for MutationObserver to handle layout changes/lazy loading.
     */
    handleMutations() {
        if (this.mutationTimeout) clearTimeout(this.mutationTimeout);
        this.mutationTimeout = setTimeout(() => {
            this.scanForVideos();
        }, 250); // 250ms debounce
    }

    /**
     * Scans for video tiles and starts "watching" them for visibility.
     */
    async scanForVideos() {
        if (window.ytURLFilter && !window.ytURLFilter.isHomepage()) {
            // If we're not on the homepage, we shouldn't be processing videos.
            // Also clean up any existing badges if we navigated away from home in an SPA way.
            const existingBadges = document.querySelectorAll('.yt-filter-badge');
            if (existingBadges.length > 0) {
                console.log(`[unholycannoly] Not on homepage. Removing ${existingBadges.length} residual badges.`);
                existingBadges.forEach(b => b.remove());
            }
            return;
        }
        // Expand selectors to be extremely aggressive
        const videoTiles = document.querySelectorAll([
            'yt-lockup-view-model',
            'ytd-rich-item-renderer',
            'ytd-video-renderer',
            'ytd-grid-video-renderer',
            'ytd-compact-video-renderer',
            'ytd-rich-grid-media',
            'ytd-item-section-renderer',
            'ytd-playlist-video-renderer',
            'ytd-playlist-renderer',
            'ytd-grid-playlist-renderer',
            '#content.ytd-rich-item-renderer',
            '[id^="video-title"]', // Anything that looks like a title
            'a[href*="/watch?v="]'  // Any link to a video
        ].join(','));

        if (videoTiles.length > 0) {
            this.scanCount++;
            if (this.scanCount % 20 === 0) {
                console.log(`[unholycannoly] scanForVideos found ${videoTiles.length} candidates.`);
            }
        }

        videoTiles.forEach((tile) => {
            // Find the closest parent that acts as a tile if we caught a raw link or title
            let effectiveTile = tile;
            if (tile.tagName === 'A' || tile.id.includes('video-title')) {
                effectiveTile = tile.closest('yt-lockup-view-model, ytd-rich-item-renderer, ytd-video-renderer, ytd-rich-grid-media, ytd-compact-video-renderer, ytd-playlist-renderer, ytd-grid-playlist-renderer') || tile;
            }

            // Only attach observer if it's not already being watched
            if (!effectiveTile.dataset.ytFilterObserved) {
                effectiveTile.dataset.ytFilterObserved = 'true';
                this.activeIntersectionObserver.observe(effectiveTile);
            }
        });
    }

    /**
     * Callback for IntersectionObserver when a tile enters the viewport.
     */
    async handleIntersections(entries) {
        // Parallel processing of all entries to prevent sequential bottlenecks
        await Promise.all(entries.map(entry => this._processEntry(entry)));
    }

    /**
     * Individual entry processing (internal).
     */
    async _processEntry(entry) {
        const tile = entry.target;

        if (entry.isIntersecting) {
            console.log('[unholycannoly] Intersection detected:', tile);

            // If already processed, skip
            if (tile.dataset.ytFilterProcessed) {
                this.activeIntersectionObserver.unobserve(tile);
                return;
            }

            // Ignore elements that are just "skeletons" (loading placeholders)
            if (tile.hasAttribute('is-skeleton') || tile.classList.contains('skeleton') || tile.querySelector('ytd-post-renderer')) {
                return;
            }

            // Try multiple common selectors for the title
            const titleSelectors = [
                'yt-formatted-string[id*="video-title"]',
                '#video-title',
                'h3',
                '.ytd-playlist-renderer #video-title'
            ];

            let titleElement = null;
            for (const selector of titleSelectors) {
                titleElement = tile.querySelector(selector);
                if (tile && tile.id && tile.id.includes('video-title')) titleElement = tile;

                if (titleElement && titleElement.textContent.trim().length > 0) {
                    break;
                }
            }

            if (titleElement) {
                const title = titleElement.textContent.trim();
                console.log('[unholycannoly] Attempting to process title:', title);

                if (title) {
                    let count = 0;
                    if (!this.observedTitles.has(title)) {
                        this.observedTitles.add(title);
                        count = await window.ytStorage.trackVideo(title);

                        if (window.ytLogger) {
                            await window.ytLogger.info(`Video title SEEN by user: "${title}"`, 'youtube_dom_observer.js', 165);
                        }
                    } else {
                        count = await window.ytStorage.getCount(title);
                    }

                    console.log(`[unholycannoly] Sighting count for "${title}": ${count}`);

                    // ALWAYS show/update visual badge if count is relevant
                    if (window.ytBadgeManager && count >= 1) {
                        await window.ytBadgeManager.updateBadge(tile, count);
                    }

                    if (count >= 5) {
                        if (window.ytActionHandler) {
                            const now = Date.now();
                            const lastAttempt = parseInt(tile.dataset.ytFilterHideAttempted || '0');

                            if (now - lastAttempt > 500) {
                                tile.dataset.ytFilterHideAttempted = now.toString();
                                console.log(`[unholycannoly] TRIGGER HIDE for "${title}"`);
                                const hidden = await window.ytActionHandler.hideVideo(tile, title);

                                if (hidden) {
                                    tile.dataset.ytFilterProcessed = 'true';
                                    this.activeIntersectionObserver.unobserve(tile);
                                    return;
                                } else {
                                    console.warn(`[unholycannoly] Hide attempt failed for "${title}". Keeping observed.`);
                                }
                            }
                        }
                    } else {
                        tile.dataset.ytFilterProcessed = 'true';
                        this.activeIntersectionObserver.unobserve(tile);
                    }
                }
            } else {
                console.warn('[unholycannoly] No title text found in visible tile.');
            }
        }
    }
}

// Initialize the observer
const ytObserver = new YouTubeObserver();
window.ytObserver = ytObserver;
