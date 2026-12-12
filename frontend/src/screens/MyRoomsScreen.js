import React, { useEffect, useState } from 'react'
import { View, Text, FlatList, StyleSheet, ActivityIndicator, TouchableOpacity } from 'react-native'
import api from '../api/client'
import { MaterialIcons } from '@expo/vector-icons'

export default function MyRoomsScreen({ navigation }) {
    const [rooms, setRooms] = useState([])
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        const load = async () => {
            try {
                const res = await api.get('/api/users/me/rooms')
                setRooms(res.data)
            } catch (e) {
                console.log('Error loading rooms', e)
            } finally {
                setLoading(false)
            }
        }
        load()
    }, [])

    const renderItem = ({ item }) => (
        <TouchableOpacity 
            style={styles.card} 
            onPress={() => navigation.navigate('RoomDetail', { room: item })}
            activeOpacity={0.8}
        >
            <View style={styles.iconContainer}>
                <MaterialIcons name="meeting-room" size={36} color="#E4572E" />
            </View>
            <View style={styles.info}>
                <Text style={styles.roomName}>{item.name}</Text>
                <Text style={styles.details}>{item.is_private ? 'Özel Arena 🔒' : 'Herkese Açık 🌍'}</Text>
            </View>
            <View style={styles.badge}>
                <Text style={styles.badgeText}>{item.quizzes_count || 0} Quiz</Text>
            </View>
        </TouchableOpacity>
    )

    if (loading) return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#E4572E" />
      </View>
    )

    return (
        <View style={styles.container}>
            <FlatList
                data={rooms}
                keyExtractor={item => `${item.id}`}
                renderItem={renderItem}
                contentContainerStyle={{ padding: 16 }}
                ListEmptyComponent={<Text style={styles.empty}>Henüz katıldığınız bir arena bulunmuyor.</Text>}
            />
        </View>
    )
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#F5F0E8' },
    center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F5F0E8' },
    card: {
        flexDirection: 'row',
        backgroundColor: '#FFFFFF',
        padding: 16,
        borderRadius: 20,
        marginBottom: 12,
        alignItems: 'center',
        borderWidth: 1.5,
        borderColor: 'rgba(28, 28, 30, 0.05)',
        shadowColor: '#1C1C1E',
        shadowOpacity: 0.08,
        shadowRadius: 6,
        elevation: 3
    },
    iconContainer: { marginRight: 14 },
    info: { flex: 1 },
    roomName: { fontSize: 16, fontWeight: '800', color: '#1C1C1E' },
    details: { fontSize: 12, color: '#57524A', marginTop: 4, fontWeight: '500' },
    badge: { 
      backgroundColor: '#EFE8DC', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12,
      borderWidth: 1, borderColor: '#1C1C1E' 
    },
    badgeText: { color: '#E4572E', fontWeight: '800', fontSize: 11 },
    empty: { textAlign: 'center', marginTop: 60, color: '#9A928A', fontStyle: 'italic', fontWeight: '600' }
})
