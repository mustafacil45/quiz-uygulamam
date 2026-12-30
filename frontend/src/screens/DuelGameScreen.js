import React, { useCallback, useEffect, useRef, useState } from 'react'
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, ActivityIndicator, Alert, Share, Animated, Easing } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import * as Haptics from 'expo-haptics'
import api from '../api/client'
import { openDuelSocket } from '../api/duelSocket'
import { loadSettings } from '../utils/settings'
import Avatar from '../components/Avatar'
import QuestionImage from '../components/QuestionImage'
import { reportContent, confirmBlock } from '../utils/moderation'
import { colors, radius, shadow, categoryOf } from '../theme'

// Canli duello ekrani. Akis: baglan -> (rakip ara | davet kodu bekle | koda katil) -> karsilasma
// -> sorular (iki oyuncuya ayni anda) -> her sorudan sonra dogru cevap -> sonuc.
// Oyun durumu sunucuda; bu ekran sunucudan gelen mesajlari gosterir (bkz. backend/app/routers/duel.py).
const IN_GAME = ['versus', 'question', 'reveal']

export default function DuelGameScreen({ route, navigation }) {
  const { mode, quizId, quizTitle, code: joinCode } = route.params || {}
  const insets = useSafeAreaInsets()

  const [phase, setPhase] = useState('connecting') // connecting|queued|waiting|versus|question|reveal|finished|error
  const [errorMsg, setErrorMsg] = useState('')
  const [inviteCode, setInviteCode] = useState(null)
  const [inviteQuiz, setInviteQuiz] = useState(quizTitle || '')
  const [info, setInfo] = useState(null)          // matched mesaji: rakip, quiz, soru sayisi
  const [countdown, setCountdown] = useState(0)
  const [question, setQuestion] = useState(null)
  const [myChoice, setMyChoice] = useState(null)
  const [oppAnswered, setOppAnswered] = useState(false)
  const [reveal, setReveal] = useState(null)
  const [scores, setScores] = useState({ you: 0, opponent: 0 })
  const [timeLeft, setTimeLeft] = useState(0)
  const [result, setResult] = useState(null)
  const [oppOffline, setOppOffline] = useState(false)
  const [queuedFor, setQueuedFor] = useState(0)

  const wsRef = useRef(null)
  const phaseRef = useRef('connecting')
  const leavingRef = useRef(false)
  const deadlineRef = useRef(0)
  const reconnectsRef = useRef(0)
  const hapticsRef = useRef(true)

  const go = (p) => { phaseRef.current = p; setPhase(p) }
  const send = (msg) => {
    const ws = wsRef.current
    if (ws && ws.readyState === 1) ws.send(JSON.stringify(msg))
  }

  useEffect(() => { loadSettings().then((s) => { hapticsRef.current = s.haptics }) }, [])
  const buzz = (ok) => {
    if (!hapticsRef.current) return
    Haptics.notificationAsync(ok ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error).catch(() => {})
  }

  const onMessage = useCallback((m) => {
    switch (m.type) {
      case 'queued':
        go('queued'); break
      case 'invite_created':
        setInviteCode(m.code); setInviteQuiz(m.quiz?.title || ''); go('waiting'); break
      case 'matched':
        setInfo(m); setScores(m.scores || { you: 0, opponent: 0 }); setOppOffline(false)
        if (!IN_GAME.includes(phaseRef.current)) go('versus')
        break
      case 'countdown':
        setCountdown(m.seconds); go('versus'); break
      case 'question':
        setQuestion(m); setMyChoice(m.answered ? -2 : null); setOppAnswered(false); setReveal(null)
        deadlineRef.current = Date.now() + (m.remaining ?? m.time_limit) * 1000
        setTimeLeft(Math.ceil(m.remaining ?? m.time_limit))
        go('question'); break
      case 'opponent_answered':
        setOppAnswered(true); break
      case 'reveal':
        setReveal(m); setScores({ you: m.you.score, opponent: m.opponent.score })
        buzz(m.you.correct)
        go('reveal'); break
      case 'finished':
        setResult(m); go('finished'); break
      case 'opponent_disconnected':
        setOppOffline(true); break
      case 'opponent_reconnected':
        setOppOffline(false); break
      case 'cancelled':
        break
      case 'error':
        if (IN_GAME.includes(phaseRef.current)) {
          Alert.alert('Düello', m.message)
        } else {
          setErrorMsg(m.message); go('error')
        }
        break
      default:
    }
  }, [])

  const connect = useCallback(async (isRetry) => {
    try {
      const ws = await openDuelSocket()
      wsRef.current = ws
      ws.onopen = () => {
        reconnectsRef.current = 0
        // Oyun ortasinda kopup donulduyse sunucu kaldigi yerden devam ettirir; komut tekrar gonderilmez
        if (isRetry && IN_GAME.includes(phaseRef.current)) return
        if (mode === 'random') ws.send(JSON.stringify({ type: 'queue' }))
        else if (mode === 'invite') ws.send(JSON.stringify({ type: 'invite', quiz_id: quizId }))
        else if (mode === 'join') ws.send(JSON.stringify({ type: 'join', code: joinCode }))
      }
      ws.onmessage = (ev) => {
        try { onMessage(JSON.parse(ev.data)) } catch (e) { /* bozuk mesaj */ }
      }
      ws.onclose = (ev) => {
        if (wsRef.current !== ws || leavingRef.current) return
        if (ev?.code === 4401) { setErrorMsg('Oturumun sona ermiş, tekrar giriş yap.'); go('error'); return }
        if (IN_GAME.includes(phaseRef.current) && reconnectsRef.current < 8) {
          reconnectsRef.current += 1
          setTimeout(() => { if (!leavingRef.current) connect(true) }, 1500)
        } else if (phaseRef.current !== 'finished') {
          setErrorMsg('Bağlantı koptu.'); go('error')
        }
      }
    } catch (e) {
      if (IN_GAME.includes(phaseRef.current) && reconnectsRef.current < 8) {
        reconnectsRef.current += 1
        setTimeout(() => { if (!leavingRef.current) connect(true) }, 1500)
      } else {
        setErrorMsg('Sunucuya bağlanılamadı.'); go('error')
      }
    }
  }, [mode, quizId, joinCode, onMessage])

  useEffect(() => {
    connect(false)
    return () => {
      leavingRef.current = true
      const ws = wsRef.current
      if (ws) {
        try {
          if (phaseRef.current === 'queued' || phaseRef.current === 'waiting') ws.send(JSON.stringify({ type: 'cancel' }))
        } catch (e) { /* zaten kapali */ }
        ws.close()
      }
    }
  }, [])

  // Oyun sirasinda geri cikmak hukmen yenilgi: once sor
  useEffect(() => {
    const unsub = navigation.addListener('beforeRemove', (e) => {
      if (!IN_GAME.includes(phaseRef.current)) return
      e.preventDefault()
      Alert.alert('Düellodan çık?', 'Şimdi çıkarsan hükmen kaybedersin.', [
        { text: 'Devam et', style: 'cancel' },
        { text: 'Çık', style: 'destructive', onPress: () => { send({ type: 'leave' }); leavingRef.current = true; navigation.dispatch(e.data.action) } },
      ])
    })
    return unsub
  }, [navigation])

  // Soru sayaci
  useEffect(() => {
    if (phase !== 'question') return
    const t = setInterval(() => setTimeLeft(Math.max(0, Math.ceil((deadlineRef.current - Date.now()) / 1000))), 250)
    return () => clearInterval(t)
  }, [phase, question?.index])

  // Karsilasma geri sayimi
  useEffect(() => {
    if (phase !== 'versus' || countdown <= 0) return
    const t = setTimeout(() => setCountdown((c) => c - 1), 1000)
    return () => clearTimeout(t)
  }, [phase, countdown])

  // Rakip arama suresi
  useEffect(() => {
    if (phase !== 'queued') return
    setQueuedFor(0)
    const t = setInterval(() => setQueuedFor((s) => s + 1), 1000)
    return () => clearInterval(t)
  }, [phase])

  const answer = (idx) => {
    if (phase !== 'question' || myChoice !== null) return
    setMyChoice(idx)
    send({ type: 'answer', index: question.index, choice: idx })
  }

  const shareCode = () => {
    Share.share({ message: `TrendQuiz'de seni düelloya çağırıyorum! "${inviteQuiz}" quizinde kapışalım. Düello kodu: ${inviteCode}` }).catch(() => {})
  }

  const close = () => navigation.goBack()

  const cat = categoryOf(info?.quiz || { title: inviteQuiz })

  // --- ekranlar ---------------------------------------------------------
  const TopBar = ({ title }) => (
    <View style={styles.topBar}>
      <TouchableOpacity style={styles.circleBtn} onPress={close} accessibilityRole="button" accessibilityLabel="Düellodan çık" activeOpacity={0.7}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
        <Ionicons name="close" size={22} color={colors.ink} />
      </TouchableOpacity>
      <Text style={styles.topTitle} numberOfLines={1}>{title}</Text>
      <View style={{ width: 46 }} />
    </View>
  )

  if (phase === 'connecting') {
    return (
      <View style={[styles.screen, styles.center, { paddingTop: insets.top }]}>
        <ActivityIndicator size="large" color={colors.coral} />
        <Text style={styles.waitText}>Bağlanıyor…</Text>
      </View>
    )
  }

  if (phase === 'error') {
    return (
      <View style={[styles.screen, { paddingTop: insets.top + 8 }]}>
        <TopBar title="Düello" />
        <View style={styles.centerFill}>
          <View style={[styles.bigIcon, { backgroundColor: colors.dangerSoft }]}>
            <Ionicons name="alert" size={40} color={colors.danger} />
          </View>
          <Text style={styles.bigTitle}>Olmadı</Text>
          <Text style={styles.bigSub}>{errorMsg}</Text>
          <TouchableOpacity style={styles.primaryBtn} onPress={close} activeOpacity={0.85}>
            <Text style={styles.primaryBtnText}>Geri Dön</Text>
          </TouchableOpacity>
        </View>
      </View>
    )
  }

  if (phase === 'queued') {
    const mm = String(Math.floor(queuedFor / 60)).padStart(2, '0')
    const ss = String(queuedFor % 60).padStart(2, '0')
    return (
      <View style={[styles.screen, { paddingTop: insets.top + 8 }]}>
        <TopBar title="Rakip Bul" />
        <View style={styles.centerFill}>
          <Pulse color={colors.coral}><Ionicons name="flash" size={46} color={colors.onDark} /></Pulse>
          <Text style={styles.bigTitle}>Rakip aranıyor…</Text>
          <Text style={styles.timerMono}>{mm}:{ss}</Text>
          <Text style={styles.bigSub}>Biri "Rakip Bul"a bastığı an eşleşeceksiniz. Arkadaşını davet etmek daha hızlı olabilir.</Text>
          <TouchableOpacity style={styles.secondaryBtn} onPress={close} activeOpacity={0.85}>
            <Text style={styles.secondaryBtnText}>Vazgeç</Text>
          </TouchableOpacity>
        </View>
      </View>
    )
  }

  if (phase === 'waiting') {
    return (
      <View style={[styles.screen, { paddingTop: insets.top + 8 }]}>
        <TopBar title="Arkadaşını Davet Et" />
        <ScrollView contentContainerStyle={styles.centerScroll}>
          <Text style={styles.eyebrow}>DÜELLO KODUN</Text>
          <View style={styles.codeRow} accessible accessibilityLabel={`Düello kodu ${inviteCode?.split('').join(' ')}`}>
            {(inviteCode || '').split('').map((ch, i) => (
              <View key={i} style={styles.codeBox}><Text style={styles.codeChar}>{ch}</Text></View>
            ))}
          </View>
          <Text style={styles.bigSub}>"{inviteQuiz}" quizi · Arkadaşın Düello ekranında bu kodu girince başlarsınız. Oda quiziyse odadakiler davetini oda sayfasında da görür.</Text>
          <TouchableOpacity style={styles.primaryBtn} onPress={shareCode} activeOpacity={0.85}>
            <Ionicons name="share-social" size={18} color={colors.onDark} />
            <Text style={styles.primaryBtnText}>Kodu Paylaş</Text>
          </TouchableOpacity>
          <View style={styles.waitRow}>
            <ActivityIndicator color={colors.inkSoft} />
            <Text style={styles.waitText}>Arkadaşın bekleniyor…</Text>
          </View>
          <TouchableOpacity style={styles.secondaryBtn} onPress={close} activeOpacity={0.85}>
            <Text style={styles.secondaryBtnText}>Vazgeç</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
    )
  }

  if (phase === 'versus' && info) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top + 8, backgroundColor: cat.color }]}>
        <View style={styles.centerFill}>
          <Text style={[styles.eyebrow, { color: 'rgba(255,255,255,0.85)' }]}>CANLI DÜELLO</Text>
          <Text style={styles.vsQuiz} numberOfLines={2}>{info.quiz.title}</Text>
          <View style={styles.vsRow}>
            <VsPlayer player={info.you} label="Sen" />
            <Text style={styles.vsText}>VS</Text>
            <VsPlayer player={info.opponent} label="Rakip" />
          </View>
          <Text style={styles.vsCount}>{countdown > 0 ? countdown : 'Başla!'}</Text>
          <Text style={styles.vsHint}>{info.total} soru · Hızlı ve doğru olan kazanır</Text>
        </View>
      </View>
    )
  }

  if (phase === 'finished' && result) {
    const win = result.result === 'win', draw = result.result === 'draw'
    const color = win ? colors.success : draw ? colors.mustard : colors.coral
    const reasonText = result.reason === 'forfeit'
      ? (win ? 'Rakibin düellodan ayrıldı, hükmen kazandın.' : 'Düellodan ayrıldığın için hükmen kaybettin.')
      : (win ? 'Daha hızlı ve isabetliydin.' : draw ? 'Puanlar eşit!' : 'Bir dahakine sen alırsın.')
    return (
      <View style={[styles.screen, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 20 }]}>
        <ScrollView contentContainerStyle={styles.centerScroll}>
          <View style={[styles.bigIcon, { backgroundColor: color, width: 110, height: 110, borderRadius: 55 }]}>
            <Ionicons name={win ? 'trophy' : draw ? 'git-compare' : 'flag'} size={52} color={colors.onDark} />
          </View>
          <Text style={styles.resultTitle}>{win ? 'Kazandın!' : draw ? 'Berabere' : 'Kaybettin'}</Text>
          <Text style={styles.bigSub}>{reasonText}</Text>
          <View style={styles.resultCard}>
            <ResultCol label="Sen" score={result.you.score} correct={result.you.correct} total={result.total} highlight={win} />
            <View style={styles.resultDivider} />
            <ResultCol label={result.opponent.username} score={result.opponent.score} correct={result.opponent.correct} total={result.total} highlight={result.result === 'loss'} />
          </View>
          <Text style={styles.note}>Düello sonuçları genel quiz puanını etkilemez; Düello ekranındaki istatistiklerine eklenir.</Text>
          <TouchableOpacity style={styles.primaryBtn} onPress={close} activeOpacity={0.85}>
            <Text style={styles.primaryBtnText}>Tamam</Text>
          </TouchableOpacity>
          {info?.opponent?.id ? (
            <View style={styles.modRow}>
              <TouchableOpacity onPress={() => reportContent('user', info.opponent.id, info.opponent.username)} hitSlop={8}>
                <Text style={styles.modLink}>Rakibi şikayet et</Text>
              </TouchableOpacity>
              <Text style={styles.modDot}>·</Text>
              <TouchableOpacity onPress={() => confirmBlock(info.opponent)} hitSlop={8}>
                <Text style={styles.modLink}>Engelle</Text>
              </TouchableOpacity>
            </View>
          ) : null}
        </ScrollView>
      </View>
    )
  }

  // Soru / cevap gosterimi
  if (!question || !info) {
    return (
      <View style={[styles.screen, styles.center]}>
        <ActivityIndicator size="large" color={colors.coral} />
      </View>
    )
  }
  const lowTime = timeLeft <= 5
  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={[styles.gameContent, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 30 }]}>
        <TopBar title={`Soru ${question.index + 1}/${question.total}`} />

        {/* Skor tablosu */}
        <View style={styles.board}>
          <BoardSide player={info.you} score={scores.you} label="Sen" />
          <Text style={styles.boardVs}>VS</Text>
          <BoardSide player={info.opponent} score={scores.opponent} label={oppOffline ? 'Bağlantı koptu' : (phase === 'question' && oppAnswered ? 'Cevapladı' : 'Rakip')} right warn={oppOffline} done={phase === 'question' && oppAnswered} />
        </View>

        {/* Sure */}
        <View style={styles.timeRow}>
          <View style={styles.timerTrack}>
            <View style={[styles.timerFill, {
              width: `${phase === 'question' ? (timeLeft / question.time_limit) * 100 : 0}%`,
              backgroundColor: lowTime ? colors.danger : colors.mustard,
            }]} />
          </View>
          <Text style={[styles.timeValue, lowTime && { color: colors.danger }]}>{phase === 'question' ? `${timeLeft} sn` : '—'}</Text>
        </View>

        {/* Soru */}
        <View style={[styles.questionCard, question.image_url ? { padding: 14, paddingBottom: 20 } : null, { backgroundColor: cat.color }]}>
          <Ionicons name={cat.icon} size={110} color="rgba(255,255,255,0.12)" style={styles.questionBgIcon} />
          {question.image_url ? <QuestionImage key={question.index} uri={question.image_url.startsWith('http') ? question.image_url : `${api.defaults.baseURL}${question.image_url}`} /> : null}
          <Text style={styles.questionText}>{question.text}</Text>
        </View>

        {/* Siklar */}
        <View style={styles.choices}>
          {question.choices.map((c, idx) => {
            let state = 'idle'
            if (phase === 'reveal' && reveal) {
              if (idx === reveal.correct_choice) state = 'correct'
              else if (idx === reveal.you.choice) state = 'wrong'
              else state = 'dim'
            } else if (myChoice === idx) state = 'picked'
            else if (myChoice !== null) state = 'dim'
            const look = CHOICE_LOOK[state]
            const oppPicked = phase === 'reveal' && reveal && reveal.opponent.choice === idx
            return (
              <TouchableOpacity
                key={idx}
                style={[styles.choice, { backgroundColor: look.bg, borderColor: look.border }]}
                disabled={phase !== 'question' || myChoice !== null}
                onPress={() => answer(idx)}
                activeOpacity={0.8}
              >
                <Text style={[styles.choiceLetter, { color: look.text }]}>{['A', 'B', 'C', 'D'][idx]}</Text>
                <Text style={[styles.choiceText, { color: look.text }]}>{c}</Text>
                {oppPicked && (
                  <View style={styles.oppTag}><Text style={styles.oppTagText}>Rakip</Text></View>
                )}
                {state === 'correct' && <Ionicons name="checkmark-circle" size={22} color={colors.success} />}
                {state === 'wrong' && <Ionicons name="close-circle" size={22} color={colors.danger} />}
              </TouchableOpacity>
            )
          })}
        </View>

        {phase === 'question' && myChoice !== null && (
          <Text style={styles.waitHint}>{oppAnswered ? 'İkiniz de cevapladınız…' : 'Rakibin bekleniyor…'}</Text>
        )}
        {phase === 'reveal' && reveal && (
          <View style={[styles.gainPill, { backgroundColor: reveal.you.correct ? colors.success : colors.danger }]}>
            <Ionicons name={reveal.you.correct ? 'checkmark-circle' : 'close-circle'} size={20} color={colors.onDark} />
            <Text style={styles.gainText}>
              {reveal.you.correct ? `Doğru! +${reveal.you.gained}` : reveal.you.choice === -1 ? 'Süre doldu' : 'Yanlış'}
              {'  ·  '}Rakip: {reveal.opponent.correct ? `+${reveal.opponent.gained}` : '0'}
            </Text>
          </View>
        )}
      </ScrollView>
    </View>
  )
}

