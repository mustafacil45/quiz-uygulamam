import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl, TouchableOpacity } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import api from '../api/client';
import Avatar from '../components/Avatar';
import startQuiz from '../utils/startQuiz';
import { colors, radius, shadow, type, categoryOf, TAB_BAR_SPACE } from '../theme';

export default function DashboardScreen({ navigation }) {
    const [stats, setStats] = useState(null);
    const [user, setUser] = useState(null);
    const [globalQuizzes, setGlobalQuizzes] = useState([]);
    const [solvedQuizzes, setSolvedQuizzes] = useState(new Set());
    const [refreshing, setRefreshing] = useState(false);

    const loadData = async () => {
        try {
            const [statsRes, userRes, quizzesRes, solvedRes] = await Promise.all([
                api.get('/api/users/me/stats'),
                api.get('/api/users/me'),
                api.get('/api/quiz/', { params: { scope: 'global' } }),
                api.get('/api/users/me/quizzes')
            ]);
            setStats(statsRes.data);
            setUser(userRes.data);
            setGlobalQuizzes(quizzesRes.data);
            setSolvedQuizzes(new Set(solvedRes.data.map(item => item.quiz_id)));
        } catch (e) {
            console.log('Error loading dashboard:', e);
        } finally {
            setRefreshing(false);
        }
    };

    useFocusEffect(useCallback(() => { loadData(); }, []));

    const onRefresh = () => { setRefreshing(true); loadData(); };

    const solvedCount = globalQuizzes.filter(q => solvedQuizzes.has(q.id)).length;
    const nextQuiz = globalQuizzes.find(q => !solvedQuizzes.has(q.id));
    const progress = globalQuizzes.length ? solvedCount / globalQuizzes.length : 0;
    const nextCategory = nextQuiz ? categoryOf(nextQuiz) : null;

    return (
        <SafeAreaView style={styles.safe} edges={['top']}>
            <ScrollView
                contentContainerStyle={styles.content}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.coral} />}
                showsVerticalScrollIndicator={false}
            >
                {/* Ust bolum: selam + puan */}
                <View style={styles.topRow}>
                    <TouchableOpacity style={styles.hello} onPress={() => navigation.navigate('Profile')} activeOpacity={0.8}>
                        <Avatar uri={user?.avatar_url} name={user?.username} size={44} borderColor={colors.surface} />
                        <Text style={styles.helloText} numberOfLines={1}>Merhaba, {user?.username || 'Oyuncu'}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.scorePill} onPress={() => navigation.navigate('MyResults')} activeOpacity={0.8}>
                        <Ionicons name="trophy" size={18} color={colors.mustard} />
                        <Text style={styles.scorePillText}>{stats?.total_score || 0}</Text>
                    </TouchableOpacity>
                </View>
                <Text style={styles.headline}>Quize hazır{'\n'}mısın?</Text>

                {/* Gunun quizi */}
                <View style={[styles.hero, { backgroundColor: nextCategory?.color || colors.ink }]}>
                    <Ionicons
                        name={nextCategory?.icon || 'ribbon'}
                        size={150}
                        color="rgba(255,255,255,0.14)"
                        style={styles.heroIcon}
                    />
                    <Text style={styles.heroEyebrow}>{nextQuiz ? 'SIRADAKİ QUİZ' : 'HEPSİNİ BİTİRDİN'}</Text>
                    <Text style={styles.heroTitle} numberOfLines={2}>
                        {nextQuiz ? nextQuiz.title : 'Tüm quizler tamam!'}
                    </Text>
                    <Text style={styles.heroSub} numberOfLines={2}>
                        {nextQuiz
                            ? `${nextQuiz.questions?.length || 0} soruyu cevapla, puanını topla`
                            : 'Sıralamada nerede olduğuna bak'}
                    </Text>
                    {globalQuizzes.length > 0 && (
                        <View style={styles.progressRow}>
                            <View style={styles.progressTrack}>
                                <View style={[styles.progressFill, { width: `${Math.round(progress * 100)}%` }]} />
                            </View>
                            <Text style={styles.progressText}>{solvedCount}/{globalQuizzes.length}</Text>
                        </View>
                    )}
                    <TouchableOpacity
                        style={styles.heroBtn}
                        activeOpacity={0.85}
                        onPress={() => nextQuiz ? startQuiz(navigation, nextQuiz, false) : navigation.navigate('Leaderboard')}
                    >
                        <Text style={styles.heroBtnText}>{nextQuiz ? 'Şimdi Oyna' : 'Sıralamaya Bak'}</Text>
                        <Ionicons name="arrow-forward" size={16} color={colors.onDark} />
                    </TouchableOpacity>
                </View>

                {/* Istatistikler */}
                <View style={styles.statsRow}>
                    <StatChip icon="checkmark-done" color={colors.green} value={stats?.solved_quizzes || 0} label="Çözülen" onPress={() => navigation.navigate('MyResults')} />
                    <StatChip icon="star" color={colors.mustard} value={stats?.total_score || 0} label="Puan" onPress={() => navigation.navigate('MyResults')} />
                    <StatChip icon="people" color={colors.blue} value={stats?.joined_rooms || 0} label="Oda" onPress={() => navigation.navigate('MyRooms')} />
                </View>

                {/* Canli duello */}
                <TouchableOpacity style={styles.duelCard} activeOpacity={0.85} onPress={() => navigation.navigate('DuelHome')}
                    accessibilityRole="button" accessibilityLabel="Canlı Düello">
                    <View style={styles.duelIcon}><Ionicons name="flash" size={24} color={colors.ink} /></View>
                    <View style={{ flex: 1 }}>
                        <Text style={styles.duelTitle}>Canlı Düello</Text>
                        <Text style={styles.duelSub}>Rakibinle aynı soruları aynı anda çöz</Text>
                    </View>
                    <Ionicons name="arrow-forward" size={20} color={colors.onDark} />
                </TouchableOpacity>

                {/* Kategoriler */}
                <View style={styles.sectionHead}>
                    <Text style={styles.sectionTitle}>Kategoriler</Text>
                    <TouchableOpacity onPress={() => navigation.navigate('Quizzes')} hitSlop={10}>
                        <Text style={styles.seeAll}>Tümü</Text>
                    </TouchableOpacity>
                </View>
                {globalQuizzes.length === 0 ? (
                    <Text style={styles.emptyText}>Henüz yayınlanmış bir quiz yok.</Text>
                ) : (
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.catRow}>
                        {globalQuizzes.map((quiz, i) => {
                            const cat = categoryOf(quiz, i);
                            const solved = solvedQuizzes.has(quiz.id);
                            return (
                                <TouchableOpacity
                                    key={quiz.id}
                                    style={[styles.catCard, { backgroundColor: cat.color }]}
                                    activeOpacity={0.85}
                                    onPress={() => startQuiz(navigation, quiz, solved)}
                                >
                                    <View style={styles.catTop}>
                                        <Ionicons name={cat.icon} size={26} color={colors.onDark} />
                                        {solved && <Ionicons name="checkmark-circle" size={20} color={colors.onDark} />}
                                    </View>
                                    <Text style={styles.catTitle} numberOfLines={2}>{quiz.title}</Text>
                                    <Text style={styles.catMeta}>{quiz.questions?.length || 0} Soru</Text>
                                </TouchableOpacity>
                            );
                        })}
                    </ScrollView>
                )}

                {/* Hizli erisim */}
                <Text style={[styles.sectionTitle, { marginTop: 28, marginBottom: 14 }]}>Keşfet</Text>
                <View style={styles.quickRow}>
                    <QuickCard icon="podium" title="Sıralama" sub="Liderlik tablosu" color={colors.mustard} onPress={() => navigation.navigate('Leaderboard')} />
                    <QuickCard icon="add-circle" title="Oda Kur" sub="Arkadaşlarınla yarış" color={colors.blue} onPress={() => navigation.navigate('Rooms')} />
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}

