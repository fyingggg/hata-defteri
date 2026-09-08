# Hata Defteri — Mac Kurulumu 💗

Tablet gittiği ve iPhone'da yer kalmadığı için defterin **asıl yeri artık Mac**.

- **Mac** soruların ve fotoğrafların evi. Hepsi `~/HataDefteri` klasöründe, düz dosya olarak durur.
- **iPhone** ince bir kapak gibi çalışır: fotoğrafı çeker, **anında Mac'e yollar**, telefonda tutmaz.
  Telefonda sadece küçük önizlemeler (birkaç MB) ve **önümüzdeki 4 günün** soruları durur —
  o kadarı da dışarıda internetsiz çözebilesin diye.
- Mac kapalıyken de uygulama açılır: işaretlediklerin sıraya girer, Mac'e ulaşınca kendiliğinden gider.
- İstersen telefon **mobil veriyle, her yerden** de bağlanabilir — bölüm 3.

---

## 1. Mac'te kurulum (bir kere, ~3 dakika)

**Terminal** uygulamasını aç (Spotlight'ta `Terminal` yaz) ve şu tek satırı yapıştırıp Enter'a bas:

```bash
curl -fsSL https://raw.githubusercontent.com/fyingggg/hata-defteri/main/mac/kur.sh | bash
```

Bu satır her şeyi yapar: uygulamayı `~/HataDefteriUygulama` klasörüne indirir, sunucuyu kurar,
**Mac her açıldığında kendiliğinden başlayacak** şekilde ayarlar ve Mac'te uygulamayı açar.

- **Node.js yoksa** betik durur ve indirme sayfasını açar. Oradan **LTS** sürümünü indirip kur
  (normal bir `.pkg` kurulumu), sonra aynı satırı tekrar çalıştır.
- macOS **"node ağdan bağlantı kabul etsin mi?"** diye sorarsa **İzin Ver**'e bas. Yoksa telefon Mac'i bulamaz.

Kurulum bitince ekranda telefon için adresler ve **eşleşme anahtarı** yazar. O pencereyi kapatma,
telefonu kurarken lazım. (Sonradan görmek için: `~/HataDefteriUygulama/mac/adresler.command` dosyasına çift tıkla.)

### Mac uyumasın
Sistem Ayarları → **Kilit Ekranı / Enerji Tasarrufu** → *"Ekran kapalıyken bilgisayarı uyutma"*'yı aç.
Mac uyursa telefon o sırada Mac'e ulaşamaz — sorun değil, değişiklikler sıraya girer ve Mac uyanınca gider.

---

## 2. iPhone'da kurulum (bir kere)

Telefon **Mac ile aynı Wi-Fi'da** olmalı.

### 2a. Sertifikayı kur (önerilir)
> **Bölüm 3'teki "her yerden erişim"i kuracaksan bu adımı ATLA.** Oradaki adres zaten gerçek bir
> `https` adresi olduğu için sertifikaya hiç gerek kalmıyor. Doğrudan bölüm 3'e geç.

Bu adım uygulamanın telefonda **internetsiz açılmasını** ve **Seri Çekim** (hızlı kamera) özelliğini sağlar.
Atlarsan uygulama yine çalışır ama bu ikisi olmaz.

1. Safari'de aç: `http://<MacAdı>.local:8787/sertifika` *(tam adres kurulum çıktısında yazıyor)*
2. **Sertifikayı indir**'e bas → "Profil indirildi" → **Kapat**
3. **Ayarlar** uygulaması → en üstteki **Profil İndirildi** → **Yükle** → şifreni gir → **Yükle** → **Yükle**
4. **Ayarlar → Genel → Hakkında → Sertifika Güven Ayarları** → **Hata Defteri**'ni **aç**

### 2b. Uygulamayı aç ve ana ekrana ekle
1. Safari'de kurulum çıktısındaki bağlantıyı aç:
   `https://<MacAdı>.local:8788/?k=ANAHTAR` *(sertifikayı kurmadıysan `http://<MacAdı>.local:8787/?k=ANAHTAR`)*
2. Başlıkta **"Mac'e bağlı ✓"** yazan pembe rozeti gör — bağlantı tamam demektir.
3. Alttaki **Paylaş** (kare + ok) → **Ana Ekrana Ekle**. Artık kendi simgesiyle açılır.

> Anahtarı bir kere girmen yeter, telefon hatırlar. Adres çubuğundan da otomatik silinir.

**`.local` adresi çalışmazsa** kurulum çıktısındaki `192.168...` ile başlayan adresi kullan.
(Bu adres modem yeniden başlayınca değişebilir; o yüzden `.local` daha sağlamdır.)

---

## 3. Her yerden erişim (mobil veriyle de) 🌍

Yukarıdaki kurulum ev Wi-Fi'ı içindir. Telefonun **okulda, serviste, mobil veride** de Mac defterine
ulaşmasını istiyorsan bu adımı yap. Telefona **hiçbir uygulama kurulmaz**; sabit bir `https` adresi oluşur
ve o adres hem evde hem dışarıda çalışır.

Mac'te `mac/uzak-ac.command` dosyasına çift tıkla (ya da Terminal'de `bash ~/HataDefteriUygulama/mac/uzak-ac.sh`).

