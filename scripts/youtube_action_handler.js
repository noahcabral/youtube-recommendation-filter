console.log('[unholycannoly] youtube_action_handler.js: BOOT');
/**
 * YouTube Recommendation Filter - Action Handler
 * Company: unholycannoly
 *
 * Logic Overview:
 * This script handles the automated interaction with the YouTube UI to hide videos.
 * It simulates clicking the menu button (three dots) and then selecting the "Not interested" option.
 */

class YouTubeActionHandler {
    constructor() {
        this._queue = Promise.resolve(); // Sequential processing queue
        this.init();
    }

    async init() {
        if (window.ytLogger) {
            await window.ytLogger.info('Action Handler initialized.', 'youtube_action_handler.js', 18);
        }
    }

    /**
     * Orchestrates the process of hiding a video tile.
     * @param {HTMLElement} tile The DOM element representing the video tile.
     * @param {string} title The title of the video being hidden.
     */
    async hideVideo(tile, title) {
        // Queue system: wait for previous hide to finish, then immediately start this one
        const myTurn = this._queue;
        this._queue = this._queue.then(() => this._doHide(tile, title)).catch(() => { });
        await myTurn; // Wait for the previous one to finish
        return this._queue;
    }

    async _doHide(tile, title) {
        await this.sleep(200); // Small gap between videos to avoid menu overlap

        const logAudit = async (msg) => {
            console.log(`[unholycannoly][AUDIT] ${msg}`);
            if (window.ytLogger) await window.ytLogger.info(`[AUDIT] ${msg}`, 'youtube_action_handler.js', 36);
        };

        try {
            await logAudit(`Starting Deep Audit hide sequence for: "${title}"`);

            // Early exit: if the tile has already been dismissed (YouTube shows "Undo" UI)
            const dismissedCheck = tile.closest('ytd-rich-item-renderer');
            if (dismissedCheck && dismissedCheck.querySelector('notification-multi-action-renderer, notification-text-renderer')) {
                await logAudit('SKIP: Tile already dismissed (YouTube confirmation UI detected).');
                if (window.ytStorage) await window.ytStorage.removeVideo(title);
                return true;
            }

            // Step 1: Find the menu button. Newer lockup layouts move it around, so search a wider ancestor set.
            const searchRoots = this._collectSearchRoots(tile);
            const maxMenuAttempts = 5;
            let menuButton = null;

            await logAudit(`Searching ${searchRoots.length} root(s) for menu button...`);
            this._simulateHover(searchRoots);
            await logAudit(`Hover simulated on ${searchRoots.length} root(s). Waiting for render...`);
            await this.sleep(350);

            for (let i = 0; i < maxMenuAttempts; i++) {
                menuButton = this._findMenuButton(searchRoots);
                if (menuButton) break;

                this._simulateHover(searchRoots);
                await logAudit(`Menu button not found (attempt ${i + 1}/${maxMenuAttempts}), re-hovering and waiting 400ms...`);
                await this.sleep(400);
            }

            if (!menuButton) {
                const allRootChildren = searchRoots.flatMap(root => Array.from(root.querySelectorAll('*'))).slice(0, 50);
                const structure = allRootChildren
                    .map(node => `${node.tagName}${node.id ? '#' + node.id : ''}${node.className ? '.' + String(node.className).split(' ').join('.') : ''}`)
                    .join(' | ');
                await logAudit(`STRUCTURAL DIAGNOSTIC (First 50 nodes across ${searchRoots.length} roots): ${structure}`);
                throw new Error('Menu button not found in tile, parents, or shadows');
            }

            menuButton = this._normalizeClickable(menuButton);
            await logAudit(`Found menu button candidate: ${menuButton.tagName}`);

            // Step 2: Open the menu
            await logAudit('Dispatching events to menu button...');
            this._dispatchEvents(menuButton);
            await this.sleep(600);

            // Step 3: Deep Search for "Not interested"
            let targetItem = null;
            let scannedItems = [];

            for (let i = 0; i < 6; i++) {
                const roots = [
                    document,
                    ...Array.from(document.querySelectorAll('ytd-app, ytd-popup-container, #content, tp-yt-iron-dropdown, tp-yt-paper-dialog'))
                ];
                const itemSelector = 'ytd-menu-service-item-renderer, tp-yt-paper-item, ytd-menu-navigation-item-renderer, iron-item, yt-list-item-view-model, [role="menuitem"], .yt-dropdown-menu-item';
                const items = [];

                for (const root of roots) {
                    items.push(...this._queryAllIncludingShadow(root, itemSelector));
                }

                scannedItems = Array.from(new Set(items));

                if (i === 0) {
                    await logAudit(`Scanning ${scannedItems.length} potential menu items in DOM.`);
                }

                for (const item of scannedItems) {
                    const text = (item.textContent || '').trim().toLowerCase();
                    const aria = (item.getAttribute('aria-label') || '').toLowerCase();

                    if (text.includes('not interested') || text.includes('no me interesa') || text.includes('content_cut') || aria.includes('not interested')) {
                        await logAudit(`Match found via text/aria: "${text || aria}"`);
                        targetItem = item;
                        break;
                    }

                    // Look for the specific "circle with slash" icon path data if text fails
                    const iconPath = item.querySelector('path')?.getAttribute('d');
                    if (iconPath && (iconPath.includes('M12,2C6.48,2,2,6.48,2,12s4.48,10,10,10s10-4.48,10-10S17.52,2,12,2z') || item.innerHTML.includes('not_interested'))) {
                        await logAudit('Match found via Icon Path/Name');
                        targetItem = item;
                        break;
                    }
                }

                if (targetItem) break;
                await logAudit(`Target item not found (attempt ${i + 1}), retrying...`);
                await this.sleep(250);
            }

            if (!targetItem) {
                const itemPreview = scannedItems.slice(0, 10).map(item => (item.textContent || '').trim()).join(' | ');
                await logAudit(`FAILURE DIAGNOSTIC (First 10 items): ${itemPreview}`);
                throw new Error(`Could not find "Not interested" in ${scannedItems.length} items checked.`);
            }

            await logAudit('Clicking target item...');
            this._dispatchEvents(targetItem);

            await logAudit('SUCCESS: Hide command sent.');
            if (window.ytStorage) await window.ytStorage.removeVideo(title);

            return true;
        } catch (error) {
            await logAudit(`DEEP AUDIT FAILURE: ${error.message}`);
            return this._applyLocalHide(tile, title, logAudit);
        } finally {
            // Queue handles serialization - no lock to release
        }
    }

