import React, { useEffect, useState } from 'react'
import { View, Text, FlatList, StyleSheet, ActivityIndicator, TouchableOpacity } from 'react-native'
import api from '../api/client'
import { Ionicons } from '@expo/vector-icons'
import { parseServerDate } from '../utils/date'

export default function MyResultsScreen({ navigation }) {
    const [results, setResults] = useState([])
    const [user, setUser] = useState(null)
    const [loading, setLoading] = useState(true)

    const getLevel = (p) => {
        if (p >= 95) return 'Uzman (C2)';
        if (p >= 85) return 'İleri (C1)';
        if (p >= 70) return 'İyi (B2)';
        if (p >= 55) return 'Orta (B1)';
        if (p >= 40) return 'Temel (A2)';
        return 'Başlangıç (A1)';
    }

    useEffect(() => {
        const load = async () => {
            try {
                const [res, userRes] = await Promise.all([
                    api.get('/api/users/me/quizzes'),
                    api.get('/api/users/me')
                ])
                setResults(res.data)
                setUser(userRes.data)
            } catch (e) {
                console.log('Error loading results', e)
            } finally {
                setLoading(false)
            }
        }
        load()
    }, [])

    const renderItem = ({ item }) => {
        const maxScore = item.total_questions * 100
        const percentage = maxScore > 0
            ? Math.round((item.score / maxScore) * 100)
            : 0

        const isGood = percentage >= 50;

        return (
            <TouchableOpacity 
                style={styles.card} 
                onPress={() => navigation.navigate('Certificate', { result: item, user })}
                activeOpacity={0.8}
            >
                <View style={styles.iconContainer}>
                    <Ionicons 
                        name="checkmark-circle" 
                        size={40} 
                        color={isGood ? "#2E8B57" : "#D64545"} 
                    />
                </View>
                <View style={styles.info}>
                    <Text style={styles.quizTitle}>{item.quiz_title}</Text>
                    {item.room_name && item.room_name !== 'Genel' && (
                        <Text style={{ fontSize: 12, color: '#E4572E', fontWeight: '700', marginTop: 2 }}>
                          Oda: {item.room_name}
                        </Text>
                    )}
                    <Text style={styles.date}>
                      {parseServerDate(item.created_at).toLocaleDateString()} {parseServerDate(item.created_at).toLocaleTimeString().slice(0, 5)}
                    </Text>
                </View>
                <View style={styles.scoreContainer}>
                    <Text style={styles.score}>{item.score} / {maxScore}</Text>
                    <Text style={[styles.percentage, { color: isGood ? '#2E8B57' : '#D64545' }]}>
                      %{percentage} - {getLevel(percentage)}
                    </Text>
                </View>
            </TouchableOpacity>
        )
    }

    if (loading) return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#E4572E" />
      </View>
    )

    return (
        <View style={styles.container}>
            <FlatList
                data={results}
                keyExtractor={item => `${item.id}`}
                renderItem={renderItem}
                contentContainerStyle={{ padding: 16 }}
                ListEmptyComponent={<Text style={styles.empty}>Henüz çözülen quiz bulunmuyor.</Text>}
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
    quizTitle: { fontSize: 16, fontWeight: '800', color: '#1C1C1E' },
    date: { fontSize: 11, color: '#57524A', marginTop: 6, fontWeight: '500' },
    scoreContainer: { alignItems: 'flex-end' },
    score: { fontSize: 16, fontWeight: '900', color: '#E0A526' },
    percentage: { fontSize: 11, marginTop: 4, fontWeight: '700' },
    empty: { textAlign: 'center', marginTop: 60, color: '#9A928A', fontStyle: 'italic', fontWeight: '600' }
})
