# Testlerin bekledigi veri: Tester kullanicisi, 10 soruluk "Genel Kültür", 2 soruluk "Bilim Mini"
# ve EvSahibi'nin iki odasi (Tester birine katilmis).
# run.sh bos bir SQLite veritabanina karsi calistirir; canli sunucuya asla baglanmaz.
import json, random, sys, urllib.parse, urllib.request

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8765"
assert BASE.startswith("http://127.0.0.1"), "seed yalnizca yerel test sunucusuna calisir"

GENEL_KULTUR = [('Dünyanın en büyük okyanusu hangisidir?',
  'Pasifik Okyanusu',
  ['Atlas Okyanusu', 'Hint Okyanusu', 'Arktik Okyanusu']),
 ('Mona Lisa tablosu hangi ressama aittir?',
  'Leonardo da Vinci',
  ['Michelangelo', 'Vincent van Gogh', 'Pablo Picasso']),
 ("Japonya'nın para birimi nedir?", 'Yen', ['Yuan', 'Won', 'Ringgit']),
 ('İnsan vücudunun en büyük organı hangisidir?', 'Deri', ['Karaciğer', 'Akciğer', 'Beyin']),
 ("Türkiye'nin en yüksek dağı hangisidir?", 'Ağrı Dağı', ['Erciyes Dağı', 'Uludağ', 'Süphan Dağı']),
 ('Satranç oyununun başında her oyuncunun kaç piyonu vardır?', '8', ['6', '10', '12']),
 ("'Romeo ve Juliet' eserinin yazarı kimdir?",
  'William Shakespeare',
  ['Charles Dickens', 'Victor Hugo', 'Lev Tolstoy']),
 ("'Kızıl Gezegen' olarak bilinen gezegen hangisidir?", 'Mars', ['Venüs', 'Jüpiter', 'Merkür']),
 ('Türkiye kaç coğrafi bölgeye ayrılır?', '7', ['5', '6', '8']),
 ('Gökkuşağında kaç renk vardır?', '7', ['5', '6', '9'])]

BILIM_MINI = [
    ("Suyun kimyasal formülü nedir?", "H2O", ["CO2", "O2", "NaCl"]),
    ("En büyük gezegen hangisidir?", "Jüpiter", ["Mars", "Venüs", "Dünya"]),
]


def req(path, data=None, tok=None, form=False):
    headers = {}
    body = None
    if tok:
        headers["Authorization"] = "Bearer " + tok
    if form:
        body = urllib.parse.urlencode(data).encode()
        headers["Content-Type"] = "application/x-www-form-urlencoded"
    elif data is not None:
        body = json.dumps(data).encode()
        headers["Content-Type"] = "application/json"
    return json.loads(urllib.request.urlopen(urllib.request.Request(BASE + path, body, headers)).read())


def questions(items, shuffle):
    out = []
    for text, ok, wrong in items:
        choices = [ok] + wrong
        if shuffle:
            random.shuffle(choices)
        out.append({"text": text, "choices": choices, "correct_choice": choices.index(ok)})
    return out


random.seed(1)
# Ilk kayit olan (id 1) admin sayilir; genel quizleri yalnizca admin olusturabilir
req("/api/auth/register", {"username": "Yonetici", "email": "admin@ornek.com", "password": "Test1234"})
admin = req("/api/auth/token", {"username": "Yonetici", "password": "Test1234"}, form=True)["access_token"]
req("/api/auth/register", {"username": "Tester", "email": "tester@ornek.com", "password": "Test1234"})
tok = req("/api/auth/token", {"username": "Tester", "password": "Test1234"}, form=True)["access_token"]
req("/api/quiz/", {"title": "Genel Kültür", "description": 'Her konudan biraz: ne kadar çok şey biliyorsun?', "is_featured": True,
                   "is_retakeable": True, "questions": questions(GENEL_KULTUR, True)}, admin)
# Bilim Mini'de siklar karistirilmaz: 03_quiz_coz "H2O" dogru, "Mars" yanlis bekler
req("/api/quiz/", {"title": "Bilim Mini", "description": "Kısa test",
                   "is_retakeable": True, "questions": questions(BILIM_MINI, False)}, admin)
# Baska birinin odasi: Tester'in katildigi (onaylanmis) ve henuz istek atmadigi iki oda
req("/api/auth/register", {"username": "EvSahibi", "email": "host@ornek.com", "password": "Test1234"})
host = req("/api/auth/token", {"username": "EvSahibi", "password": "Test1234"}, form=True)["access_token"]
tester_id = req("/api/users/me", tok=tok)["id"]
joined = req("/api/rooms/", {"name": "Bilgi Arenasi"}, host)
req("/api/rooms/", {"name": "Bekleyen Arena"}, host)
req("/api/rooms/%d/join" % joined["id"], {}, tok)
req("/api/rooms/%d/requests" % joined["id"], {"user_id": tester_id, "action": "approve"}, host)
# 09_duello_kod'un quizi: duelloda sorular karisik gelir; iki soruda da sik adlari ayni oldugu icin
# akis sirayi bilmeden "Doğru şık" / "Yanlış şık" secebilir. Bot hep ilk sikki (dogruyu) secer.
DUELLO = [(f"Düello test sorusu {n}", "Doğru şık", ["Yanlış şık", "Diğer şık", "Başka şık"]) for n in (1, 2)]
req("/api/quiz/", {"title": "Düello Testi", "room_id": joined["id"], "questions": questions(DUELLO, False)}, host)
# Duello testlerinin ikinci botu (rastgele eslesme)
req("/api/auth/register", {"username": "Rakip", "email": "rakip@ornek.com", "password": "Test1234"})
print("seed tamam")
