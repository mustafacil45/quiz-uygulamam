import React from 'react'
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import { colors, shadow } from '../theme'

// Yigindaki ekranlarin ust cubugu. iOS'un kendi (native) geri tusu bazi cihazlarda
// dokunusa cevap vermedi; bu baslik JS tarafinda cizildigi icin Siralama ve Quiz
// ekranlarindaki yuvarlak geri tusuyla ayni sekilde calisir. Kaydirarak geri donme
// hareketi native olarak calismaya devam eder.
export default function AppHeader({ navigation, options, back }) {
  const insets = useSafeAreaInsets()
  const title = typeof options.title === 'string' ? options.title : ''

  return (
    <View style={[styles.wrap, { paddingTop: insets.top + 6 }]}>
      <View style={styles.side}>
        {back ? (
          <TouchableOpacity
            style={styles.circleBtn}
            onPress={() => navigation.goBack()}
            accessibilityRole="button"
            accessibilityLabel="Geri"
            hitSlop={10}
            activeOpacity={0.7}
          >
            <Ionicons name="arrow-back" size={22} color={colors.ink} />
          </TouchableOpacity>
        ) : null}
      </View>
      <Text style={styles.title} numberOfLines={1} accessibilityRole="header">{title}</Text>
      <View style={[styles.side, { alignItems: 'flex-end' }]}>
        {typeof options.headerRight === 'function' ? options.headerRight() : null}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 10,
    backgroundColor: colors.bg,
  },
  side: { width: 46 },
  circleBtn: {
    width: 46, height: 46, borderRadius: 23, backgroundColor: colors.surface,
    alignItems: 'center', justifyContent: 'center', ...shadow,
  },
  title: { flex: 1, textAlign: 'center', fontSize: 18, fontWeight: '800', color: colors.ink },
})
