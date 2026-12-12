import React, { useEffect, useState } from 'react'
import { View, StyleSheet, Image, Modal, Pressable } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { colors, radius } from '../theme'

// Quiz ve duello ekranlarindaki soru gorseli (tweet ekran goruntuleri uzun olabiliyor)
const IMAGE_MAX_H = 460
// Gorselin kutusu: kart genisligine sigar, cok uzunsa IMAGE_MAX_H'de durur ve oranla daralir
function imageSize(ratio, boxW) {
  if (!ratio || !boxW) return null
  const height = Math.min(boxW / ratio, IMAGE_MAX_H)
  return { width: Math.min(boxW, height * ratio), height }
}

// Soru gorseli kendi en-boy oraninda gosterilir (tweet ekran goruntuleri uzun olabiliyor);
// dokununca tam ekran acilir ki tweet metni rahat okunsun
export default function QuestionImage({ uri }) {
  const [ratio, setRatio] = useState(null)
  const [boxW, setBoxW] = useState(0)
  const [open, setOpen] = useState(false)
  useEffect(() => {
    let alive = true
    Image.getSize(uri, (w, h) => { if (alive && w && h) setRatio(w / h) }, () => {})
    return () => { alive = false }
  }, [uri])
  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        onLayout={(e) => setBoxW(e.nativeEvent.layout.width)}
        style={styles.questionImageWrap}
        accessibilityRole="imagebutton"
        accessibilityLabel="Soru görseli, büyütmek için dokun"
      >
        <Image
          source={{ uri }}
          style={[styles.questionImage, imageSize(ratio, boxW)]}
          resizeMode="contain"
        />
        <View style={styles.zoomBadge} pointerEvents="none">
          <Ionicons name="expand" size={14} color={colors.onDark} />
        </View>
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.zoomBackdrop} onPress={() => setOpen(false)} accessibilityRole="button" accessibilityLabel="Görseli kapat">
          <Image source={{ uri }} style={styles.zoomImage} resizeMode="contain" />
          <View style={styles.zoomClose} pointerEvents="none">
            <Ionicons name="close" size={24} color={colors.ink} />
          </View>
        </Pressable>
      </Modal>
    </>
  )
}

const styles = StyleSheet.create({
  questionImageWrap: { width: '100%', alignItems: 'center', marginBottom: 16 },
  questionImage: { width: '100%', height: 280, borderRadius: radius.md, backgroundColor: 'rgba(0,0,0,0.18)' },
  zoomBadge: {
    position: 'absolute', right: 8, bottom: 8, width: 28, height: 28, borderRadius: 14,
    backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center',
  },
  zoomBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', justifyContent: 'center', alignItems: 'center' },
  zoomImage: { width: '100%', height: '85%' },
  zoomClose: {
    position: 'absolute', top: 60, right: 20, width: 44, height: 44, borderRadius: 22,
    backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center',
  },
})