function StatChip({ icon, color, value, label, onPress }) {
    return (
        <TouchableOpacity style={styles.statChip} onPress={onPress} activeOpacity={0.8}>
            <View style={[styles.statIcon, { backgroundColor: color }]}>
                <Ionicons name={icon} size={16} color={colors.onDark} />
            </View>
            <View>
                <Text style={styles.statValue}>{value}</Text>
                <Text style={styles.statLabel}>{label}</Text>
            </View>
        </TouchableOpacity>
    );
}

function QuickCard({ icon, title, sub, color, onPress }) {
    return (
        <TouchableOpacity style={styles.quickCard} onPress={onPress} activeOpacity={0.85}>
            <View style={[styles.quickIcon, { backgroundColor: color }]}>
                <Ionicons name={icon} size={22} color={colors.onDark} />
            </View>
            <Text style={styles.quickTitle}>{title}</Text>
            <Text style={styles.quickSub}>{sub}</Text>
        </TouchableOpacity>
    );
}

const styles = StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.bg },
    content: { padding: 20, paddingBottom: TAB_BAR_SPACE },

    topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    hello: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, marginRight: 12 },
    helloText: { fontSize: 16, fontWeight: '700', color: colors.inkSoft, flexShrink: 1 },
    scorePill: {
        flexDirection: 'row', alignItems: 'center', gap: 6,
        backgroundColor: colors.surface, paddingHorizontal: 14, paddingVertical: 10, borderRadius: radius.pill, ...shadow,
    },
    scorePillText: { fontSize: 16, fontWeight: '900', color: colors.ink },
    headline: { ...type.display, marginTop: 14, marginBottom: 20, lineHeight: 38 },

    duelCard: {
        flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.ink,
        borderRadius: radius.xl, padding: 16, marginTop: 16, ...shadow,
    },
    duelIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.mustard, alignItems: 'center', justifyContent: 'center' },
    duelTitle: { fontSize: 17, fontWeight: '900', color: colors.onDark },
    duelSub: { fontSize: 13, fontWeight: '600', color: 'rgba(255,255,255,0.75)', marginTop: 2 },
    hero: { borderRadius: radius.xl, padding: 22, overflow: 'hidden', ...shadow },
    heroIcon: { position: 'absolute', right: -20, bottom: -24 },
    heroEyebrow: { fontSize: 12, fontWeight: '900', color: 'rgba(255,255,255,0.8)', letterSpacing: 1.2 },
    heroTitle: { fontSize: 26, fontWeight: '900', color: colors.onDark, marginTop: 6, letterSpacing: -0.5, maxWidth: '80%' },
    heroSub: { fontSize: 14, fontWeight: '600', color: 'rgba(255,255,255,0.88)', marginTop: 6, maxWidth: '75%' },
    progressRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 16, maxWidth: '75%' },
    progressTrack: { flex: 1, height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.3)', overflow: 'hidden' },
    progressFill: { height: '100%', borderRadius: 4, backgroundColor: colors.onDark },
    progressText: { fontSize: 13, fontWeight: '800', color: colors.onDark },
    heroBtn: {
        flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start',
        backgroundColor: colors.ink, paddingHorizontal: 22, paddingVertical: 13, borderRadius: radius.pill, marginTop: 18,
    },
    heroBtnText: { color: colors.onDark, fontSize: 15, fontWeight: '800' },

    statsRow: { flexDirection: 'row', gap: 10, marginTop: 16 },
    statChip: {
        flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8,
        backgroundColor: colors.surface, borderRadius: radius.md, padding: 12, ...shadow,
    },
    statIcon: { width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
    statValue: { fontSize: 16, fontWeight: '900', color: colors.ink },
    statLabel: { fontSize: 11, fontWeight: '700', color: colors.muted },

    sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 28, marginBottom: 14 },
    sectionTitle: { ...type.h2 },
    seeAll: { fontSize: 14, fontWeight: '700', color: colors.inkSoft },
    emptyText: { ...type.body },

    catRow: { gap: 12, paddingRight: 20 },
    catCard: { width: 140, height: 150, borderRadius: radius.lg, padding: 16, justifyContent: 'space-between' },
    catTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
    catTitle: { fontSize: 17, fontWeight: '900', color: colors.onDark, letterSpacing: -0.3 },
    catMeta: { fontSize: 12, fontWeight: '700', color: 'rgba(255,255,255,0.85)' },

    quickRow: { flexDirection: 'row', gap: 12 },
    quickCard: { flex: 1, backgroundColor: colors.surface, borderRadius: radius.lg, padding: 16, ...shadow },
    quickIcon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
    quickTitle: { ...type.h3 },
    quickSub: { ...type.small, marginTop: 2 },
});
