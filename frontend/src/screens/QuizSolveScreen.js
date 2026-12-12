import React, { useEffect, useState, useRef } from 'react'
import { View, Text, StyleSheet, TouchableOpacity, Alert, ActivityIndicator, Animated, Image, ScrollView, Modal, Pressable } from 'react-native'
import services from '../api/services'
import api from '../api/client'
import { Ionicons } from '@expo/vector-icons'
import * as Haptics from 'expo-haptics'
import { loadSettings } from '../utils/settings'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { colors, radius, shadow, categoryOf } from '../theme'

export default function QuizSolveScreen({ route, navigation }) {
  const { quizId, isRetake } = route.params || {}
  const insets = useSafeAreaInsets()
  const [quiz, setQuiz] = useState(null)
  const hapticsRef = useRef(true) // Uygulama Ayarları > Titreşim
  useEffect(() => { loadSettings().then((s) => { hapticsRef.current = s.haptics }) }, [])
  const [loading, setLoading] = useState(true)

  // Quiz State
  const [qIndex, setQIndex] = useState(0)
  const [score, setScore] = useState(0)
  const [totalScore, setTotalScore] = useState(0)
  const [correctCount, setCorrectCount] = useState(0)
  const [status, setStatus] = useState('loading') // loading, ready, running, feedback, finished
  const [timer, setTimer] = useState(20)
  const [feedback, setFeedback] = useState(null) // { correct: bool, score: int, correctChoice: int }

  const timerRef = useRef(null)
  const nextQuestionRef = useRef(null) // geri bildirimden sonraki soruya gecis zamanlayicisi
  const startTime = useRef(0)
  // Zamanlayicilar eski render'in degerlerini gorur; guncel degerleri ref'ten oku.
  // (Onceden sure dolunca cevap bir onceki soru icin gonderiliyordu.)
  const quizRef = useRef(null)
  const qIndexRef = useRef(0)
  const submittingRef = useRef(false)
  const mountedRef = useRef(true)

  const stopTimers = () => {
    clearInterval(timerRef.current)
    clearTimeout(nextQuestionRef.current)
    timerRef.current = null
    nextQuestionRef.current = null
  }

  useEffect(() => {
    mountedRef.current = true
    loadQuiz()
    // Ekrandan cikinca (Cik butonu ya da kaydirarak geri) sayac arka planda calismaya devam etmesin
    return () => {
      mountedRef.current = false
      stopTimers()
    }
  }, [quizId])

  const exitQuiz = () => {
    stopTimers()
    if (navigation.canGoBack()) navigation.goBack()
    else navigation.reset({ index: 0, routes: [{ name: 'Main' }] })
  }

  const confirmExit = () => {
    if (status === 'finished') return exitQuiz()
    Alert.alert('Quizden çık', 'Quizi yarıda bırakmak istediğine emin misin?', [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Çık', style: 'destructive', onPress: exitQuiz },
    ])
  }

  const loadQuiz = async () => {
    try {
      const data = await services.getQuiz(quizId)
      if (!mountedRef.current) return
      quizRef.current = data
      setQuiz(data)
      setStatus('ready')
      setLoading(false)
    } catch (e) {
      if (!mountedRef.current) return
      Alert.alert('Hata', 'Quiz yüklenemedi')
      exitQuiz()
    }
  }

  const startQuestion = () => {
    if (!mountedRef.current) return
    submittingRef.current = false
    setStatus('running')
    setTimer(20)
    startTime.current = Date.now()
    setFeedback(null)

    stopTimers()

    timerRef.current = setInterval(() => {
      setTimer(prev => {
        if (prev <= 1) {
          clearInterval(timerRef.current)
          handleTimeout()
          return 0
        }
        return prev - 1
      })
    }, 1000)
  }

  useEffect(() => {
    if (status === 'ready') {
      startQuestion()
    }
  }, [status])

  const handleTimeout = () => {
    submitAnswer(-1)
  }

  const submitAnswer = async (choiceIdx) => {
    if (submittingRef.current || !mountedRef.current) return
    submittingRef.current = true
    clearInterval(timerRef.current)
    const timeSpent = (Date.now() - startTime.current) / 1000
    const currentQuiz = quizRef.current
    const index = qIndexRef.current
    const currentQ = currentQuiz.questions[index]

    try {
      const res = await api.post(`/api/quiz/${quizId}/submit-answer`, {
        question_id: currentQ.id,
        answer: choiceIdx,
        time_spent: timeSpent
      })

      const data = res.data
      if (!mountedRef.current) return
      if (hapticsRef.current) {
        Haptics.notificationAsync(
          data.correct ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error
        ).catch(() => {})
      }
      if (isRetake) {
        setTotalScore(prev => prev + data.score)
      } else {
        setTotalScore(data.total_score)
      }
      if (data.correct) setCorrectCount(c => c + 1)
      setFeedback({
        correct: data.correct,
        score: data.score,
        correctChoice: data.correct_choice,
        userChoice: choiceIdx
      })
      setStatus('feedback')

      nextQuestionRef.current = setTimeout(() => {
        if (!mountedRef.current) return
        if (index + 1 < currentQuiz.questions.length) {
          qIndexRef.current = index + 1
          setQIndex(index + 1)
          startQuestion()
        } else {
          setStatus('finished')
        }
      }, 3000)

    } catch (e) {
      console.warn(e)
      if (!mountedRef.current) return
      submittingRef.current = false
      Alert.alert('Hata', 'Cevap gönderilemedi. İnternet bağlantını kontrol et.')
    }
  }

  if (loading || !quiz) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.coral} />
      </View>
    )
  }

  const cat = categoryOf(quiz)
  const total = quiz.questions.length

  if (status === 'finished') {
    const ratio = total ? correctCount / total : 0
    const headline = ratio === 1 ? 'Mükemmel, hepsi doğru!'
      : ratio >= 0.5 ? 'Tebrikler, quizi\ntamamladın!'
      : ratio > 0 ? 'Fena değil,\ndaha iyisi gelir!'
      : 'Bu sefer olmadı,\ntekrar dene!'
    return (
      <View style={[styles.screen, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 20 }]}>
        <View style={styles.resultCard}>
          <View style={[styles.resultBanner, { backgroundColor: cat.color }]}>
            <Text style={styles.resultBannerText}>Doğru Cevap {correctCount}/{total}</Text>
          </View>
          <View style={styles.resultBody}>
            <View style={[styles.medal, { backgroundColor: cat.color }]}>
              <Ionicons name="trophy" size={44} color={colors.onDark} />
              <Text style={styles.medalLabel}>PUAN</Text>
              <Text style={styles.medalScore}>{totalScore}</Text>
            </View>
            <Text style={styles.resultTitle}>{headline}</Text>
            <Text style={styles.resultSub}>
              {isRetake
                ? `${quiz.title} · Tekrar çözümdü: sıralamadaki puanın değişmedi.`
                : `${quiz.title} · Daha fazla quiz çözerek sıralamada yüksel.`}
            </Text>
            <TouchableOpacity style={styles.primaryBtn} onPress={exitQuiz} activeOpacity={0.85}>
              <Text style={styles.primaryBtnText}>Diğer Quizleri Keşfet</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    )
  }

  const currentQ = quiz.questions[qIndex]
  const mm = String(Math.floor(timer / 60)).padStart(2, '0')
  const ss = String(timer % 60).padStart(2, '0')
  const lowTime = timer <= 5

  return (
    <View style={styles.screen}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 20, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 110 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Ust cubuk: cikis, soru sayaci, skor */}
        <View style={styles.topBar}>
          <TouchableOpacity
            style={styles.circleBtn}
            onPress={confirmExit}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityRole="button"
            accessibilityLabel="Quizden çık"
            activeOpacity={0.7}
          >
            <Ionicons name="arrow-back" size={22} color={colors.ink} />
          </TouchableOpacity>
          <Text style={styles.counter}>Soru {qIndex + 1}/{total}</Text>
          <View style={styles.scorePill}>
            <Ionicons name="star" size={14} color={colors.mustard} />
            <Text style={styles.scoreText}>{totalScore}</Text>
          </View>
        </View>

        {/* Soru karti */}
        <View style={[styles.questionCard, currentQ.image_url ? styles.questionCardWithImage : null, { backgroundColor: cat.color }]}>
          <Ionicons name={cat.icon} size={120} color="rgba(255,255,255,0.12)" style={styles.questionBgIcon} />
          {currentQ.image_url && (
            <QuestionImage
              key={currentQ.id ?? qIndex}
              uri={currentQ.image_url.startsWith('http') ? currentQ.image_url : `${api.defaults.baseURL}${currentQ.image_url}`}
            />
          )}
          <Text style={styles.questionText}>{currentQ.text}</Text>
        </View>

        {/* Sure */}
        <View style={styles.timeRow}>
          <Text style={styles.timeLabel}>Süre</Text>
          <View style={styles.timerTrack}>
            <View style={[styles.timerFill, { width: `${(timer / 20) * 100}%`, backgroundColor: lowTime ? colors.danger : colors.mustard }]} />
          </View>
          <Text style={[styles.timeValue, lowTime && { color: colors.danger }]}>{mm}:{ss}</Text>
        </View>

        {/* Siklar */}
        <View style={styles.choices}>
          {currentQ.choices.map((c, idx) => {
            let state = 'idle'
            if (status === 'feedback') {
              if (idx === feedback.correctChoice) state = 'correct'
              else if (idx === feedback.userChoice && !feedback.correct) state = 'wrong'
              else state = 'dim'
            }
            const look = CHOICE_LOOK[state]
            return (
              <TouchableOpacity
                key={idx}
                style={[styles.choice, { backgroundColor: look.bg, borderColor: look.border }]}
                disabled={status !== 'running'}
                onPress={() => submitAnswer(idx)}
                activeOpacity={0.8}
              >
                <Text style={[styles.choiceLetter, { color: look.text }]}>{['A', 'B', 'C', 'D'][idx]}</Text>
                <Text style={[styles.choiceText, { color: look.text }]}>{c}</Text>
                <View style={[styles.radio, { borderColor: look.radio }, state === 'correct' && { backgroundColor: colors.success, borderColor: colors.success }, state === 'wrong' && { backgroundColor: colors.danger, borderColor: colors.danger }]}>
                  {state === 'correct' && <Ionicons name="checkmark" size={14} color={colors.onDark} />}
                  {state === 'wrong' && <Ionicons name="close" size={14} color={colors.onDark} />}
                </View>
              </TouchableOpacity>
            )
          })}
        </View>
      </ScrollView>

      {/* Geri bildirim: alttan cikan serit */}
      {status === 'feedback' && (
        <View style={[styles.toast, { bottom: insets.bottom + 20, backgroundColor: feedback.correct ? colors.success : colors.danger }]}>
          <Ionicons name={feedback.correct ? 'checkmark-circle' : 'close-circle'} size={28} color={colors.onDark} />
          <Text style={styles.toastTitle}>{feedback.correct ? 'Doğru!' : feedback.userChoice === -1 ? 'Süre doldu' : 'Yanlış!'}</Text>
          {feedback.correct && <Text style={styles.toastScore}>+{feedback.score} puan</Text>}
        </View>
      )}
    </View>
  )
}

