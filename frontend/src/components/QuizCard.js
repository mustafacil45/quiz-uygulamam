import React from 'react'
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { colors, radius, shadow, categoryOf } from '../theme'

// Buyuk renkli quiz karti: baslik, aciklama, soru sayisi, oynat butonu
export default function QuizCard({ quiz, onStart, isSolved, index = 0, fullWidth = true }) {
  const cat = categoryOf(quiz, index)
  const count = quiz.questions?.length || 0
  return (
    <TouchableOpacity
      style={[styles.card, { backgroundColor: cat.color }, !fullWidth && styles.compact]}
      onPress={() => onStart && onStart(quiz)}
      activeOpacity={0.88}
    >
      <Ionicons name={cat.icon} size={130} color="rgba(255,255,255,0.13)" style={styles.bgIcon} />

      <View style={styles.row}>
        <View style={styles.textCol}>
          <Text style={styles.title} numberOfLines={2}>{quiz.title}</Text>
          <Text style={styles.desc} numberOfLines={2}>{quiz.description || 'Bilgini sına, puanını topla.'}</Text>
        </View>
        <View style={styles.playBtn}>
          <Ionicons name={isSolved && !quiz.is_retakeable ? 'checkmark' : 'play'} size={22} color={colors.ink} style={!isSolved && { marginLeft: 3 }} />
        </View>
      </View>

      <View style={styles.footer}>
        <View style={styles.metaChip}>
          <Ionicons name="document-text-outline" size={14} color={colors.onDark} />
          <Text style={styles.metaText}>{count} Soru</Text>
        </View>
        {isSolved && (
          <View style={styles.metaChip}>
            <Ionicons name="checkmark-circle" size={14} color={colors.onDark} />
            <Text style={styles.metaText}>Tamamlandı</Text>
          </View>
        )}
      </View>
    </TouchableOpacity>
  )
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.xl, padding: 20, minHeight: 150, overflow: 'hidden', justifyContent: 'space-between', ...shadow },
  compact: { width: 260 },
  bgIcon: { position: 'absolute', right: -16, bottom: -22 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  textCol: { flex: 1 },
  title: { fontSize: 24, fontWeight: '900', color: colors.onDark, letterSpacing: -0.5 },
  desc: { fontSize: 14, fontWeight: '600', color: 'rgba(255,255,255,0.88)', marginTop: 6, lineHeight: 19 },
  playBtn: {
    width: 52, height: 52, borderRadius: 26, backgroundColor: colors.surface,
    alignItems: 'center', justifyContent: 'center',
  },
  footer: { flexDirection: 'row', gap: 8, marginTop: 18 },
  metaChip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: 'rgba(0,0,0,0.16)', paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.pill,
  },
  metaText: { fontSize: 12, fontWeight: '800', color: colors.onDark },
})
