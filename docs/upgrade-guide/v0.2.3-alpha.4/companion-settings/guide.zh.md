---
kind: upgrade-guide
description: "Companion 提高构建 Node 版本要求，并将本地背景和桌宠控制移到统一设置。"
---

# Companion 运行环境与本地设置

[English](guide.md) | 中文

## 变更

Companion 要求构建 Node 为 `^24.22.3 || >=26.13.1`，并使用 Electron 45.6.1。本地背景和桌宠控制移入多 Tab 设置窗口，替代独立背景弹窗和标题栏菜单中的逐项桌宠操作。`Cmd/Ctrl+,` 打开壳设置。已观察到的后台成功回复若带有回复 ID，在服务器朗读插件和 DeepSeek 凭据可用时默认自动朗读；云端合成按提交字符计费。

## 迁移

1. 使用受支持的构建 Node 版本；`companion/.node-version` 选择 26.14.0。运行 `pnpm --dir companion install`，然后重新构建 Companion。
2. 从标题栏右键菜单、应用菜单或托盘打开“设置…”，或按 `Cmd/Ctrl+,`。背景和桌宠偏好仍使用 `wallpaper.json` 和 `pet-settings.json`。统一窗口布局使用 `settings-window-state.json`，不导入原背景弹窗的位置尺寸。
3. 在“通知与朗读”中按需关闭自动朗读、选择服务器音色或本机音色并保存。“停止朗读”只取消壳的后台合成并清空队列。Web 手动朗读保持独立，同时使用会叠音并分别计费。参见 [Companion 指南](../../../../companion/README.zh.md#settings-and-read-aloud)。
4. 确认可以重新打开设置、既有背景与桌宠配置仍可用，且后台朗读不改变完整回复和普通通知。
