// Sunucu tarihleri UTC olarak ama saat dilimi eki olmadan gelir ("2026-12-12T12:08:45").
// JS bunu yerel saat sanar ve saat 3 saat geride gorunur; eki yoksa UTC kabul et.
export function parseServerDate(value) {
  if (!value) return null
  if (value instanceof Date) return value
  const s = String(value)
  const hasZone = /([zZ]|[+-]\d{2}:?\d{2})$/.test(s)
  return new Date(hasZone ? s : s + 'Z')
}