Betik sırasıyla şunu yapar:
1. **Tailscale** kurulu değilse indirme sayfasını açar → kur, uygulamayı aç, bir hesapla (Google/GitHub olur) giriş yap → betiği tekrar çalıştır.
2. Tailscale hesabında **tek bir onay** ister (Funnel izni). Betik gerekli sayfayı açar; izni verip betiği tekrar çalıştır.
3. Adresi kurar, sunucuyu güvenli moda alır ve telefon için yeni bağlantıyı yazar:
   `https://<macadi>.<hesabin>.ts.net/?k=ANAHTAR`

Telefonda o bağlantıyı Safari'de aç → **Ana Ekrana Ekle**. Ev adresiyle eklediğin eski simge varsa **sil**;
artık tek adres yeter. *(Değiştirmeden önce rozetin **"Mac'e bağlı ✓"** dediğinden emin ol —
bekleyen değişiklik varsa önce onlar gitsin.)*

### Güvenlik — bilmen gerekenler
- Uzaktan erişim açıldığında sunucu **internete açılır**, o yüzden koruma sıkılaşır:
  artık **Mac'in kendisi bile** anahtarsız veri okuyamaz, anahtar **14 haneye** çıkar
  (kısaysa otomatik yenilenir), yanlış anahtar denemeleri kademeli olarak yavaşlatılır ve
  adres arama motorlarına kapatılır.
- Adresin teknik olarak bulunabilir; **koruyan şey anahtar**. Bu yüzden **bağlantıyı kimseyle paylaşma**
  (anahtar linkin içinde). Anahtarı yenilemek istersen `~/HataDefteri/anahtar.txt` dosyasını sil ve
  `uzak-ac.command`'i tekrar çalıştır — sonra telefonu yeni bağlantıyla aç.
- Daha kapalı bir kurulum istersen: telefona da Tailscale uygulamasını kurup `uzak-kapat.command` sonrası
  `tailscale serve --bg 8787` kullanılabilir; o zaman adrese sadece kendi cihazlarınız erişir. Söyle, ayarlayayım.

### Kapatmak
`mac/uzak-kapat.command`. Sunucu ev ağında çalışmaya devam eder, veriler yerinde kalır.

### Not
Uzaktan erişim açıkken evdeyken de trafik internet üzerinden gider. Fotoğraflar küçük olduğu için
(soru başına ~200 KB) günlük kullanımda mobil veriden neredeyse hiçbir şey harcamaz; zaten yakın
tarihli sorular telefona önceden indiriliyor.

---

## 4. Günlük kullanım

Hiçbir şey değişmedi: **+** ile soru çek, tekrarları çöz. Fark şu:

| Başlıktaki rozet | Anlamı |
|---|---|
| 🟢 **Mac'e bağlı ✓** | Her şey anında Mac'e gidiyor. |
| 🟡 **N değişiklik gönderiliyor** | Gönderim sürüyor, birkaç saniye. |
| 🔴 **Mac kapalı — N değişiklik bekliyor** | Mac'e ulaşılamıyor; hiçbir şey kaybolmadı, sıraya girdi. |

Rozete **dokunursan** hemen eşitlemeyi dener.

