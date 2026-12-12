import { Alert } from 'react-native'

// Quiz baslatma kurali tek yerde: cozulmus + tekrar cozulemez ise uyar,
// tekrar cozulebilir ise puanlama kuralini soyleyip onay al.
export default function startQuiz(navigation, quiz, isSolved) {
  if (!isSolved) {
    navigation.navigate('QuizSolve', { quizId: quiz.id, isRetake: false })
    return
  }
  if (!quiz.is_retakeable) {
    Alert.alert('Tekrar Çözüm Yok', 'Bu quizi zaten çözdün, tekrar çözülemez.')
    return
  }
  const msg = (quiz.scoring_mode || 'first_score') === 'best_score'
    ? 'Bu quiz tekrar çözülebilir. Yeni denemelerinde en yüksek puanın güncellenecek. Tekrar çözmek istiyor musun?'
    : 'Bu quiz tekrar çözülebilir ancak ilk tamamladığın puan korunacak. Tekrar çözmek istiyor musun?'
  Alert.alert('Tekrar Çöz', msg, [
    { text: 'İptal', style: 'cancel' },
    { text: 'Tekrar Çöz', onPress: () => navigation.navigate('QuizSolve', { quizId: quiz.id, isRetake: true }) },
  ])
}
