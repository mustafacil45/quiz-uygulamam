import React, { useEffect, useState } from 'react'
import { View, Text, StyleSheet, Switch, TouchableOpacity, Alert, ScrollView, Platform } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import Constants from 'expo-constants'
import * as Haptics from 'expo-haptics'
import api from '../api/client'
import { openLegal } from '../utils/moderation'
import { loadSettings, saveSettings, DEFAULT_SETTINGS, clearSession } from '../utils/settings'

export default function SettingsScreen({ navigation }) {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    loadSettings().then(setSettings)
  }, [])

  const toggleHaptics = async (value) => {
    const next = await saveSettings({ haptics: value })
    setSettings(next)
    if (value) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
  }

  const confirmDelete = () => {
    Alert.alert(
      'Hesabı Sil',
      'Hesabın kapatılır ve bir daha giriş yapamazsın. Skorların sıralamada "silinen kullanıcı" olarak kalır. Bu işlem geri alınamaz.',
      [
        { text: 'Vazgeç', style: 'cancel' },
        { text: 'Hesabımı Sil', style: 'destructive', onPress: deleteAccount },
      ]
    )
  }

  const deleteAccount = async () => {
    setDeleting(true)
    try {
      await api.delete('/api/users/me')
      await clearSession()
      navigation.reset({ index: 0, routes: [{ name: 'Welcome' }] })
    } catch (err) {
      const msg = err?.response?.data?.detail
      Alert.alert('Hata', typeof msg === 'string' ? msg : 'Hesap silinemedi. Tekrar dene.')
      setDeleting(false)
    }
  }

  const version = Constants.expoConfig?.version || '1.0.0'

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Text style={styles.sectionTitle}>QUIZ DENEYİMİ</Text>
        <View style={styles.group}>
          <View style={styles.row}>
            <View style={[styles.iconWrap, { backgroundColor: 'rgba(228, 87, 46, 0.15)' }]}>
              <Ionicons name="phone-portrait-outline" size={20} color="#E4572E" />
            </View>
            <View style={styles.rowText}>
              <Text style={styles.rowTitle}>Titreşim</Text>
              <Text style={styles.rowHint}>Doğru ve yanlış cevapta kısa titreşim</Text>
            </View>
            <Switch
              value={settings.haptics}
              onValueChange={toggleHaptics}
              trackColor={{ false: '#E6DED1', true: '#E4572E' }}
              thumbColor={Platform.OS === 'android' ? (settings.haptics ? '#1C1C1E' : '#57524A') : undefined}
              ios_backgroundColor="#E6DED1"
            />
          </View>
        </View>

        <Text style={styles.sectionTitle}>GÜVENLİK VE GİZLİLİK</Text>
        <View style={styles.group}>
          <LinkRow icon="hand-left-outline" title="Engellenen Kullanıcılar" onPress={() => navigation.navigate('BlockedUsers')} />
          <View style={styles.divider} />
          <LinkRow icon="shield-checkmark-outline" title="Gizlilik Politikası" onPress={() => openLegal('privacy')} external />
          <View style={styles.divider} />
          <LinkRow icon="document-text-outline" title="Kullanım Koşulları" onPress={() => openLegal('terms')} external />
          <View style={styles.divider} />
          <LinkRow icon="help-buoy-outline" title="Destek ve İletişim" onPress={() => openLegal('support')} external />
        </View>

        <Text style={styles.sectionTitle}>HAKKINDA</Text>
        <View style={styles.group}>
          <View style={styles.row}>
            <View style={[styles.iconWrap, { backgroundColor: 'rgba(61, 90, 128, 0.15)' }]}>
              <Ionicons name="information-circle-outline" size={20} color="#3D5A80" />
            </View>
            <View style={styles.rowText}>
              <Text style={styles.rowTitle}>Sürüm</Text>
            </View>
            <Text style={styles.rowValue}>{version}</Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>TEHLİKELİ BÖLGE</Text>
        <TouchableOpacity style={[styles.dangerButton, deleting && styles.disabled]} onPress={confirmDelete} disabled={deleting} activeOpacity={0.85}>
          <Ionicons name="trash-outline" size={20} color="#D64545" />
          <Text style={styles.dangerText}>{deleting ? 'Siliniyor…' : 'Hesabımı Sil'}</Text>
        </TouchableOpacity>
        <Text style={styles.dangerHint}>Hesabın kapatılır, bilgilerin silinir; skorların anonim olarak kalır.</Text>
      </ScrollView>
    </SafeAreaView>
  )
}

function LinkRow({ icon, title, onPress, external }) {
  return (
    <TouchableOpacity style={styles.row} onPress={onPress} activeOpacity={0.7} accessibilityRole={external ? 'link' : 'button'}>
      <View style={[styles.iconWrap, { backgroundColor: 'rgba(46, 139, 87, 0.13)' }]}>
        <Ionicons name={icon} size={20} color="#2E8B57" />
      </View>
      <View style={styles.rowText}>
        <Text style={styles.rowTitle}>{title}</Text>
      </View>
      <Ionicons name={external ? 'open-outline' : 'chevron-forward'} size={18} color="#9A928A" />
    </TouchableOpacity>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F5F0E8' },
  scroll: { padding: 20, paddingBottom: 40 },
  sectionTitle: { fontSize: 11, fontWeight: '800', color: '#9A928A', marginBottom: 12, marginLeft: 6, letterSpacing: 1.5, marginTop: 8 },
  group: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: 'rgba(28, 28, 30, 0.05)',
    marginBottom: 24,
    overflow: 'hidden',
  },
  row: { flexDirection: 'row', alignItems: 'center', padding: 16, gap: 14 },
  divider: { height: 1, backgroundColor: 'rgba(28, 28, 30, 0.05)', marginLeft: 66 },
  iconWrap: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  rowText: { flex: 1 },
  rowTitle: { color: '#1C1C1E', fontSize: 16, fontWeight: '700' },
  rowHint: { color: '#57524A', fontSize: 12, marginTop: 2, fontWeight: '500' },
  rowValue: { color: '#57524A', fontSize: 13, fontWeight: '600', maxWidth: '50%' },
  dangerButton: {
    flexDirection: 'row',
    backgroundColor: '#FBE4DF',
    padding: 16,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1.5,
    borderColor: '#D64545',
  },
  dangerText: { color: '#D64545', fontSize: 16, fontWeight: '800' },
  dangerHint: { color: '#9A928A', fontSize: 12, textAlign: 'center', marginTop: 10, fontWeight: '500' },
  disabled: { opacity: 0.6 },
})
