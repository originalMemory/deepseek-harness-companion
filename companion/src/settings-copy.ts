/** Local settings copy uses the same English and Chinese locale choice as native menus. */
const en = {
  language: 'en', title: 'Settings', general: 'General', speech: 'Notifications & speech', wallpaper: 'Background', pet: 'Desktop pet',
  generalDescription: 'Connect to your own DeepSeek Harness server.', server: 'Server', change: 'Change server…',
  shortcuts: 'Keyboard shortcuts', openSettings: 'Open settings', toggleWindow: 'Show or hide Companion',
  version: 'Version', speechDescription: 'Read completed replies when the chat window is in the background.',
  readAloud: 'Read background replies aloud', readHint: 'Requires the server’s Read aloud plugin and DeepSeek credentials. Cloud synthesis is billed by submitted characters. Notifications arrive immediately; speech plays in order.',
  voice: 'Voice', serverVoice: 'Follow server preference', stella: 'Stella · Female', tide: 'Tide · Male', stop: 'Stop reading', stopped: 'Reading stopped; queued replies cleared.',
  wallpaperDescription: 'Choose local images for a background that follows this device.', folder: 'Image folder', choose: 'Choose folder…', emptyFolder: 'No folder selected',
  enabled: 'Enable background rotation', recursive: 'Include subfolders', order: 'Order', random: 'Random', sequence: 'Filename',
  interval: 'Change every', minutes: 'minutes', dim: 'Dim', whiten: 'White overlay', blur: 'Blur', transition: 'Crossfade',
  next: 'Next image', rescan: 'Rescan', save: 'Save changes', saved: 'Changes saved.', failed: 'Could not save changes. Check the selected folder, server connection and application data folder permissions, then retry.',
  petDescription: 'Use the server’s Companion avatar as a desktop pet.', showPet: 'Show desktop pet', scale: 'Character size',
  resetPosition: 'Reset position', resetSize: 'Reset size', petHint: 'Requires the server’s Companion plugin and a configured avatar. The chat window keeps the login session.',
  folderTitle: 'Choose image folder',
}
/** Complete strings for the standalone local page. */
export type SettingsCopy = typeof en
const zh: SettingsCopy = {
  language: 'zh-CN', title: '设置', general: '通用', speech: '通知与朗读', wallpaper: '背景', pet: '桌宠',
  generalDescription: '连接自己的 DeepSeek Harness 服务器。', server: '服务器', change: '更换服务器…',
  shortcuts: '键盘快捷键', openSettings: '打开设置', toggleWindow: '显示或隐藏 Companion',
  version: '版本', speechDescription: '聊天窗口在后台时，朗读已完成的回复。',
  readAloud: '自动朗读后台回复', readHint: '需要服务器启用“朗读”插件并配置 DeepSeek 凭据。云端合成按提交的字符计费。通知立即显示，语音按顺序播放。',
  voice: '音色', serverVoice: '跟随服务器设置', stella: 'Stella · 女声', tide: 'Tide · 男声', stop: '停止朗读', stopped: '朗读已停止，队列已清空。',
  wallpaperDescription: '选择本地图片，为这台设备设置背景轮播。', folder: '图片目录', choose: '选择目录…', emptyFolder: '尚未选择目录',
  enabled: '启用背景轮播', recursive: '包含子目录', order: '轮播顺序', random: '随机顺序', sequence: '文件名顺序',
  interval: '切换间隔', minutes: '分钟', dim: '暗化', whiten: '白化', blur: '模糊', transition: '淡入淡出',
  next: '下一张', rescan: '重新扫描', save: '保存更改', saved: '配置已保存。', failed: '未能保存，请检查所选目录、服务器连接和配置目录权限后重试。',
  petDescription: '将服务器上的伴侣形象显示为桌宠。', showPet: '显示桌宠', scale: '人物大小',
  resetPosition: '重置位置', resetSize: '重置大小', petHint: '需要服务器安装伴侣插件并配置形象。登录状态由聊天窗口保持。',
  folderTitle: '选择图片目录',
}
/** @param language - Shell locale. @returns Local settings labels. */
export function settingsCopy(language: string): SettingsCopy { return language.startsWith('zh') ? zh : en }