    _collectSearchRoots(tile) {
        const roots = [];
        const addRoot = (node) => {
            if (node && node.nodeType === Node.ELEMENT_NODE && !roots.includes(node)) {
                roots.push(node);
            }
        };

        addRoot(tile);

        [
            'yt-lockup-view-model',
            'ytd-rich-grid-media',
            'ytd-rich-item-renderer',
            'ytd-video-renderer',
            'ytd-compact-video-renderer',
            'ytd-grid-video-renderer',
            'ytd-playlist-renderer',
            'ytd-grid-playlist-renderer'
        ].forEach(selector => addRoot(tile.closest(selector)));

        let current = tile.parentElement;
        for (let i = 0; current && i < 6; i++) {
            addRoot(current);
            current = current.parentElement;
        }

        return roots;
    }

    _simulateHover(roots) {
        const hoverEvents = ['pointerenter', 'mouseenter', 'mouseover', 'pointermove', 'mousemove'];

        for (const root of roots) {
            for (const eventName of hoverEvents) {
                const EventCtor = eventName.startsWith('pointer') && typeof PointerEvent === 'function' ? PointerEvent : MouseEvent;
                const event = new EventCtor(eventName, { bubbles: true, cancelable: true, composed: true });
                root.dispatchEvent(event);
            }
        }
    }

    _findMenuButton(searchRoots) {
        const preciseSelectors = [
            'button[aria-label="Action menu"]',
            'button[aria-label*="menu" i]',
            '[aria-label*="menu" i][role="button"]',
            '[aria-haspopup="menu"] button',
            '[aria-haspopup="menu"]',
            '#menu button',
            '#menu yt-icon-button',
            'ytd-menu-renderer button',
            'ytd-menu-renderer yt-icon-button',
            'yt-icon-button#button button',
            'yt-icon-button.dropdown-trigger button',
            '.yt-lockup-metadata-view-model__menu-button button',
            '.shortsLockupViewModelHostOutsideMetadataMenu button'
        ];

        for (const root of searchRoots) {
            for (const selector of preciseSelectors) {
                const candidate = this._queryAllIncludingShadow(root, selector)
                    .find(element => this._scoreMenuCandidate(element) > 0);
                if (candidate) return candidate;
            }

            const genericCandidate = this._queryAllIncludingShadow(
                root,
                'button, [role="button"], yt-icon-button, tp-yt-paper-icon-button, button-view-model'
            )
                .map(candidate => ({ candidate, score: this._scoreMenuCandidate(candidate) }))
                .filter(result => result.score > 0)
                .sort((a, b) => b.score - a.score)[0];

            if (genericCandidate) {
                return genericCandidate.candidate;
            }
        }

        return null;
    }

