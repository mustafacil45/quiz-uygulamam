import React, { useState } from 'react'
import { View, Text, TextInput, StyleSheet, Alert, KeyboardAvoidingView, Platform, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { MaterialIcons } from '@expo/vector-icons'
import api from '../api/client'
import { openLegal } from '../utils/moderation'

export default function RegisterScreen({ navigation }) {
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [saving, setSaving] = useState(false)
  const [accepted, setAccepted] = useState(false)

  const register = async () => {
    const name = username.trim()
    const mail = email.trim()

    if (name.length < 3) { Alert.alert('Eksik Bilgi', 'Kullanıcı adı en az 3 karakter olmalı.'); return }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) { Alert.alert('Eksik Bilgi', 'Geçerli bir e-posta adresi gir.'); return }
    if (password.length < 6) { Alert.alert('Zayıf Şifre', 'Şifre en az 6 karakter olmalı.'); return }
    if (!accepted) { Alert.alert('Koşullar', 'Kayıt olmak için Kullanım Koşulları ve Gizlilik Politikası\'nı kabul etmelisin.'); return }

    setSaving(true)
    try {
      const res = await api.post('/api/auth/register', { username: name, email: mail, password })
      console.log('registered', res.data)
      Alert.alert('Kayıt Başarılı', 'Hesabın oluşturuldu, şimdi giriş yapabilirsin.')
      navigation.navigate('Login')
    } catch (err) {
      // Gercek sebebi goster: "bu e-posta kayitli", "sunucuya ulasilamiyor" vb.
      const detail = err?.response?.data?.detail
      const message = typeof detail === 'string'
        ? detail
        : err?.response
          ? 'Kayıt yapılamadı, lütfen bilgilerini kontrol et.'
          : 'Sunucuya ulaşılamıyor. İnternet bağlantını kontrol edip tekrar dene.'
      console.warn('register error:', detail || err.message)
      Alert.alert('Kayıt Hatası', message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.card}>
            <Text style={styles.eyebrow}>TrendQuiz ⚡</Text>
            <Text style={styles.title}>Kayıt Ol</Text>
            <Text style={styles.subtitle}>Yeni hesabını oluştur, arenalara katıl ve quiz çözmeye başla.</Text>

            <TextInput
              style={styles.input}
              placeholder="Kullanıcı Adı"
              placeholderTextColor="#9A928A"
              value={username}
              onChangeText={setUsername}
              autoCapitalize="none"
              returnKeyType="next"
            />
            <TextInput
              style={styles.input}
              placeholder="E-posta"
              placeholderTextColor="#9A928A"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              returnKeyType="next"
            />
            <View style={styles.passwordWrap}>
              <TextInput
                style={styles.passwordInput}
                placeholder="Şifre"
                placeholderTextColor="#9A928A"
                secureTextEntry={!showPassword}
                value={password}
                onChangeText={setPassword}
                autoCapitalize="none"
              />
              <TouchableOpacity
                style={styles.eyeButton}
                onPress={() => setShowPassword((value) => !value)}
                accessibilityRole="button"
                accessibilityLabel={showPassword ? 'Şifreyi gizle' : 'Şifreyi göster'}
              >
                <MaterialIcons name={showPassword ? 'visibility-off' : 'visibility'} size={22} color="#E4572E" />
              </TouchableOpacity>
            </View>

            <View style={styles.termsRow}>
              <TouchableOpacity
                onPress={() => setAccepted((v) => !v)}
                style={[styles.checkbox, accepted && styles.checkboxOn]}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: accepted }}
                accessibilityLabel="Kullanım Koşulları ve Gizlilik Politikası'nı kabul ediyorum"
                hitSlop={10}
              >
                {accepted ? <MaterialIcons name="check" size={18} color="#FFFFFF" /> : null}
              </TouchableOpacity>
              <Text style={styles.termsText}>
                <Text style={styles.termsLink} onPress={() => openLegal('terms')}>Kullanım Koşulları</Text>'nı ve{' '}
                <Text style={styles.termsLink} onPress={() => openLegal('privacy')}>Gizlilik Politikası</Text>'nı okudum, kabul ediyorum. Uygunsuz içerik ve taciz kesinlikle yasaktır.
              </Text>
            </View>

            <TouchableOpacity style={[styles.primaryButton, saving && styles.disabled]} onPress={register} disabled={saving} activeOpacity={0.85}>
              {saving ? <ActivityIndicator color="#1C1C1E" /> : <Text style={styles.primaryButtonText}>Kayıt Ol</Text>}
            </TouchableOpacity>

            <TouchableOpacity style={styles.secondaryButton} onPress={() => navigation.navigate('Login')} activeOpacity={0.8}>
              <Text style={styles.secondaryButtonText}>Zaten hesabım var? Giriş Yap</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F5F0E8' },
  flex: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 28,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 24,
    borderWidth: 1.5,
    borderColor: 'rgba(28, 28, 30, 0.05)',
    shadowColor: '#1C1C1E',
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 8 },
    elevation: 5,
  },
  eyebrow: { color: '#E4572E', fontWeight: '900', marginBottom: 6, letterSpacing: 1 },
  title: { fontSize: 28, fontWeight: '800', color: '#1C1C1E' },
  subtitle: { color: '#57524A', fontSize: 14, marginTop: 6, marginBottom: 24, lineHeight: 20, fontWeight: '500' },
  input: {
    height: 52,
    borderWidth: 1.5,
    borderColor: '#E6DED1',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingHorizontal: 14,
    marginBottom: 14,
    fontSize: 15,
    color: '#1C1C1E',
    fontWeight: '500',
  },
  passwordWrap: {
    height: 52,
    borderWidth: 1.5,
    borderColor: '#E6DED1',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  passwordInput: { flex: 1, height: '100%', paddingHorizontal: 14, fontSize: 15, color: '#1C1C1E', fontWeight: '500' },
  eyeButton: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center' },
  primaryButton: { 
    backgroundColor: '#1C1C1E', borderRadius: 16, minHeight: 52, alignItems: 'center', justifyContent: 'center',
    shadowColor: '#1C1C1E', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.08, shadowRadius: 6,
    borderWidth: 1.5, borderColor: '#E6DED1'
  },
  primaryButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '800', letterSpacing: 0.5 },
  termsRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 18 },
  checkbox: {
    width: 24, height: 24, borderRadius: 7, borderWidth: 2, borderColor: '#1C1C1E',
    alignItems: 'center', justifyContent: 'center', marginTop: 1,
  },
  checkboxOn: { backgroundColor: '#E4572E', borderColor: '#E4572E' },
  termsText: { flex: 1, color: '#57524A', fontSize: 13, lineHeight: 19, fontWeight: '500' },
  termsLink: { color: '#E4572E', fontWeight: '800', textDecorationLine: 'underline' },
  secondaryButton: { minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: 12 },
  disabled: { opacity: 0.6 },
  secondaryButtonText: { color: '#E4572E', fontSize: 14, fontWeight: '800' },
})
