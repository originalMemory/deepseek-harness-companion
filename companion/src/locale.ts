/** Remote-client copy follows the OS language, with English as fallback. */
const en = {
  settings: 'Settings…',
  shellSettingsReadFailed: 'Companion could not read shell-settings.json. Check the application data file before reopening Companion.',
  speechFailed: 'Reply read-aloud failed. Check the server read-aloud plugin, DeepSeek sign-in, and balance. The reply notification is unchanged.',
  shortcutUnavailable: 'Ctrl+Shift+E is unavailable. Check whether another app is using it; you can still open Companion from the tray.',
  undo: 'Undo', redo: 'Redo', cut: 'Cut', copy: 'Copy', paste: 'Paste', delete: 'Delete', selectAll: 'Select All',
  openApplication: 'Open DeepSeek Harness Companion',
  activityUnknown: 'Waiting for session status',
  activityRunning: 'Replying ({count})',
  activityIdle: 'Idle',
  trayUnavailable: 'The tray is unavailable. The window will stay accessible; closing it will exit Companion.',
  notificationUnavailable: 'The system notification could not be shown. Check system notification settings.',
  observerUnavailable: 'Completion observation is unavailable. Reopen the remote window; browsing can continue.',
  observerPaused: 'Completion observation is paused while Developer Tools is open. Close the tools and reload the remote page to resume.',
  observerReloadRequired: 'Reload the remote page to restore completion observation after closing Developer Tools.',
  replyCompleted: 'AI response completed',
  replyFailed: 'The AI turn failed. Open Companion to review the error.',
  turnEnded: 'This session turn ended. Open Companion to view the result.',
  language: 'en',
  title: 'Connect to DeepSeek Harness Companion',
  address: 'Server address or sign-in link',
  hint: 'Tasks run on your server. On first use, paste the full ?token=… URL from its logs. Companion keeps its own login cookie, separate from your browser. Pairing links also work.',
  connect: 'Connect',
  invalid: 'Enter an HTTP or HTTPS address without a username or password.',
  failed: 'The remote page could not be opened. Check the server address and network, then retry.',
  signIn: 'Enter sign-in link…',
  authenticationFailed: 'Sign-in is required (401). Copy the current token URL from the server logs and paste it into Companion. Your browser login is separate.',
  trustFailed: 'Access was refused (403). Check DSH_TRUSTED_HOSTS, proxy access rules, and whether Lucky preserves the browser Host and Origin. A new token alone will not fix a rejected address.',
  retry: 'Retry',
  change: 'Change server…',
  quit: 'Quit',
  windowStateReadFailed: 'The saved window layout could not be read. The default layout will be used. Check window-state.json in the application data folder.',
  windowStateWriteFailed: 'The window layout could not be saved and may not be restored next time. Check access to the application data folder.',
  settingsFailed: 'The server address could not be read or saved. You may need to enter it again next time.',
  petUnavailable: 'The desktop pet is unavailable. The chat avatar has been restored. Check server login, the Companion plugin and avatar settings, then turn the desktop pet off and on to retry. Desktop mode keeps unread replies without system notifications.',
  petSettingsReadFailed: 'Desktop pet settings could not be read. The pet is off; check pet-settings.json in the application data folder, then enable it again.',
  petSettingsWriteFailed: 'Desktop pet settings could not be saved. The previous choice remains active. Check access to the application data folder and retry.',
  petLayoutReadFailed: 'The saved desktop pet layout could not be read. The default layout will be used. Check pet-window-state.json in the application data folder.',
  petNotificationSkipped: 'Desktop pet unavailable or hidden; the reply remains unread. Open Companion from the tray to read it.',
}

/** Complete copy passed to the credential-free address form and native dialogs. */
export type CompanionMessages = typeof en

