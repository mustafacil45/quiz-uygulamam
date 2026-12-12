import React, { useEffect, useState, useCallback } from 'react'
import { View, Text, StyleSheet, FlatList, ActivityIndicator } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useFocusEffect } from '@react-navigation/native';
import api from '../api/client'
import QuizCard from '../components/QuizCard'
import startQuiz from '../utils/startQuiz'
import { colors, type, TAB_BAR_SPACE } from '../theme'


export default function QuizzesScreen({ navigation }) {
    const [quizzes, setQuizzes] = useState([])
    const [solvedIds, setSolvedIds] = useState(new Set())
    const [loading, setLoading] = useState(true)

    const loadQuizzes = async () => {
        try {
            setLoading(true)
            const [allRes, solvedRes] = await Promise.all([
                api.get('/api/quiz/', { params: { scope: 'global' } }),
                api.get('/api/users/me/quizzes')
            ])

            setQuizzes(allRes.data)
            const ids = new Set(solvedRes.data.map(r => r.quiz_id))
            setSolvedIds(ids)
        } catch (err) {
            console.log('Error loading quizzes:', err)
        } finally {
            setLoading(false)
        }
    }

    useFocusEffect(
        useCallback(() => {
            loadQuizzes()
        }, [])
    );

    const renderItem = ({ item, index }) => (
        <QuizCard
            quiz={item}
            index={index}
            isSolved={solvedIds.has(item.id)}
            onStart={(quiz) => startQuiz(navigation, quiz, solvedIds.has(quiz.id))}
        />
    )

    return (
        <SafeAreaView style={styles.container} edges={['top']}>
            {loading ? (
                <ActivityIndicator size="large" color={colors.coral} style={{ marginTop: 50 }} />
            ) : (
                <FlatList
                    data={quizzes}
                    keyExtractor={(i) => `${i.id}`}
                    renderItem={renderItem}
                    ItemSeparatorComponent={() => <View style={{ height: 14 }} />}
                    ListHeaderComponent={
                        <View style={styles.header}>
                            <Text style={styles.title}>Quizler</Text>
                            <Text style={styles.subtitle}>
                                {quizzes.length} quiz · {solvedIds.size ? `${quizzes.filter(q => solvedIds.has(q.id)).length} tanesini çözdün` : 'hadi ilkini çöz'}
                            </Text>
                        </View>
                    }
                    ListEmptyComponent={<Text style={styles.empty}>Henüz yayınlanmış bir quiz yok.</Text>}
                    contentContainerStyle={{ padding: 20, paddingBottom: TAB_BAR_SPACE }}
                    showsVerticalScrollIndicator={false}
                />
            )}
        </SafeAreaView>
    )
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.bg },
    header: { marginBottom: 18 },
    title: { ...type.display },
    subtitle: { ...type.body, marginTop: 4 },
    empty: { ...type.body, textAlign: 'center', marginTop: 40 },
})
