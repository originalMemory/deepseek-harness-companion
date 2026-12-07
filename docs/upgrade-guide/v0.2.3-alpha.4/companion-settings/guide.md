---
kind: upgrade-guide
description: "Companion requires a newer build Node version and moves local background and pet controls into unified settings."
---

# Companion runtime and local settings

English | [中文](guide.zh.md)

## Change

Companion requires build Node `^24.22.3 || >=26.13.1` and uses Electron 45.6.1. Local background and pet controls are in one tabbed Settings window, replacing the separate wallpaper dialog and individual caption-menu pet actions. `Cmd/Ctrl+,` opens shell settings. Successful observed background replies with a captured message ID are read aloud by default when the server's Read aloud plugin and DeepSeek credentials are available; cloud synthesis is billed by submitted characters.

## Migration

1. Use a supported build Node version; `companion/.node-version` selects 26.14.0. Run `pnpm --dir companion install` and rebuild Companion.
2. Open **Settings…** from the caption context menu, application menu or tray, or press `Cmd/Ctrl+,`. Background and pet preferences still use `wallpaper.json` and `pet-settings.json`. Unified window bounds use `settings-window-state.json`; the previous wallpaper dialog bounds are not imported.
3. In **Notifications & speech**, disable automatic reading if unwanted, choose the server voice or a local voice, and save. **Stop reading** cancels only shell background synthesis and clears queued replies. Web manual reading remains independent; simultaneous use overlaps audio and is billed separately. See the [Companion guide](../../../../companion/README.md#settings-and-read-aloud).
4. Confirm that settings reopen, existing background and pet choices remain available, and background reading leaves the full reply and ordinary notification intact.
