import React, { useCallback, useState } from 'react'
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Modal, FlatList, RefreshControl, KeyboardAvoidingView, Platform } from 'react-native'
import { useFocusEffect } from '@react-navigation/native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import api from '../api/client'
import { colors, radius, shadow, categoryOf } from '../theme'

// Duello lobisi: rakip bul, arkadasini davet et, kodla katil + istatistikler
export default function DuelHomeScreen({ navigation }) {
  const insets = useSafeAreaInsets()
  const [me, setMe] = useState(null)
  const [board, setBoard] = useState([])
  const [code, setCode] = useState('')
  const [pickerOpen, setPickerOpen] = useState(false)
  const [quizzes, setQuizzes] = useState([])
  const [refreshing, setRefreshing] = useState(false)

  const load = async () => {
    try {
      const [meRes, lbRes, qRes] = await Promise.all([
        api.get('/api/duel/me'),
        api.get('/api/duel/leaderboard'),
        api.get('/api/quiz/', { params: { scope: 'global' } }),
      ])
      setMe(meRes.data); setBoard(lbRes.data); setQuizzes(qRes.data)
    } catch (e) {
      console.log('duel home load error', e?.message)
    } finally {
      setRefreshing(false)
    }
  }
  useFocusEffect(useCallback(() => { load() }, []))

  const cleanCode = code.replace(/[^a-zA-Z0-9]/g, '').toUpperCase()
  const join = () => {
    if (cleanCode.length !== 6) return
    setCode('')
    navigation.navigate('DuelGame', { mode: 'join', code: cleanCode })
  }
  const invite = (quiz) => {
    setPickerOpen(false)
    navigation.navigate('DuelGame', { mode: 'invite', quizId: quiz.id, quizTitle: quiz.title })
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        style={styles.screen}
        contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 40 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load() }} tintColor={colors.coral} />}
      >
        {/* Ust kart */}
        <View style={styles.hero}>
          <Ionicons name="flash" size={150} color="rgba(255,255,255,0.08)" style={styles.heroIcon} />
          <Text style={styles.heroEyebrow}>CANLI DÜELLO</Text>
          <Text style={styles.heroTitle}>Aynı sorular,{'\n'}aynı anda.</Text>
          <Text style={styles.heroSub}>Hızlı ve doğru olan kazanır. Genel quiz puanın etkilenmez.</Text>
          <View style={styles.statRow}>
            <Stat value={me?.wins ?? 0} label="Galibiyet" color={colors.success} />
            <Stat value={me?.draws ?? 0} label="Beraberlik" color={colors.mustard} />
            <Stat value={me?.losses ?? 0} label="Mağlubiyet" color={colors.coral} />
          </View>
        </View>

        {/* Aksiyonlar */}
        <TouchableOpacity style={[styles.action, { backgroundColor: colors.coral }]} activeOpacity={0.85}
          onPress={() => navigation.navigate('DuelGame', { mode: 'random' })}>
          <View style={styles.actionIcon}><Ionicons name="shuffle" size={24} color={colors.coral} /></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.actionTitle}>Rakip Bul</Text>
            <Text style={styles.actionSub}>O an bekleyen biriyle eşleş, quiz rastgele</Text>
          </View>
          <Ionicons name="arrow-forward" size={20} color={colors.onDark} />
        </TouchableOpacity>

        <TouchableOpacity style={[styles.action, { backgroundColor: colors.blue }]} activeOpacity={0.85}
          onPress={() => setPickerOpen(true)}>
          <View style={styles.actionIcon}><Ionicons name="person-add" size={22} color={colors.blue} /></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.actionTitle}>Arkadaşını Davet Et</Text>
            <Text style={styles.actionSub}>Quizi sen seç, kodu arkadaşına gönder</Text>
          </View>
          <Ionicons name="arrow-forward" size={20} color={colors.onDark} />
        </TouchableOpacity>

        <View style={styles.joinCard}>
          <Text style={styles.joinTitle}>Kodla Katıl</Text>
          <View style={styles.joinRow}>
            <TextInput
              value={code}
              onChangeText={(t) => setCode(t.toUpperCase())}
              placeholder="ABC123"
              placeholderTextColor={colors.muted}
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={6}
              style={styles.joinInput}
              accessibilityLabel="Düello kodu"
              returnKeyType="go"
              onSubmitEditing={join}
            />
            <TouchableOpacity style={[styles.joinBtn, cleanCode.length !== 6 && { opacity: 0.4 }]} disabled={cleanCode.length !== 6} onPress={join} activeOpacity={0.85}>
              <Text style={styles.joinBtnText}>Katıl</Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.joinHint}>Oda quizleriyle düello için odaya gir, quizin yanındaki "Düello" butonuna bas.</Text>
        </View>

        {/* Son duellolar */}
        <Text style={styles.sectionTitle}>Son Düellolar</Text>
        {(me?.recent || []).length === 0 ? (
          <Text style={styles.empty}>Henüz düello yapmadın. İlk rakibini bul!</Text>
        ) : me.recent.map((r) => {
          const c = r.result === 'win' ? colors.success : r.result === 'draw' ? colors.mustard : colors.coral
          return (
            <View key={r.id} style={styles.row}>
              <View style={[styles.badge, { backgroundColor: c }]}>
                <Text style={styles.badgeText}>{r.result === 'win' ? 'G' : r.result === 'draw' ? 'B' : 'M'}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle} numberOfLines={1}>vs {r.opponent}</Text>
                <Text style={styles.rowSub} numberOfLines={1}>{r.quiz_title}{r.reason === 'forfeit' ? ' · hükmen' : ''}</Text>
              </View>
              <Text style={styles.rowScore}>{r.you} - {r.opponent_score}</Text>
            </View>
          )
        })}

        {/* Siralama */}
        <Text style={styles.sectionTitle}>Düello Sıralaması</Text>
        {board.length === 0 ? (
          <Text style={styles.empty}>Sıralama ilk galibiyetle başlayacak.</Text>
        ) : board.slice(0, 10).map((u, i) => (
          <View key={u.id} style={styles.row}>
            <Text style={styles.rank}>{i + 1}</Text>
            <Text style={[styles.rowTitle, { flex: 1 }]} numberOfLines={1}>{u.username}</Text>
            <Text style={styles.rowScore}>{u.wins} G</Text>
          </View>
        ))}
      </ScrollView>

      {/* Davet icin quiz secimi */}
      <Modal visible={pickerOpen} transparent animationType="slide" onRequestClose={() => setPickerOpen(false)}>
        <View style={styles.sheetBackdrop}>
          <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]} accessibilityViewIsModal>
            <View style={styles.sheetHead}>
              <Text style={styles.sheetTitle}>Hangi quizle düello?</Text>
              <TouchableOpacity onPress={() => setPickerOpen(false)} accessibilityLabel="Kapat" hitSlop={10}>
                <Ionicons name="close" size={26} color={colors.ink} />
              </TouchableOpacity>
            </View>
            <FlatList
              data={quizzes}
              keyExtractor={(q) => String(q.id)}
              renderItem={({ item, index }) => {
                const cat = categoryOf(item, index)
                return (
                  <TouchableOpacity style={styles.pickRow} onPress={() => invite(item)} activeOpacity={0.8}>
                    <View style={[styles.pickIcon, { backgroundColor: cat.color }]}>
                      <Ionicons name={cat.icon} size={18} color={colors.onDark} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.rowTitle} numberOfLines={1}>{item.title}</Text>
                      <Text style={styles.rowSub}>{Math.min(item.questions?.length || 0, 10)} soru</Text>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color={colors.muted} />
                  </TouchableOpacity>
                )
              }}
              ListEmptyComponent={<Text style={styles.empty}>Quiz bulunamadı.</Text>}
            />
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  )
}

