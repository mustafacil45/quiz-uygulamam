# Duello testleri icin sahte rakip: yerel test API'sine baglanir, tek bir duello oynar.
#   invite modu: verilen quizle davet acar, kodu dosyaya yazar, katilani bekler
#   queue modu:  "Rakip bul" kuyruguna girer
# Her soruya 2 sn sonra hep ilk sikki secer (Bilim Mini'de ilk sik dogru cevap).
# Kullanim: venv/bin/python duel_bot.py http://127.0.0.1:8765 KULLANICI invite "Bilim Mini" kod.txt
#           venv/bin/python duel_bot.py http://127.0.0.1:8765 KULLANICI queue
import asyncio, json, sys, urllib.parse, urllib.request
import websockets

base, username, mode = sys.argv[1], sys.argv[2], sys.argv[3]
assert base.startswith("http://127.0.0.1"), "bot yalnizca yerel test sunucusunda calisir"


def req(path, data=None, tok=None, form=False):
    h, body = {}, None
    if tok:
        h["Authorization"] = "Bearer " + tok
    if form:
        body = urllib.parse.urlencode(data).encode()
        h["Content-Type"] = "application/x-www-form-urlencoded"
    return json.loads(urllib.request.urlopen(urllib.request.Request(base + path, body, h)).read())


async def main():
    tok = req("/api/auth/token", {"username": username, "password": "Test1234"}, form=True)["access_token"]
    async with websockets.connect(base.replace("http", "ws") + "/api/duel/ws?token=" + tok) as ws:
        if mode == "invite":
            title, codefile = sys.argv[4], sys.argv[5]
            quiz = next(q for q in req("/api/quiz/?scope=global", tok=tok) if q["title"] == title)
            await ws.send(json.dumps({"type": "invite", "quiz_id": quiz["id"]}))
        else:
            await ws.send(json.dumps({"type": "queue"}))
        async for raw in ws:
            m = json.loads(raw)
            if m["type"] == "invite_created":
                open(codefile, "w").write(m["code"])
                print(f"[{username}] davet kodu {m['code']}", flush=True)
            elif m["type"] == "matched":
                print(f"[{username}] eslesti: {m['opponent']['username']} / {m['quiz']['title']}", flush=True)
            elif m["type"] == "question":
                await asyncio.sleep(2)
                await ws.send(json.dumps({"type": "answer", "index": m["index"], "choice": 0}))
            elif m["type"] == "finished":
                print(f"[{username}] bitti: {m['result']} ({m['reason']})", flush=True)
                return
            elif m["type"] == "error":
                print(f"[{username}] hata: {m['message']}", flush=True)
                return

asyncio.run(main())
