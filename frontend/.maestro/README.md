# Maestro testleri

Uygulamayi iOS simulatorunde gercekten tiklayarak test eder. Canli sunucuya dokunmaz:
her calismada bos bir SQLite veritabaniyla yerel bir API acar ve test verisini (`seed.py`) yukler.

## Calistirma

```bash
# bir kere: brew install openjdk@17 mobile-dev-inc/tap/maestro
# simulatoru ac (Expo Go yuklu olmali), sonra:
frontend/.maestro/run.sh
```

## Akislar

| Dosya | Ne yapar |
|---|---|
| 01_giris | Acik oturum varsa cikis yapar, Tester / Test1234 ile girer |
| 02_sekmeler | Alt menudeki dort sekme |
| 03_quiz_coz | 2 soruluk quizi cozer (1 dogru, 1 yanlis), sonuc ekranindan doner |
| 04_quizden_cik | Quiz ortasinda geri: once Vazgec, sonra Cik |
| 05_profil | Profil menusundeki her satir, Sertifika ve tum geri tuslari |
| 06_anasayfa | Simdi Oyna, istatistikler, Siralama, Oda Kur, Tumu |
| 07_oda | Oda kurma penceresi (iptal + kurma) ve oda detayi |
| 08_katilinan_oda | Baskasinin odasi: katilinan odadan ve katilma istegi ekranindan geri |

Tek bir akisi calistirmak icin (API ve Metro acikken):
`maestro test -e APP_URL=exp://127.0.0.1:8099 frontend/.maestro/03_quiz_coz.yaml`

