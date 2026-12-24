<p align="center">
  <img src="docs/design/icon.svg" width="96" alt="netSwitch simgesi: içinden trafik darbesi geçen bir anahtar">
</p>

<h1 align="center">netSwitch</h1>
<p align="center"><b>Hangi uygulama interneti kullanıyor, görün; istediğinizi tek anahtarla kapatın.</b></p>

<p align="center">
  <a href="README.md">English</a> |
  <b>Türkçe</b>
</p>

<p align="center">
  <a href="https://github.com/bugragungoz/netswitch/releases/latest"><b>Windows kurulumunu indir</b></a> |
  <a href="CHANGELOG.md">Değişiklikler</a> |
  <a href="CONTRIBUTING.md">Katkı</a>
</p>

![Genel bakış: bilgisayarın indirme ve yükleme hızı, en yoğun uygulamalar ve sunucular](docs/images/overview-tr.png)

netSwitch, bilgisayardaki her uygulamanın trafiğini canlı ölçen, hangi sunucularla konuştuğunu
listeleyen ve istediğiniz uygulamanın internetini Windows Güvenlik Duvarı kurallarıyla tek anahtarla
kesen bir Windows uygulamasıdır. Sürücü kurmaz, kapattığınızda arkada çalışan bir şey bırakmaz.