    _scoreMenuCandidate(element) {
        if (!element || !this._looksVisible(element)) return 0;

        const aria = (element.getAttribute('aria-label') || '').toLowerCase();
        const title = (element.getAttribute('title') || '').toLowerCase();
        const role = (element.getAttribute('role') || '').toLowerCase();
        const hasPopup = (element.getAttribute('aria-haspopup') || '').toLowerCase();
        const id = (element.id || '').toLowerCase();
        const className = String(element.className || '').toLowerCase();
        const text = (element.textContent || '').trim().toLowerCase();
        const html = (element.innerHTML || '').toLowerCase();
        const signals = [aria, title, id, className, text];

        let score = 0;

        if (signals.some(signal => signal.includes('action menu'))) score += 10;
        if (signals.some(signal => signal.includes('menu'))) score += 7;
        if (signals.some(signal => signal.includes('overflow') || signal.includes('dropdown'))) score += 4;
        if (signals.some(signal => signal.includes('more'))) score += 2;
        if (hasPopup === 'menu') score += 6;
        if (role === 'button' || element.tagName === 'BUTTON') score += 2;
        if (/icon-button|button-view-model|paper-icon-button/i.test(element.tagName)) score += 2;
        if (html.includes('more_vert') || html.includes('overflow')) score += 3;

        return score;
    }

    _looksVisible(element) {
        if (!element || !element.isConnected) return false;

        const style = window.getComputedStyle(element);
        if (style.display === 'none' || style.visibility === 'hidden' || style.visibility === 'collapse' || style.opacity === '0') {
            return false;
        }

        const rect = element.getBoundingClientRect();
        return rect.width > 0 || rect.height > 0;
    }

    _normalizeClickable(element) {
        if (!element) return null;

        if (element.matches?.('button, [role="button"], tp-yt-paper-icon-button')) {
            return element;
        }

        if (element.shadowRoot) {
            const shadowButton = element.shadowRoot.querySelector('button, [role="button"], tp-yt-paper-icon-button');
            if (shadowButton) return shadowButton;
        }

        return element.querySelector?.('button, [role="button"], tp-yt-paper-icon-button') || element;
    }

    _queryAllIncludingShadow(root, selector) {
        if (!root) return [];

        const results = new Set();
        const queue = [root];

        while (queue.length > 0) {
            const node = queue.shift();
            if (!node) continue;

            if (node.querySelectorAll) {
                node.querySelectorAll(selector).forEach(match => results.add(match));
            }

            if (node.shadowRoot) {
                queue.push(node.shadowRoot);
            }

            if (node.children) {
                queue.push(...Array.from(node.children));
            } else if (node.documentElement) {
                queue.push(node.documentElement);
            }
        }

        return Array.from(results);
    }

    async _applyLocalHide(tile, title, logAudit) {
        const hideSelectors = [
            'ytd-rich-item-renderer',
            'ytd-rich-grid-media',
            'ytd-video-renderer',
            'ytd-compact-video-renderer',
            'ytd-grid-video-renderer',
            'ytd-playlist-renderer',
            'ytd-grid-playlist-renderer',
            'yt-lockup-view-model'
        ];
        const hideTarget = hideSelectors.map(selector => tile.closest(selector)).find(Boolean) || tile;

        if (!hideTarget) {
            await logAudit(`LOCAL HIDE FAILED - no hide target found for "${title}".`);
            return false;
        }

        hideTarget.dataset.ytFilterLocallyHidden = 'true';
        hideTarget.setAttribute('hidden', 'hidden');
        hideTarget.style.setProperty('display', 'none', 'important');
        hideTarget.style.setProperty('visibility', 'hidden', 'important');
        hideTarget.style.setProperty('opacity', '0', 'important');
        hideTarget.style.setProperty('pointer-events', 'none', 'important');
        hideTarget.style.setProperty('height', '0', 'important');
        hideTarget.style.setProperty('margin', '0', 'important');
        hideTarget.style.setProperty('padding', '0', 'important');

        await logAudit(`LOCAL HIDE FALLBACK APPLIED - "${title}" hidden in-page.`);
        return true;
    }

    /**
     * Dispatches multiple mouse events to simulate a user click accurately.
     * YouTube components often listen for mousedown/mouseup rather than just click.
     * @param {HTMLElement} element
     */
    _dispatchEvents(element) {
        if (!element) return;

        const target = this._normalizeClickable(element);
        if (typeof target.focus === 'function') {
            target.focus({ preventScroll: true });
        }

        ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click'].forEach(type => {
            const eventProps = { view: window, bubbles: true, cancelable: true, composed: true, buttons: 1 };
            const EventCtor = type.startsWith('pointer') && typeof PointerEvent === 'function' ? PointerEvent : MouseEvent;
            const event = new EventCtor(type, eventProps);
            target.dispatchEvent(event);
        });

        if (typeof target.click === 'function') {
            target.click();
        }
    }

    /**
     * Utility sleep function for async delays.
     * @param {number} ms
     */
    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

// Global instance for the observer to call
const ytActionHandler = new YouTubeActionHandler();
window.ytActionHandler = ytActionHandler;
