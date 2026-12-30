import React, { useEffect, useState } from 'react'
import { View, Text, StyleSheet, FlatList, ActivityIndicator, TouchableOpacity } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import api from '../api/client'
import Avatar from '../components/Avatar'
import { openUserMenu } from '../utils/moderation'
import { colors, radius, shadow, type, cardPalette } from '../theme'

const MEDAL = { 1: colors.mustard, 2: '#A7A29A', 3: colors.coral }

export default function LeaderboardScreen({ navigation }) {
  const insets = useSafeAreaInsets()
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [meId, setMeId] = useState(null)

  const load = () => api.get('/api/users/leaderboard')
    .then((res) => setUsers(res.data))
    .catch((e) => console.log('Leaderboard err:', e))
    .finally(() => setLoading(false))

  useEffect(() => {
    load()
    api.get('/api/users/me').then((r) => setMeId(r.data.id)).catch(() => {})
  }, [])

  // Baskasinin satirina dokununca: sikayet et / engelle
  const userMenu = (u) => {
    if (u.user_id === meId) return
    openUserMenu({ id: u.user_id, username: u.username }, { onBlocked: load })
  }

  const top3 = users.filter((u) => u.rank <= 3)
  const rest = users.filter((u) => u.rank > 3)
  // Kursu sirasi: 2 - 1 - 3
  const podium = [2, 1, 3].map((r) => top3.find((u) => u.rank === r)).filter(Boolean)

  const header = (
    <View>
      <View style={styles.topBar}>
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
      </View>
      <Text style={styles.title}>Sıralama</Text>
      <Text style={styles.subtitle}>Genel sıralamada en yüksek puanlı oyuncular</Text>

      {podium.length > 0 && (
        <View style={styles.podium}>
          {podium.map((u) => {
            const first = u.rank === 1
            return (
              <TouchableOpacity key={u.user_id} style={[styles.podiumItem, first && styles.podiumFirst]}
                onPress={() => userMenu(u)} disabled={u.user_id === meId} activeOpacity={0.7}>
                {first && <Ionicons name="trophy" size={26} color={colors.mustard} style={{ marginBottom: 4 }} />}
                <View>
                  <Avatar uri={u.avatar_url} name={u.username} size={first ? 84 : 66} borderColor={MEDAL[u.rank]} />
                  <View style={[styles.rankDot, { backgroundColor: MEDAL[u.rank] }]}>
                    <Text style={styles.rankDotText}>{u.rank}</Text>
                  </View>
                </View>
                <Text style={[styles.podiumName, first && { fontSize: 17 }]} numberOfLines={1}>{u.username}</Text>
                <Text style={styles.podiumScore}>{u.score} puan</Text>
              </TouchableOpacity>
            )
          })}
        </View>
      )}
    </View>
  )

  if (loading) return <View style={styles.center}><ActivityIndicator size="large" color={colors.coral} /></View>

  return (
    <View style={styles.container}>
      <FlatList
        data={rest}
        keyExtractor={(u) => `${u.user_id}`}
        ListHeaderComponent={header}
        renderItem={({ item, index }) => (
          <TouchableOpacity style={styles.row} onPress={() => userMenu(item)} disabled={item.user_id === meId} activeOpacity={0.7}>
            <View style={styles.rankCircle}><Text style={styles.rankText}>{item.rank}</Text></View>
            <Avatar uri={item.avatar_url} name={item.username} size={44} borderColor={colors.surface} />
            <Text style={styles.rowName} numberOfLines={1}>{item.username}</Text>
            <View style={[styles.scoreBadge, { backgroundColor: cardPalette[index % cardPalette.length] }]}>
              <Text style={styles.scoreBadgeText}>{item.score}</Text>
            </View>
          </TouchableOpacity>
        )}
        ItemSeparatorComponent={() => <View style={styles.sep} />}
        ListEmptyComponent={users.length === 0 ? <Text style={styles.empty}>Henüz sıralama verisi yok. İlk quizi çözen sen ol!</Text> : null}
        contentContainerStyle={{ padding: 20, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 40 }}
        showsVerticalScrollIndicator={false}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.bg },
  topBar: { flexDirection: 'row', marginBottom: 14 },
  circleBtn: {
    width: 46, height: 46, borderRadius: 23, backgroundColor: colors.surface,
    alignItems: 'center', justifyContent: 'center', ...shadow,
  },
  title: { ...type.display },
  subtitle: { ...type.body, marginTop: 4 },

  podium: {
    flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-around',
    marginTop: 26, marginBottom: 22, paddingVertical: 20, backgroundColor: colors.surface, borderRadius: radius.xl, ...shadow,
  },
  podiumItem: { alignItems: 'center', flex: 1, paddingHorizontal: 4 },
  podiumFirst: { marginBottom: 14 },
  rankDot: {
    position: 'absolute', bottom: -6, alignSelf: 'center', width: 24, height: 24, borderRadius: 12,
    alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.surface,
  },
  rankDotText: { fontSize: 12, fontWeight: '900', color: colors.onDark },
  podiumName: { fontSize: 15, fontWeight: '800', color: colors.ink, marginTop: 12 },
  podiumScore: { fontSize: 12, fontWeight: '700', color: colors.muted, marginTop: 2 },

  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  sep: { height: 1, backgroundColor: colors.border },
  rankCircle: {
    width: 34, height: 34, borderRadius: 17, backgroundColor: colors.surface,
    alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border,
  },
  rankText: { fontSize: 14, fontWeight: '900', color: colors.inkSoft },
  rowName: { flex: 1, fontSize: 16, fontWeight: '800', color: colors.ink },
  scoreBadge: { minWidth: 52, height: 40, borderRadius: 20, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center' },
  scoreBadgeText: { fontSize: 14, fontWeight: '900', color: colors.onDark },
  empty: { ...type.body, textAlign: 'center', marginTop: 10 },
})
