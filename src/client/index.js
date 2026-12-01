/**
 * نیمهٔ مرورگرِ پلاگین فارسی‌ساز DeepSeek Harness.
 *
 * - زبان «فارسی» را به کاتالوگ زبان‌ها اضافه و دیکشنری‌ها را ثبت می‌کند.
 * - گزینهٔ «حالت نمایش» را به تنظیمات عمومی اضافه می‌کند (ماندگار: تنظیمات میزبان + localStorage).
 * - فونت، آینه‌سازی CSS و جهت‌دهی هوشمند چت را اجرا می‌کند و هنگام غیرفعال‌سازی کامل پاک می‌شود.
 */
import React from 'react'
import { startRuntime } from './runtime.js'
import { settings, sidebar, workspace } from './locales/fa-core.js'
import { chat } from './locales/fa-chat.js'

const h = React.createElement
const NS = 'persianRtl'
const ROW_ID = 'persian-rtl'
const LS_MODE = 'dsh-persian-rtl:mode'
const LS_INIT = 'dsh-persian-rtl:initialized'
const MODES = ['rtl', 'ltr-chat']

const faDictionaries = { settings, sidebar, workspace, chat }

const rowText = {
  fa: {
    'row.title': 'حالت نمایش فارسی',
    'row.description': 'انتخاب کنید کل برنامه راست‌چین شود یا فقط متن گفتگو هوشمندانه جهت بگیرد.',
    'mode.rtl': 'راست‌چین کامل',
    'mode.rtl.hint': 'منوها، پنل‌ها، آیکون‌ها و انیمیشن‌ها همه راست‌چین',
    'mode.ltr-chat': 'فارسی با چیدمان چپ‌چین',
    'mode.ltr-chat.hint': 'ساختار برنامه چپ‌چین؛ فقط گفتگو هوشمند جهت می‌گیرد',
    'row.note': 'برای فعال شدن چیدمان راست‌چین، زبان برنامه باید «فارسی» باشد.',
  },
  en: {
    'row.title': 'Persian display mode',
    'row.description': 'Choose between a fully right-to-left app or a left-to-right layout with smart chat direction.',
    'mode.rtl': 'Full right-to-left',
    'mode.rtl.hint': 'Menus, panels, icons and motion are all mirrored',
    'mode.ltr-chat': 'Persian, left-to-right layout',
    'mode.ltr-chat.hint': 'App layout stays LTR; only the chat adapts its direction',
    'row.note': 'The RTL layout applies while the app language is Persian.',
  },
}

const ROW_CSS = `
.fa-row{display:flex;flex-direction:column;gap:10px;padding:2px 0;min-width:0}
.fa-row-title{font-weight:500}
.fa-row-desc{opacity:.65;font-size:.9em;line-height:1.6;overflow-wrap:anywhere}
.fa-seg{display:flex;flex-wrap:wrap;gap:8px;min-width:0}
.fa-opt{flex:1 1 200px;min-width:0;text-align:start;padding:10px 12px;border-radius:10px;cursor:pointer;color:inherit;font:inherit;line-height:1.5;
  background:transparent;border:1px solid color-mix(in srgb,currentColor 20%,transparent)}
.fa-opt[aria-checked="true"]{background:color-mix(in srgb,currentColor 9%,transparent);border-color:color-mix(in srgb,currentColor 55%,transparent)}
.fa-opt:focus-visible{outline:2px solid currentColor;outline-offset:2px}
.fa-opt-label{display:block;font-weight:500;overflow-wrap:anywhere}
.fa-opt-hint{display:block;opacity:.65;font-size:.85em;margin-top:2px;overflow-wrap:anywhere}
.fa-row-note{opacity:.55;font-size:.8em}
`

function readLocalMode() {
  try {
    const v = localStorage.getItem(LS_MODE)
    return MODES.includes(v) ? v : null
  } catch { return null }
}

function writeLocalMode(mode) {
  try { localStorage.setItem(LS_MODE, mode) } catch { /* حالت خصوصی/غیرفعال */ }
}

