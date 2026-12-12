import React, { useEffect, useState } from 'react'
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import { colors, radius } from '../theme'
import AsyncStorage from '@react-native-async-storage/async-storage'
import api from '../api/client'

// Acilista sunucunun cevabini en fazla bu kadar bekle; gec kalirsa (internet yok/yavas)
// kayitli oturumla yine iceri al, istekler baglanti gelince calisir.
const SESSION_CHECK_TIMEOUT_MS = 6000

export default function WelcomeScreen({ navigation }) {
    // Daha once giris yapildiysa (refresh token 90 gun gecerli) giris ekranini atla
    const [checking, setChecking] = useState(true)

    useEffect(() => {
        let active = true
        const goMain = () => { if (active) navigation.reset({ index: 0, routes: [{ name: 'Main' }] }) }

        ;(async () => {
            try {
                const [access, refresh] = await Promise.all([
                    AsyncStorage.getItem('access_token'),
                    AsyncStorage.getItem('refresh_token'),
                ])
                if (!access && !refresh) return

                // Access token'in suresi dolduysa client.js'teki interceptor refresh token ile yeniler.
                const verified = api.get('/api/users/me').then(() => 'ok')
                const timedOut = new Promise((resolve) => setTimeout(() => resolve('timeout'), SESSION_CHECK_TIMEOUT_MS))
                const result = await Promise.race([verified, timedOut])
                if (result === 'ok' || result === 'timeout') goMain()
            } catch (e) {
                // Sunucu cevap verdi ve oturumu reddetti (401: refresh token da gecersiz) → giris ekrani.
                // Cevap hic gelmediyse (agsiz) kayitli oturumla iceri al.
                if (!e?.response && (await AsyncStorage.getItem('access_token'))) goMain()
            } finally {
                if (active) setChecking(false)
            }
        })()

        return () => { active = false }
    }, [])

    if (checking) {
        return (
            <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
                <Text style={styles.brand}>TrendQuiz</Text>
                <ActivityIndicator size="large" color={colors.coral} style={{ marginTop: 24 }} />
            </View>
        )
    }

    return (
        <SafeAreaView style={styles.container}>
            <View style={styles.top}>
                <Text style={styles.brand}>TrendQuiz</Text>
                <Text style={styles.tagline}>Oyna, Öğren & Kazan</Text>
            </View>

            {/* Renkli sekillerle kurulan kompozisyon */}
            <View style={styles.art}>
                <View style={[styles.blob, styles.blobGreen]}>
                    <Ionicons name="football" size={42} color={colors.onDark} />
                </View>
                <View style={[styles.blob, styles.blobMustard]}>
                    <Ionicons name="trophy" size={56} color={colors.onDark} />
                </View>
                <View style={[styles.blob, styles.blobCoral]}>
                    <Ionicons name="film" size={40} color={colors.onDark} />
                </View>
                <View style={[styles.blob, styles.blobBlue]}>
                    <Ionicons name="flask" size={38} color={colors.onDark} />
                </View>
                <View style={styles.questionBubble}>
                    <Text style={styles.questionMark}>?</Text>
                </View>
            </View>

            <View style={styles.bottom}>
                <Text style={styles.title}>Bilgine güven</Text>
                <Text style={styles.subtitle}>Rakiplerini yen, quizleri çöz ve sıralamada zirveye çık.</Text>

                <TouchableOpacity style={styles.primary} onPress={() => navigation.navigate('Login')} activeOpacity={0.85}>
                    <Text style={styles.primaryText}>Giriş Yap</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.secondary} onPress={() => navigation.navigate('Register')} activeOpacity={0.85}>
                    <Text style={styles.secondaryText}>Kayıt Ol</Text>
                </TouchableOpacity>
            </View>
        </SafeAreaView>
    )
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: 24 },
    top: { alignItems: 'center', marginTop: 28 },
    brand: { fontSize: 52, fontWeight: '900', color: colors.ink, letterSpacing: -2 },
    tagline: { fontSize: 17, fontWeight: '700', color: colors.inkSoft, marginTop: 2, letterSpacing: 0.5 },

    art: { flex: 1, minHeight: 260, alignItems: 'center', justifyContent: 'center' },
    blob: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
    blobGreen: { width: 120, height: 120, borderRadius: 60, backgroundColor: colors.green, left: '6%', top: '14%' },
    blobMustard: { width: 160, height: 160, borderRadius: 48, backgroundColor: colors.mustard, transform: [{ rotate: '-8deg' }] },
    blobCoral: { width: 110, height: 110, borderRadius: 30, backgroundColor: colors.coral, right: '6%', top: '10%', transform: [{ rotate: '10deg' }] },
    blobBlue: { width: 100, height: 100, borderRadius: 50, backgroundColor: colors.blue, right: '14%', bottom: '8%' },
    questionBubble: {
        position: 'absolute', left: '16%', bottom: '10%', width: 64, height: 64, borderRadius: 32,
        backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center',
    },
    questionMark: { fontSize: 34, fontWeight: '900', color: colors.onDark, marginTop: -2 },

    bottom: { paddingBottom: 12 },
    title: { fontSize: 28, fontWeight: '900', color: colors.ink, textAlign: 'center', letterSpacing: -0.5 },
    subtitle: { fontSize: 16, fontWeight: '500', color: colors.inkSoft, textAlign: 'center', marginTop: 10, lineHeight: 23, marginBottom: 26 },
    primary: { backgroundColor: colors.ink, borderRadius: radius.pill, paddingVertical: 18, alignItems: 'center' },
    primaryText: { color: colors.onDark, fontSize: 17, fontWeight: '800' },
    secondary: {
        borderRadius: radius.pill, paddingVertical: 17, alignItems: 'center', marginTop: 12,
        borderWidth: 1.5, borderColor: colors.ink,
    },
    secondaryText: { color: colors.ink, fontSize: 17, fontWeight: '800' },
})
