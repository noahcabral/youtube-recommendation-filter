console.log('[unholycannoly] storage_manager.js: BOOT');
/**
 * YouTube Recommendation Filter - Storage Manager
 * Company: unholycannoly
 * 
 * Logic Overview:
 * This script manages the persistent storage of video appearance counts.
 * It uses chrome.storage.local to store a map of video titles to their counts.
 */

class StorageManager {
    constructor() {
        this.storageKey = 'yt_video_counts';
        this.writeQueue = Promise.resolve(); // Sequential write queue
    }

    /**
     * Increments the appearance count for a video title.
     * Logic: Uses a promise chain to ensure atomic read-then-write.
     * @param {string} title 
     * @returns {Promise<number>} New count
     */
    async trackVideo(title) {
        return new Promise((resolve, reject) => {
            this.writeQueue = this.writeQueue.then(async () => {
                try {
                    const data = await chrome.storage.local.get(this.storageKey);
                    const counts = data[this.storageKey] || {};

                    counts[title] = (counts[title] || 0) + 1;
                    const newCount = counts[title];

                    await chrome.storage.local.set({ [this.storageKey]: counts });

                    // Log after write to confirm persistence
                    await window.ytLogger.info(`Video "${title}" appearance count updated: ${newCount}`, 'storage_manager.js', 29);

                    if (newCount === 2) {
                        await window.ytLogger.info(`Video appeared for the 2nd time: "${title}"`, 'storage_manager.js', 32);
                    } else if (newCount >= 3 && newCount < 5) {
                        await window.ytLogger.info(`Video appeared again (${newCount} total): "${title}". Tracking toward hide threshold.`, 'storage_manager.js', 34);
                    } else if (newCount >= 5) {
                        await window.ytLogger.info(`Video reached hide threshold (${newCount} total): "${title}". Triggering hide logic.`, 'storage_manager.js', 36);
                    }

                    resolve(newCount);
                } catch (error) {
                    if (window.ytLogger) {
                        await window.ytLogger.error(`Error tracking video: ${title}`, error, 'storage_manager.js', 37);
                    }
                    resolve(0);
                }
            });
        });
    }

    /**
     * Removes a video from the tracking list once it has been hidden.
     * @param {string} title 
     */
    async removeVideo(title) {
        return new Promise((resolve) => {
            this.writeQueue = this.writeQueue.then(async () => {
                try {
                    const data = await chrome.storage.local.get(this.storageKey);
                    const counts = data[this.storageKey] || {};

                    if (counts[title]) {
                        delete counts[title];
                        await chrome.storage.local.set({ [this.storageKey]: counts });
                        if (window.ytLogger) {
                            await window.ytLogger.info(`Removed video from tracking: "${title}"`, 'storage_manager.js', 56);
                        }
                    }
                    resolve();
                } catch (error) {
                    if (window.ytLogger) {
                        await window.ytLogger.error(`Error removing video: ${title}`, error, 'storage_manager.js', 60);
                    }
                    resolve();
                }
            });
        });
    }

    /**
     * Gets the current appearance count for a video title (read-only, no queue needed).
     * @param {string} title 
     * @returns {Promise<number>}
     */
    async getCount(title) {
        const data = await chrome.storage.local.get(this.storageKey);
        const counts = data[this.storageKey] || {};
        return counts[title] || 0;
    }
}

const storageManager = new StorageManager();
window.ytStorage = storageManager;
