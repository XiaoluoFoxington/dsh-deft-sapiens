window.__ModuleLoader__.load({
  id: 'dsh-plugin-deft-sapiens',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useRef, useState } = React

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
    }

    const CSS = `
.nengong-panel {
  box-sizing: border-box;
  flex: none;
  display: flex;
  flex-direction: column;
  gap: 10px;
  max-height: calc(100dvh - 220px);
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  width: calc(
    100% -
    var(--dsh-composer-side-clearance, 0px) -
    var(--dsh-composer-side-clearance, 0px) -
    var(--dsh-composer-dock-inset, 8px) -
    var(--dsh-composer-dock-inset, 8px) -
    var(--dsh-composer-dock-inset, 8px) -
    var(--dsh-composer-dock-inset, 8px)
  );
  max-width: calc(
    var(--dsh-composer-card-max-width, 912px) -
    var(--dsh-composer-dock-inset, 8px) -
    var(--dsh-composer-dock-inset, 8px) -
    var(--dsh-composer-dock-inset, 8px) -
    var(--dsh-composer-dock-inset, 8px)
  );
  margin: 0 auto;
  padding: 14px 16px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 16px;
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-primary);
  font-family: inherit;
  font-size: 13px;
  line-height: 20px;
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
.nengong-label {
  font-size: 12.5px;
  font-weight: 600;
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
@media (max-width: 640px) {
  .nengong-panel {
    padding: 12px;
    border-radius: 14px;
    max-height: calc(100dvh - 280px);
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

    function NengongDock({ sessionId, t }) {
      const [pending, setPending] = useState(null)
      const [draft, setDraft] = useState('')
      const [copied, setCopied] = useState(null)
      const [copyError, setCopyError] = useState(false)
      const [showPreview, setShowPreview] = useState(false)
      const [previewKind, setPreviewKind] = useState('default')
      const [submitting, setSubmitting] = useState(false)
      const [submitError, setSubmitError] = useState(null)
      const [errorCopy, setErrorCopy] = useState(null)
      const inputRef = useRef(null)
      const copyButtonRef = useRef(null)
      const panelRef = useRef(null)
      const lastPendingIdRef = useRef(null)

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

      const submit = async () => {
        if (!pending || submitting) return
        const responseText = draft
        if (responseText.trim() === '') {
          setSubmitError(t('emptyReply'))
          inputRef.current?.focus()
          return
        }
        setSubmitting(true)
        setSubmitError(null)
        try {
          const response = await fetch(SUBMIT_URL, {
            method: 'POST',
            credentials: 'same-origin',
            cache: 'no-store',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
              sessionId: String(sessionId),
              pendingId: pending.id,
              responseText,
            }),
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

      const copyErrorForWebAi = async () => {
        if (!pending?.error) return
        const ok = await copyText(errorReportForWebAi(pending.error.message))
        setErrorCopy(ok ? 'copied' : 'failed')
      }

      if (!pending) return null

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
          h('div', { className: 'nengong-label' }, t('replyLabel')),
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
              const value = event.target.value
              setDraft(value)
              saveDraft(value)
              if (submitError) setSubmitError(null)
            },
            onKeyDown: (event) => {
              if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
                event.preventDefault()
                void submit()
              }
            },
          }),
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
      ))
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'nengong: locale dictionaries')
        ctx.slots.inject('conversation.input.dock', () => ctx.slots.register({
          name: 'conversation.input.dock',
          id: 'nengong',
          order: 30,
          locale: NS,
        }, NengongDock))
      },
    }
  },
})
