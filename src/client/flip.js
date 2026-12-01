/**
 * موتور آینه‌سازی CSS (شبیه rtlcss ولی در زمان اجرا و مستقل از نام کلاس‌ها).
 *
 * ایده: خواص فیزیکی (margin-left، left، text-align:left، …) به معادل «منطقی» تبدیل می‌شوند
 * (margin-inline-start، inset-inline-start، text-align:start، …). در جهت چپ‌به‌راست رفتار دقیقاً
 * همان قبلی است و در جهت راست‌به‌چپ مرورگر خودش آینه می‌کند. به همین دلیل بخش‌های فنی که
 * direction:ltr دارند (کد، ترمینال، …) بدون هیچ استثنای اضافه همان چیدمان اصلی را نگه می‌دارند.
 * مقادیری که معادل منطقی ندارند (translateX، rotate، گرادیان افقی، سایهٔ افقی) با متغیر ارثی
 * --fa-d (‎+1 یا -1) آینه می‌شوند.
 *
 * شیٔ اصلی استایل‌شیت دست‌نخورده می‌ماند: فقط غیرفعال می‌شود و یک نسخهٔ تبدیل‌شده بلافاصله بعد
 * از آن در همان جای کسکید قرار می‌گیرد؛ با توقف موتور، همه چیز دقیقاً به حالت اول برمی‌گردد.
 */

const D = 'var(--fa-d,1)'
const LENGTH = /^-?(?:\d+\.?\d*|\.\d+)(?:px|em|rem|%|vw|vh|ch|ex)?$/
const ZERO = /^-?0*\.?0+(?:px|em|rem|%)?$/

const SIMPLE = {
  'margin-left': 'margin-inline-start',
  'margin-right': 'margin-inline-end',
  'padding-left': 'padding-inline-start',
  'padding-right': 'padding-inline-end',
  'border-left': 'border-inline-start',
  'border-right': 'border-inline-end',
  'border-left-color': 'border-inline-start-color',
  'border-right-color': 'border-inline-end-color',
  'border-left-width': 'border-inline-start-width',
  'border-right-width': 'border-inline-end-width',
  'border-left-style': 'border-inline-start-style',
  'border-right-style': 'border-inline-end-style',
  left: 'inset-inline-start',
  right: 'inset-inline-end',
  'scroll-margin-left': 'scroll-margin-inline-start',
  'scroll-margin-right': 'scroll-margin-inline-end',
  'scroll-padding-left': 'scroll-padding-inline-start',
  'scroll-padding-right': 'scroll-padding-inline-end',
  'border-top-left-radius': 'border-start-start-radius',
  'border-top-right-radius': 'border-start-end-radius',
  'border-bottom-left-radius': 'border-end-start-radius',
  'border-bottom-right-radius': 'border-end-end-radius',
}

const QUAD = {
  margin: ['margin-block', 'margin-inline'],
  padding: ['padding-block', 'padding-inline'],
  inset: ['inset-block', 'inset-inline'],
  'scroll-margin': ['scroll-margin-block', 'scroll-margin-inline'],
  'scroll-padding': ['scroll-padding-block', 'scroll-padding-inline'],
  'border-width': ['border-block-width', 'border-inline-width'],
  'border-color': ['border-block-color', 'border-inline-color'],
  'border-style': ['border-block-style', 'border-inline-style'],
}

/** تقسیم رشته در سطح صفر پرانتز/نقل‌قول. sep: ',' | ';' | ' ' (فاصلهٔ سفید) */
export function splitTop(str, sep) {
  const out = []
  let depth = 0
  let quote = null
  let cur = ''
  for (let i = 0; i < str.length; i++) {
    const c = str[i]
    if (quote) {
      cur += c
      if (c === '\\') cur += str[++i] ?? ''
      else if (c === quote) quote = null
      continue
    }
    if (c === '"' || c === "'") { quote = c; cur += c; continue }
    if (c === '(') depth++
    else if (c === ')') depth--
    const isSep = sep === ' ' ? /\s/.test(c) : c === sep
    if (depth === 0 && isSep) {
      if (cur.trim() !== '') out.push(cur.trim())
      cur = ''
      continue
    }
    cur += c
  }
  if (cur.trim() !== '') out.push(cur.trim())
  return out
}