> [!NOTE]
> **Henüz günlük kullanımda denenmedi.** Her derleme gerçek bir Windows sisteminde sınanıyor:
> uygulama açılıyor, bir programın interneti kapatılıyor ve gerçekten kesiliyor, kurulum dosyası
> kurulup kaldırılıyor. Eksik olan, bir ev bilgisayarında haftalarca kullanım. Ayrıntılar
> [Neler test edildi](#neler-test-edildi) bölümünde; bir sorun görürseniz
> [issue açabilirsiniz](https://github.com/bugragungoz/netswitch/issues).

## Özellikler

- **Uygulama başına trafik.** Her uygulamanın o anki indirme ve yükleme hızı, netSwitch açıldığından
  beri taşıdığı veri ve son bir dakikanın grafiği. Genel bakış sayfası tüm bilgisayarın son beş
  dakikasını çizer, en yoğun uygulamaları ve sunucuları sıralar.
- **Bağlantılar.** Tüm TCP ve UDP bağlantıları; uygulama, sunucu adı, port ve hizmeti, durum ve trafik
  ile birlikte. Protokole göre süzebilir, yerel ağı gizleyebilir ya da arama yapabilirsiniz.
- **Her uygulama için internet anahtarı.** Kapatınca programa gelen ve giden yönde iki Windows Güvenlik
  Duvarı kuralı eklenir. Önce sorar; tekrar açınca kurallar silinir.
- **Engellenenler.** netSwitch, [AppIntBlocker](https://github.com/bugragungoz/AppIntBlocker) ya da
  [AppIntBlockerGUI](https://github.com/bugragungoz/AppIntBlockerGUI) ile engellenen her şey. Üçü aynı
  kural adlarını kullanır, birinde konan engel diğerlerinde de görünür ve oradan kaldırılabilir.
- **Yeni uygulamalar.** Açılışta çevrimiçi olmayan bir uygulama ilk kez internete çıkınca Windows
  bildirimi gelir.
- **Güvenlik.** Her gün ilk değişiklikten önce tüm güvenlik duvarı yedeklenir, istediğiniz an elle de
  yedek alabilirsiniz. Windows klasöründeki programlar (örneğin birçok hizmetin trafiğini taşıyan
  `svchost.exe`) kapatılamaz.
- **Ayarlar.** Türkçe ve İngilizce, açık ve koyu tema, bayt ya da bit cinsinden hız.

| Uygulamalar | Bağlantılar |
|---|---|
| ![Bir uygulamanın paneli açıkken Uygulamalar sayfası](docs/images/apps.png) | ![Açık temada Bağlantılar sayfası](docs/images/connections.png) |

Görüntüler uygulamanın içindeki demodan alındı; uygulamalar ve adresler uydurmadır.

## Kurulum

Windows 10 ya da 11 ve yönetici hesabı gerekir.

1. [Releases](https://github.com/bugragungoz/netswitch/releases/latest) sayfasından
   `netSwitch_<sürüm>_x64-setup.exe` dosyasını (ya da `.msi` olanı) indirin.
2. Çalıştırın. Kurulum dosyası imzalı değil, Windows SmartScreen uyarırsa **Ek bilgi** > **Yine de
   çalıştır** deyin.
3. netSwitch'i açın, Windows yönetici izni isteyince **Evet** deyin. Uygulama başına trafiği okumak da
   güvenlik duvarını değiştirmek de bu izni gerektirir.

## İlk kullanım

1. **Uygulamalar** sayfasını açın ve bir indirme başlatın. O uygulama listenin başına çıkar.
2. Anahtarını kapatıp onaylayın. Uygulama açık kalır ama interneti kesilir.
3. Aynı yerden ya da **Engellenenler** sayfasından tekrar açın.

**netSwitch'i kapatsanız da kaldırsanız da engeller kalır**, çünkü bunlar normal Windows Güvenlik Duvarı
kurallarıdır. Kaldırmadan önce **Engellenenler** sayfasından kaldırın; sonradan Windows Güvenlik
Duvarı'nda adı `AppBlocker Rule -` ile başlayan kuralları da silebilirsiniz.

## Nasıl çalışır

- **Trafik** doğrudan Windows'tan, Event Tracing for Windows (ETW) ile gelir:
  `Microsoft-Windows-Kernel-Network` sağlayıcısı her TCP ve UDP gönderme ve alma işlemini süreç ve iki uçtaki
  adresle bildirir. Sürücü ya da paket yakalama kurulmaz. İzleme başlayamazsa netSwitch bunu söyler,
  yalnızca bağdaştırıcı toplamlarını ve açık bağlantıları gösterir.
- **Sunucu adları** uygulamanın kendi DNS sorgularından gelir (`Microsoft-Windows-DNS-Client`). Adı
  bilinmeyen adresler ters DNS ile, yani sizin DNS sunucunuza sorularak bulunur.
- **Bağlantılar** IP Helper API'nin TCP ve UDP tablolarından, **toplamlar** fiziksel bağdaştırıcıların
  sayaçlarından okunur.
- **Engelleme** Windows Güvenlik Duvarı API'siyle yapılır. Kural adları AppIntBlocker ile aynıdır:
  `AppBlocker Rule -<uygulama> - <dosya> (Inbound)` ve `(Outbound)`. Kural bağlantıyı açan programa
  uygulanır; uygulama internete başka bir programla (güncelleyici, açtığı tarayıcı) çıkıyorsa onu da
  engellemeniz gerekir.
- Yedekler `Documents\netSwitch\Backups` klasöründedir. Geri yüklemek için yönetici olarak, kendi
  yedeğinizin yoluyla şunu çalıştırın. Mevcut tüm güvenlik duvarı kurallarının yerini yedektekiler alır:

  ```powershell
  netsh advfirewall import "C:\Users\siz\Documents\netSwitch\Backups\FirewallBackup-20261016-101500.wfw"
  ```

Bu ters DNS sorguları dışında bilgisayardan hiçbir şey çıkmaz: hesap yok, telemetri yok, güncelleme
kontrolü yok. Ayarlar `%APPDATA%\com.croxz.netswitch` klasöründe durur.

## Sınırlar

- **Kendini yeni bir klasöre güncelleyen uygulamalar** (örneğin Discord) güvenlik duvarı için yeni bir
  programdır. Güncellemeden sonra anahtarı tekrar kapatmanız gerekir.
- **Engelin işlemesi için Windows Güvenlik Duvarı açık olmalıdır.** Yerini başka bir güvenlik yazılımı
  aldıysa kuralların etkisi olmaz.
- **Bir saniye yaşayan programlar** netSwitch adlarını okuyamadan kapanabilir. "Process 1234" gibi
  görünür, beş dakika sessiz kalınca listeden çıkarlar.
- **Toplamlar her açılışta sıfırdan başlar**, günler boyu geçmiş tutulmaz.
- VPN varken bağlantılar yine kendi uygulamasında görünür, bilgisayarın toplamı ise VPN'in eklediği
  veriyi de sayar.

## Neler test edildi

| Bölüm | Nasıl |
|---|---|
| Sayım, kural adları, tablo ve olay okuma | Rust çekirdeğinin birim testleri, her değişiklikte |
| Arayüz | Birim testleri ve demo verisiyle Chromium'da tüm sayfalar |
| Trafik, DNS adları, bağdaştırıcılar, güvenlik duvarı kuralları | Gerçek Windows'ta yönetici olarak sistem testleri |
| Uygulamanın tamamı | Windows'ta WebView2 içinde çalışır: indirme kendi programında görünür, anahtar o programı keser ve geri verir, ayarlar yeniden açılışta korunur |
| Kurulum dosyası (`.exe`) | Windows'ta kurulur, açılır, kapatılır ve kaldırılır |
| **Test edilmedi** | Derlenmesi dışında `.msi`, VPN'li ya da başka güvenlik duvarlı bilgisayar, uyku ve uyanma, ekrandaki Windows bildirimleri, günlerce kullanım |

Buradaki Windows, GitHub'ın derleme makinelerindeki Windows Server'dır; Windows 10 ya da 11'in ev sürümü
değildir.

## Geliştirme

[Node.js](https://nodejs.org) 22.22.2 ya da üstü, [Rust](https://rustup.rs) ve Windows'ta
[Tauri gereksinimleri](https://tauri.app/start/prerequisites/) gerekir.

```bash
npm ci                 # bağımlılıklar
npm run dev            # uygulama, canlı
npm run dev:web        # yalnızca arayüz, tarayıcıda, uydurma veriyle
npm run verify         # sürümler, diller, lint, renkler, tipler, birim testleri
cargo test --workspace # Rust çekirdeği ve kabuk
npm run test:ui        # derlenmiş arayüz, Chromium'da
npm run test:app       # Windows, yönetici: gerçek uygulama gerçek bir programı engeller
npm run build          # kurulum dosyaları (Windows'ta)
```

| Bölüm | Ne |
|---|---|
| `crates/netswitch-core` | Sistemden gelenleri sayılara çevirir, güvenlik duvarı kurallarını okur ve yazar. |
| `src-tauri` | [Tauri](https://tauri.app) kabuğu: pencere, ölçüm iş parçacığı, ayarlar. |
| `src` | Arayüz: TypeScript, [Preact](https://preactjs.com), Bugra tasarım sistemi ([ekler](docs/design/ADDED.md)). |
| `tests` | Chromium'da arayüz (`ui`) ve Windows'ta gerçek uygulama (`app`). |

Katkı kuralları [CONTRIBUTING.md](CONTRIBUTING.md), güvenlik açığı bildirimi [SECURITY.md](SECURITY.md)
dosyasında (İngilizce).

## Teşekkür

- [Sniffnet](https://github.com/GyulyVGC/sniffnet): uygulama başına trafik, sunucu adları, en yoğun
  sunucular ve bildirimler için fikir verdi. Ortak kod yok.
- [Geist](https://vercel.com/font) ve [JetBrains Mono](https://www.jetbrains.com/lp/mono/), SIL Open Font
  License ile.
- GitHub simgesi: [Primer Octicons](https://github.com/primer/octicons) (MIT).
- Olay izleme için [ferrisetw](https://github.com/n4r1b/ferrisetw), sistem API'leri için
  [windows](https://github.com/microsoft/windows-rs) paketi.

## Lisans

[MIT](LICENSE)

İlk sürüm yapay zekâ modellerinin yardımıyla geliştirildi: Claude Opus 4.5 ve Gemini 3 Pro.

Sonra Claude Opus 5.5 ile yeniden yazıldı.