const zh: CompanionMessages = {
  settings: '设置…',
  shellSettingsReadFailed: '无法读取 shell-settings.json，请检查应用配置文件后重新打开 Companion。',
  speechFailed: '回复朗读失败，请检查服务器朗读插件、DeepSeek 登录和余额；回复通知不受影响。',
  shortcutUnavailable: '无法注册 Ctrl+Shift+E，请检查是否被其他应用占用；仍可通过托盘打开 Companion。',
  undo: '撤销', redo: '重做', cut: '剪切', copy: '复制', paste: '粘贴', delete: '删除', selectAll: '全选',
  openApplication: '打开 DeepSeek Harness Companion',
  activityUnknown: '等待会话状态',
  activityRunning: '正在回复（{count}）',
  activityIdle: '空闲',
  trayUnavailable: '托盘不可用，窗口仍可访问；关闭窗口将退出 Companion。',
  notificationUnavailable: '无法显示系统通知，请检查系统通知设置。',
  observerUnavailable: '无法监听回复结束事件，请重新打开远程窗口；浏览功能仍可使用。',
  observerPaused: '开发者工具打开期间暂停监听回复结束事件，请关闭开发者工具后刷新远程页面以恢复。',
  observerReloadRequired: '开发者工具已关闭，请刷新远程页面以恢复回复通知。',
  replyCompleted: 'AI 回复已完成',
  replyFailed: '本轮 AI 运行失败，请打开 Companion 查看错误。',
  turnEnded: '本轮会话运行已结束，请打开 Companion 查看结果。',
  language: 'zh-CN',
  title: '连接 DeepSeek Harness Companion',
  address: '服务器地址或登录链接',
  hint: '任务在服务器上运行。首次使用请粘贴服务器日志中含 ?token=… 的完整链接；Companion 独立保存登录 Cookie，与浏览器不共用。原有配对链接仍可使用。',
  connect: '连接',
  invalid: '请输入 HTTP 或 HTTPS 地址，地址中不能包含用户名或密码。',
  failed: '无法打开远程页面，请检查服务器地址和网络后重试。',
  signIn: '输入登录链接…',
  authenticationFailed: '需要登录（401）。请从服务器日志复制当前 token 完整链接，重新粘贴到 Companion。浏览器中的登录不会同步到这里。',
  trustFailed: '访问被拒绝（403）。请检查 DSH_TRUSTED_HOSTS、代理访问规则，以及 Lucky 是否保留浏览器的 Host 和 Origin。仅更换 token 无法解决地址未获信任的问题。',
  retry: '重试',
  change: '更换服务器…',
  quit: '退出',
  windowStateReadFailed: '无法读取窗口位置和尺寸，将使用默认布局。请检查应用配置目录中的 window-state.json。',
  windowStateWriteFailed: '无法保存窗口位置和尺寸，下次启动可能无法恢复。请检查应用配置目录的权限。',
  settingsFailed: '无法读取或保存服务器地址，下次启动时可能需要重新输入。',
  petUnavailable: '桌宠不可用，已恢复聊天页形象。请检查服务器登录、伴侣插件和形象设置，再关闭并开启桌宠重试。桌宠模式保留未读回复，不发送系统通知。',
  petSettingsReadFailed: '无法读取桌宠设置，桌宠已关闭。请检查应用配置目录中的 pet-settings.json，再重新开启。',
  petSettingsWriteFailed: '无法保存桌宠设置，保留之前的选择。请检查应用配置目录权限后重试。',
  petLayoutReadFailed: '无法读取桌宠布局，将使用默认位置。请检查应用配置目录中的 pet-window-state.json。',
  petNotificationSkipped: '桌宠不可用或已隐藏，回复仍保留未读。请从托盘打开 Companion 阅读。',
}

/**
 * Resolve the Companion's shipped English and Chinese copy.
 * @param language - Electron OS locale.
 * @returns Chinese copy for zh locales, English otherwise.
 */
export function companionMessages(language: string): CompanionMessages {
  return language.toLowerCase().split('-')[0] === 'zh' ? zh : en
}
