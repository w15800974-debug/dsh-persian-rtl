/**
 * نیمهٔ میزبان (Host) پلاگین فارسی‌ساز.
 * فقط یک فیلد «زنده» برای ذخیرهٔ ماندگار حالت نمایش در تنظیمات میزبان ثبت می‌کند؛
 * بقیهٔ کار در نیمهٔ مرورگر (client.js) انجام می‌شود.
 */
import z from '@deepseek-ai/schemastery'

export const name = 'dsh-persian-rtl'

/** حالت‌های نمایش: rtl = راست‌چین کامل | ltr-chat = فارسی با چیدمان چپ‌چین + چت هوشمند */
export const Config = z.object({
  mode: z.union(['rtl', 'ltr-chat']).default('rtl').volatile(),
})

export function apply(ctx) {
  ctx.inject(['settings'], (child) => {
    child.effect(() => child.settings.configure({ auto: false }, ctx.fiber))
  })
}
