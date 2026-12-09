# Hostinger VPS kurulumu

Sunucu **paylaşımlı**: başka projeler de çalışıyor (balikagim, usta, mayaslight, /opt/siteler/...).
Kural: sadece kendi klasörümüze (`/opt/trendquiz`), container'larımıza (`trendquiz-*`) ve portumuza dokunuruz.

Yapı: `db` (PostgreSQL 17) + `redis` + `api` (FastAPI) bizim compose'umuzda. 80/443'ü sunucudaki
**ortak Caddy** (`balikagim-caddy-1`) tutuyor; o, `/opt/siteler/*/Caddyfile` dosyalarını içeri alıyor.
Bizim sitemiz `/opt/siteler/trendquiz/Caddyfile` ile ekleniyor ve `172.17.0.1:8095` üzerinden api'ye gidiyor
(bu port internete açık değil). Admin panel `https://DOMAIN/admin`, mobil API `https://DOMAIN`.

## 1. Alan adı

Alan adın varsa DNS'te **A kaydı** ekle: `api.alanadin.com → 187.126.3.117`.
Yoksa `187-126-3-117.sslip.io` kullan; ayar gerektirmez, HTTPS sertifikası da alınır.

## 2. İlk kurulum

```bash
ssh root@187.126.3.117
git clone https://github.com/mustafacil45/quiz-uygulamam.git /opt/trendquiz
cd /opt/trendquiz/deploy
cp .env.example .env
nano .env        # DOMAIN, POSTGRES_PASSWORD, SECRET_KEY (openssl rand -hex 32)

docker compose up -d --build
docker compose logs -f api                  # "Application startup complete" görünmeli
./install-caddy-site.sh                     # siteyi ortak Caddy'ye ekler (önce doğrular)
curl https://DOMAIN/health                  # {"status":"ok", ...}
```

`install-caddy-site.sh` ortak Caddy yapılandırmasını önce doğrular; hata varsa geri alır ve reload etmez,
yani diğer sitelere zarar vermez. DOMAIN değişirse sadece `.env`'i düzenleyip bu betiği tekrar çalıştır.

## 3. Güvenlik notu

Sunucuya yeni port açma, `ufw` kurallarını değiştirme, `docker system prune` / `docker compose down -v`
gibi tüm sunucuyu etkileyen komutları **çalıştırma**. Kendi servislerimiz için her zaman
`/opt/trendquiz/deploy` içinde `docker compose ...` kullan.

## 4. Eski verileri Supabase'ten taşıma (istersen)

Supabase projesi "Paused" ise önce panelden **Restore** et. Bağlantı adresini
Project Settings → Database'den al. **Session/direct** bağlantıyı kullan (port 5432; 6543'teki pooler `pg_dump` ile çalışmaz).

```bash
cd /opt/trendquiz/deploy
docker compose up -d db                       # önce sadece veritabanı

docker run --rm postgres:17-alpine pg_dump "SUPABASE_BAGLANTI_ADRESI" \
  -n public --no-owner --no-acl -Fc > /root/supabase.dump

docker compose exec -T db pg_restore -U trendquiz -d trendquiz \
  --no-owner --no-acl --clean --if-exists < /root/supabase.dump

docker compose up -d --build                  # geri kalan her şey
```

Render'daki yüklenmiş görseller kalıcı diskte değildi, onlar zaten kayboldu. Sadece veritabanı taşınır.

## 5. Güncelleme (yeni kod)

```bash
cd /opt/trendquiz && git pull
cd deploy && docker compose up -d --build api
```

Migration'lar (`alembic upgrade head`) api her başladığında otomatik çalışır.

## 6. Yedekleme

```bash
crontab -e
# şu satırı ekle:
30 3 * * * /opt/trendquiz/deploy/backup.sh >> /var/log/trendquiz-backup.log 2>&1
```

Yedekler `/var/backups/trendquiz` altında 14 gün tutulur. Bunlar aynı sunucuda durur. Önemli bir yedeği ara ara kendi bilgisayarına da çek:
`scp root@VPS_IP:/var/backups/trendquiz/db-*.dump .`

## Faydalı komutlar

```bash
docker compose ps                 # durum
docker compose logs -f api        # backend logları
docker compose restart api        # yeniden başlat
docker compose exec db psql -U trendquiz trendquiz   # veritabanı konsolu
```
