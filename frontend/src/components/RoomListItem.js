import React from 'react'
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native'

export default function RoomListItem({ room, onPress }) {
  const isPending = room.myStatus === 'pending';
  return (
    <TouchableOpacity 
      style={[styles.item, isPending && { opacity: 0.7 }]} 
      onPress={() => onPress && onPress(room)} 
      disabled={isPending}
      activeOpacity={0.8}
    >
      <View style={styles.left}>
        <Text style={styles.name}>
          {room.name}{' '}
          <Text style={{ fontWeight: '800', fontSize: 11, color: '#E4572E' }}>
            #{room.code}
          </Text>
        </Text>
        <Text style={styles.meta}>
          👥 {room.participant_count || 0} Oyuncu • {room.is_private ? 'Özel 🔒' : 'Açık 🔓'}
        </Text>
      </View>
      <View style={styles.right}>
        <Text style={[styles.join, isPending && { color: '#9A928A' }]}>
          {isPending ? 'Onay Bekliyor ⏳' : 'GİR ⚡'}
        </Text>
      </View>
    </TouchableOpacity>
  )
}

const styles = StyleSheet.create({
  item: { 
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', 
    padding: 16, backgroundColor: '#FFFFFF', borderRadius: 20, 
    marginVertical: 6, marginHorizontal: 8, 
    borderWidth: 1.5, borderColor: 'rgba(28, 28, 30, 0.05)',
    shadowColor: '#1C1C1E', shadowOffset: { width: 0, height: 4 }, 
    shadowOpacity: 0.08, shadowRadius: 6,
    elevation: 3
  },
  left: {},
  name: { fontSize: 16, fontWeight: '800', color: '#1C1C1E' },
  meta: { fontSize: 12, color: '#57524A', marginTop: 6, fontWeight: '500' },
  join: { color: '#2E8B57', fontWeight: '800', fontSize: 13, letterSpacing: 0.5 },
})