function Pulse({ color, children }) {
  const v = useRef(new Animated.Value(0)).current
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(v, { toValue: 1, duration: 1400, easing: Easing.out(Easing.quad), useNativeDriver: true }))
    loop.start()
    return () => loop.stop()
  }, [])
  return (
    <View style={styles.pulseWrap}>
      <Animated.View style={[styles.pulseRing, { borderColor: color, opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.6, 0] }), transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 1.8] }) }] }]} />
      <View style={[styles.pulseCore, { backgroundColor: color }]}>{children}</View>
    </View>
  )
}

function VsPlayer({ player, label }) {
  return (
    <View style={styles.vsPlayer}>
      <Avatar uri={player?.avatar_url} name={player?.username} size={78} borderColor={colors.onDark} />
      <Text style={styles.vsName} numberOfLines={1}>{player?.username}</Text>
      <Text style={styles.vsLabel}>{label}</Text>
    </View>
  )
}

function BoardSide({ player, score, label, right, warn, done }) {
  return (
    <View style={[styles.boardSide, right && { flexDirection: 'row-reverse' }]}>
      <Avatar uri={player?.avatar_url} name={player?.username} size={40} borderColor={done ? colors.success : colors.surface} />
      <View style={[{ flex: 1 }, right && { alignItems: 'flex-end' }]}>
        <Text style={styles.boardName} numberOfLines={1}>{player?.username}</Text>
        <Text style={[styles.boardLabel, warn && { color: colors.danger }, done && { color: colors.success }]} numberOfLines={1}>{label}</Text>
      </View>
      <Text style={styles.boardScore}>{score}</Text>
    </View>
  )
}

