import { openUserMenu, reportContent, confirmBlock } from '../utils/moderation'
import { Ionicons } from '@expo/vector-icons'
import React, { useState, useEffect, useCallback } from 'react'
import { View, Text, FlatList, StyleSheet, ActivityIndicator, RefreshControl, Alert, SafeAreaView, TouchableOpacity } from 'react-native'
import services from '../api/services'
import api from '../api/client'
import { useIsFocused } from '@react-navigation/native'

export default function RoomDetailScreen({ route, navigation }) {
  const [currentRoom, setCurrentRoom] = useState(route.params?.room || {})
  const [participants, setParticipants] = useState([])
  const [started, setStarted] = useState(false)
  const [countdown, setCountdown] = useState(0)
  const [quizzes, setQuizzes] = useState([])
  const [requests, setRequests] = useState([])
  const [leaderboard, setLeaderboard] = useState([])
  const [loading, setLoading] = useState(false)
  const [amHost, setAmHost] = useState(false)
  const [canCreate, setCanCreate] = useState(false)
  const isFocused = useIsFocused()
  const [solvedIds, setSolvedIds] = useState(new Set())
  const [myStatus, setMyStatus] = useState('loading')
  const [openDuels, setOpenDuels] = useState([]) // odadaki bekleyen duello davetleri
  const [me, setMe] = useState(null)

  const joinRoom = useCallback(async () => {
    if (!currentRoom?.id) return
    try {
      const res = await api.post(`/api/rooms/${currentRoom.id}/join`)
      if (res.data.status === 'pending') {
        Alert.alert('İstek Gönderildi', 'Katılma isteğiniz oda sahibine iletildi.')
        setMyStatus('pending')
      } else if (res.data.status === 'already_joined') {
        setMyStatus('approved')
        loadRoomData()
      }
    } catch (e) {
      console.log('Join room error (might be already joined)', e)
    }
  }, [currentRoom?.id])

  const loadRoomData = useCallback(async () => {
    if (!currentRoom?.id) return
    setLoading(true)
    try {
      const [roomsRes, solvedRes, partsRes, meRes, lbRes] = await Promise.all([
        services.fetchRooms(),
        api.get('/api/users/me/quizzes'),
        api.get(`/api/rooms/${currentRoom.id}/participants`),
        api.get('/api/users/me'),
        api.get(`/api/rooms/${currentRoom.id}/leaderboard`)
      ])

      setLeaderboard(lbRes.data)

      const r = roomsRes.find((x) => Number(x.id) === Number(currentRoom.id))
      if (r) {
        setQuizzes(r.quizzes || [])
        setCurrentRoom(r) // Update local room state with fresh data
        // Set header title to the fetched room name
        if (r.name) {
          navigation.setOptions({ title: r.name })
        }
      }

      const ids = new Set(solvedRes.data.map(q => q.quiz_id))
      setSolvedIds(ids)

      setParticipants(partsRes.data)

      try {
        const duelRes = await api.get('/api/duel/open', { params: { room_id: currentRoom.id } })
        setOpenDuels(duelRes.data)
      } catch (e) {
        setOpenDuels([]) // uye degilse 403: liste bos
      }

      const myId = meRes.data.id
      setMe(meRes.data)
      setAmHost(myId === r?.host_id)

      if (r && myId === r.host_id) {
        setCanCreate(true)
        setMyStatus('approved')
        try {
          const reqRes = await api.get(`/api/rooms/${currentRoom.id}/requests`)
          setRequests(reqRes.data)
        } catch (e) {
          console.log('fetch requests error', e)
        }
      } else {
        const meInParts = partsRes.data.find(p => p.id === myId)
        setCanCreate(meInParts?.can_create_quiz === true)
        try {
          const myRoomsRes = await api.get('/api/users/me/rooms')
          const myMembership = myRoomsRes.data.find(mr => mr.id === currentRoom.id)
          setMyStatus(myMembership ? myMembership.status : 'none')
        } catch (e) { 
          setMyStatus('none')
        }
      }

    } catch (e) {
      console.warn('loadRoomData error', e?.response || e?.message)
    } finally {
      setLoading(false)
    }
  }, [currentRoom?.id])

  useEffect(() => {
    let t
    if (started && countdown > 0) {
      t = setInterval(() => setCountdown((c) => c - 1), 1000)
    } else if (started && countdown === 0) {
      setStarted(false)
      if (quizzes && quizzes.length > 0) {
        navigation.navigate('QuizSolve', { quizId: quizzes[0].id })
      } else {
        Alert.alert('Uyarı', 'Bu odada çözülecek quiz yok!')
      }
    }
    return () => clearInterval(t)
  }, [started, countdown, quizzes])

  useEffect(() => {
    if (isFocused) {
      loadRoomData()
    }
  }, [isFocused, loadRoomData])

  // Engellenen kisi oda sahibiyse oda artik gorunmez: geri don; degilse listeleri yenile
  const afterBlock = (userId) => () => {
    if (userId === currentRoom?.host_id) navigation.goBack()
    else loadRoomData()
  }

  // Sag ust "..." menusu: odayi ya da oda sahibini sikayet et / engelle (oda sahibine gosterilmez)
  useEffect(() => {
    if (!currentRoom?.id || amHost || myStatus === 'loading') {
      navigation.setOptions({ headerRight: undefined })
      return
    }
    const hostName = participants.find((p) => p.id === currentRoom.host_id)?.username || 'Oda sahibi'
    const host = { id: currentRoom.host_id, username: hostName }
    const openRoomMenu = () => Alert.alert(currentRoom.name, undefined, [
      { text: 'Odayı Şikayet Et', onPress: () => reportContent('room', currentRoom.id, currentRoom.name) },
      { text: 'Oda Sahibini Şikayet Et', onPress: () => reportContent('user', host.id, hostName) },
      { text: 'Oda Sahibini Engelle', style: 'destructive', onPress: () => confirmBlock(host, () => navigation.goBack()) },
      { text: 'Vazgeç', style: 'cancel' },
    ])
    navigation.setOptions({
      headerRight: () => (
        <TouchableOpacity onPress={openRoomMenu} style={styles.menuBtn} hitSlop={10}
          accessibilityRole="button" accessibilityLabel="Oda seçenekleri" activeOpacity={0.7}>
          <Ionicons name="ellipsis-horizontal" size={22} color="#1C1C1E" />
        </TouchableOpacity>
      ),
    })
  }, [currentRoom?.id, currentRoom?.host_id, currentRoom?.name, amHost, myStatus, participants])

  const startQuiz = () => {
    if (!quizzes || quizzes.length === 0) {
      Alert.alert('Uyarı', 'Lütfen önce odaya bir quiz ekleyin.')
      loadRoomData()
      return
    }
    const firstQuiz = quizzes[0]
    checkAndStart(firstQuiz)
  }

  const checkAndStart = (quiz) => {
    const alreadySolved = solvedIds.has(quiz.id)
    if (alreadySolved) {
      if (!quiz.is_retakeable) {
        Alert.alert('Tamamlandı', 'Bu quizi daha önce çözdünüz.')
        return
      }

      const scoring = quiz.scoring_mode || 'first_score'
      const msg = scoring === 'best_score'
        ? 'Bu quiz tekrar çözülebilir. Yeni denemelerinizde en yüksek puanınız güncellenecektir. Tekrar çözmek istiyor musunuz?'
        : 'Bu quiz tekrar çözülebilir ancak ilk tamamladığınız puan korunacaktır. Tekrar çözmek istiyor musunuz?'

      Alert.alert(
        'Tekrar Çöz ⚡',
        msg,
        [
          { text: 'İptal', style: 'cancel' },
          { text: 'Tekrar Çöz', onPress: () => navigation.navigate('QuizSolve', { quizId: quiz.id, isRetake: true }) }
        ]
      )
      return
    }
    navigation.navigate('QuizSolve', { quizId: quiz.id, isRetake: false })
  }

  const handleRequest = async (userId, action) => {
    try {
      await api.post(`/api/rooms/${currentRoom.id}/requests`, { user_id: userId, action })
      loadRoomData()
    } catch (e) {
      Alert.alert('Hata', 'İşlem başarısız')
    }
  }

  const togglePermission = async (userId, currentVal) => {
    try {
      await api.post(`/api/rooms/${currentRoom.id}/permissions`, { user_id: userId, can_create_quiz: !currentVal })
      loadRoomData()
    } catch (e) {
      Alert.alert('Hata', 'Yetki değiştirilemedi')
    }
  }

  const deleteQuiz = (quizId) => {
    Alert.alert(
      'Quizi Sil',
      'Bu quizi silmek istediğinize emin misiniz? Bu işlem geri alınamaz.',
      [
        { text: 'İptal', style: 'cancel' },
        { 
          text: 'Sil', 
          style: 'destructive',
          onPress: async () => {
            try {
              await api.delete(`/api/quiz/${quizId}`)
              Alert.alert('Başarılı', 'Quiz silindi.')
              loadRoomData()
            } catch (e) {
              Alert.alert('Hata', e?.response?.data?.detail || 'Quiz silinirken bir hata oluştu.')
            }
          }
        }
      ]
    )
  }

  const deleteRoom = () => {
    if (!currentRoom?.id || !amHost) return

    Alert.alert(
      'Odayı Sil',
      'Bu odayı silmek istediğine emin misin?',
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Sil',
          style: 'destructive',
          onPress: async () => {
            try {
              await api.delete(`/api/rooms/${currentRoom.id}`)
              Alert.alert('Silindi', 'Oda silindi.')
              navigation.goBack()
            } catch (e) {
              Alert.alert('Hata', e?.response?.data?.detail || 'Oda silinemedi.')
            }
          }
        }
      ]
    )
  }

  if (!loading && myStatus === 'none') {
    return (
      <SafeAreaView style={[styles.container, { justifyContent: 'center', alignItems: 'center', padding: 24 }]}>
        <Text style={{ fontSize: 64, marginBottom: 24 }}>👋</Text>
        <Text style={{ color: '#1C1C1E', fontSize: 24, fontWeight: '900', textAlign: 'center', marginBottom: 12 }}>
          {currentRoom?.name}
        </Text>
        <Text style={{ color: '#57524A', fontSize: 16, textAlign: 'center', marginBottom: 32, lineHeight: 24 }}>
          Bu arenanın bir parçası değilsiniz. İçerideki quizleri görebilmek ve çözebilmek için arenaya katılmak ister misiniz?
        </Text>
        <TouchableOpacity style={[styles.mainStartBtn, { width: '100%', marginBottom: 16 }]} onPress={joinRoom} activeOpacity={0.85}>
          <Text style={styles.mainStartBtnText}>KATILMA İSTEĞİ GÖNDER 🚀</Text>
        </TouchableOpacity>
        <TouchableOpacity style={{ padding: 16 }} onPress={() => navigation.goBack()} activeOpacity={0.7}>
          <Text style={{ color: '#E4572E', fontWeight: '800', fontSize: 15 }}>Vazgeç ve Geri Dön</Text>
        </TouchableOpacity>
      </SafeAreaView>
    )
  }

  if (!loading && myStatus === 'pending') {
    return (
      <SafeAreaView style={[styles.container, { justifyContent: 'center', alignItems: 'center', padding: 24 }]}>
        <Text style={{ fontSize: 64, marginBottom: 24 }}>⏳</Text>
        <Text style={{ color: '#1C1C1E', fontSize: 22, fontWeight: '900', textAlign: 'center', marginBottom: 12 }}>
          Katılım İsteği Beklemede
        </Text>
        <Text style={{ color: '#57524A', fontSize: 16, textAlign: 'center', marginBottom: 32, lineHeight: 24 }}>
          Oda sahibinin ({currentRoom?.name}) isteğinizi onaylaması bekleniyor. Onaylandığında arenaya erişebileceksiniz.
        </Text>
        <TouchableOpacity style={[styles.actionCardBtn, { backgroundColor: '#EFE8DC', borderColor: '#1C1C1E', width: '100%' }]} onPress={() => navigation.goBack()} activeOpacity={0.85}>
          <Text style={{ color: '#E4572E', fontWeight: '800', fontSize: 15, textAlign: 'center' }}>Ana Sayfaya Dön</Text>
        </TouchableOpacity>
      </SafeAreaView>
    )
  }

  return (
    <SafeAreaView style={styles.container}>
      <FlatList
        data={quizzes}
        keyExtractor={(q) => `${q.id}`}
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={loadRoomData} tintColor="#E4572E" />
        }
        ListHeaderComponent={
          <>
            {currentRoom?.code && (
              <Text style={[styles.codeLabel, { marginTop: 12 }]}>
                Arena Kodu: <Text style={styles.codeText}>{currentRoom.code}</Text>
              </Text>
            )}

            {/* Participants */}
            <View style={styles.sectionBox}>
              <Text style={styles.sub}>👥 Katılımcılar ({participants.length})</Text>
              {participants.length === 0 ? (
                <Text style={styles.emptyText}>Kimse yok.</Text>
              ) : (
                <View>
                  {participants.map((p, i) => (
                    <View key={i} style={styles.partRow}>
                      <TouchableOpacity
                        style={{ flex: 1 }}
                        disabled={p.id === me?.id}
                        onPress={() => openUserMenu(p, { onBlocked: afterBlock(p.id) })}
                        accessibilityLabel={p.id === me?.id ? p.username : `${p.username}, şikayet et veya engelle`}
                        activeOpacity={0.6}
                      >
                        <Text style={styles.partText}>
                          {p.username} {p.id === currentRoom.host_id ? '👑' : ''}
                        </Text>
                      </TouchableOpacity>
                      {amHost && p.id !== currentRoom.host_id && (
                        <TouchableOpacity 
                          onPress={() => togglePermission(p.id, p.can_create_quiz)} 
                          style={[styles.permBtn, p.can_create_quiz && styles.permBtnActive]}
                          activeOpacity={0.7}
                        >
                          <Text style={[styles.permText, p.can_create_quiz && { color: '#FFFFFF' }]}>
                            {p.can_create_quiz ? 'Quiz Yetkisi Var ⚡' : 'Yetki Ver'}
                          </Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  ))}
                </View>
              )}
            </View>

            {/* Leaderboard */}
            <View style={styles.sectionBox}>
              <Text style={styles.sub}>🏆 Arena Sıralaması</Text>
              {leaderboard.length === 0 ? (
                <Text style={styles.emptyText}>Henüz skor kaydı bulunmuyor.</Text>
              ) : (
                leaderboard.map((l, i) => {
                  let rankBg = '#EFE8DC';
                  let rankColor = '#E4572E';
                  if (l.rank === 1) { rankBg = '#E0A526'; rankColor = '#FFFFFF'; }
                  else if (l.rank === 2) { rankBg = '#57524A'; rankColor = '#FFFFFF'; }
                  else if (l.rank === 3) { rankBg = '#b45309'; rankColor = '#1C1C1E'; }

                  return (
                    <TouchableOpacity
                      key={i}
                      style={styles.lbRow}
                      disabled={l.user_id === me?.id}
                      onPress={() => openUserMenu({ id: l.user_id, username: l.username }, { onBlocked: afterBlock(l.user_id) })}
                      activeOpacity={0.6}
                    >
                      <View style={[styles.rankBadge, { backgroundColor: rankBg }]}>
                        <Text style={[styles.rankText, { color: rankColor }]}>#{l.rank}</Text>
                      </View>
                      <Text style={styles.lbName}>{l.username}</Text>
                      <Text style={styles.lbScore}>{l.score}p</Text>
                    </TouchableOpacity>
                  )
                })
              )}
            </View>

            {/* Join Requests */}
            {requests.length > 0 && (
              <View style={[styles.sectionBox, { borderColor: '#ea580c' }]}>
                <Text style={[styles.sub, { color: '#E4572E' }]}>⏳ Katılma İstekleri ({requests.length})</Text>
                {requests.map((r, i) => (
                  <View key={i} style={styles.reqItem}>
                    <Text style={styles.reqName}>{r.username}</Text>
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <TouchableOpacity 
                        onPress={() => handleRequest(r.id, 'approve')} 
                        style={[styles.actionBtn, { backgroundColor: '#2E8B57' }]}
                        activeOpacity={0.7}
                      >
                        <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 11 }}>Kabul</Text>
                      </TouchableOpacity>
                      <TouchableOpacity 
                        onPress={() => handleRequest(r.id, 'reject')} 
                        style={[styles.actionBtn, { backgroundColor: '#D64545' }]}
                        activeOpacity={0.7}
                      >
                        <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 11 }}>Red</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ))}
              </View>
            )}

            {openDuels.length > 0 && (
              <View style={[styles.sectionBox, { borderColor: '#3D5A80', marginTop: 16 }]}>
                <Text style={[styles.sub, { color: '#3D5A80' }]}>⚔️ Açık Düellolar ({openDuels.length})</Text>
                {openDuels.map((d) => (
                  <View key={d.code} style={styles.reqItem}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.reqName}>{d.mine ? 'Senin davetin' : d.host}</Text>
                      <Text style={{ color: '#57524A', fontSize: 12, fontWeight: '600' }}>{d.quiz_title}</Text>
                    </View>
                    {!d.mine && (
                      <TouchableOpacity
                        onPress={() => navigation.navigate('DuelGame', { mode: 'join', code: d.code })}
                        style={[styles.actionBtn, { backgroundColor: '#3D5A80' }]}
                        activeOpacity={0.7}
                        accessibilityLabel={`${d.host} düellosuna katıl`}
                      >
                        <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 11 }}>Katıl</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                ))}
              </View>
            )}

            <Text style={[styles.sub, { marginTop: 24, paddingLeft: 4 }]}>📝 Bu Arenadaki Quizler</Text>
          </>
        }
        ListEmptyComponent={
          !loading && <Text style={styles.emptyText}>Henüz quiz eklenmemiş.</Text>
        }
        renderItem={({ item }) => {
          const isSolved = solvedIds.has(item.id)
          const blocked = isSolved && !item.is_retakeable
          return (
            <View style={[styles.quizCard, blocked && { opacity: 0.6 }]}>
              <View style={{ flex: 1 }}>
                <Text style={styles.quizTitle}>
                  {item.title} {isSolved ? '✅' : ''}
                </Text>
                {item.description ? <Text style={styles.quizDesc}>{item.description}</Text> : null}
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                {!canCreate && (
                  <TouchableOpacity
                    onPress={() => reportContent('quiz', item.id, `"${item.title}"`)}
                    style={styles.flagBtn}
                    hitSlop={8}
                    accessibilityLabel={`${item.title} quizini şikayet et`}
                    activeOpacity={0.7}
                  >
                    <Ionicons name="flag-outline" size={16} color="#9A928A" />
                  </TouchableOpacity>
                )}
                {canCreate && (
                  <TouchableOpacity 
                    onPress={() => deleteQuiz(item.id)}
                    style={[styles.quizBtn, { backgroundColor: 'rgba(214, 69, 69, 0.15)', marginRight: 8 }]}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.quizBtnText, { color: '#D64545' }]}>SİL</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  onPress={() => navigation.navigate('DuelGame', { mode: 'invite', quizId: item.id, quizTitle: item.title })}
                  style={[styles.quizBtn, { backgroundColor: '#3D5A80', marginRight: 8 }]}
                  activeOpacity={0.8}
                  accessibilityLabel={`${item.title} ile düello`}
                >
                  <Text style={styles.quizBtnText}>DÜELLO</Text>
                </TouchableOpacity>
                <TouchableOpacity 
                  onPress={() => checkAndStart(item)} 
                  disabled={blocked}
                  style={[styles.quizBtn, isSolved ? (item.is_retakeable ? styles.quizBtnSolve : styles.quizBtnSolved) : styles.quizBtnSolve]}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.quizBtnText, blocked && { color: '#2E8B57' }]}>
                    {blocked ? 'Çözüldü' : (isSolved && item.is_retakeable ? 'TEKRAR ÇÖZ 🔄' : 'ÇÖZ ⚡')}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          )
        }}
        contentContainerStyle={{ padding: 12, paddingBottom: 200 }}
      />

      {/* Footer Actions */}
      <View style={styles.footer}>
        {started ? (
          <Text style={styles.countdown}>BAŞLIYOR: {countdown}</Text>
        ) : (
          <TouchableOpacity onPress={startQuiz} style={styles.mainStartBtn} activeOpacity={0.85}>
            <Text style={styles.mainStartBtnText}>HEMEN BAŞLA (İLK QUIZ) 🔥</Text>
          </TouchableOpacity>
        )}
        <View style={{ height: 8 }} />
        {canCreate && (
          <TouchableOpacity 
            onPress={() => navigation.navigate('QuizCreator', { roomId: currentRoom?.id })} 
            style={[styles.actionCardBtn, { backgroundColor: '#EFE8DC', borderColor: '#1C1C1E' }]}
            activeOpacity={0.85}
          >
            <Text style={{ color: '#E4572E', fontWeight: '800', fontSize: 13 }}>+ QUIZ EKLE</Text>
          </TouchableOpacity>
        )}
        {amHost && (
          <>
            <View style={{ height: 8 }} />
            <TouchableOpacity 
              onPress={deleteRoom} 
              style={[styles.actionCardBtn, { backgroundColor: '#FBE4DF', borderColor: '#D64545' }]}
              activeOpacity={0.85}
            >
              <Text style={{ color: '#D64545', fontWeight: '800', fontSize: 13 }}>ARENAYI SİL 🗑️</Text>
            </TouchableOpacity>
          </>
        )}
      </View>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F0E8' },
  title: { fontSize: 28, fontWeight: '800', color: '#1C1C1E', marginBottom: 4 },
  codeLabel: { fontSize: 13, color: '#57524A', marginBottom: 16 },
  codeText: { fontWeight: '800', color: '#E4572E' },
  sub: { fontSize: 16, fontWeight: '800', color: '#1C1C1E', marginBottom: 12 },
  sectionBox: { 
    backgroundColor: '#FFFFFF', padding: 16, borderRadius: 24, marginTop: 12,
    borderWidth: 1.5, borderColor: 'rgba(28, 28, 30, 0.05)',
  },
  countdown: { fontSize: 20, fontWeight: '900', color: '#D64545', textAlign: 'center', padding: 12, letterSpacing: 1 },
  footer: { position: 'absolute', bottom: 16, left: 16, right: 16 },
  reqItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#E6DED1' },
  reqName: { fontSize: 15, fontWeight: '700', color: '#1C1C1E' },
  partRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderColor: '#E6DED1' },
  partText: { color: '#1C1C1E', fontWeight: '700', fontSize: 15 },
  permBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10, backgroundColor: '#EFE8DC' },
  permBtnActive: { backgroundColor: '#2E8B57' },
  permText: { fontSize: 11, color: '#E4572E', fontWeight: '800' },
  emptyText: { color: '#9A928A', fontStyle: 'italic', paddingVertical: 4, fontWeight: '600' },
  
  lbRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderColor: '#E6DED1', gap: 12 },
  rankBadge: { width: 28, height: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  rankText: { fontSize: 12, fontWeight: '900' },
  lbName: { flex: 1, fontSize: 14, color: '#1C1C1E', fontWeight: '700' },
  lbScore: { fontSize: 14, fontWeight: '800', color: '#E4572E' },

  actionBtn: { borderRadius: 10, paddingVertical: 8, paddingHorizontal: 14 },
  
  quizCard: { 
    flexDirection: 'row', alignItems: 'center', gap: 12,
    padding: 16, backgroundColor: '#FFFFFF', marginVertical: 6, borderRadius: 20,
    borderWidth: 1.5, borderColor: 'rgba(28, 28, 30, 0.05)',
    shadowColor: '#1C1C1E', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.08, shadowRadius: 6
  },
  quizTitle: { fontWeight: '800', color: '#1C1C1E', fontSize: 16 },
  quizDesc: { color: '#57524A', marginTop: 4, fontSize: 13, fontWeight: '500' },
  quizBtn: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: 12 },
  flagBtn: { padding: 6, marginRight: 4 },
  menuBtn: {
    width: 46, height: 46, borderRadius: 23, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center',
    shadowColor: '#1C1C1E', shadowOpacity: 0.08, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 3,
  },
  quizBtnSolve: { backgroundColor: '#1C1C1E' },
  quizBtnSolved: { backgroundColor: 'rgba(46, 139, 87, 0.12)' },
  quizBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 11 },

  mainStartBtn: { 
    backgroundColor: '#2E8B57', padding: 16, borderRadius: 18, alignItems: 'center',
    shadowColor: '#1C1C1E', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.08, shadowRadius: 8,
    borderWidth: 1.5, borderColor: '#2E8B57'
  },
  mainStartBtnText: { color: '#FFFFFF', fontWeight: '900', fontSize: 14, letterSpacing: 0.5 },
  actionCardBtn: {
    padding: 16, borderRadius: 18, alignItems: 'center', borderWidth: 1.5,
  }
})
