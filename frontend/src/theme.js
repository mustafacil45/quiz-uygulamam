// TrendQuiz tasarim dili: krem zemin, koyu murekkep yazilar, sicak renkli kartlar.
// Butun ekranlar renkleri buradan alir; palet degisecekse yalnizca bu dosya degisir.

export const colors = {
  bg: '#F5F0E8',          // sayfa zemini (krem)
  surface: '#FFFFFF',     // kart / satir
  surfaceAlt: '#EFE8DC',  // ikincil yuzey, pasif alanlar
  border: '#E6DED1',
  ink: '#1C1C1E',         // ana yazi + ana buton
  inkSoft: '#57524A',     // ikincil yazi
  muted: '#9A928A',       // ipucu / placeholder
  onDark: '#FFFFFF',      // koyu/renkli zemindeki yazi

  coral: '#E4572E',       // vurgu
  green: '#2F6B4F',
  mustard: '#E0A526',
  blue: '#3D5A80',
  plum: '#8C4A5B',

  success: '#2E8B57',
  successSoft: '#DDF1E4',
  danger: '#D64545',
  dangerSoft: '#FBE4DF',
  warningSoft: '#FBF0D6',
}

// Kategori kartlari sirayla bu renkleri kullanir
export const cardPalette = [colors.green, colors.mustard, colors.coral, colors.blue, colors.plum]

// Alttaki yuzen menunun kapladigi yukseklik: sekme ekranlarinin icerigi bunun altinda kalmasin
export const TAB_BAR_SPACE = 110

export const radius = { sm: 12, md: 18, lg: 24, xl: 30, pill: 999 }

export const shadow = {
  shadowColor: '#1C1C1E',
  shadowOffset: { width: 0, height: 6 },
  shadowOpacity: 0.08,
  shadowRadius: 14,
  elevation: 4,
}

export const type = {
  display: { fontSize: 34, fontWeight: '900', color: colors.ink, letterSpacing: -1 },
  h1: { fontSize: 28, fontWeight: '900', color: colors.ink, letterSpacing: -0.8 },
  h2: { fontSize: 22, fontWeight: '900', color: colors.ink, letterSpacing: -0.5 },
  h3: { fontSize: 17, fontWeight: '800', color: colors.ink },
  body: { fontSize: 15, fontWeight: '500', color: colors.inkSoft, lineHeight: 22 },
  small: { fontSize: 13, fontWeight: '600', color: colors.muted },
}

// Quiz basligina gore ikon + renk (kategori kartlari, quiz ekrani)
const CATEGORY_RULES = [
  { match: /futbol|spor|basket|maç/i, icon: 'football', color: colors.green },
  { match: /tarih|osmanl|savaş/i, icon: 'library', color: colors.mustard },
  { match: /dizi|sinema|film|tv/i, icon: 'film', color: colors.coral },
  { match: /bilim|teknoloji|fizik|kimya|uzay/i, icon: 'flask', color: colors.blue },
  { match: /müzik|sanat/i, icon: 'musical-notes', color: colors.plum },
  { match: /coğrafya|dünya|ülke/i, icon: 'earth', color: colors.green },
  { match: /genel|kültür/i, icon: 'bulb', color: colors.plum },
]

export function categoryOf(quiz, index = 0) {
  const title = `${quiz?.title || ''} ${quiz?.description || ''}`
  const rule = CATEGORY_RULES.find((r) => r.match.test(quiz?.title || '')) ||
    CATEGORY_RULES.find((r) => r.match.test(title))
  return {
    icon: rule?.icon || 'help-circle',
    color: rule?.color || cardPalette[index % cardPalette.length],
  }
}

export default { colors, cardPalette, radius, shadow, type, categoryOf }
