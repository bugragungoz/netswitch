> [!WARNING]
> Ev bilgisayarında günlük kullanımda henüz denenmedi; her sürüm Windows Server'da test ediliyor. Bir sorun
> görürseniz [issue açabilirsiniz](https://github.com/bugragungoz/netswitch/issues).

<p align="center">
  <img src="docs/design/icon.svg" width="96" alt="netSwitch simgesi: içinden trafik darbesi geçen bir anahtar">
</p>

<h1 align="center">netSwitch</h1>
<p align="center"><b>Hangi uygulama interneti kullanıyor, görün; istediğinizi tek anahtarla kapatın.</b></p>

<p align="center">
  <a href="README.md">English</a> |
  <b>Türkçe</b>
</p>

<p align="center"><a href="https://github.com/bugragungoz/netswitch/releases/latest"><b>İndir</b></a> · <a href="docs/MANUAL.tr.md">Kullanım kılavuzu</a> · <a href="CHANGELOG.md">Değişiklikler</a></p>

![Bilgisayarın indirme ve yükleme hızını ve son beş dakikanın grafiğini gösteren Genel bakış sayfası](docs/screenshot-overview-tr.png)

netSwitch, bilgisayardaki her uygulamanın trafiğini canlı ölçen ve hangi sunucularla konuştuğunu listeleyen bir
Windows uygulamasıdır. Tek anahtar, bir uygulamanın internetini Windows Güvenlik Duvarı kurallarıyla keser. Sürücü
kurmaz, kapattığınızda arkada çalışan bir şey bırakmaz.

## Özellikler

- **Uygulama başına trafik:** anlık indirme ve yükleme hızı, açılıştan beri toplam ve son bir dakikanın grafiği.
- **Bağlantılar:** her TCP ve UDP bağlantısı; uygulaması, sunucu adı, portu, durumu ve trafiğiyle.
- **İnternet anahtarı:** iki güvenlik duvarı kuralı uygulamayı hemen engeller, Geri al kuralları siler.
- **Engellenenler:** [AppIntBlocker](https://github.com/bugragungoz/AppIntBlocker) ve [AppIntBlockerGUI](https://github.com/bugragungoz/AppIntBlockerGUI) ile ortak tek liste.
- **Yeni uygulamalar:** bir uygulama ilk kez internete çıkınca Windows bildirimi.
- **Güvenlik duvarı yedeği:** her gün ilk değişiklikten önce tüm güvenlik duvarı kaydedilir.
- **Korunan programlar:** Windows klasöründekiler kapatılamaz.
- **Temalar:** açık kâğıttan osiloskop ekranına 33 tema.
- **Güncelleme:** netSwitch yeni sürüm çıkınca söyler, tıklayınca kurar.

![Bir uygulama kapatılıyor, Geri al ile açılıyor, bir başkası engellenip Engellenenler sayfasından açılıyor](docs/demo-switch.gif)

| Bağlantılar | Ayarlar |
|---|---|
| ![Açık temada sunucu, port ve hızlarıyla bağlantı listesi](docs/screenshot-connections.png) | ![Tema resimleriyle ayarlar penceresi](docs/screenshot-settings.png) |

## Kurulum

Windows 10 ya da 11 (64 bit) ve yönetici hesabı gerekir.

1. [Releases](https://github.com/bugragungoz/netswitch/releases/latest) sayfasından `netSwitch-X.Y.Z-x64.msi`
   dosyasını indirin. `netSwitch-X.Y.Z.exe` aynı programın kurulumsuz hâlidir.
2. Çalıştırın. Dosya imzalı değil, Windows SmartScreen uyarırsa **Ek bilgi**, sonra **Yine de çalıştır** deyin.
3. netSwitch'i açın, Windows yönetici izni isteyince **Evet** deyin. Uygulama başına trafiği okumak da güvenlik
   duvarını değiştirmek de bu izni gerektirir.

`setup.exe` ile kurulmuş 0.2 sürümü varsa önce onu kaldırın. Ayarlar ve engellenen uygulamalar kalır.

## Nasıl yapıldı

[Tauri](https://tauri.app) ile Rust'ta ve [Preact](https://preactjs.com) ile TypeScript'te yazıldı. İlk sürüm yapay
zekâ modellerinin yardımıyla geliştirildi: Claude Opus 4.5 ve Gemini 3 Pro. Sonra Claude Opus 5.5 ile yeniden yazıldı.

Birçok özelliğin fikri için [Sniffnet](https://github.com/GyulyVGC/sniffnet)'e teşekkürler. Başkalarına ait temalar,
yazı tipleri ve simgeler [Kaynaklar](docs/THEMES.md) sayfasında. Microsoft ile bağlantısı yoktur.

## Lisans

[MIT](LICENSE)
