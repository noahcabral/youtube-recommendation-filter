console.log('[unholycannoly] badge_manager.js: BOOT');
/**
 * YouTube Recommendation Filter - Badge Manager
 * Company: unholycannoly
 * 
 * Logic Overview:
 * This script handles the visual appearance indicators on video thumbnails.
 * It creates a green circle badge at the top-left of the thumbnail.
 * Sighting levels:
 * 1: Green circle with white checkmark (✔️)
 * 2: Green circle with black "1"
 * 3: Green circle with black "2"
 * 4: Green circle with black "X"
 * 5: Hidden (handled by action_handler)
 */

class BadgeManager {
    constructor() {
        this.badgeClass = 'yt-filter-badge';
        console.log('[unholycannoly] BadgeManager instance created.');
    }

    /**
     * Updates or creates a sighting badge on a video tile.
     * @param {HTMLElement} tile The video tile element.
     * @param {number} count The current sighting count.
     */
    async updateBadge(tile, count) {
        if (count < 1) return;

        // Restriction: Only show badges on the homepage
        if (window.ytURLFilter && !window.ytURLFilter.isHomepage()) {
            return;
        }

        console.log(`[unholycannoly] Updating badge for count ${count} on tile:`, tile);

        // Check if badge already exists
        let badge = tile.querySelector(`.${this.badgeClass}`);

        if (!badge) {
            // RETRY LOGIC for finding container (YouTube can be slow to render children)
            let container = null;
            for (let i = 0; i < 5; i++) {
                container = this.findBadgeContainer(tile);
                if (container) break;
                console.log(`[unholycannoly] Container not found, retrying in 100ms (attempt ${i + 1}/5)`);
                await new Promise(r => setTimeout(r, 100));
            }

            badge = this.createBadge();
            if (container) {
                console.log('[unholycannoly] Appending badge to container:', container);
                if (getComputedStyle(container).position === 'static') {
                    container.style.position = 'relative';
                }
                container.appendChild(badge);
            } else {
                console.warn('[unholycannoly] No thumbnail container found even after retries, using tile.');
                if (getComputedStyle(tile).position === 'static') {
                    tile.style.position = 'relative';
                }
                tile.appendChild(badge);
            }
        }

        this.applyBadgeStyle(badge, count);

        if (window.ytLogger) {
            await window.ytLogger.info(`Badge updated to level ${count} for video tile.`, 'badge_manager.js', 106);
        }
    }

    createBadge() {
        const badge = document.createElement('div');
        badge.className = this.badgeClass;
        badge.id = `yt-filter-badge-${Math.random().toString(36).substr(2, 9)}`;
        badge.style.position = 'absolute';
        badge.style.top = '10px';
        badge.style.left = '10px';
        badge.style.width = '28px';
        badge.style.height = '28px';
        badge.style.borderRadius = '50%';
        badge.style.backgroundColor = '#2ba640'; // YT Green
        badge.style.border = '2px solid #ffffff'; // White border for pop
        badge.style.display = 'flex';
        badge.style.alignItems = 'center';
        badge.style.justifyContent = 'center';
        badge.style.zIndex = '10'; // High enough for thumbnail, low enough for header
        badge.style.boxShadow = '0 3px 6px rgba(0,0,0,0.6)';
        badge.style.fontWeight = '900';
        badge.style.fontSize = '16px';
        badge.style.pointerEvents = 'none';
        badge.style.transition = 'all 0.3s ease';
        return badge;
    }

    applyBadgeStyle(badge, count) {
        badge.textContent = '';
        badge.style.color = '#000000'; // Black text/number as requested

        switch (count) {
            case 1:
                badge.textContent = '✔️';
                badge.style.color = '#ffffff'; // White checkmark for clear visibility
                badge.style.fontSize = '14px';
                break;
            case 2:
                badge.textContent = '1';
                break;
            case 3:
                badge.textContent = '2';
                break;
            case 4:
                badge.textContent = 'X';
                badge.style.backgroundColor = '#d93025'; // Red for the 'X' final warning
                break;
            default:
                if (count >= 5) {
                    badge.textContent = '!';
                    badge.style.backgroundColor = '#8b0000'; // Dark Red for Alert/Removal pending
                    badge.style.color = '#ffffff';
                }
                break;
        }

        console.log(`[unholycannoly] Badge style applied for count ${count}`);
    }

    findBadgeContainer(tile) {
        // STRICT selectors to ensure we only target the thumbnail area
        const selectors = [
            'ytd-thumbnail a#thumbnail',
            '#thumbnail a',
            'ytd-playlist-thumbnail #thumbnail',
            'ytd-playlist-thumbnail',
            'ytd-thumbnail',
            '#thumbnail'
            // REMOVED: .ytd-rich-grid-media (too broad, covers title/chips)
        ];

        for (const selector of selectors) {
            const el = tile.querySelector(selector);
            if (el) return el;
        }
        return null;
    }
}

const badgeManager = new BadgeManager();
window.ytBadgeManager = badgeManager;