function ResultCol({ label, score, correct, total, highlight }) {
  return (
    <View style={styles.resultCol}>
      <Text style={styles.resultLabel} numberOfLines={1}>{label}</Text>
      <Text style={[styles.resultScore, highlight && { color: colors.success }]}>{score}</Text>
      <Text style={styles.resultMeta}>{correct}/{total} doğru</Text>
    </View>
  )
}

const CHOICE_LOOK = {
  idle: { bg: colors.surface, border: colors.border, text: colors.ink },
  picked: { bg: colors.warningSoft, border: colors.mustard, text: colors.ink },
  correct: { bg: colors.successSoft, border: colors.success, text: colors.ink },
  wrong: { bg: colors.dangerSoft, border: colors.danger, text: colors.ink },
  dim: { bg: colors.surface, border: colors.border, text: colors.muted },
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  center: { justifyContent: 'center', alignItems: 'center' },
  centerFill: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28, gap: 14 },
  centerScroll: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24, paddingVertical: 20, gap: 14 },
  gameContent: { paddingHorizontal: 20 },

  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, marginBottom: 12 },
  circleBtn: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', ...shadow },
  topTitle: { fontSize: 17, fontWeight: '900', color: colors.ink, flex: 1, textAlign: 'center', marginHorizontal: 8 },

  bigIcon: { width: 84, height: 84, borderRadius: 42, alignItems: 'center', justifyContent: 'center' },
  bigTitle: { fontSize: 26, fontWeight: '900', color: colors.ink, textAlign: 'center' },
  bigSub: { fontSize: 15, fontWeight: '600', color: colors.inkSoft, textAlign: 'center', lineHeight: 22 },
  eyebrow: { fontSize: 12, fontWeight: '900', color: colors.inkSoft, letterSpacing: 1.4 },
  timerMono: { fontSize: 20, fontWeight: '900', color: colors.inkSoft, fontVariant: ['tabular-nums'] },
  waitRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 },
  waitText: { fontSize: 15, fontWeight: '700', color: colors.inkSoft, marginTop: 8 },

  primaryBtn: {
    flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch',
    backgroundColor: colors.ink, height: 56, borderRadius: radius.pill, marginTop: 8,
  },
  primaryBtnText: { color: colors.onDark, fontSize: 16, fontWeight: '900' },
  secondaryBtn: { alignSelf: 'stretch', height: 52, borderRadius: radius.pill, borderWidth: 2, borderColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  secondaryBtnText: { color: colors.ink, fontSize: 15, fontWeight: '900' },

  codeRow: { flexDirection: 'row', gap: 8, marginVertical: 6 },
  codeBox: { width: 46, height: 58, borderRadius: radius.sm, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', ...shadow },
  codeChar: { fontSize: 28, fontWeight: '900', color: colors.ink },

  pulseWrap: { width: 140, height: 140, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  pulseRing: { position: 'absolute', width: 110, height: 110, borderRadius: 55, borderWidth: 4 },
  pulseCore: { width: 100, height: 100, borderRadius: 50, alignItems: 'center', justifyContent: 'center' },

  vsQuiz: { fontSize: 24, fontWeight: '900', color: colors.onDark, textAlign: 'center' },
  vsRow: { flexDirection: 'row', alignItems: 'center', gap: 16, marginTop: 18 },
  vsPlayer: { alignItems: 'center', width: 120, gap: 6 },
  vsName: { fontSize: 16, fontWeight: '900', color: colors.onDark },
  vsLabel: { fontSize: 12, fontWeight: '800', color: 'rgba(255,255,255,0.8)' },
  vsText: { fontSize: 30, fontWeight: '900', color: colors.onDark },
  vsCount: { fontSize: 72, fontWeight: '900', color: colors.onDark, marginTop: 20 },
  vsHint: { fontSize: 14, fontWeight: '700', color: 'rgba(255,255,255,0.85)' },

  board: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: radius.lg, padding: 10, gap: 8, ...shadow },
  boardSide: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  boardName: { fontSize: 14, fontWeight: '900', color: colors.ink },
  boardLabel: { fontSize: 11, fontWeight: '700', color: colors.muted },
  boardScore: { fontSize: 20, fontWeight: '900', color: colors.ink, fontVariant: ['tabular-nums'] },
  boardVs: { fontSize: 12, fontWeight: '900', color: colors.muted },

  timeRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 16, marginBottom: 14 },
  timerTrack: { flex: 1, height: 10, backgroundColor: colors.surfaceAlt, borderRadius: 5, overflow: 'hidden' },
  timerFill: { height: '100%', borderRadius: 5 },
  timeValue: { fontSize: 14, fontWeight: '900', color: colors.ink, minWidth: 40, textAlign: 'right', fontVariant: ['tabular-nums'] },

  questionCard: { borderRadius: radius.xl, padding: 24, minHeight: 170, justifyContent: 'center', alignItems: 'center', overflow: 'hidden', ...shadow },
  questionBgIcon: { position: 'absolute', right: -12, bottom: -16 },
  questionText: { fontSize: 21, fontWeight: '800', color: colors.onDark, textAlign: 'center', lineHeight: 29 },

  choices: { gap: 10, marginTop: 18 },
  choice: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 2, borderRadius: radius.lg, paddingVertical: 15, paddingHorizontal: 16 },
  choiceLetter: { fontSize: 16, fontWeight: '900', width: 18 },
  choiceText: { flex: 1, fontSize: 16, fontWeight: '700' },
  oppTag: { backgroundColor: colors.blue, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 3 },
  oppTagText: { color: colors.onDark, fontSize: 11, fontWeight: '900' },

  waitHint: { textAlign: 'center', marginTop: 16, fontSize: 14, fontWeight: '700', color: colors.inkSoft },
  gainPill: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, alignSelf: 'center', borderRadius: radius.pill, paddingHorizontal: 18, paddingVertical: 10, marginTop: 16 },
  gainText: { color: colors.onDark, fontSize: 14, fontWeight: '900' },

  resultTitle: { fontSize: 34, fontWeight: '900', color: colors.ink, marginTop: 6 },
  resultCard: { flexDirection: 'row', alignSelf: 'stretch', backgroundColor: colors.surface, borderRadius: radius.xl, paddingVertical: 20, ...shadow },
  resultCol: { flex: 1, alignItems: 'center', gap: 4, paddingHorizontal: 8 },
  resultDivider: { width: 1, backgroundColor: colors.border },
  resultLabel: { fontSize: 14, fontWeight: '800', color: colors.inkSoft },
  resultScore: { fontSize: 34, fontWeight: '900', color: colors.ink, fontVariant: ['tabular-nums'] },
  resultMeta: { fontSize: 13, fontWeight: '700', color: colors.muted },
  note: { fontSize: 12, fontWeight: '600', color: colors.muted, textAlign: 'center' },
  modRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginTop: 18, gap: 10 },
  modLink: { color: colors.muted, fontSize: 13, fontWeight: '700', textDecorationLine: 'underline' },
  modDot: { color: colors.muted },
})