/** نزدیک‌ترین پرانتز بستهٔ متناظر با پرانتز باز در index */
function matchParen(str, open) {
  let depth = 0
  for (let i = open; i < str.length; i++) {
    if (str[i] === '(') depth++
    else if (str[i] === ')' && --depth === 0) return i
  }
  return -1
}

const wrap = (arg) => (ZERO.test(arg.trim()) ? arg : `calc((${arg}) * ${D})`)

/** translateX/translate/translate3d: آرگومان اول افقی است */
function flipTranslate(value) {
  let out = ''
  let last = 0
  const re = /(translateX|translate3d|translate)\(/g
  let m
  while ((m = re.exec(value))) {
    const open = m.index + m[0].length - 1
    const close = matchParen(value, open)
    if (close < 0) break
    const inner = value.slice(open + 1, close)
    let next
    if (m[1] === 'translateX') next = wrap(inner)
    else {
      const parts = splitTop(inner, ',')
      parts[0] = wrap(parts[0])
      next = parts.join(', ')
    }
    out += value.slice(last, open + 1) + next
    last = close
    re.lastIndex = close
  }
  return out + value.slice(last)
}

/** rotate(θ) در آینه‌سازی افقی به rotate(-θ) تبدیل می‌شود */
function flipRotate(value) {
  let out = ''
  let last = 0
  const re = /rotate\(/g
  let m
  while ((m = re.exec(value))) {
    if (m.index > 0 && /[A-Za-z0-9]/.test(value[m.index - 1])) continue // rotateX/rotate3d …
    const open = m.index + m[0].length - 1
    const close = matchParen(value, open)
    if (close < 0) break
    const inner = value.slice(open + 1, close)
    out += value.slice(last, open + 1) + (ZERO.test(inner.trim()) ? inner : `calc((${inner}) * ${D})`)
    last = close
    re.lastIndex = close
  }
  return out + value.slice(last)
}

function flipShadow(value) {
  return splitTop(value, ',')
    .map((layer) => {
      const tokens = splitTop(layer, ' ')
      const i = tokens.findIndex((t) => LENGTH.test(t) || /^calc\(/.test(t))
      if (i >= 0 && !ZERO.test(tokens[i])) tokens[i] = `calc(${tokens[i]} * ${D})`
      return tokens.join(' ')
    })
    .join(', ')
}

function flipBorderRadius(value) {
  const [h, v] = value.split('/')
  const expand = (s) => {
    const t = splitTop(s, ' ')
    if (t.length === 1) return [t[0], t[0], t[0], t[0]]
    if (t.length === 2) return [t[0], t[1], t[0], t[1]]
    if (t.length === 3) return [t[0], t[1], t[2], t[1]]
    return t.slice(0, 4)
  }
  const H = expand(h)
  const V = v ? expand(v) : null
  if (!V && H.every((x) => x === H[0])) return null
  const pair = (i) => (V ? `${H[i]} ${V[i]}` : H[i])
  // ترتیب: TL, TR, BR, BL
  return [
    ['border-start-start-radius', pair(0)],
    ['border-start-end-radius', pair(1)],
    ['border-end-end-radius', pair(2)],
    ['border-end-start-radius', pair(3)],
  ]
}

/**
 * تبدیل یک اعلان. خروجی: null (بدون تغییر) یا آرایه‌ای از [prop, value].
 * @param {string} prop
 * @param {string} value
 */
export function transformDecl(prop, value) {
  const p = prop.toLowerCase()
  if (p.startsWith('--')) return null
  if (SIMPLE[p]) return [[SIMPLE[p], value]]
  if (p === 'text-align' || p === 'text-align-last') {
    const v = value.trim().toLowerCase()
    if (v === 'left') return [[p, 'start']]
    if (v === 'right') return [[p, 'end']]
    return null
  }
  if (p === 'float' || p === 'clear') {
    const v = value.trim().toLowerCase()
    if (v === 'left') return [[p, 'inline-start']]
    if (v === 'right') return [[p, 'inline-end']]
    return null
  }
  if (QUAD[p]) {
    const t = splitTop(value, ' ')
    if (t.length !== 4 || t[1] === t[3]) return null
    return [[QUAD[p][0], `${t[0]} ${t[2]}`], [QUAD[p][1], `${t[3]} ${t[1]}`]]
  }
  if (p === 'border-radius') return flipBorderRadius(value)
  if (p === 'transform' && /translate|rotate/.test(value)) {
    const next = flipRotate(flipTranslate(value))
    return next === value ? null : [[p, next]]
  }
  if (p === 'translate') {
    const t = splitTop(value, ' ')
    if (!t.length || /^(none|initial|inherit|unset)$/.test(t[0])) return null
    t[0] = wrap(t[0])
    return [[p, t.join(' ')]]
  }
  if (p === 'rotate' && /^-?[\d.]+(deg|rad|turn|grad)$/.test(value.trim()) && !ZERO.test(value.trim())) {
    return [[p, `calc(${value.trim()} * ${D})`]]
  }
  if (p === 'box-shadow') {
    const next = flipShadow(value)
    return next === value ? null : [[p, next]]
  }
  if (/^(-webkit-)?(background(-image)?|mask(-image)?)$/.test(p) && /gradient\(\s*to\s+(left|right)\b/.test(value)) {
    const next = value
      .replace(/gradient\(\s*to\s+right\b/g, `gradient(calc(90deg * ${D})`)
      .replace(/gradient\(\s*to\s+left\b/g, `gradient(calc(270deg * ${D})`)
    return [[p, next]]
  }
  return null
}

/** تبدیل متن اعلان‌ها (rule.style.cssText). */
function transformDeclText(text, stats) {
  const out = []
  for (const decl of splitTop(text, ';')) {
    const idx = decl.indexOf(':')
    if (idx < 0) { out.push(decl); continue }
    const prop = decl.slice(0, idx).trim()
    let value = decl.slice(idx + 1).trim()
    let important = ''
    const im = /\s*!important\s*$/i.exec(value)
    if (im) { important = ' !important'; value = value.slice(0, im.index) }
    const res = transformDecl(prop, value)
    if (!res) { out.push(decl); continue }
    stats.changed++
    for (const [p, v] of res) out.push(`${p}:${v}${important}`)
  }
  return out.join(';')
}

const GROUPING = ['CSSMediaRule', 'CSSSupportsRule', 'CSSLayerBlockRule', 'CSSContainerRule', 'CSSScopeRule', 'CSSStartingStyleRule']

function isInstance(rule, name) {
  const C = globalThis[name]
  return typeof C === 'function' && rule instanceof C
}

function ruleToText(rule, stats) {
  if (isInstance(rule, 'CSSStyleRule')) {
    const nested = rule.cssRules && rule.cssRules.length
      ? Array.from(rule.cssRules, (r) => ruleToText(r, stats)).join('')
      : ''
    const decls = transformDeclText(rule.style.cssText, stats)
    return `${rule.selectorText}{${decls}${decls && nested ? ';' : ''}${nested}}`
  }
  if (isInstance(rule, 'CSSNestedDeclarations')) return transformDeclText(rule.style.cssText, stats)
  if (isInstance(rule, 'CSSKeyframesRule')) {
    const frames = Array.from(rule.cssRules, (f) => `${f.keyText}{${transformDeclText(f.style.cssText, stats)}}`).join('')
    return `@keyframes ${rule.name}{${frames}}`
  }
  if (rule.cssRules && GROUPING.some((n) => isInstance(rule, n))) {
    const text = rule.cssText
    const brace = text.indexOf('{')
    const prelude = brace > 0 ? text.slice(0, brace).trim() : ''
    return `${prelude}{${Array.from(rule.cssRules, (r) => ruleToText(r, stats)).join('')}}`
  }
  return rule.cssText
}

/**
 * ساخت نسخهٔ آینه‌شدهٔ یک استایل‌شیت.
 * @returns {string|null} متن CSS یا null اگر چیزی برای تغییر نبود / شیت خوانا نبود.
 */
export function mirrorSheet(sheet) {
  let rules
  try { rules = sheet.cssRules } catch { return null }
  const stats = { changed: 0 }
  const text = Array.from(rules, (r) => {
    try { return ruleToText(r, stats) } catch { return r.cssText }
  }).join('\n')
  return stats.changed > 0 ? text : null
}

const MARK = 'data-fa-mirror'

/** مدیر آینه‌سازی: همهٔ شیت‌های موجود و شیت‌هایی که بعداً اضافه یا تغییر می‌کنند. */
export function createMirror() {
  /** @type {Map<Element, Element>} اصلی → جایگزین */
  const replaced = new Map()
  let observer = null
  let pending = new Set()
  let scheduled = false

  function restore(original) {
    const copy = replaced.get(original)
    if (copy) copy.remove()
    replaced.delete(original)
    try { if (original.sheet) original.sheet.disabled = false } catch { /* ignore */ }
  }

  function process(owner) {
    if (!(owner instanceof Element) || owner.hasAttribute(MARK)) return
    if (owner.tagName !== 'STYLE' && !(owner.tagName === 'LINK' && /stylesheet/i.test(owner.rel))) return
    if (replaced.has(owner)) restore(owner)
    const sheet = owner.sheet
    if (!sheet) return
    const text = mirrorSheet(sheet)
    if (text === null) return
    const copy = document.createElement('style')
    copy.setAttribute(MARK, '')
    if (owner.media) copy.media = owner.media
    copy.textContent = text
    owner.after(copy)
    sheet.disabled = true
    replaced.set(owner, copy)
  }

  function flush() {
    scheduled = false
    const batch = pending
    pending = new Set()
    for (const el of batch) {
      if (!el.isConnected) { if (replaced.has(el)) restore(el); continue }
      process(el)
    }
  }

  function queue(el) {
    pending.add(el)
    if (!scheduled) { scheduled = true; queueMicrotask(flush) }
  }

  function ownerOf(node) {
    const el = node.nodeType === 1 ? node : node.parentElement
    return el && (el.tagName === 'STYLE' || el.tagName === 'LINK') ? el : null
  }

  return {
    start() {
      if (observer) return
      for (const sheet of Array.from(document.styleSheets)) if (sheet.ownerNode) process(sheet.ownerNode)
      observer = new MutationObserver((records) => {
        for (const rec of records) {
          for (const n of rec.removedNodes) {
            if (replaced.has(n)) restore(n)
          }
          for (const n of rec.addedNodes) {
            if (n.nodeType !== 1) continue
            if (n.hasAttribute(MARK)) continue
            const o = ownerOf(n)
            if (o) queue(o)
            else if (n.querySelectorAll) n.querySelectorAll('style,link[rel~=stylesheet]').forEach(queue)
          }
          if (rec.type === 'characterData' || rec.type === 'childList') {
            const o = ownerOf(rec.target)
            if (o && !o.hasAttribute(MARK)) queue(o)
          }
        }
      })
      observer.observe(document.documentElement, { childList: true, subtree: true })
      // لینک‌های بارگذاری‌شده دیرتر
      document.addEventListener('load', onLinkLoad, true)
    },
    stop() {
      if (observer) { observer.disconnect(); observer = null }
      document.removeEventListener('load', onLinkLoad, true)
      pending.clear()
      for (const original of Array.from(replaced.keys())) restore(original)
      document.querySelectorAll(`[${MARK}]`).forEach((n) => n.remove())
    },
  }

  function onLinkLoad(e) {
    if (e.target instanceof HTMLLinkElement) queue(e.target)
  }
}