const IMAGE_MAX_H = 460
// Gorselin kutusu: kart genisligine sigar, cok uzunsa IMAGE_MAX_H'de durur ve oranla daralir
function imageSize(ratio, boxW) {
  if (!ratio || !boxW) return null
  const height = Math.min(boxW / ratio, IMAGE_MAX_H)
  return { width: Math.min(boxW, height * ratio), height }
}

// Soru gorseli kendi en-boy oraninda gosterilir (tweet ekran goruntuleri uzun olabiliyor);
// dokununca tam ekran acilir ki tweet metni rahat okunsun
function QuestionImage({ uri }) {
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

const CHOICE_LOOK = {
  idle: { bg: colors.surface, border: colors.border, text: colors.ink, radio: colors.border },
  correct: { bg: colors.successSoft, border: colors.success, text: colors.ink, radio: colors.success },
  wrong: { bg: colors.dangerSoft, border: colors.danger, text: colors.ink, radio: colors.danger },
  dim: { bg: colors.surface, border: colors.border, text: colors.muted, radio: colors.border },
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.bg },

  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 },
  circleBtn: {
    width: 46, height: 46, borderRadius: 23, backgroundColor: colors.surface,
    alignItems: 'center', justifyContent: 'center', ...shadow,
  },
  counter: { fontSize: 17, fontWeight: '900', color: colors.ink },
  scorePill: {
    flexDirection: 'row', alignItems: 'center', gap: 5, minWidth: 46, justifyContent: 'center',
    backgroundColor: colors.surface, paddingHorizontal: 12, height: 46, borderRadius: 23, ...shadow,
  },
  scoreText: { fontSize: 15, fontWeight: '900', color: colors.ink },

  questionCard: {
    borderRadius: radius.xl, padding: 26, minHeight: 200, justifyContent: 'center', alignItems: 'center',
    overflow: 'hidden', ...shadow,
  },
  questionBgIcon: { position: 'absolute', right: -14, bottom: -18 },
  // Gorselli sorularda kart ici bosluk azalir, gorsel buyur (tweet/haber fotograflari okunabilsin)
  questionCardWithImage: { padding: 14, paddingBottom: 20 },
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
  questionText: { fontSize: 22, fontWeight: '800', color: colors.onDark, textAlign: 'center', lineHeight: 30 },

  timeRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 20, marginBottom: 22 },
  timeLabel: { fontSize: 13, fontWeight: '800', color: colors.inkSoft },
  timerTrack: { flex: 1, height: 10, backgroundColor: colors.surfaceAlt, borderRadius: 5, overflow: 'hidden' },
  timerFill: { height: '100%', borderRadius: 5 },
  timeValue: { fontSize: 14, fontWeight: '900', color: colors.ink, fontVariant: ['tabular-nums'] },

  choices: { gap: 12 },
  choice: {
    flexDirection: 'row', alignItems: 'center', minHeight: 60, paddingHorizontal: 18, paddingVertical: 14,
    borderRadius: radius.md, borderWidth: 1.5,
  },
  choiceLetter: { fontSize: 16, fontWeight: '900', width: 26 },
  choiceText: { flex: 1, fontSize: 16, fontWeight: '700', textAlign: 'center', marginHorizontal: 8 },
  radio: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },

  toast: {
    position: 'absolute', left: 20, right: 20, flexDirection: 'row', alignItems: 'center', gap: 10,
    paddingHorizontal: 18, paddingVertical: 16, borderRadius: radius.lg, ...shadow,
  },
  toastTitle: { fontSize: 18, fontWeight: '900', color: colors.onDark, flex: 1 },
  toastScore: { fontSize: 16, fontWeight: '900', color: colors.onDark },

  resultCard: { flex: 1, marginHorizontal: 20, justifyContent: 'center' },
  resultBanner: { borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, paddingHorizontal: 22, paddingTop: 18, paddingBottom: 34 },
  resultBannerText: { fontSize: 16, fontWeight: '900', color: colors.onDark },
  resultBody: {
    backgroundColor: colors.surface, borderRadius: radius.xl, marginTop: -20, padding: 24, alignItems: 'center', ...shadow,
  },
  medal: { width: 150, borderRadius: radius.lg, paddingVertical: 20, alignItems: 'center', marginBottom: 22 },
  medalLabel: { fontSize: 12, fontWeight: '900', color: 'rgba(255,255,255,0.85)', letterSpacing: 1.2, marginTop: 8 },
  medalScore: { fontSize: 44, fontWeight: '900', color: colors.onDark, letterSpacing: -1 },
  resultTitle: { fontSize: 26, fontWeight: '900', color: colors.ink, textAlign: 'center', letterSpacing: -0.5, lineHeight: 32 },
  resultSub: { fontSize: 14, fontWeight: '600', color: colors.muted, textAlign: 'center', marginTop: 10, lineHeight: 20 },
  primaryBtn: {
    alignSelf: 'stretch', backgroundColor: colors.ink, borderRadius: radius.pill, paddingVertical: 17,
    alignItems: 'center', marginTop: 24,
  },
  primaryBtnText: { color: colors.onDark, fontSize: 16, fontWeight: '800' },
})
