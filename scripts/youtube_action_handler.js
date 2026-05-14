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

        const auditTrail = [];
        const logAudit = async (msg) => {
            console.log(`[unholycannoly][AUDIT] ${msg}`);
            auditTrail.push(msg);
            if (window.ytLogger) await window.ytLogger.info(`[AUDIT] ${msg}`, 'youtube_action_handler.js', 36);
        };

        try {
            await logAudit(`Starting Deep Audit hide sequence for: "${title}"`);

            // Early exit: if the tile has already been dismissed (YouTube shows "Undo" UI)
            const dismissedCheck = tile.closest('ytd-rich-item-renderer');
            if (dismissedCheck && dismissedCheck.querySelector('notification-multi-action-renderer, notification-text-renderer')) {
                await logAudit(`SKIP: Tile already dismissed (YouTube confirmation UI detected).`);
                if (window.ytStorage) await window.ytStorage.removeVideo(title);
                return true;
            }

            // Step 1: Find the menu button
            // The menu button may live OUTSIDE the inner tile, on a parent like ytd-rich-item-renderer
            let menuButton = null;
            const menuSelectors = [
                'button[aria-label="Action menu"]',
                '#menu yt-icon-button button',
                'ytd-menu-renderer yt-icon-button button',
                'ytd-menu-renderer button',
                'yt-icon-button#button button',
                'yt-icon-button.dropdown-trigger button',
                '.yt-lockup-metadata-view-model__menu-button button',
                '.ytLockupMetadataViewModelMenuButton button',
                'button-view-model button',
                'button.ytSpecButtonShapeNextIconButton',
                'button.ytSpecButtonShapeNextHost.ytSpecButtonShapeNextIconButton',
                '.shortsLockupViewModelHostOutsideMetadataMenu button', // Shorts menu button
                'yt-icon-button'
            ];

            // Build a list of search roots: the tile itself, then walk up to parent containers
            const searchRoots = [tile];
            const parentSelectors = ['ytd-rich-item-renderer', 'ytd-video-renderer', 'ytd-compact-video-renderer', 'ytd-grid-video-renderer'];
            for (const ps of parentSelectors) {
                const parent = tile.closest(ps);
                if (parent && parent !== tile) {
                    searchRoots.push(parent);
                }
            }
            // Also try direct parentElement as last resort
            if (tile.parentElement && !searchRoots.includes(tile.parentElement)) {
                searchRoots.push(tile.parentElement);
            }

            await logAudit(`Searching ${searchRoots.length} root(s) for menu button...`);

            // Step 1a: Simulate hover on all roots to force YouTube to render the menu button
            // YouTube lazy-loads the three-dots button only on hover
            for (const root of searchRoots) {
                const hoverEvents = ['pointerenter', 'mouseenter', 'mouseover', 'pointermove', 'mousemove'];
                for (const evtName of hoverEvents) {
                    const evt = new PointerEvent(evtName, { bubbles: true, cancelable: true, composed: true });
                    root.dispatchEvent(evt);
                }
            }
            await logAudit(`Hover simulated on ${searchRoots.length} root(s). Waiting for render...`);
            await this.sleep(250);

            for (let i = 0; i < 5; i++) {
                for (const root of searchRoots) {
                    for (const selector of menuSelectors) {
                        menuButton = root.querySelector(selector);
                        if (menuButton) {
                            await logAudit(`Found menu button via selector: ${selector} (on ${root.tagName})`);
                            break;
                        }
                    }
                    if (menuButton) break;

                    // Try finding any button with 'menu' in aria-label
                    const allButtons = Array.from(root.querySelectorAll('button, yt-icon-button, button-view-model, .ytLockupMetadataViewModelMenuButton'));
                    menuButton = allButtons.find(b => {
                        const aria = (b.getAttribute('aria-label') || '').toLowerCase();
                        const cls = String(b.className || '').toLowerCase();
                        return aria.includes('action menu')
                            || aria.includes('menu')
                            || cls.includes('ytspecbuttonshapenexticonbutton')
                            || cls.includes('ytlockupmetadataviewmodelmenubutton');
                    });
                    if (menuButton) {
                        await logAudit(`Found menu button via Aria-label scan (on ${root.tagName}).`);
                        break;
                    }
                }

                if (menuButton) break;

                // Re-hover on each retry to keep the button rendered
                for (const root of searchRoots) {
                    root.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, cancelable: true, composed: true }));
                    root.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, cancelable: true }));
                }
                await logAudit(`Menu button not found (attempt ${i + 1}/5), re-hovering and waiting 400ms...`);
                await this.sleep(400);
            }

            if (!menuButton) {
                // Shadow DOM fallback on all roots
                for (const root of searchRoots) {
                    menuButton = this._findInShadows(root, 'button[aria-label*="menu" i]') || this._findInShadows(root, 'yt-icon-button');
                    if (menuButton) {
                        await logAudit(`Found menu button in Shadow DOM of ${root.tagName}.`);
                        break;
                    }
                }
            }

            if (!menuButton) {
                // EXTREME DIAGNOSTIC
                const allRootChildren = searchRoots.flatMap(r => Array.from(r.querySelectorAll('*'))).slice(0, 50);
                const structure = allRootChildren.map(c => `${c.tagName}${c.id ? '#' + c.id : ''}${c.className ? '.' + String(c.className).split(' ').join('.') : ''}`).join(' | ');
                await logAudit(`STRUCTURAL DIAGNOSTIC (First 50 nodes across ${searchRoots.length} roots): ${structure}`);
                throw new Error('Menu button not found in tile, parents, or shadows');
            }

            // Normalize host/container elements to a directly clickable button when possible.
            if (menuButton.tagName === 'BUTTON-VIEW-MODEL' || menuButton.classList?.contains('ytLockupMetadataViewModelMenuButton')) {
                const nestedButton = menuButton.querySelector('button') || menuButton.shadowRoot?.querySelector('button');
                if (nestedButton) {
                    menuButton = nestedButton;
                    await logAudit('Normalized menu button host/container to nested button element.');
                }
            }

            // Step 2: Open the menu
            await logAudit(`Dispatching events to menu button...`);
            this._dispatchEvents(menuButton);
            await this.sleep(600);

            // Step 3: Deep Search for "Not interested"
            let targetItem = null;
            let lastScannedItems = [];
            for (let i = 0; i < 6; i++) {
                // Search for the menu items in the entire document and shadows
                const roots = [document, ...Array.from(document.querySelectorAll('ytd-app, ytd-popup-container, #content, tp-yt-iron-dropdown'))];
                const items = [];

                for (const root of roots) {
                    const selector = 'ytd-menu-service-item-renderer, tp-yt-paper-item, ytd-menu-navigation-item-renderer, iron-item, [role="menuitem"], .yt-dropdown-menu-item';
                    const found = root.shadowRoot
                        ? root.shadowRoot.querySelectorAll(selector)
                        : root.querySelectorAll(selector);
                    items.push(...found);
                }
                lastScannedItems = Array.from(items);

                if (i === 0) await logAudit(`Scanning ${items.length} potential menu items in DOM.`);

                for (const item of items) {
                    const text = item.textContent.trim().toLowerCase();
                    const aria = (item.getAttribute('aria-label') || '').toLowerCase();

                    if (text.includes('not interested') || text.includes('no me interesa') || text.includes('content_cut') || aria.includes('not interested')) {
                        await logAudit(`Match found via text/aria: "${text || aria}"`);
                        targetItem = item;
                        break;
                    }

                    // Look for the specific "circle with slash" icon path data if text fails
                    const iconPath = item.querySelector('path')?.getAttribute('d');
                    if (iconPath && (iconPath.includes('M12,2C6.48,2,2,6.48,2,12s4.48,10,10,10s10-4.48,10-10S17.52,2,12,2z') || item.innerHTML.includes('not_interested'))) {
                        await logAudit(`Match found via Icon Path/Name`);
                        targetItem = item;
                        break;
                    }
                }

                if (targetItem) break;
                await logAudit(`Target item not found (attempt ${i + 1}), retrying...`);
                await this.sleep(250);
            }

            if (!targetItem) {
                // Log all items if we fail completely
                const safeItems = Array.isArray(lastScannedItems)
                    ? lastScannedItems
                    : Array.from(lastScannedItems || []);
                const itemPreview = safeItems
                    .slice(0, 10)
                    .map(it => it.textContent.trim())
                    .join(' | ');
                await logAudit(`FAILURE DIAGNOSTIC (First 10 items): ${itemPreview}`);
                throw new Error(`Could not find "Not interested" in ${safeItems.length} items checked.`);
            }

            await logAudit(`Clicking target item...`);
            this._dispatchEvents(targetItem);

            await logAudit(`SUCCESS: Hide command sent.`);
            if (window.ytStorage) await window.ytStorage.removeVideo(title);

            return true;
        } catch (error) {
            await logAudit(`DEEP AUDIT FAILURE: ${error.message}`);

            // Local Hide Fallback DISABLED — video stays visible so user can verify automation
            await logAudit(`LOCAL HIDE DISABLED — "${title}" remains visible.`);

            return false;
        } finally {
            // Queue handles serialization - no lock to release
        }
    }

    _findInShadows(root, selector) {
        const queue = [root];
        while (queue.length > 0) {
            const el = queue.shift();
            if (el.matches?.(selector)) return el;
            if (el.shadowRoot) {
                const found = el.shadowRoot.querySelector(selector);
                if (found) return found;
                queue.push(...Array.from(el.shadowRoot.children));
            }
            queue.push(...Array.from(el.children));
        }
        return null;
    }

    /**
     * Dispatches multiple mouse events to simulate a user click accurately.
     * YouTube components often listen for mousedown/mouseup rather than just click.
     * @param {HTMLElement} element 
     */
    _dispatchEvents(element) {
        if (!element) return;
        ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click'].forEach(type => {
            const eventProps = { view: window, bubbles: true, cancelable: true, buttons: 1 };
            const event = type.startsWith('pointer') ? new PointerEvent(type, eventProps) : new MouseEvent(type, eventProps);
            element.dispatchEvent(event);
        });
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
