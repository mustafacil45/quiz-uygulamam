import React, { useEffect, useState } from 'react'
import { View, Text, FlatList, Modal, TextInput, Button, StyleSheet, ActivityIndicator, Alert, TouchableOpacity, SectionList, SafeAreaView } from 'react-native'
import RoomListItem from '../components/RoomListItem'
import FAB from '../components/FAB'
import api from '../api/client'
import services from '../api/services'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { useIsFocused } from '@react-navigation/native'
import { Ionicons } from '@expo/vector-icons'
import { type } from '../theme'

export default function RoomsScreen({ navigation }) {
  const [sections, setSections] = useState([])
  const [showCreate, setShowCreate] = useState(false)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [maxPlayers, setMaxPlayers] = useState('4')
  const [creating, setCreating] = useState(false)
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const isFocused = useIsFocused()

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchQuery)
    }, 500)
    return () => clearTimeout(t)
  }, [searchQuery])

  useEffect(() => {
    if (isFocused) {
      loadData()
    }
  }, [isFocused, debouncedSearch])

  useEffect(() => {
    if (isFocused) {
      loadData()
    }
  }, [isFocused])

  const loadData = async () => {
    try {
      setLoading(true)
      // 1. Get Me (to know my ID)
      const meRes = await api.get('/api/users/me')
      const myId = meRes.data.id

      // 2. Get All Rooms (with search)
      const allRes = await api.get('/api/rooms/', { params: { q: debouncedSearch } })
      const allRooms = allRes.data

      // 3. Get Joined Rooms
      const joinedRes = await api.get('/api/users/me/rooms')
      const joinedRooms = joinedRes.data
      const joinedIds = new Set() // actually just approved
      const approvedIds = new Set()
      const pendingIds = new Set()

      joinedRooms.forEach(r => {
        if (r.status === 'pending') pendingIds.add(r.id)
        else {
          approvedIds.add(r.id)
          joinedIds.add(r.id)
        }
      })

      // Categorize
      const created = []
      const joined = []
      const others = []

      allRooms.forEach(room => {
        if (room.host_id === myId) {
          created.push(room)
        } else if (approvedIds.has(room.id)) {
          joined.push(room)
        } else {
          if (pendingIds.has(room.id)) {
            room.myStatus = 'pending'
          }
          others.push(room)
        }
      })

      const newSections = [
        { title: 'Kurduğum Arenalar 👑', data: created },
        { title: 'Katıldığım Arenalar 🔥', data: joined },
        { title: 'Diğer Arenalar ⚔️', data: others }
      ].filter(s => s.data.length > 0)

      setSections(newSections)
    } catch (err) {
      console.warn('loadData rooms error', err)
    } finally {
      setLoading(false)
    }
  }

  const openCreate = async () => {
    try {
      const token = await AsyncStorage.getItem('access_token')
      if (!token) {
        Alert.alert('Giriş Gerekiyor', 'Oda oluşturmak için lütfen giriş yapın', [
          { text: 'İptal', style: 'cancel' },
          { text: 'Giriş Yap', onPress: () => navigation.navigate('Login') }
        ])
        return
      }
      setShowCreate(true)
    } catch (e) {
      console.warn('openCreate auth check failed', e)
      setShowCreate(true)
    }
  }

  const createRoom = async () => {
    setCreating(true)
    try {
      if (!name || name.trim().length === 0) {
        Alert.alert('Eksik Bilgi', 'Lütfen oda adı girin.')
        setCreating(false)
        return
      }
      const payload = { name, is_private: false }
      const created = await services.createRoom(payload)
      loadData()
      setShowCreate(false)
    } catch (err) {
      console.warn('createRoom', err)
      Alert.alert('Hata', 'Oda oluşturulamadı.')
    } finally {
      setCreating(false)
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#F5F0E8' }}>
      <View style={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: 4 }}>
        <Text style={{ ...type.display }}>Odalar</Text>
        <Text style={{ ...type.body, marginTop: 4, marginBottom: 14 }}>Arkadaşlarınla yarış, oda kur ya da koda göre katıl</Text>
        <View style={[styles.searchContainer, { flexDirection: 'row', alignItems: 'center' }]}>
          <Ionicons name="search" size={18} color="#9A928A" style={{ marginLeft: 8 }} />
          <TextInput
            style={[styles.searchBar, { flex: 1 }]}
            placeholder="Oda ara (isim veya kod)"
            placeholderTextColor="#9A928A"
            value={searchQuery}
            onChangeText={(text) => setSearchQuery(text.toUpperCase())}
            autoCapitalize="characters"
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')} style={{ padding: 8 }}>
              <View style={{ backgroundColor: '#EFE8DC', borderRadius: 12, width: 24, height: 24, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="close" size={14} color="#1C1C1E" />
              </View>
            </TouchableOpacity>
          )}
        </View>
      </View>
      {loading ? (
        <ActivityIndicator size="large" color="#E4572E" style={{ marginTop: 50 }} />
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(item) => item.id + ''}
          renderItem={({ item }) => (
            <RoomListItem room={item} onPress={(r) => navigation.navigate('RoomDetail', { room: r })} />
          )}
          renderSectionHeader={({ section: { title } }) => (
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>{title.toUpperCase()}</Text>
            </View>
          )}
          contentContainerStyle={{ padding: 8, paddingBottom: 190 }}
          ListEmptyComponent={<Text style={{ textAlign: 'center', marginTop: 40, color: '#57524A', fontWeight: '600' }}>Aramaya uygun oda bulunamadı.</Text>}
        />
      )}

      <FAB onPress={openCreate} label='+' />

      <Modal visible={showCreate} animationType='slide' transparent>
        <View style={styles.modalWrap}>
          <View style={styles.modal} accessibilityViewIsModal>
            <Text style={styles.modalTitle}>Yeni Arena Kur 🚀</Text>
            <TextInput 
              placeholder='Arena Adı' 
              placeholderTextColor="#9A928A" 
              style={styles.input} 
              value={name} 
              onChangeText={setName} 
            />
            <TextInput 
              placeholder='Açıklama' 
              placeholderTextColor="#9A928A" 
              style={styles.input} 
              value={description} 
              onChangeText={setDescription} 
            />

            {creating ? (
              <View style={{ padding: 12 }}>
                <ActivityIndicator size='small' color='#E4572E' />
              </View>
            ) : (
              <TouchableOpacity onPress={createRoom} style={styles.primaryBtn} activeOpacity={0.85}>
                <Text style={styles.primaryBtnText}>ARENAYI KUR ⚡</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity onPress={() => setShowCreate(false)} style={styles.cancelBtn} activeOpacity={0.85}>
              <Text style={styles.cancelBtnText}>İPTAL ET</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  modalWrap: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', alignItems: 'center' },
  modal: { 
    backgroundColor: '#FFFFFF', padding: 24, borderRadius: 24, width: '90%',
    borderWidth: 1.5, borderColor: '#E6DED1',
  },
  modalTitle: { fontSize: 20, fontWeight: '800', color: '#1C1C1E', marginBottom: 16, textAlign: 'center' },
  input: { 
    backgroundColor: '#FFFFFF', padding: 14, borderRadius: 14, marginBottom: 12,
    borderWidth: 1, borderColor: '#E6DED1', color: '#1C1C1E', fontWeight: '500' 
  },
  primaryBtn: { 
    backgroundColor: '#E4572E', padding: 16, borderRadius: 16, alignItems: 'center', marginTop: 8,
    shadowColor: '#1C1C1E', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.08, shadowRadius: 6,
  },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '800', letterSpacing: 0.5 },
  cancelBtn: { backgroundColor: '#EFE8DC', padding: 14, borderRadius: 14, alignItems: 'center', marginTop: 10 },
  cancelBtnText: { color: '#E4572E', fontWeight: '700' },
  sectionHeader: { backgroundColor: '#F5F0E8', paddingVertical: 12, paddingHorizontal: 20 },
  sectionTitle: { fontSize: 11, fontWeight: '800', color: '#57524A', letterSpacing: 1.5 },
  searchContainer: {
    backgroundColor: '#FFFFFF', borderRadius: 18,
    borderWidth: 1.5, borderColor: '#E6DED1',
    paddingHorizontal: 8,
  },
  searchBar: { padding: 12, fontSize: 14, color: '#1C1C1E', fontWeight: '500' }
})