Evde Wi-Fi'a girdiğin anda bekleyenler gider ve **önümüzdeki 4 günün soruları** telefona indirilir —
böylece serviste/okulda internetsiz de çözebilirsin.

---

## 5. Tabletteki eski sorular

Tabletin ekranı yapılınca:

1. Tablette uygulamayı aç → **Özet** → **📦 Yedek Al** (veya **📨 Yedeği Gönder**).
2. Çıkan `hata-defteri-yedek-....json` dosyasını Mac'e taşı (Drive, mail, WhatsApp, kablo — fark etmez).
3. Mac'te `http://localhost:8787/` → **Özet** → **📥 Yedek Yükle** → dosyayı seç.

Sorular ve fotoğraflar Mac defterine eklenir, tamamlanmış tekrarlar korunur, aynı soru iki kez girmez.
Telefon bir sonraki eşitlemede hepsini görür.

---

## 6. Veriler nerede, yedek nasıl

Her şey **`~/HataDefteri`** klasöründe:

```
~/HataDefteri/
  sorular.json          tekrar programı (küçük metin dosyası)
  foto/                 tam boy fotoğraflar  (id.jpg)
  kucuk/                küçük önizlemeler
  yedek/                son 30 günün otomatik günlük yedekleri
  cop/                  sildiğin soruların fotoğrafları (güvenlik için saklanır)
  anahtar.txt           telefonun eşleşme anahtarı
```

- Sunucu `sorular.json`'u **atomik** yazar (yarım dosya oluşmaz) ve her gün ilk yazmadan önce yedeğini alır.
- Dosya bozulursa sunucu üstüne yazmaz: kopyasını kenara koyar ve en son sağlam yedekten devam eder.
- **Tek dosya yedek** için: Mac'te uygulamada **Özet → 📦 Yedek Al**. Fotoğraflar dâhil her şeyi tek `.json`
  yapar; ara ara bunu Drive'a at. Bu dosya eski uygulamayla da uyumludur.
- En kolay tam yedek: `~/HataDefteri` klasörünü kopyala. Time Machine kullanıyorsan zaten yedekleniyor.

---

## 7. Sorun giderme

**Telefonda "Mac'e ulaşılamıyor" yazıyor**
- Mac açık mı, uyuyor mu? Aynı Wi-Fi'da mısınız? (Telefon mobil veriye düşmüş olabilir.)
- Mac'te `mac/baslat.command` dosyasına çift tıkla.
- Hâlâ olmuyorsa `.local` yerine `192.168...` adresini dene.

**"Eşleşme anahtarı geçersiz"**
`~/HataDefteri` klasörü yenilenmiş olabilir. Mac'te `mac/adresler.command` ile yeni anahtarı gör,
telefonda rozete dokun, çıkan kutuya yeni anahtarı yaz.

**Sunucu açılmıyor / bir şey ters**
Günlük dosyası: `~/HataDefteri/sunucu.log`. Baştan kurmak için 1. adımdaki tek satırı tekrar çalıştır —
**sorulara dokunmaz**, sadece programı yeniler.

**Dışarıdayken bağlanamıyor**
Mac uyumuş ya da Tailscale kapanmış olabilir. Mac'te Tailscale simgesinin bağlı olduğunu kontrol et,
sonra `mac/uzak-ac.command` dosyasını tekrar çalıştır.

**Uygulamayı güncellemek**
`mac/guncelle.command` dosyasına çift tıkla (ya da 1. adımdaki satırı tekrar çalıştır).

**Sunucuyu tamamen kapatmak**
`mac/durdur.command`. Veriler yerinde kalır.

---

## Yardımcı dosyalar (`mac/` klasörü)

| Dosya | Ne yapar |
|---|---|
| `kur.sh` / `kur.command` | Kurulum + otomatik başlatma ayarı |
| `baslat.command` | Sunucuyu başlatır |
| `durdur.command` | Sunucuyu durdurur |
| `adresler.command` | Telefon bağlantısını ve anahtarı gösterir |
| `guncelle.command` | Uygulamayı GitHub'dan günceller |
| `uzak-ac.command` | Her yerden erişimi açar (Tailscale Funnel) |
| `uzak-kapat.command` | Her yerden erişimi kapatır |
| `hata-sunucu.mjs` | Sunucunun kendisi (bağımlılıksız Node.js) |
