console.log('[unholycannoly] logger.js: BOOT');
/**
 * YouTube Recommendation Filter - Logger
 * Company: unholycannoly
 * 
 * Logic Overview:
 * This script provides a logging system that persists logs to chrome.storage.local.
 * On initialization, it wipes previous logs.
 * It provides methods to log information and errors, including line numbers for errors.
 */

class Logger {
    constructor() {
        this.logKey = 'yt_filter_logs';
        this.ready = this.init();
    }

    /**
     * Checks if the extension context is still valid.
     * When an extension is reloaded, the old content scripts lose their context.
     */
    isContextValid() {
        return typeof chrome !== 'undefined' && chrome.runtime && !!chrome.runtime.id;
    }

    async init() {
        if (!this.isContextValid()) {
            console.warn('[unholycannoly] Extension context invalidated.');
            return;
        }
        try {
            // Check if we already wiped in this session (using a window flag)
            if (!window.ytLoggerWiped) {
                await chrome.storage.local.set({ [this.logKey]: [] });
                window.ytLoggerWiped = true;
                console.log('[unholycannoly] Persistent logs wiped for new session.');
            }
        } catch (e) {
            console.error('[unholycannoly] Failed to initialize storage:', e);
        }
    }

    async info(message, file = 'unknown', line = 'unknown') {
        await this._write('INFO', message, file, line);
    }

    async error(message, errorObject = null, file = 'unknown', line = 'unknown') {
        let details = message;
        if (errorObject) {
            const errorMessage = errorObject.message || 'No error message';
            const stack = errorObject.stack || 'No stack trace';
            details += ` | Error: ${errorMessage}`;

            if (line === 'unknown') {
                const stackLines = stack.split('\n');
                if (stackLines.length > 1) {
                    details += ` | Stack: ${stackLines[1].trim()}`;
                }
            } else {
                details += ` | Line: ${line}`;
            }
        }
        await this._write('ERROR', details, file, line);
    }

    async _write(level, message, file, line) {
        // Ensure initialization (wipe) is complete before writing any new logs
        if (this.ready) await this.ready;

        const timestamp = new Date().toISOString();
        const logEntry = `[${timestamp}] [${level}] [${file}:${line}] ${message}`;

        console.log(logEntry);

        if (!this.isContextValid()) {
            // Cannot write to storage, but still log to console
            return;
        }

        try {
            const result = await chrome.storage.local.get(this.logKey);
            const logs = result[this.logKey] || [];
            logs.push(logEntry);
            await chrome.storage.local.set({ [this.logKey]: logs });
        } catch (e) {
            console.warn('[unholycannoly] Storage write failed (Context might be lost).');
        }
    }

    getLineNumber() {
        const err = new Error();
        const stack = err.stack.split('\n');
        return stack[2] ? stack[2].trim() : 'unknown';
    }
}

// Global instance for other scripts to use
const logger = new Logger();
window.ytLogger = logger;
