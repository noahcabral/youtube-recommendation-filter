# YouTube Recommendation Filter

A lightweight Chromium extension that tracks how often YouTube recommends the same videos on the homepage and hides them once they cross a repeat threshold.

This project is built as a plain Manifest V3 content-script extension. There is no bundler or build step right now. Load the folder directly as an unpacked extension.

## What It Does

- Watches YouTube's homepage feed for video and playlist tiles.
- Tracks repeated appearances by title using `chrome.storage.local`.
- Adds a small badge to each tile so you can see how many times it has resurfaced.
- Attempts to hide overly repeated recommendations through YouTube's own "Not interested" flow.
- Falls back to an in-page hide when YouTube's menu DOM changes and the action menu cannot be driven reliably.
- Adds a log download button on the homepage for troubleshooting.

## Current Behavior

The extension only operates on the YouTube homepage.

Badge levels:

- `1st sighting`: green badge with a checkmark
- `2nd sighting`: green badge with `1`
- `3rd sighting`: green badge with `2`
- `4th sighting`: red badge with `X`
- `5th+ sighting`: dark red badge with `!` and the extension attempts to hide the item

The current hide threshold is `5` sightings.

## Installation

### Chrome / Edge / Brave / other Chromium browsers

1. Clone or download this repository.
2. Open your browser's extensions page.
3. Enable `Developer mode`.
4. Click `Load unpacked`.
5. Select the repository folder you downloaded or cloned.

### Opera

1. Open the extensions page.
2. Enable developer mode.
3. Choose `Load unpacked`.
4. Select the repository folder.

## Usage

1. Open `https://www.youtube.com/`.
2. Scroll the homepage normally.
3. The extension will track repeated titles as they become visible.
4. When a recommendation reaches the threshold, the extension will try to remove it.
5. If you need diagnostics, click `Download YT Filter Logs` in the bottom-right corner of the homepage.

## Troubleshooting

If the extension appears active but repeated recommendations are not disappearing:

1. Reload the unpacked extension from the browser's extensions page.
2. Refresh the YouTube tab.
3. Reproduce the issue on the homepage.
4. Click `Download YT Filter Logs`.
5. Review the audit lines from `youtube_action_handler.js` to see whether YouTube changed its menu structure again.

Common causes:

- The extension was edited locally but not reloaded in the browser.
- You are not on the homepage.
- YouTube changed the markup for recommendation tiles or action menus.
- A tile has not yet reached the hide threshold.

## Community

Discord: [https://discord.gg/v7nG4SgNYr](https://discord.gg/v7nG4SgNYr)

## Project Layout

```text
manifest.json
icons/
scripts/
  logger.js
  storage_manager.js
  url_filter.js
  youtube_dom_observer.js
  badge_manager.js
  youtube_action_handler.js
  ui_controls.js
  main.js
```

## Development Notes

- State is stored in `chrome.storage.local`.
- Logging is also stored in `chrome.storage.local` and can be exported from the in-page button.
- The codebase is intentionally simple and script-first so DOM experiments are easy to make without a build system.
- YouTube changes its frontend frequently, so selector maintenance is expected.

## Status

This is an actively tuned DOM-automation extension. If YouTube updates its homepage layout, menu handling may need another selector pass.
