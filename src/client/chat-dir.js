/**
 * جهت‌دهی هوشمند متن چت بر اساس زبان هر بلوک (پاراگراف، آیتم لیست، عنوان، …).
 *
 * - به نام کلاس‌های CSS وابسته نیست؛ فقط به ساختار معنایی HTML و صفت پایدار data-conversation-content.
 * - برای استریم سریع: تغییرات در یک صف (Set) جمع و در هر فریم (rAF) فقط بلوک‌های تغییر کرده بازبینی می‌شوند.
 * - بلوک‌های فنی (کد، ترمینال، …) هرگز علامت نمی‌خورند و شمارش واژه‌ها هم از آن‌ها صرف‌نظر می‌کند.
 */

const SCOPE = '[data-conversation-content],[role="dialog"],[role="alertdialog"]'
const BLOCK_SELECTOR = 'p,li,h1,h2,h3,h4,h5,h6,blockquote,td,th,dd,dt,summary,figcaption,div'
const BLOCKY = new Set(['P', 'LI', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'BLOCKQUOTE', 'TD', 'TH', 'DD', 'DT', 'SUMMARY', 'FIGCAPTION', 'DIV'])
const CONTAINERS = new Set(['UL', 'OL', 'BLOCKQUOTE'])
const TECH = 'pre,code,kbd,samp,svg,script,style,textarea,.xterm,.monaco-editor,.cm-editor,[data-fa-ltr]'
const INLINE_OK = new Set(['A', 'SPAN', 'EM', 'STRONG', 'B', 'I', 'U', 'S', 'DEL', 'INS', 'MARK', 'SUB', 'SUP', 'SMALL', 'BR', 'CODE', 'KBD', 'SAMP', 'ABBR', 'CITE', 'Q', 'WBR', 'BDI', 'BDO'])
const BLOCK_CHILD = 'p,ul,ol,div,pre,table,blockquote,h1,h2,h3,h4,h5,h6,section,figure,details'

const RTL_WORD = /[\u0590-\u05FF\u0600-\u06FF\u0750-\u077F\uFB1D-\uFDFF\uFE70-\uFEFF]+/g
const LTR_WORD = /[A-Za-z\u00C0-\u024F\u0370-\u03FF\u0400-\u04FF]+/g

/** تعیین جهت یک متن: 'rtl' | 'ltr' | null (بدون حرف) */
export function detectDirection(text) {
  const r = (text.match(RTL_WORD) || []).length
  const l = (text.match(LTR_WORD) || []).length
  if (r + l === 0) return null
  return r / (r + l) >= 0.4 ? 'rtl' : 'ltr'
}

/** متن بلوک بدون کدهای درون‌خطی/بلوکی */
function proseText(el) {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
  let text = ''
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const parent = n.parentElement
    if (parent && !parent.closest(TECH)) text += n.nodeValue + ' '
    if (text.length > 4000) break
  }
  return text
}

function isLeafBlock(el) {
  if (el.querySelector(BLOCK_CHILD)) return false
  if (el.tagName !== 'DIV') return true
  for (const child of el.children) if (!INLINE_OK.has(child.tagName)) return false
  const display = getComputedStyle(el).display
  return display === 'block' || display === 'flow-root' || display === 'list-item'
}

function mark(el, dir) {
  if (dir === null) {
    if (el.hasAttribute('data-fa-dir')) { el.removeAttribute('data-fa-dir'); el.removeAttribute('dir') }
    return
  }
  if (el.getAttribute('data-fa-dir') !== dir) {
    el.setAttribute('data-fa-dir', dir)
    el.setAttribute('dir', dir)
  }
}

function majority(container) {
  let rtl = 0
  let ltr = 0
  for (const child of container.children) {
    const d = child.getAttribute('data-fa-dir')
    if (d === 'rtl') rtl++
    else if (d === 'ltr') ltr++
  }
  if (rtl + ltr === 0) return null
  return rtl >= ltr ? 'rtl' : 'ltr'
}

function processBlock(el) {
  if (!el.isConnected || el.matches(SCOPE) || el.closest(TECH)) return
  if (CONTAINERS.has(el.tagName) && el.tagName !== 'BLOCKQUOTE') return
  if (el.tagName === 'BLOCKQUOTE' && el.querySelector(BLOCK_CHILD)) {
    mark(el, majority(el))
  } else {
    if (!isLeafBlock(el)) {
      // آیتم لیست/بلوک مرکب: جهت از فرزندان بلوکی‌اش می‌آید
      if (el.tagName === 'LI') mark(el, majority(el))
      return
    }
    mark(el, detectDirection(proseText(el)))
  }
  const parent = el.parentElement
  if (parent && CONTAINERS.has(parent.tagName) && parent.closest(SCOPE)) mark(parent, majority(parent))
}

export function createChatDirection() {
  let observer = null
  let queue = new Set()
  let frame = 0

  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(flush)
  }

  function flush() {
    frame = 0
    const batch = queue
    queue = new Set()
    for (const el of batch) {
      try { processBlock(el) } catch { /* یک گره خراب نباید بقیه را متوقف کند */ }
    }
  }

  function enqueueText(node) {
    let el = node.parentElement
    while (el && !BLOCKY.has(el.tagName)) el = el.parentElement
    if (el && el.closest(SCOPE)) { queue.add(el); schedule() }
  }

  function enqueueTree(root) {
    if (root.matches?.(SCOPE) || root.querySelector?.(SCOPE)) {
      root.querySelectorAll(`${SCOPE} ${BLOCK_SELECTOR}`).forEach((b) => queue.add(b))
      if (root.matches(SCOPE)) root.querySelectorAll(BLOCK_SELECTOR).forEach((b) => queue.add(b))
      schedule()
      return
    }
    if (!root.closest?.(SCOPE)) return
    if (root.matches(BLOCK_SELECTOR)) queue.add(root)
    root.querySelectorAll?.(BLOCK_SELECTOR).forEach((b) => queue.add(b))
    let el = root.parentElement
    while (el && !BLOCKY.has(el.tagName)) el = el.parentElement
    if (el) queue.add(el)
    schedule()
  }

  return {
    start() {
      if (observer) return
      observer = new MutationObserver((records) => {
        for (const rec of records) {
          if (rec.type === 'characterData') {
            enqueueText(rec.target)
            continue
          }
          for (const n of rec.addedNodes) {
            if (n.nodeType === 3) enqueueText(n)
            else if (n.nodeType === 1) enqueueTree(n)
          }
        }
      })
      observer.observe(document.body, { childList: true, characterData: true, subtree: true })
      this.refresh()
    },
    /** بازبینی کامل (مثلاً پس از تغییر حالت). */
    refresh() {
      document.querySelectorAll(SCOPE).forEach((scope) => enqueueTree(scope))
    },
    stop() {
      if (observer) { observer.disconnect(); observer = null }
      if (frame) { cancelAnimationFrame(frame); frame = 0 }
      queue.clear()
      document.querySelectorAll('[data-fa-dir]').forEach((el) => {
        el.removeAttribute('data-fa-dir')
        el.removeAttribute('dir')
      })
    },
  }
}
