/**
 * زمان اجرای اصلی: فونت، جهت ریشه، استایل‌های بخش‌های فنی، آینه‌سازی و جهت‌دهی چت.
 * همه‌چیز با یک تابع پاک‌سازی برگردانده می‌شود تا غیرفعال‌سازی هیچ اثری باقی نگذارد.
 */
import fontUrl from '../../fonts/Vazirmatn-fa-subset.woff2'
import { createMirror } from './flip.js'
import { createChatDirection } from './chat-dir.js'

const RANGE = 'U+0600-06FF,U+0750-077F,U+FB50-FDFF,U+FE70-FEFF,U+200C-200F,U+066A-066C,U+060C,U+061B,U+061F,U+0640'

const BASE_CSS = `
@font-face{font-family:"DSH Vazirmatn";src:url("${fontUrl}") format("woff2");font-weight:100 900;font-style:normal;font-display:swap;unicode-range:${RANGE}}

/* فونت فارسی فقط برای حروف عربی/فارسی (unicode-range)؛ لاتین و کد دست‌نخورده می‌مانند. */
html[data-fa-font] *:not(pre):not(code):not(kbd):not(samp):not(pre *):not(code *):not(.xterm *):not(svg *){font-family:"DSH Vazirmatn",var(--fa-stack)}

/* بخش‌های فنی همیشه چپ‌چین و ایزوله‌اند. */
pre,code,kbd,samp,.xterm,.monaco-editor,.cm-editor,[data-fa-ltr]{direction:ltr;unicode-bidi:isolate;text-align:left;--fa-d:1}
pre{unicode-bidi:isolate}
[data-slot*="diff" i],[data-slot*="terminal" i],[data-slot*="file-tree" i],[data-slot*="tool-output" i]{direction:ltr;text-align:left;--fa-d:1}

/* کادر تایپ: جهت هر پاراگراف مستقل و خودکار. */
[data-composer-input]{unicode-bidi:plaintext;text-align:start}

/* متن چت */
[data-fa-dir]{text-align:start}
[data-fa-dir="rtl"]{--fa-d:-1}
[data-fa-dir="ltr"]{--fa-d:1}
[data-conversation-content]{overflow-wrap:anywhere}

/* در چیدمان چپ‌چین، لیست و نقل‌قولِ فارسی باید خودشان را راست‌چین کنند. */
html:not([data-fa-rtl]) :is(ul,ol)[data-fa-dir="rtl"]{padding-inline-start:1.5em !important;padding-inline-end:0 !important}
html:not([data-fa-rtl]) blockquote[data-fa-dir="rtl"]{border-left:0 !important;border-right:3px solid color-mix(in srgb,currentColor 30%,transparent) !important;padding-left:0 !important;padding-right:1em !important}
`

/** آیکون‌های جهت‌دار در حالت راست‌چین آینه می‌شوند (property مستقل scale، بدون دست‌زدن به transform). */
const ICON_CSS = `
html[data-fa-rtl] :is([data-icon*="chevron-right" i],[data-icon*="chevron-left" i],[data-icon*="arrow-right" i],[data-icon*="arrow-left" i],[data-icon*="caret-right" i],[data-icon*="caret-left" i],[data-icon*="angle-right" i],[data-icon*="angle-left" i],[data-icon*="sidebar" i],[data-icon*="reply" i],[data-icon*="undo" i],[data-icon*="redo" i],[data-icon*="forward" i],[data-icon*="back" i],[data-icon*="next" i],[data-icon*="prev" i],[data-icon*="external" i],[data-icon*="indent" i],[data-icon*="list-bullet" i],[data-icon*="login" i],[data-icon*="logout" i],[data-icon*="send" i]):not([data-fa-ltr] *){scale:-1 1}
`

function styleEl(id, css) {
  const el = document.createElement('style')
  el.id = id
  el.setAttribute('data-fa-own', '')
  el.textContent = css
  return el
}

/**
 * @param {{ rtlActive(): boolean, subscribe(fn: () => void): () => void }} state
 * @returns {() => void} پاک‌سازی
 */
export function startRuntime(state) {
  const root = document.documentElement
  const prevDir = root.getAttribute('dir')
  const prevStack = root.style.getPropertyValue('--fa-stack')

  root.style.setProperty('--fa-stack', getComputedStyle(document.body).fontFamily || 'sans-serif')
  root.setAttribute('data-fa-font', '')
  const base = styleEl('dsh-persian-rtl-base', BASE_CSS)
  const icons = styleEl('dsh-persian-rtl-icons', ICON_CSS)
  document.head.append(base, icons)

  const mirror = createMirror()
  const chat = createChatDirection()
  chat.start()
  let mirrored = false

  const sync = () => {
    const rtl = state.rtlActive()
    if (rtl && !mirrored) {
      mirrored = true
      root.setAttribute('dir', 'rtl')
      root.setAttribute('data-fa-rtl', '')
      root.style.setProperty('--fa-d', '-1')
      mirror.start()
    } else if (!rtl && mirrored) {
      mirrored = false
      mirror.stop()
      root.style.removeProperty('--fa-d')
      root.removeAttribute('data-fa-rtl')
      if (prevDir === null) root.removeAttribute('dir')
      else root.setAttribute('dir', prevDir)
    }
    chat.refresh()
  }
  const unsubscribe = state.subscribe(sync)
  sync()

  return () => {
    unsubscribe()
    mirror.stop()
    chat.stop()
    base.remove()
    icons.remove()
    root.removeAttribute('data-fa-font')
    root.removeAttribute('data-fa-rtl')
    root.style.removeProperty('--fa-d')
    if (prevStack) root.style.setProperty('--fa-stack', prevStack)
    else root.style.removeProperty('--fa-stack')
    if (prevDir === null) root.removeAttribute('dir')
    else root.setAttribute('dir', prevDir)
  }
}