function Stat({ value, label, color }) {
  return (
    <View style={styles.stat}>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },

  hero: { backgroundColor: colors.ink, borderRadius: radius.xl, padding: 22, overflow: 'hidden', ...shadow },
  heroIcon: { position: 'absolute', right: -24, top: -10 },
  heroEyebrow: { fontSize: 12, fontWeight: '900', color: colors.mustard, letterSpacing: 1.4 },
  heroTitle: { fontSize: 28, fontWeight: '900', color: colors.onDark, marginTop: 6, letterSpacing: -0.6 },
  heroSub: { fontSize: 14, fontWeight: '600', color: 'rgba(255,255,255,0.8)', marginTop: 6 },
  statRow: { flexDirection: 'row', gap: 10, marginTop: 18 },
  stat: { flex: 1, backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: radius.md, paddingVertical: 10, alignItems: 'center' },
  statValue: { fontSize: 22, fontWeight: '900' },
  statLabel: { fontSize: 11, fontWeight: '800', color: 'rgba(255,255,255,0.75)', marginTop: 2 },

  action: { flexDirection: 'row', alignItems: 'center', gap: 14, borderRadius: radius.xl, padding: 18, marginTop: 14, ...shadow },
  actionIcon: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.onDark, alignItems: 'center', justifyContent: 'center' },
  actionTitle: { fontSize: 18, fontWeight: '900', color: colors.onDark },
  actionSub: { fontSize: 13, fontWeight: '600', color: 'rgba(255,255,255,0.85)', marginTop: 2 },

  joinCard: { backgroundColor: colors.surface, borderRadius: radius.xl, padding: 18, marginTop: 14, ...shadow },
  joinTitle: { fontSize: 17, fontWeight: '900', color: colors.ink, marginBottom: 12 },
  joinRow: { flexDirection: 'row', gap: 10 },
  joinInput: {
    flex: 1, height: 52, borderRadius: radius.md, backgroundColor: colors.surfaceAlt, paddingHorizontal: 16,
    fontSize: 20, fontWeight: '900', letterSpacing: 4, color: colors.ink,
  },
  joinBtn: { height: 52, paddingHorizontal: 22, borderRadius: radius.md, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  joinBtnText: { color: colors.onDark, fontSize: 16, fontWeight: '900' },
  joinHint: { fontSize: 12, fontWeight: '600', color: colors.muted, marginTop: 10 },

  sectionTitle: { fontSize: 20, fontWeight: '900', color: colors.ink, marginTop: 28, marginBottom: 12 },
  empty: { fontSize: 14, fontWeight: '600', color: colors.muted },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surface, borderRadius: radius.lg, padding: 14, marginBottom: 8 },
  badge: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  badgeText: { color: colors.onDark, fontWeight: '900', fontSize: 15 },
  rowTitle: { fontSize: 15, fontWeight: '800', color: colors.ink },
  rowSub: { fontSize: 12, fontWeight: '600', color: colors.muted, marginTop: 2 },
  rowScore: { fontSize: 15, fontWeight: '900', color: colors.ink, fontVariant: ['tabular-nums'] },
  rank: { width: 24, fontSize: 16, fontWeight: '900', color: colors.inkSoft, textAlign: 'center' },

  sheetBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.bg, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, maxHeight: '75%', paddingHorizontal: 20, paddingTop: 18 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  sheetTitle: { fontSize: 20, fontWeight: '900', color: colors.ink },
  pickRow: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surface, borderRadius: radius.lg, padding: 14, marginBottom: 8 },
  pickIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
})
