console.log('[unholycannoly] ui_controls.js: BOOT');
/**
 * YouTube Recommendation Filter - UI Controls
 * Company: unholycannoly
 * 
 * Logic Overview:
 * This script adds a small UI element to YouTube to allow downloading the current session's log.
 * This addresses the requirement for an "actual log text file".
 */

class UIControls {
    constructor() {
        this.btn = null;
        this.init();
    }

    async init() {
        // Wait for the body to be available
        if (document.body) {
            this.setupUI();
        } else {
            window.addEventListener('DOMContentLoaded', () => this.setupUI());
        }

        // Handle SPA navigation
        window.addEventListener('yt-navigate-finish', () => {
            console.log('[unholycannoly] SPA Navigation in UIControls. Checking visibility...');
            this.toggleVisibility();
        });
    }

    setupUI() {
        this.createDownloadButton();
        this.toggleVisibility();
    }

    toggleVisibility() {
        if (!this.btn) return;

        const isHome = window.ytURLFilter ? window.ytURLFilter.isHomepage() : true;
        this.btn.style.display = isHome ? 'block' : 'none';

        console.log(`[unholycannoly] UI Button visibility set to: ${isHome ? 'VISIBLE' : 'HIDDEN'}`);
    }

    createDownloadButton() {
        if (this.btn) return;

        const btn = document.createElement('button');
        this.btn = btn;
        btn.id = 'yt-filter-download-logs';
        btn.textContent = 'Download YT Filter Logs';
        btn.style.position = 'fixed';
        btn.style.bottom = '20px';
        btn.style.right = '20px';
        btn.style.zIndex = '9999';
        btn.style.padding = '10px';
        btn.style.backgroundColor = '#ff0000';
        btn.style.color = '#fff';
        btn.style.border = 'none';
        btn.style.borderRadius = '5px';
        btn.style.cursor = 'pointer';
        btn.style.fontSize = '12px';
        btn.style.fontFamily = 'Arial, sans-serif';
        btn.style.boxShadow = '0 2px 5px rgba(0,0,0,0.5)';

        btn.addEventListener('click', () => this.downloadLogs());
        document.body.appendChild(btn);
    }

    async downloadLogs() {
        // Safety check: Is the extension context still valid?
        if (typeof chrome === 'undefined' || !chrome.runtime || !chrome.runtime.id) {
            alert('Extension context invalidated. Please refresh the page to download logs.');
            return;
        }

        try {
            const data = await chrome.storage.local.get('yt_filter_logs');
            const logs = data.yt_filter_logs || [];
            const logText = logs.join('\n');

            const blob = new Blob([logText], { type: 'text/plain' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `yt_filter_log_${new Date().getTime()}.txt`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);

            if (window.ytLogger) {
                await window.ytLogger.info('Log file downloaded by user.', 'ui_controls.js', 61);
            }
        } catch (error) {
            // If the context was invalidated mid-execution
            const isInvalidated = error.message && error.message.includes('context invalidated');
            if (isInvalidated) {
                alert('Extension context invalidated. Please refresh the page.');
            } else if (window.ytLogger) {
                await window.ytLogger.error('Failed to download logs.', error, 'ui_controls.js', 64);
            }
        }
    }
}

// Initialize UI
new UIControls();
