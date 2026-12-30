// Sikayet ve engelleme akislari (App Store 1.2: kullanici icerigi bildirilebilmeli,
// kullanicilar engellenebilmeli). Sikayetler admin panelindeki "Sikayetler" sayfasina duser.
import { Alert, Linking } from 'react-native'
import api, { API_BASE } from '../api/client'

const REASONS = [
  'Uygunsuz veya müstehcen içerik',
  'Hakaret, taciz veya nefret söylemi',
  'Spam ya da yanıltıcı içerik',
  'Telif hakkı ihlali',
  'Diğer',
]

const errText = (e, fallback) => {
  const d = e?.response?.data?.detail
  return typeof d === 'string' ? d : fallback
}

export function reportContent(targetType, targetId, label) {
  Alert.alert('Neden şikayet ediyorsun?', label, [
    ...REASONS.map((reason) => ({
      text: reason,
      onPress: async () => {
        try {
          await api.post('/api/moderation/reports', { target_type: targetType, target_id: targetId, reason })
          Alert.alert('Teşekkürler', 'Şikayetin bize ulaştı. 24 saat içinde inceleyip gerekirse içeriği kaldıracağız.')
        } catch (e) {
          Alert.alert('Gönderilemedi', errText(e, 'Şikayet gönderilemedi, tekrar dene.'))
        }
      },
    })),
    { text: 'Vazgeç', style: 'cancel' },
  ])
}

export function confirmBlock(user, onBlocked) {
  Alert.alert(
    `${user.username} engellensin mi?`,
    'Onun odalarını, quizlerini ve sıralamadaki satırlarını görmezsin, düelloda eşleşmezsiniz. Engeli Ayarlar\'dan kaldırabilirsin.',
    [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Engelle',
        style: 'destructive',
        onPress: async () => {
          try {
            await api.post(`/api/moderation/blocks/${user.id}`)
            Alert.alert('Engellendi', `${user.username} artık sana görünmeyecek.`)
            onBlocked?.()
          } catch (e) {
            Alert.alert('Engellenemedi', errText(e, 'Tekrar dene.'))
          }
        },
      },
    ]
  )
}

// Bir kullaniciya dokununca: sikayet et / engelle
export function openUserMenu(user, { onBlocked } = {}) {
  if (!user?.id) return
  Alert.alert(user.username, undefined, [
    { text: 'Kullanıcıyı Şikayet Et', onPress: () => reportContent('user', user.id, user.username) },
    { text: 'Engelle', style: 'destructive', onPress: () => confirmBlock(user, onBlocked) },
    { text: 'Vazgeç', style: 'cancel' },
  ])
}

export const LEGAL = {
  privacy: `${API_BASE}/gizlilik`,
  terms: `${API_BASE}/kosullar`,
  support: `${API_BASE}/destek`,
}

export const openLegal = (key) => Linking.openURL(LEGAL[key]).catch(() => {})
