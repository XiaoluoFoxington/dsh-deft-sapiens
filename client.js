window.__ModuleLoader__.load({
  id: 'dsh-plugin-deft-sapiens',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useMemo, useRef, useState } = React

    const NS = 'nengong'
    const STATE_URL = '/api/nengong/state'
    const EVENTS_URL = '/api/nengong/events'
    const SUBMIT_URL = '/api/nengong/submit'

    const zh = {
      title: '能工智人',
      leadFull: '复制提示包，粘贴到你信任的网页 AI 对话；再把它的回复粘贴回来。',
      leadIncremental: '在同一个网页对话里继续：只复制新增内容。若换了新对话，请先复制完整包。',
      trustNote: '提示包含系统提示、对话与工具结果；合法手令会让 DSH 真正执行工具。',
      modeFull: '首轮 · 完整包',
      modeIncremental: '续轮 · 增量包',
      stats: '{chars} 字符 · {tools} 个工具',
      copyPrompt: '复制提示包',
      copyIncremental: '复制增量包',
      copyFull: '复制完整包',
      copiedDefault: '已复制，去粘贴',
      copiedFull: '完整包已复制',
      copyFullTitle: '换到新的网页对话时复制这个',
      showPreview: '查看提示内容',
      hidePreview: '收起提示内容',
      previewLabel: '要复制给网页 AI 的提示内容',
      previewIncremental: '增量包',
      previewFull: '完整包',
      copyHintFull: '提示包包含系统提示、工具清单和当前对话。粘贴给网页 AI 后，再把回复贴到下面。',
      copyHintIncremental: '保持同一个网页对话，只粘贴新增内容。若换到新对话，请点「复制完整包」。',
      copiedHintDefault: '已复制。现在到网页 AI 的对话里粘贴并发送，再把它的回复贴到下面。',
      copiedHintIncremental: '已复制增量内容。继续在同一个网页 AI 对话里粘贴并发送，再把回复贴到下面。',
      copiedHintFull: '完整包已复制。把它作为新网页对话的第一条消息发送，再把回复贴到下面。',
      copyFailed: '自动复制失败。请展开提示内容，点一下文本框全选，再按 Ctrl+C。',
      replyLabel: '粘贴网页 AI 的回复',
      replyPlaceholder: '把网页 AI 的完整回复粘贴到这里；工具调用请保留 @@call … @@end 原文。',
      paste: '粘贴',
      pasteTitle: '从剪贴板粘贴到回复框；浏览器不允许读取剪贴板时请按 Ctrl+V',
      pasteDone: '已从剪贴板粘贴',
      pasteEmpty: '剪贴板是空的',
      pasteUnavailable: '浏览器不允许读取剪贴板；请点一下回复框后按 Ctrl+V。',
      clear: '清空',
      clearTitle: '清空回复框和已保存的草稿',
      undoClear: '撤销清空',
      replyHintCalls: '检测到 {count} 个手令：{names}。提交后会执行。',
      replyHintNone: '没有检测到手令，提交后会作为最终回答。',
      replyHintFenced: '手令写在 Markdown 代码围栏里，DSH 不会执行；请去掉围栏。',
      replyHintNative: '检测到 DSML 或 XML 原生工具标记；直接提交会被拒绝，可用「按普通文本发送」。',
      replyHintTooLong: '内容较长，已跳过本地预检。',
      submit: '交给 DSH',
      submitting: '正在交给 DSH…',
      keyHint: 'Ctrl / ⌘ + Enter 提交',
      announceFull: '新的完整提示包已就绪（{chars} 字符），复制按钮已聚焦。',
      announceIncremental: '新的增量提示包已就绪（{chars} 字符），复制按钮已聚焦。',
      emptyReply: '请先粘贴网页 AI 的回复。',
      submitFailed: '提交失败，请稍后重试；粘贴的内容还在。',
      networkError: '连接 DSH 失败，请检查网络后重试；粘贴的内容还在。',
      errorTitle: '回复没有被执行',
      errorAttempt: '（第 {count} 次尝试）',
      errorFix: '让网页 AI 修正后重新回答，或直接改好下面的回复再提交。',
      errSummaryFormat: '手令格式不完整或有误（标记、缩进或字段写法不符合手令格式）。',
      errSummaryArgs: '手令里的字段或值不符合该工具的参数要求。',
      errSummaryUnknownTool: '手令调用了当前会话里不可用的工具。',
      errSummaryEmpty: '网页 AI 的回复是空的。',
      errSummaryNativeMarkup: '回复用了 DeepSeek DSML、XML 或其它原生工具标记，而不是 @@call 手令。',
      errSummaryGeneric: '粘贴的回复没有被接受。',
      errorDetailLabel: '错误详情：',
      copyError: '复制错误给网页 AI',
      copyErrorDone: '错误说明已复制',
      copyErrorFailed: '复制失败，请手动选中错误文字',
      errorCopyHint: '已复制。把它粘贴给网页 AI，让它修正后重答。',
      plainSend: '按普通文本发送',
      plainSendTitle: '不执行任何手令，把原文作为助手消息直接发送',
      plainSendHint: '「按普通文本发送」不会执行任何工具，只把原文作为助手消息显示。',
      openPanel: '打开能工智人面板',
      guideDescription: '复制提示包到网页 AI，再把回复粘回来驱动工具。',
      emptyTitle: '等待提示包',
      emptyLead: '在当前对话的输入框里发送一条消息，完整提示包就会出现在这里。',
      emptySteps: '复制提示包给网页 AI，再把它的回复粘贴回来，DSH 会执行其中的手令。',
      settingsTitle: '自动化',
      settingAutoCopy: '自动复制提示词',
      settingAutoCopyDesc: '新提示包出现时，自动复制到剪贴板。',
      settingAutoExpand: '自动展开侧边栏',
      settingAutoExpandDesc: '侧边栏隐藏时，新提示包会自动展开面板。',
    }

    const en = {
      title: '能工智人',
      leadFull: 'Copy the prompt package into a web AI chat you trust, then paste its reply below.',
      leadIncremental: 'Continue in the SAME web chat: copy only the new content. If you switched chats, copy the full package first.',
      trustNote: 'Packages include system instructions, conversation, and tool results. Valid hand cards execute real DSH tools under your existing permissions.',
      modeFull: 'First round · full',
      modeIncremental: 'Next round · incremental',
      stats: '{chars} chars · {tools} tools',
      copyPrompt: 'Copy prompt package',
      copyIncremental: 'Copy incremental package',
      copyFull: 'Copy full package',
      copiedDefault: 'Copied — go paste',
      copiedFull: 'Full package copied',
      copyFullTitle: 'Use this when you switch to a new web chat',
      showPreview: 'View prompt',
      hidePreview: 'Hide prompt',
      previewLabel: 'Prompt to send to the web AI',
      previewIncremental: 'Incremental',
      previewFull: 'Full',
      copyHintFull: 'The package contains the system prompt, tool list, and conversation. Paste it into the web AI, then paste its reply below.',
      copyHintIncremental: 'Keep the same web chat and paste only the new content. If you change chats, use Copy full package.',
      copiedHintDefault: 'Copied. Paste and send it in your web AI chat, then paste the reply below.',
      copiedHintIncremental: 'Copied incremental content. Paste and send it in the same web AI chat, then paste the reply below.',
      copiedHintFull: 'Full package copied. Send it as the first message in a new web chat, then paste the reply below.',
      copyFailed: 'Automatic copy failed. Open the prompt, click the text box to select everything, then press Ctrl+C.',
      replyLabel: 'Paste the web AI reply',
      replyPlaceholder: 'Paste the complete web AI reply here. If it calls tools, keep the @@call … @@end blocks intact.',
      paste: 'Paste',
      pasteTitle: 'Paste from the clipboard into the reply box; if the browser blocks clipboard reads, press Ctrl+V.',
      pasteDone: 'Pasted from the clipboard',
      pasteEmpty: 'The clipboard is empty',
      pasteUnavailable: 'The browser blocked clipboard access. Click the reply box and press Ctrl+V.',
      clear: 'Clear',
      clearTitle: 'Clear the reply box and its saved draft',
      undoClear: 'Undo clear',
      replyHintCalls: 'Found {count} hand card(s): {names}. Submitting will execute them.',
      replyHintNone: 'No hand card found; submitting will send this as the final answer.',
      replyHintFenced: 'A hand card is inside a Markdown code fence, so DSH will not execute it. Remove the fence.',
      replyHintNative: 'DSML or XML native tool markup found; a normal submit will be rejected. Use “Send as plain text”.',
      replyHintTooLong: 'The reply is long, so local pre-checks were skipped.',
      submit: 'Send to DSH',
      submitting: 'Sending to DSH…',
      keyHint: 'Ctrl / ⌘ + Enter to send',
      announceFull: 'New full prompt package ready ({chars} characters). The copy button is focused.',
      announceIncremental: 'New incremental prompt package ready ({chars} characters). The copy button is focused.',
      emptyReply: 'Paste the web AI reply first.',
      submitFailed: 'Submission failed. Try again; your pasted text is still here.',
      networkError: 'Could not reach DSH. Check the connection and try again; your pasted text is still here.',
      errorTitle: 'The reply was not executed',
      errorAttempt: ' (attempt {count})',
      errorFix: 'Ask the web AI to revise, or fix the reply below and submit again.',
      errSummaryFormat: 'A hand card was malformed: a marker, indentation, or field line broke the hand-card format.',
      errSummaryArgs: "A hand card's fields or values did not match that tool's schema.",
      errSummaryUnknownTool: 'A hand card named a tool that is not available in this conversation.',
      errSummaryEmpty: 'The web AI reply was empty.',
      errSummaryNativeMarkup: 'The reply used DeepSeek DSML, XML, or another native tool-call markup instead of an @@call hand card.',
      errSummaryGeneric: 'The pasted reply was not accepted.',
      errorDetailLabel: 'Details from DSH (Chinese):',
      copyError: 'Copy error for web AI',
      copyErrorDone: 'Error prompt copied',
      copyErrorFailed: 'Copy failed — select the error text manually',
      errorCopyHint: 'Copied. Paste it to the web AI, ask it to fix its reply, then paste the new reply above.',
      plainSend: 'Send as plain text',
      plainSendTitle: 'Execute no hand cards and send the pasted text as an ordinary assistant message',
      plainSendHint: '“Send as plain text” executes no tools; it only shows the pasted text as an assistant message.',
      openPanel: 'Open the Deft Sapiens panel',
      guideDescription: 'Copy a prompt package to a web AI, then paste its reply back to drive tools.',
      emptyTitle: 'Waiting for a prompt package',
      emptyLead: 'Send a message from this conversation’s composer and the full prompt package will appear here.',
      emptySteps: 'Copy the package to a web AI, then paste its reply back and DSH will execute its hand cards.',
      settingsTitle: 'Automation',
      settingAutoCopy: 'Auto-copy prompt',
      settingAutoCopyDesc: 'Copy each new prompt package to the clipboard automatically.',
      settingAutoExpand: 'Auto-expand sidebar',
      settingAutoExpandDesc: 'Reveal the panel automatically when a new package arrives while the sidebar is hidden.',
    }

    const CSS = `
.nengong-panel {
  box-sizing: border-box;
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
  gap: 10px;
  height: 100%;
  min-height: 0;
  width: 100%;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  container-type: inline-size;
  padding: 12px 14px 16px;
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary);
  font-family: inherit;
  font-size: 13px;
  line-height: 20px;
}
.nengong-header-trigger {
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: 28px;
  height: 28px;
  padding: 0;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  cursor: pointer;
}
.nengong-header-trigger:hover {
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
}
.nengong-header-trigger:focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary);
  outline-offset: 2px;
}
.nengong-empty-head {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 4px 0;
}
.nengong-empty-title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
}
.nengong-empty-steps {
  margin: 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 12.5px;
  line-height: 19px;
}
.nengong-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 12px;
}
.nengong-brand {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  min-width: 0;
}
.nengong-mark {
  display: grid;
  flex: none;
  place-items: center;
  width: 24px;
  height: 24px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 7px;
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-brand-primary);
}
.nengong-title {
  font-size: 14px;
  font-weight: 600;
  letter-spacing: 0.01em;
}
.nengong-mode {
  display: inline-flex;
  align-items: center;
  height: 22px;
  padding: 0 8px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 999px;
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
  line-height: 20px;
  white-space: nowrap;
}
.nengong-mode[data-mode="incremental"] {
  border-color: var(--dsw-alias-border-l2);
  color: var(--dsw-alias-label-primary);
}
.nengong-stats {
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.nengong-lead {
  margin: 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 12.5px;
  line-height: 19px;
}
.nengong-trust {
  margin: -4px 0 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
  line-height: 17px;
  opacity: 0.86;
}
.nengong-sr {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
.nengong-copy-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.nengong-btn {
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 34px;
  padding: 0 12px;
  border: 1px solid transparent;
  border-radius: 10px;
  font: inherit;
  font-weight: 600;
  line-height: 20px;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 120ms ease, border-color 120ms ease, opacity 120ms ease;
}
.nengong-btn:disabled {
  cursor: not-allowed;
  opacity: 0.42;
}
.nengong-btn-primary,
.nengong-btn-submit {
  border-color: var(--dsw-alias-brand-primary);
  background: var(--dsw-alias-brand-primary);
  color: var(--dsw-alias-bg-base);
}
.nengong-btn-primary {
  padding-inline: 14px;
}
.nengong-btn-submit {
  padding-inline: 16px;
}
.nengong-btn-primary:not(:disabled):hover,
.nengong-btn-submit:not(:disabled):hover {
  opacity: 0.86;
}
.nengong-btn-secondary {
  border-color: var(--dsw-alias-border-l2);
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary);
  font-weight: 500;
}
.nengong-btn-secondary:not(:disabled):hover {
  border-color: var(--dsw-alias-label-secondary);
}
.nengong-link,
.nengong-tab {
  appearance: none;
  padding: 4px 3px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 12px;
  line-height: 18px;
  cursor: pointer;
  text-decoration: underline;
  text-underline-offset: 2px;
}
.nengong-link:hover,
.nengong-tab:hover {
  color: var(--dsw-alias-label-primary);
}
.nengong-link svg {
  display: inline-block;
  vertical-align: -2px;
  margin-left: 2px;
  transition: transform 120ms ease;
}
.nengong-link[aria-expanded="true"] svg {
  transform: rotate(180deg);
}
.nengong-hint {
  min-height: 18px;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 18px;
}
.nengong-hint[data-tone="error"] {
  color: var(--dsw-alias-state-error-primary);
}
.nengong-preview-wrap {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.nengong-preview-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.nengong-tab {
  padding: 3px 8px;
  border: 1px solid transparent;
  text-decoration: none;
}
.nengong-tab[aria-pressed="true"] {
  border-color: var(--dsw-alias-border-l2);
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary);
}
.nengong-preview {
  box-sizing: border-box;
  width: 100%;
  height: clamp(72px, 14vh, 112px);
  min-height: 72px;
  max-height: 20vh;
  resize: vertical;
  padding: 10px 12px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 10px;
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace;
  font-size: 12px;
  line-height: 18px;
  white-space: pre;
  overflow: auto;
}
.nengong-divider {
  height: 1px;
  margin-top: 1px;
  background: var(--dsw-alias-border-l1);
}
.nengong-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.nengong-field-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 6px 10px;
}
.nengong-label {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--dsw-alias-label-primary);
}
.nengong-tools {
  display: flex;
  align-items: center;
  gap: 5px;
}
.nengong-tool {
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  min-height: 26px;
  padding: 0 9px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 7px;
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 11.5px;
  font-weight: 500;
  line-height: 18px;
  white-space: nowrap;
  cursor: pointer;
}
.nengong-tool:not(:disabled):hover {
  border-color: var(--dsw-alias-border-l2);
  color: var(--dsw-alias-label-primary);
}
.nengong-tool:disabled {
  cursor: not-allowed;
  opacity: 0.42;
}
.nengong-toolhint {
  min-height: 17px;
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
  line-height: 17px;
}
.nengong-toolhint[data-tone="accent"] {
  color: var(--dsw-alias-brand-primary);
}
.nengong-toolhint[data-tone="warning"] {
  color: var(--dsw-alias-label-primary);
}
.nengong-input {
  box-sizing: border-box;
  width: 100%;
  min-height: 86px;
  max-height: 220px;
  resize: vertical;
  padding: 10px 12px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 10px;
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 13px;
  line-height: 20px;
}
.nengong-input::placeholder,
.nengong-preview::placeholder {
  color: var(--dsw-alias-label-secondary);
  opacity: 0.72;
}
.nengong-input[aria-invalid="true"] {
  border-color: var(--dsw-alias-state-error-primary);
}
.nengong-error {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 8px 10px;
  border: 1px solid color-mix(in srgb, var(--dsw-alias-state-error-primary) 32%, transparent);
  border-radius: 10px;
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 9%, transparent);
  color: var(--dsw-alias-label-primary);
  font-size: 12.5px;
  line-height: 19px;
}
.nengong-error-icon {
  flex: none;
  margin-top: 2px;
  color: var(--dsw-alias-state-error-primary);
}
.nengong-error strong {
  display: block;
  color: var(--dsw-alias-state-error-primary);
  font-weight: 600;
}
.nengong-error > div {
  min-width: 0;
}
.nengong-error-summary {
  display: block;
  color: var(--dsw-alias-label-primary);
}
.nengong-error-detail {
  display: block;
  margin-top: 2px;
  color: var(--dsw-alias-label-secondary);
  overflow-wrap: anywhere;
}
.nengong-error-fix {
  display: block;
  margin-top: 2px;
  color: var(--dsw-alias-label-secondary);
}
.nengong-plain-hint {
  display: block;
  margin-top: 3px;
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
  line-height: 17px;
}
.nengong-error-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px 8px;
  margin-top: 7px;
}
.nengong-error-copy {
  min-height: 28px;
  padding: 0 9px;
  border-radius: 8px;
  font-size: 12px;
  font-weight: 500;
}
.nengong-error-copy-status {
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
  line-height: 17px;
}
.nengong-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 12px;
}
.nengong-keyhint {
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
}
.nengong-panel button:focus-visible,
.nengong-panel textarea:focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary);
  outline-offset: 2px;
}
.nengong-input:focus-visible,
.nengong-preview:focus-visible {
  outline-offset: 1px;
}
.nengong-settings {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: auto;
  padding-top: 12px;
}
.nengong-settings-title {
  margin: 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
  font-weight: 600;
  letter-spacing: 0.02em;
}
.nengong-setting {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  cursor: pointer;
}
.nengong-setting-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.nengong-setting-name {
  color: var(--dsw-alias-label-primary);
  font-size: 12.5px;
  font-weight: 500;
  line-height: 18px;
}
.nengong-setting-desc {
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
  line-height: 16px;
}
.nengong-switch {
  position: relative;
  flex: none;
  width: 34px;
  height: 20px;
  margin-top: 1px;
}
.nengong-switch input {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  margin: 0;
  opacity: 0;
  cursor: pointer;
}
.nengong-switch-track {
  box-sizing: border-box;
  display: block;
  width: 100%;
  height: 100%;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 999px;
  background: var(--dsw-alias-bg-base);
  transition: background-color 120ms ease, border-color 120ms ease;
  pointer-events: none;
}
.nengong-switch-track::after {
  content: '';
  position: absolute;
  top: 3px;
  left: 3px;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: var(--dsw-alias-label-secondary);
  transition: transform 120ms ease, background-color 120ms ease;
}
.nengong-switch input:checked + .nengong-switch-track {
  border-color: var(--dsw-alias-brand-primary);
  background: var(--dsw-alias-brand-primary);
}
.nengong-switch input:checked + .nengong-switch-track::after {
  transform: translateX(14px);
  background: var(--dsw-alias-bg-base);
}
.nengong-switch input:focus-visible + .nengong-switch-track {
  outline: 2px solid var(--dsw-alias-brand-primary);
  outline-offset: 2px;
}
@media (max-width: 640px) {
  .nengong-panel {
    padding: 12px;
  }
  .nengong-head {
    align-items: flex-start;
  }
  .nengong-stats {
    white-space: normal;
  }
  .nengong-actions {
    align-items: stretch;
  }
  .nengong-keyhint {
    flex: 1 1 100%;
  }
  .nengong-btn-submit {
    flex: 1 1 100%;
  }
}
@container (max-width: 340px) {
  .nengong-panel {
    padding: 10px;
    gap: 8px;
  }
  .nengong-actions {
    align-items: stretch;
  }
  .nengong-keyhint {
    flex: 1 1 100%;
  }
  .nengong-btn-submit {
    flex: 1 1 100%;
  }
}
@media (prefers-reduced-motion: reduce) {
  .nengong-btn,
  .nengong-link svg {
    transition: none;
  }
}
`

    function Glyph({ children, size = 16, viewBox = '0 0 24 24' }) {
      return h('svg', {
        viewBox,
        width: size,
        height: size,
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.8,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': 'true',
        focusable: 'false',
      }, children)
    }

    function BrandMark() {
      return h(Glyph, { size: 18 }, [
        h('path', { key: 'top', d: 'M5.5 7.5h13' }),
        h('path', { key: 'mid', d: 'M12 7.5v9' }),
        h('path', { key: 'bottom', d: 'M6.5 16.5h11' }),
        h('circle', { key: 'spark', cx: 19.2, cy: 4.8, r: 1.15, fill: 'currentColor', stroke: 'none' }),
      ])
    }

    function CopyIcon({ size = 15 }) {
      return h(Glyph, { size }, [
        h('rect', { key: 'front', x: 9, y: 9, width: 11, height: 11, rx: 2 }),
        h('path', { key: 'back', d: 'M5 15V5a2 2 0 0 1 2-2h10' }),
      ])
    }

    function CheckIcon({ size = 15 }) {
      return h(Glyph, { size }, h('path', { d: 'm20 6-11 11-4-4' }))
    }

    function PasteIcon({ size = 13 }) {
      return h(Glyph, { size }, [
        h('rect', { key: 'board', x: 5, y: 4, width: 14, height: 17, rx: 2 }),
        h('path', { key: 'clip', d: 'M9 4V3h6v1' }),
        h('path', { key: 'lines', d: 'M8 10h8M8 14h6' }),
      ])
    }

    function TrashIcon({ size = 13 }) {
      return h(Glyph, { size }, [
        h('path', { key: 'lid', d: 'M4 7h16' }),
        h('path', { key: 'handle', d: 'M9 7V4h6v3' }),
        h('path', { key: 'body', d: 'm6 7 1 13h10l1-13' }),
        h('path', { key: 'slits', d: 'M10 11v6M14 11v6' }),
      ])
    }

    function UndoIcon({ size = 13 }) {
      return h(Glyph, { size }, [
        h('path', { key: 'curve', d: 'M4 10h9a5 5 0 0 1 0 10h-3' }),
        h('path', { key: 'head', d: 'm4 10 3-3M4 10l3 3' }),
      ])
    }

    function TextIcon({ size = 13 }) {
      return h(Glyph, { size }, [
        h('path', { key: 'l1', d: 'M5 6h14' }),
        h('path', { key: 'l2', d: 'M5 12h14' }),
        h('path', { key: 'l3', d: 'M5 18h9' }),
      ])
    }

    function ChevronIcon() {
      return h(Glyph, { size: 13 }, h('path', { d: 'm6 9 6 6 6-6' }))
    }

    function AlertIcon() {
      return h(Glyph, { size: 16 }, [
        h('circle', { key: 'circle', cx: 12, cy: 12, r: 9 }),
        h('path', { key: 'stem', d: 'M12 7.5v5.5' }),
        h('path', { key: 'dot', d: 'M12 16.5h.01' }),
      ])
    }

    function samePending(a, b) {
      if (a === b) return true
      if (!a || !b) return false
      return a.id === b.id
        && a.mode === b.mode
        && a.attempts === b.attempts
        && (a.error?.code ?? '') === (b.error?.code ?? '')
        && (a.error?.message ?? '') === (b.error?.message ?? '')
    }

    function errorSummaryKey(code) {
      switch (code) {
        case 'UNKNOWN_TOOL': return 'errSummaryUnknownTool'
        case 'EMPTY_RESPONSE': return 'errSummaryEmpty'
        case 'UNCLOSED_CALL':
        case 'UNCLOSED_HEREDOC':
        case 'STRAY_END':
        case 'BAD_CALL_HEADER':
        case 'BAD_HAND_BODY':
        case 'BAD_INDENT':
          return 'errSummaryFormat'
        case 'UNSUPPORTED_TOOL_MARKUP':
        case 'FENCED_DSML':
        case 'FENCED_TOOL_MARKUP':
          return 'errSummaryNativeMarkup'
        case 'INVALID_HAND': return 'errSummaryArgs'
        default: return 'errSummaryGeneric'
      }
    }

    // Local, non-authoritative preview of what the reply looks like. The Host
    // remains the only validator; this only helps before pressing Send.
    const NATIVE_MARKUP = /<\s*\/?\s*[|｜]\s*(?:[|｜]\s*)?DSML\b|<\s*\/?\s*(?:tool_calls?|function_calls?)\b/i

    function fenceOpens(line) {
      const match = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line)
      if (match === null) return undefined
      if (match[1][0] === '`' && match[2].includes('`')) return undefined
      return { char: match[1][0], length: match[1].length }
    }

    function fenceCloses(line, fence) {
      const match = /^ {0,3}(`{3,}|~{3,})[ \t]*$/.exec(line)
      return match !== null && match[1][0] === fence.char && match[1].length >= fence.length
    }

    function scanHandReply(text) {
      if (text.length > 200_000) {
        return { tooLong: true, calls: [], fencedCalls: 0, native: false }
      }
      let fence
      let fencedCalls = 0
      const calls = []
      const outside = []
      for (const line of text.split('\n')) {
        if (fence !== undefined) {
          if (fenceCloses(line, fence)) {
            fence = undefined
            continue
          }
          if (/^@@call(?:[ \t]|$)/.test(line.trim())) fencedCalls += 1
          continue
        }
        const opened = fenceOpens(line)
        if (opened !== undefined) {
          fence = opened
          continue
        }
        const match = /^@@call[ \t]+(\S+)[ \t]*$/.exec(line.trim())
        if (match !== null) calls.push(match[1])
        outside.push(line)
      }
      return {
        tooLong: false,
        calls,
        fencedCalls,
        native: NATIVE_MARKUP.test(outside.join('\n')),
      }
    }

    function errorReportForWebAi(message) {
      return [
        '你上一轮的回复被 DeepSeek Harness（DSH）拒绝了，没有执行任何工具。',
        `错误：${message}`,
        '请修正后重新输出完整回复：仍然使用手令格式（@@call 工具名、参数行、@@end），参数不要写成 JSON，也不要把手令包进 Markdown 代码围栏；如果任务已经完成，就只输出最终回答正文，不要带手令块。',
      ].join('\n')
    }

    function restoreFocus(previous) {
      try {
        if (previous && typeof previous.focus === 'function' && previous.isConnected) previous.focus()
      } catch {
        // Focus restoration is best-effort.
      }
    }

    async function copyText(text) {
      if (typeof navigator !== 'undefined' && window.isSecureContext && navigator.clipboard?.writeText) {
        try {
          await navigator.clipboard.writeText(text)
          return true
        } catch {
          // Fall through to the selection-based fallback below. This also
          // keeps copying usable in LAN HTTP pages without the Async Clipboard
          // API, and in browsers that deny clipboard permission.
        }
      }
      try {
        const previous = document.activeElement
        const area = document.createElement('textarea')
        area.value = text
        area.setAttribute('readonly', '')
        area.setAttribute('aria-hidden', 'true')
        area.style.position = 'fixed'
        area.style.top = '0'
        area.style.left = '-9999px'
        area.style.opacity = '0'
        document.body.appendChild(area)
        area.focus({ preventScroll: true })
        area.select()
        area.setSelectionRange(0, area.value.length)
        const ok = document.execCommand('copy')
        area.remove()
        restoreFocus(previous)
        return ok
      } catch {
        return false
      }
    }

    // --- Panel automation settings -------------------------------------------
    // Two per-user preferences live in localStorage so they survive reloads and
    // apply to every conversation. Writes notify same-page listeners and other
    // tabs through the `storage` event, so the bottom strip and the panel's
    // effects never disagree about the current values.
    const AUTO_COPY_KEY = 'nengong:autoCopy'
    const AUTO_EXPAND_KEY = 'nengong:autoExpand'
    const settingsListeners = new Set()

    function readSetting(key, fallback) {
      try {
        const value = window.localStorage.getItem(key)
        return value === null ? fallback : value === '1'
      } catch {
        return fallback
      }
    }

    function writeSetting(key, enabled) {
      try {
        window.localStorage.setItem(key, enabled ? '1' : '0')
      } catch {
        // Persistence is a convenience; in-memory state stays authoritative.
      }
    }

    function notifySettings() {
      for (const listener of [...settingsListeners]) {
        try {
          listener()
        } catch {
          // One broken listener must not block the rest.
        }
      }
    }

    function subscribeSettings(listener) {
      settingsListeners.add(listener)
      const onStorage = event => {
        if (event?.key === AUTO_COPY_KEY || event?.key === AUTO_EXPAND_KEY) listener()
      }
      try {
        window.addEventListener?.('storage', onStorage)
      } catch {
        // A browser without storage events still gets same-page notifications.
      }
      return () => {
        settingsListeners.delete(listener)
        try {
          window.removeEventListener?.('storage', onStorage)
        } catch {
          // Ignore teardown races.
        }
      }
    }

    function usePanelSettings() {
      const [, force] = useState(0)
      useEffect(() => {
        let alive = true
        return subscribeSettings(() => {
          if (alive) force(value => value + 1)
        })
      }, [])
      return {
        autoCopy: readSetting(AUTO_COPY_KEY, true),
        autoExpand: readSetting(AUTO_EXPAND_KEY, true),
        setAutoCopy: value => {
          writeSetting(AUTO_COPY_KEY, value)
          notifySettings()
        },
        setAutoExpand: value => {
          writeSetting(AUTO_EXPAND_KEY, value)
          notifySettings()
        },
      }
    }

    function Switch({ checked, onChange, label }) {
      return h('span', { className: 'nengong-switch' },
        h('input', {
          type: 'checkbox',
          role: 'switch',
          checked,
          'aria-checked': checked ? 'true' : 'false',
          'aria-label': label,
          onChange: event => { onChange(event.target.checked) },
        }),
        h('span', { className: 'nengong-switch-track', 'aria-hidden': 'true' }),
      )
    }

    /** Settings strip pinned to the bottom of the panel, shared by both states. */
    function AutomationSettings({ t, settings }) {
      const row = (nameKey, descKey, checked, onChange) => h('label', { className: 'nengong-setting' },
        h('span', { className: 'nengong-setting-text' },
          h('span', { className: 'nengong-setting-name' }, t(nameKey)),
          h('span', { className: 'nengong-setting-desc' }, t(descKey)),
        ),
        h(Switch, { checked, onChange, label: t(nameKey) }),
      )
      return h('section', {
        className: 'nengong-settings',
        'aria-label': t('settingsTitle'),
        'data-nengong-settings': '',
      },
      h('h3', { className: 'nengong-settings-title' }, t('settingsTitle')),
      row('settingAutoCopy', 'settingAutoCopyDesc', settings.autoCopy, settings.setAutoCopy),
      row('settingAutoExpand', 'settingAutoExpandDesc', settings.autoExpand, settings.setAutoExpand),
      )
    }

    function NengongPanel({ sessionId, t, onAutoOpen }) {
      const [pending, setPending] = useState(null)
      const [draft, setDraft] = useState('')
      const [copied, setCopied] = useState(null)
      const [copyError, setCopyError] = useState(false)
      const [showPreview, setShowPreview] = useState(false)
      const [previewKind, setPreviewKind] = useState('default')
      const [submitting, setSubmitting] = useState(false)
      const [submitError, setSubmitError] = useState(null)
      const [errorCopy, setErrorCopy] = useState(null)
      const [toolStatus, setToolStatus] = useState(null)
      const [cleared, setCleared] = useState(null)
      const settings = usePanelSettings()
      const autoCopy = settings.autoCopy
      const autoExpand = settings.autoExpand
      const inputRef = useRef(null)
      const copyButtonRef = useRef(null)
      const panelRef = useRef(null)
      const lastPendingIdRef = useRef(null)
      const autoCopyReadyRef = useRef(false)
      const autoCopiedIdRef = useRef(null)
      const autoExpandedIdRef = useRef(null)
      const pendingRef = useRef(null)
      pendingRef.current = pending

      const applySnapshot = useCallback((snapshot) => {
        const next = snapshot && snapshot.pending ? snapshot.pending : null
        setPending(prev => (samePending(prev, next) ? prev : next))
      }, [])

      // Keep one event stream per visible Conversation. If EventSource cannot
      // connect (or is unavailable), a one-second state poll is the fallback.
      useEffect(() => {
        if (!sessionId) return undefined
        let closed = false
        let source
        let pollTimer
        let polling = false
        const encoded = encodeURIComponent(String(sessionId))
        const stateUrl = `${STATE_URL}?sessionId=${encoded}`
        const eventsUrl = `${EVENTS_URL}?sessionId=${encoded}`

        const pollOnce = async () => {
          if (closed || polling) return
          polling = true
          try {
            const response = await fetch(stateUrl, { credentials: 'same-origin', cache: 'no-store' })
            if (response.ok && !closed) applySnapshot(await response.json())
          } catch {
            // Silent: the next poll or SSE reconnect retries the same read.
          } finally {
            polling = false
          }
        }
        const startPolling = () => {
          if (pollTimer !== undefined || closed) return
          pollTimer = window.setInterval(() => { void pollOnce() }, 1000)
          void pollOnce()
        }
        const stopPolling = () => {
          if (pollTimer !== undefined) {
            window.clearInterval(pollTimer)
            pollTimer = undefined
          }
        }

        void pollOnce()
        if (typeof window.EventSource === 'function') {
          try {
            source = new window.EventSource(eventsUrl)
            source.onopen = () => { stopPolling() }
            source.onmessage = (event) => {
              try {
                applySnapshot(JSON.parse(event.data))
                stopPolling()
              } catch {
                // Ignore one malformed event; the next state read will recover.
              }
            }
            source.onerror = () => { startPolling() }
          } catch {
            startPolling()
          }
        } else {
          startPolling()
        }

        return () => {
          closed = true
          stopPolling()
          try {
            source?.close()
          } catch {
            // Already closed.
          }
        }
      }, [sessionId, applySnapshot])

      // A new prompt package is a fresh round. An invalid paste keeps the same
      // pending id and therefore keeps the user's pasted text for editing.
      const pendingId = pending?.id
      useEffect(() => {
        const previousPendingId = lastPendingIdRef.current
        lastPendingIdRef.current = pendingId ?? null
        if (previousPendingId && previousPendingId !== pendingId) {
          try {
            window.sessionStorage.removeItem(`nengong:draft:${previousPendingId}`)
          } catch {
            // Ignore unavailable storage.
          }
        }
        let saved = ''
        if (pendingId) {
          try {
            saved = window.sessionStorage.getItem(`nengong:draft:${pendingId}`) || ''
          } catch {
            // Storage can be unavailable in hardened browser contexts.
          }
        }
        setDraft(saved)
        setSubmitError(null)
        setErrorCopy(null)
        setCopied(null)
        setCopyError(false)
        setShowPreview(false)
        setPreviewKind('default')
        setSubmitting(false)
        setToolStatus(null)
        setCleared(null)
        if (!pendingId) return undefined
        // A new round should be reachable without hunting for it after the
        // previous panel disappears. Focus the primary copy action.
        const timer = window.setTimeout(() => {
          try {
            copyButtonRef.current?.focus({ preventScroll: true })
            if (panelRef.current) panelRef.current.scrollTop = 0
          } catch {
            // Focus is best-effort.
          }
        }, 0)
        return () => window.clearTimeout(timer)
      }, [pendingId])

      useEffect(() => {
        setErrorCopy(null)
      }, [pendingId, pending?.attempts, submitError])

      // Auto-expand: a new round while the sidebar is hidden brings the panel
      // into view. The timer lets the tab body finish mounting before revealing.
      useEffect(() => {
        if (!pendingId || !autoExpand || autoExpandedIdRef.current === pendingId) return undefined
        autoExpandedIdRef.current = pendingId
        let cancelled = false
        const timer = window.setTimeout(() => {
          if (cancelled) return
          try {
            onAutoOpen?.()
          } catch {
            // Revealing the sidebar is best-effort.
          }
        }, 50)
        return () => {
          cancelled = true
          window.clearTimeout(timer)
        }
      }, [pendingId, autoExpand, onAutoOpen])

      // Auto-copy: mirror the primary copy action once per new package. The
      // first round after mount is skipped so a reopened panel never hijacks
      // the clipboard; every later new package copies without a click.
      useEffect(() => {
        if (!autoCopyReadyRef.current) {
          autoCopyReadyRef.current = true
          return
        }
        if (!pendingId || !autoCopy || autoCopiedIdRef.current === pendingId) return
        autoCopiedIdRef.current = pendingId
        let cancelled = false
        const timer = window.setTimeout(() => {
          if (cancelled) return
          void copyText(pendingRef.current?.prompt ?? '')
            .then(ok => { if (!cancelled) setCopied(ok ? 'default' : null) })
            .catch(() => {})
        }, 140)
        return () => {
          cancelled = true
          window.clearTimeout(timer)
        }
      }, [pendingId, autoCopy])

      useEffect(() => {
        if (!toolStatus) return undefined
        const timer = window.setTimeout(() => setToolStatus(null), 6000)
        return () => window.clearTimeout(timer)
      }, [toolStatus])

      const saveDraft = (value) => {
        if (!pendingId) return
        try {
          if (value === '') window.sessionStorage.removeItem(`nengong:draft:${pendingId}`)
          else window.sessionStorage.setItem(`nengong:draft:${pendingId}`, value)
        } catch {
          // Draft persistence is a convenience; the textarea stays authoritative.
        }
      }

      const copyPrompt = async (which) => {
        if (!pending) return
        const text = which === 'full' ? pending.fullPrompt : pending.prompt
        const ok = await copyText(text)
        if (ok) {
          setCopied(which)
          setCopyError(false)
        } else {
          setCopied(null)
          setCopyError(true)
          setShowPreview(true)
          setPreviewKind(which === 'full' ? 'full' : 'default')
        }
      }

      const focusReply = () => {
        try {
          inputRef.current?.focus({ preventScroll: true })
        } catch {
          // Focus is best-effort.
        }
      }

      const applyDraft = (value) => {
        setDraft(value)
        saveDraft(value)
        setSubmitError(null)
        setCleared(null)
      }

      const pasteFromClipboard = async () => {
        if (!pending || submitting) return
        const element = inputRef.current
        if (element === null) return
        let text
        try {
          // readText needs a secure context and a user gesture; LAN HTTP pages
          // do not provide it, so the button explains the Ctrl+V fallback.
          if (window.isSecureContext && navigator.clipboard?.readText) {
            text = await navigator.clipboard.readText()
          }
        } catch {
          text = undefined
        }
        if (typeof text !== 'string') {
          setToolStatus(t('pasteUnavailable'))
          focusReply()
          return
        }
        if (text === '') {
          setToolStatus(t('pasteEmpty'))
          focusReply()
          return
        }
        const active = document.activeElement === element
        const start = active ? (element.selectionStart ?? draft.length) : draft.length
        const end = active ? (element.selectionEnd ?? draft.length) : draft.length
        const next = draft.slice(0, start) + text + draft.slice(end)
        applyDraft(next)
        setToolStatus(t('pasteDone'))
        window.setTimeout(() => {
          try {
            element.focus({ preventScroll: true })
            const caret = start + text.length
            element.setSelectionRange(caret, caret)
          } catch {
            // Cursor placement is best-effort.
          }
        }, 0)
      }

      const clearDraft = () => {
        if (!pending || submitting || draft === '') return
        const previous = draft
        setDraft('')
        saveDraft('')
        setSubmitError(null)
        setCleared(previous)
        setToolStatus(null)
        focusReply()
      }

      const undoClear = () => {
        if (cleared === null) return
        const previous = cleared
        setCleared(null)
        setDraft(previous)
        saveDraft(previous)
        setSubmitError(null)
        focusReply()
      }

      const sendReply = async (plain) => {
        if (!pending || submitting) return
        const responseText = draft
        if (responseText.trim() === '') {
          setSubmitError(t('emptyReply'))
          focusReply()
          return
        }
        setSubmitting(true)
        setSubmitError(null)
        try {
          const body = {
            sessionId: String(sessionId),
            pendingId: pending.id,
            responseText,
          }
          if (plain) body.mode = 'plain'
          const response = await fetch(SUBMIT_URL, {
            method: 'POST',
            credentials: 'same-origin',
            cache: 'no-store',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(body),
          })
          let data = null
          try {
            data = await response.json()
          } catch {
            // Non-JSON error response.
          }
          if (response.ok && data && data.ok) {
            try {
              window.sessionStorage.removeItem(`nengong:draft:${pending.id}`)
            } catch {
              // Ignore unavailable storage.
            }
            setDraft('')
            setToolStatus(null)
            setCleared(null)
            setPending(prev => (prev && prev.id === pending.id ? null : prev))
            setSubmitting(false)
            return
          }
          if (data && data.snapshot) applySnapshot(data.snapshot)
          setSubmitting(false)
          if (data && data.error && data.error.message) {
            if (!data.snapshot || !data.snapshot.pending) setSubmitError(data.error.message)
          } else {
            setSubmitError(t('submitFailed'))
          }
        } catch {
          setSubmitting(false)
          setSubmitError(t('networkError'))
        }
      }

      const submit = () => sendReply(false)
      const sendPlain = () => sendReply(true)

      const copyErrorForWebAi = async () => {
        if (!pending?.error) return
        const ok = await copyText(errorReportForWebAi(pending.error.message))
        setErrorCopy(ok ? 'copied' : 'failed')
      }

      const scan = useMemo(() => scanHandReply(draft), [draft])

      if (!pending) {
        return h(React.Fragment, null,
          h('style', { key: 'style' }, CSS),
          h('section', {
            key: 'empty',
            className: 'nengong-panel',
            'aria-label': t('title'),
            'data-nengong-panel': '',
            'data-nengong-empty': '',
          },
          h('header', { className: 'nengong-head' },
            h('div', { className: 'nengong-brand' },
              h('span', { className: 'nengong-mark' }, h(BrandMark)),
              h('span', { className: 'nengong-title' }, t('title')),
            ),
          ),
          h('div', { className: 'nengong-empty-head' },
            h('h2', { className: 'nengong-empty-title' }, t('emptyTitle')),
            h('p', { className: 'nengong-lead' }, t('emptyLead')),
            h('p', { className: 'nengong-empty-steps' }, t('emptySteps')),
          ),
          h('p', { className: 'nengong-trust' }, t('trustNote')),
          h(AutomationSettings, { key: 'settings', t, settings }),
        ),
        )
      }

      const chars = Number(pending.stats?.promptChars ?? pending.prompt.length).toLocaleString()
      const tools = Number(pending.stats?.toolCount ?? 0).toLocaleString()
      const incremental = pending.mode === 'incremental'
      const errorMessage = submitError || pending.error?.message || null
      const pendingError = submitError ? null : (pending.error || null)
      const isChineseUI = t('errorTitle') === zh.errorTitle
      const errorSummary = pendingError && !isChineseUI
        ? t(errorSummaryKey(pendingError.code))
        : null
      const hint = copyError
        ? t('copyFailed')
        : copied === 'full'
          ? t('copiedHintFull')
          : copied === 'default'
            ? (incremental ? t('copiedHintIncremental') : t('copiedHintDefault'))
            : incremental
              ? t('copyHintIncremental')
              : t('copyHintFull')
      const previewText = previewKind === 'full' ? pending.fullPrompt : pending.prompt
      const hasPreviewChoice = pending.fullPrompt !== pending.prompt

      const draftHint = (() => {
        if (draft.trim() === '') return { text: '', tone: 'neutral' }
        if (scan.tooLong) return { text: t('replyHintTooLong'), tone: 'neutral' }
        if (scan.native) return { text: t('replyHintNative'), tone: 'warning' }
        if (scan.calls.length > 0) {
          const names = scan.calls.slice(0, 6).join('、') + (scan.calls.length > 6 ? '…' : '')
          return {
            text: t('replyHintCalls', { count: String(scan.calls.length), names }),
            tone: 'accent',
          }
        }
        if (scan.fencedCalls > 0) return { text: t('replyHintFenced'), tone: 'warning' }
        return { text: t('replyHintNone'), tone: 'neutral' }
      })()
      const replyStatus = toolStatus || draftHint.text
      const replyStatusTone = toolStatus ? 'neutral' : draftHint.tone

      const defaultButtonLabel = copied === 'default'
        ? t('copiedDefault')
        : incremental ? t('copyIncremental') : t('copyPrompt')
      const fullButtonLabel = copied === 'full' ? t('copiedFull') : t('copyFull')

      return h(React.Fragment, null,
        h('style', { key: 'style' }, CSS),
        h('section', {
          key: 'panel',
          ref: panelRef,
          className: 'nengong-panel',
          'aria-label': t('title'),
          'data-nengong-panel': '',
          'data-nengong-mode': pending.mode,
          'aria-busy': submitting ? 'true' : 'false',
        },
        h('span', {
          className: 'nengong-sr',
          role: 'status',
          'aria-live': 'polite',
          'data-nengong-announcement': '',
        }, incremental
          ? t('announceIncremental', { chars })
          : t('announceFull', { chars })),
        h('header', { className: 'nengong-head' },
          h('div', { className: 'nengong-brand' },
            h('span', { className: 'nengong-mark' }, h(BrandMark)),
            h('span', { className: 'nengong-title' }, t('title')),
            h('span', {
              className: 'nengong-mode',
              'data-mode': pending.mode,
            }, incremental ? t('modeIncremental') : t('modeFull')),
          ),
          h('span', { className: 'nengong-stats' }, t('stats', { chars, tools })),
        ),
        h('p', { className: 'nengong-lead' }, incremental ? t('leadIncremental') : t('leadFull')),
        h('p', { className: 'nengong-trust' }, t('trustNote')),
        h('div', { className: 'nengong-copy-row' },
          h('button', {
            ref: copyButtonRef,
            type: 'button',
            className: 'nengong-btn nengong-btn-primary',
            'data-nengong-copy': '',
            'data-copied': copied === 'default' ? 'true' : 'false',
            onClick: () => { void copyPrompt('default') },
          },
          copied === 'default' ? h(CheckIcon) : h(CopyIcon),
          h('span', null, defaultButtonLabel)),
          hasPreviewChoice
            ? h('button', {
              type: 'button',
              className: 'nengong-btn nengong-btn-secondary',
              title: t('copyFullTitle'),
              'data-nengong-copy-full': '',
              'data-copied': copied === 'full' ? 'true' : 'false',
              onClick: () => { void copyPrompt('full') },
            },
            copied === 'full' ? h(CheckIcon) : h(CopyIcon),
            h('span', null, fullButtonLabel))
            : null,
          h('button', {
            type: 'button',
            className: 'nengong-link',
            'aria-expanded': showPreview ? 'true' : 'false',
            'data-nengong-preview-toggle': '',
            onClick: () => { setShowPreview(open => !open) },
          },
          showPreview ? t('hidePreview') : t('showPreview'),
          h(ChevronIcon)),
        ),
        h('div', {
          className: 'nengong-hint',
          'data-tone': copyError ? 'error' : 'neutral',
          'data-nengong-copy-status': '',
          'aria-live': 'polite',
        }, hint),
        showPreview
          ? h('div', { className: 'nengong-preview-wrap' },
            hasPreviewChoice
              ? h('div', { className: 'nengong-preview-tabs' },
                h('button', {
                  type: 'button',
                  className: 'nengong-tab',
                  'aria-pressed': previewKind !== 'full' ? 'true' : 'false',
                  onClick: () => { setPreviewKind('default') },
                }, incremental ? t('previewIncremental') : t('previewFull')),
                h('button', {
                  type: 'button',
                  className: 'nengong-tab',
                  'aria-pressed': previewKind === 'full' ? 'true' : 'false',
                  onClick: () => { setPreviewKind('full') },
                }, t('previewFull')),
              )
              : null,
            h('textarea', {
              className: 'nengong-preview',
              readOnly: true,
              value: previewText,
              rows: 8,
              wrap: 'off',
              spellCheck: false,
              'aria-label': t('previewLabel'),
              'data-nengong-preview': '',
              onFocus: event => { event.currentTarget.select() },
              onClick: event => { event.currentTarget.select() },
            }),
          )
          : null,
        h('div', { className: 'nengong-divider' }),
        h('div', { className: 'nengong-field' },
          h('div', { className: 'nengong-field-head' },
            h('div', { className: 'nengong-label' }, t('replyLabel')),
            h('div', { className: 'nengong-tools' },
              h('button', {
                type: 'button',
                className: 'nengong-tool',
                title: t('pasteTitle'),
                'data-nengong-paste': '',
                disabled: submitting,
                onClick: () => { void pasteFromClipboard() },
              },
              h(PasteIcon),
              h('span', null, t('paste'))),
              cleared !== null
                ? h('button', {
                  type: 'button',
                  className: 'nengong-tool',
                  'data-nengong-undo-clear': '',
                  onClick: undoClear,
                },
                h(UndoIcon),
                h('span', null, t('undoClear')))
                : h('button', {
                  type: 'button',
                  className: 'nengong-tool',
                  title: t('clearTitle'),
                  'data-nengong-clear': '',
                  disabled: submitting || draft === '',
                  onClick: clearDraft,
                },
                h(TrashIcon),
                h('span', null, t('clear'))),
            ),
          ),
          h('textarea', {
            ref: inputRef,
            className: 'nengong-input',
            value: draft,
            rows: 4,
            spellCheck: false,
            placeholder: t('replyPlaceholder'),
            'aria-label': t('replyLabel'),
            'aria-invalid': errorMessage ? 'true' : 'false',
            'data-nengong-reply': '',
            disabled: submitting,
            onChange: (event) => {
              applyDraft(event.target.value)
            },
            onKeyDown: (event) => {
              if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
                event.preventDefault()
                void submit()
              }
            },
          }),
          h('div', {
            className: 'nengong-toolhint',
            'data-tone': replyStatusTone,
            'data-nengong-reply-hint': '',
            'aria-live': 'polite',
          }, replyStatus),
          errorMessage
            ? h('div', {
              className: 'nengong-error',
              role: 'alert',
              'data-nengong-error': '',
            },
            h('span', { className: 'nengong-error-icon' }, h(AlertIcon)),
            h('div', null,
              h('strong', null,
                t('errorTitle'),
                pendingError && pending.attempts > 0
                  ? t('errorAttempt', { count: pending.attempts })
                  : ''),
              errorSummary ? h('span', { className: 'nengong-error-summary' }, errorSummary) : null,
              h('span', { className: 'nengong-error-detail' }, pendingError && !isChineseUI
                ? `${t('errorDetailLabel')} ${errorMessage}`
                : errorMessage),
              pendingError ? h('span', { className: 'nengong-error-fix' }, t('errorFix')) : null,
              pendingError
                ? h('div', { className: 'nengong-error-actions' },
                  h('button', {
                    type: 'button',
                    className: 'nengong-btn nengong-btn-secondary nengong-error-copy',
                    'data-nengong-copy-error': '',
                    onClick: () => { void copyErrorForWebAi() },
                  },
                  errorCopy === 'copied' ? h(CheckIcon) : h(CopyIcon),
                  h('span', null, errorCopy === 'copied' ? t('copyErrorDone') : t('copyError'))),
                  h('button', {
                    type: 'button',
                    className: 'nengong-btn nengong-btn-secondary nengong-error-copy',
                    title: t('plainSendTitle'),
                    'data-nengong-send-plain': '',
                    disabled: submitting || draft.trim() === '',
                    onClick: () => { void sendPlain() },
                  },
                  h(TextIcon),
                  h('span', null, t('plainSend'))),
                  errorCopy === 'copied'
                    ? h('span', {
                      className: 'nengong-error-copy-status',
                      'aria-live': 'polite',
                    }, t('errorCopyHint'))
                    : errorCopy === 'failed'
                      ? h('span', {
                        className: 'nengong-error-copy-status',
                        role: 'status',
                      }, t('copyErrorFailed'))
                      : null,
                )
                : null,
            ))
            : null,
          pendingError ? h('span', { className: 'nengong-plain-hint' }, t('plainSendHint')) : null,
        ),
        h('div', { className: 'nengong-actions' },
          h('span', { className: 'nengong-keyhint' }, t('keyHint')),
          h('button', {
            type: 'button',
            className: 'nengong-btn nengong-btn-submit',
            'data-nengong-submit': '',
            disabled: submitting || draft.trim() === '',
            onClick: () => { void submit() },
          }, submitting ? t('submitting') : t('submit')),
        ),
        h(AutomationSettings, { key: 'settings', t, settings }),
      ))
    }

    /** Guide-page artwork for the sidebar entry (36px, decorative). */
    function NengongGuideIcon({ size = 36 }) {
      return h(Glyph, { size }, [
        h('rect', { key: 'card', x: 4, y: 5, width: 16, height: 14, rx: 2.5 }),
        h('path', { key: 'line1', d: 'M7.5 9.5h9' }),
        h('path', { key: 'line2', d: 'M7.5 13h5' }),
        h('circle', { key: 'spark', cx: 18.5, cy: 18.5, r: 2.8, fill: 'currentColor', stroke: 'none' }),
      ])
    }

    /** Session header entry that opens (and expands to) the sidebar panel. */
    function NengongHeaderButton({ onOpen, t }) {
      return h(React.Fragment, null,
        h('style', { key: 'style' }, CSS),
        h('button', {
          type: 'button',
          className: 'nengong-header-trigger',
          'data-nengong-open': '',
          title: t('openPanel'),
          'aria-label': t('openPanel'),
          onClick: onOpen,
        }, h(BrandMark)))
    }

    const SIDEBAR_ID = 'dsh-plugin-deft-sapiens'
    const SIDEBAR_KIND = 'nengong'

    return {
      inject: ['slots', 'locale', 'sidebarRight', 'sidebarRightTabs'],
      apply(ctx) {
        // Older or future Web shells may not expose these services. The Host
        // half stays usable; only the sidebar integration is skipped.
        if (typeof ctx.effect !== 'function') return
        if (typeof ctx.slots?.inject !== 'function' || typeof ctx.slots?.register !== 'function') return
        if (typeof ctx.locale?.register !== 'function') return
        if (typeof ctx.sidebarRight?.openTab !== 'function') return
        if (typeof ctx.sidebarRightTabs?.register !== 'function') return
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'nengong: locale dictionaries')

        const t = ctx.locale.bind(NS)
        // 1. The sidebar tab type: a page opened by kind, with a guide card.
        ctx.effect(() => ctx.sidebarRightTabs.register({
          id: SIDEBAR_ID,
          kind: SIDEBAR_KIND,
          priority: 'extension',
          // Keep the body mounted through collapse so a new prompt can still
          // auto-copy and auto-expand while the sidebar is hidden.
          keepMounted: true,
          title: () => t('title'),
          guide: [{
            id: 'nengong',
            order: 40,
            title: () => t('title'),
            description: () => t('guideDescription'),
            icon: NengongGuideIcon,
          }],
        }), 'nengong: sidebar type')

        // 2. The tab body: the paste panel that used to sit above the composer.
        ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register({
          name: 'sidebar.right.pane.tab',
          key: SIDEBAR_ID,
          locale: NS,
          inject: () => ({
            // Used by the auto-expand setting: reveal a hidden sidebar, but
            // never disturb one the user already has open.
            onAutoOpen: () => {
              if (typeof ctx.sidebarRight.isExpanded === 'function' && ctx.sidebarRight.isExpanded()) return
              ctx.sidebarRight.openTab(SIDEBAR_KIND)
            },
          }),
        }, NengongPanel)), 'nengong: sidebar tab body')

        // 3. A live chip title, so the tab reads as 能工智人 in either language.
        ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab.title', () => ctx.slots.register({
          name: 'sidebar.right.pane.tab.title',
          key: SIDEBAR_ID,
        }, () => h('span', null, t('title')))), 'nengong: sidebar tab title')

        // 4. A Session header button: opens (or reveals and expands) the panel.
        ctx.effect(() => ctx.slots.inject('conversation.session.header.utilities', () => ctx.slots.register({
          name: 'conversation.session.header.utilities',
          id: 'nengong',
          order: -15,
          locale: NS,
          inject: () => ({
            onOpen: () => { ctx.sidebarRight.openTab(SIDEBAR_KIND) },
            // Auto-expand only reveals a hidden sidebar; an already-open panel
            // is left exactly where the user put it.
            onAutoOpen: () => {
              if (typeof ctx.sidebarRight.isExpanded === 'function' && ctx.sidebarRight.isExpanded()) return
              ctx.sidebarRight.openTab(SIDEBAR_KIND)
            },
          }),
        }, NengongHeaderButton)), 'nengong: header open button')
      },
    }
  },
})
