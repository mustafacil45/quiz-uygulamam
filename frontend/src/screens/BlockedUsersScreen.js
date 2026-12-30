import React, { useCallback, useEffect, useState } from 'react'
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, Alert } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import api from '../api/client'
import Avatar from '../components/Avatar'
import { colors, shadow } from '../theme'

// Engellenen kullanicilar ve engeli kaldirma (Ayarlar -> Engellenen Kullanicilar)
export default function BlockedUsersScreen() {
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)

  const load = useCallback(() => {
    api.get('/api/moderation/blocks')
      .then((r) => setUsers(r.data))
      .catch(() => Alert.alert('Hata', 'Liste yüklenemedi.'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => { load() }, [load])

  const unblock = async (u) => {
    try {
      await api.delete(`/api/moderation/blocks/${u.id}`)
      setUsers((list) => list.filter((x) => x.id !== u.id))
    } catch (e) {
      Alert.alert('Hata', 'Engel kaldırılamadı, tekrar dene.')
    }
  }

  if (loading) return <View style={styles.center}><ActivityIndicator size="large" color={colors.coral} /></View>

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <FlatList
        data={users}
        keyExtractor={(u) => `${u.id}`}
        contentContainerStyle={{ padding: 20 }}
        ListEmptyComponent={<Text style={styles.empty}>Engellediğin kimse yok. Bir kullanıcıyı sıralamada, odada veya düello sonunda adına dokunarak engelleyebilirsin.</Text>}
        renderItem={({ item }) => (
          <View style={styles.row}>
            <Avatar uri={item.avatar_url} name={item.username} size={42} borderColor={colors.surface} />
            <Text style={styles.name} numberOfLines={1}>{item.username}</Text>
            <TouchableOpacity style={styles.btn} onPress={() => unblock(item)} activeOpacity={0.8}
              accessibilityLabel={`${item.username} engelini kaldır`}>
              <Text style={styles.btnText}>Engeli Kaldır</Text>
            </TouchableOpacity>
          </View>
        )}
      />
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.bg },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surface,
    padding: 12, borderRadius: 18, marginBottom: 10, ...shadow,
  },
  name: { flex: 1, fontSize: 16, fontWeight: '800', color: colors.ink },
  btn: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 12, backgroundColor: colors.ink },
  btnText: { color: colors.onDark, fontWeight: '800', fontSize: 13 },
  empty: { color: colors.muted, fontSize: 14, textAlign: 'center', marginTop: 30, lineHeight: 21, fontWeight: '600' },
})