/** حالت و زبان فعال؛ منبع واحد حقیقت برای موتور و ردیف تنظیمات. */
function createState(initialMode) {
  const listeners = new Set()
  const state = {
    mode: initialMode,
    locale: document.documentElement.lang || '',
    rtlActive: () => state.mode === 'rtl' && /^fa(-|$)/i.test(state.locale),
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn) },
    emit() { for (const fn of Array.from(listeners)) fn() },
    update(patch) {
      const before = state.rtlActive() + state.mode + state.locale
      Object.assign(state, patch)
      if (state.rtlActive() + state.mode + state.locale !== before) state.emit()
    },
  }
  return state
}

export function apply(ctx, config) {
  const hostMode = config?.mode?.get?.()
  const state = createState(readLocalMode() ?? (MODES.includes(hostMode) ? hostMode : 'rtl'))
  const style = document.createElement('style')
  style.setAttribute('data-fa-own', '')
  style.textContent = ROW_CSS

  ctx.effect(() => {
    document.head.append(style)
    const stop = startRuntime(state)
    return () => { stop(); style.remove() }
  }, 'dsh-persian-rtl: runtime')

  ctx.inject(['slots', 'locale', 'configForms'], (c) => {
    const { locale } = c

    // ۱) زبان فارسی و دیکشنری‌ها
    c.effect(() => locale.addLanguage({ id: 'fa', label: 'فارسی', fallback: 'en' }), 'dsh-persian-rtl: language')
    for (const [ns, dict] of Object.entries(faDictionaries)) {
      c.effect(() => locale.register(ns, 'fa', dict), `dsh-persian-rtl: ${ns}`)
    }
    for (const lang of ['fa', 'en']) {
      c.effect(() => locale.register(NS, lang, rowText[lang]), `dsh-persian-rtl: ${NS}.${lang}`)
    }

    // ۲) هم‌گام‌سازی زبان فعال
    const syncLocale = () => state.update({ locale: locale.getLocale().active })
    c.effect(() => locale.subscribe(syncLocale), 'dsh-persian-rtl: locale sync')
    syncLocale()

    // ۳) نخستین اجرا: فارسی را یک بار فعال کن (بعد از آن انتخاب کاربر محترم است)
    let firstRun = false
    try { firstRun = localStorage.getItem(LS_INIT) === null } catch { /* ignore */ }
    if (firstRun) {
      try { localStorage.setItem(LS_INIT, '1') } catch { /* ignore */ }
      try { locale.setLocale('fa') } catch { /* ignore */ }
    }

    // ۴) ذخیرهٔ ماندگار در تنظیمات میزبان
    let form
    try { form = c.configForms.get('persian-rtl') } catch { form = undefined }
    const adoptHost = () => {
      const snap = form?.getSnapshot?.()
      const userMode = snap?.user?.mode
      if (MODES.includes(userMode) && userMode !== state.mode) {
        writeLocalMode(userMode)
        state.update({ mode: userMode })
      }
    }
    if (form) {
      c.effect(() => form.subscribe(adoptHost), 'dsh-persian-rtl: host settings')
      adoptHost()
    }
    const setMode = (mode) => {
      if (!MODES.includes(mode)) return
      writeLocalMode(mode)
      state.update({ mode })
      Promise.resolve(form?.set?.('mode', mode)).catch(() => { /* localStorage نگه‌دارندهٔ انتخاب است */ })
    }

    // ۵) ردیف تنظیمات در «عمومی»
    function ModeRow({ t }) {
      const mode = React.useSyncExternalStore(
        React.useCallback((fn) => state.subscribe(fn), []),
        () => state.mode,
      )
      return h('div', { className: 'fa-row' },
        h('div', null,
          h('div', { className: 'fa-row-title' }, t('row.title')),
          h('div', { className: 'fa-row-desc' }, t('row.description'))),
        h('div', { className: 'fa-seg', role: 'radiogroup', 'aria-label': t('row.title') },
          MODES.map((m) => h('button', {
            key: m, type: 'button', role: 'radio', 'aria-checked': mode === m, className: 'fa-opt',
            onClick: () => setMode(m),
          },
          h('span', { className: 'fa-opt-label' }, t(`mode.${m}`)),
          h('span', { className: 'fa-opt-hint' }, t(`mode.${m}.hint`))))),
        h('div', { className: 'fa-row-note' }, t('row.note')))
    }
    c.slots.inject('settings.general.item', () => c.slots.register({
      name: 'settings.general.item', id: ROW_ID, order: 1, locale: NS,
    }, ModeRow))
  })
}
