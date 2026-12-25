# netSwitch kullanım kılavuzu

[English](MANUAL.md)

## İlk adımlar

1. netSwitch'i açın, Windows yönetici izni isteyince **Evet** deyin. Uygulama başına trafiği okumak da
   güvenlik duvarını değiştirmek de bu izni gerektirir.
2. **Uygulamalar** sayfasını açın ve bir indirme başlatın. O uygulama listenin başına çıkar.
3. Anahtarını kapatın. Uygulama açık kalır ama interneti kesilir. Bildirimdeki **Geri al**, Ctrl+Z ya da
   anahtarın kendisi interneti geri verir.

**netSwitch'i kapatsanız da kaldırsanız da engeller kalır**, çünkü bunlar normal Windows Güvenlik Duvarı
kurallarıdır. Kaldırmadan önce **Engellenenler** sayfasından açın; sonradan Windows Güvenlik Duvarı'nda adı
`AppBlocker Rule -` ile başlayan kuralları da silebilirsiniz.

## Sayfalar

- **Genel bakış**: bilgisayarın toplam hızı, son beş dakika, en yoğun uygulamalar ve sunucular.
- **Uygulamalar**: netSwitch açıldığından beri ağı kullanan her uygulama. Satıra tıklayınca paneli açılır: son
  bir dakika, konuştuğu sunucular ve dosyası. Sağ tıkta aynı komutlar vardır. İmleç listenin üstündeyken
  satırlar yer değiştirmez.
- **Bağlantılar**: her TCP ve UDP bağlantısı; uygulaması, sunucusu, portu ve durumuyla. Protokole göre
  süzebilir, yerel ağı gizleyebilir ya da arayabilirsiniz.
- **Engellenenler**: netSwitch, AppIntBlocker ya da AppIntBlockerGUI ile engellenen her şey. Üçü aynı kuralları
  kullanır. netSwitch yalnızca birebir geri getiremeyeceği bir şeyi kaldırmadan önce sorar.

Windows klasöründeki programlar (örneğin birçok hizmetin trafiğini taşıyan `svchost.exe`) kapatılamaz. "Program
yok" yazıyorsa Windows o trafik için bir dosya bildirmiyordur.

## Ayarlar

Ctrl+, ya da pencere düğmelerinin yanındaki düğme. Her değişiklik hemen uygulanır.

- **Görünüm**: tema, arayüz boyutu, netSwitch'in kendi başlık çubuğu ya da Windows'unki, açılışta ekranı
  kaplama, dil, bayt ya da bit.
- **Ağ**: bir uygulama ilk kez internete çıkınca bildirim, günlük güvenlik duvarı yedeği.
- **Hakkında**: sürüm, güncelleme ve tuşlar.

## Güncelleme

netSwitch açılırken github.com'a yeni sürüm olup olmadığını sorar, varsa durum çubuğunda yazar. Tıklayınca
yenilikler görünür. Siz tıklamadan hiçbir şey indirilmez ve kurulmaz. Açılıştaki soru **Ayarlar > Hakkında**
bölümünden kapatılabilir.

Kurulu kopya yeni kurulum dosyasını çalıştırır. Taşınabilir kopya yeni dosyayı kendi yerine koyar, eskisini
yanında `netSwitch-<sürüm>.exe` adıyla bırakır.

## Güvenlik duvarı yedekleri

Her gün ilk değişiklikten önce tüm güvenlik duvarı `Documents\netSwitch\Backups` klasörüne kaydedilir. Geri
yüklemek için yönetici olarak, kendi yedeğinizin yoluyla şunu çalıştırın. Mevcut tüm kuralların yerini alır:

```powershell
netsh advfirewall import "C:\Users\siz\Documents\netSwitch\Backups\FirewallBackup-20261016-101500.wfw"
```

## Sınırlar

- **Kendini yeni bir klasöre güncelleyen uygulamalar** (örneğin Discord) güvenlik duvarı için yeni bir
  programdır. Güncellemeden sonra anahtarı tekrar kapatmanız gerekir.
- **Engelin işlemesi için Windows Güvenlik Duvarı açık olmalıdır.** Yerini başka bir güvenlik yazılımı aldıysa
  kuralların etkisi olmaz.
- Kural, bağlantıyı açan programa uygulanır. Uygulama internete başka bir programla (güncelleyici, tarayıcı)
  çıkıyorsa onu da engellemeniz gerekir.
- **Bir saniye yaşayan programlar** adları okunamadan kapanabilir. "Process 1234" gibi görünür, beş dakika
  sessiz kalınca listeden çıkarlar.
- **Toplamlar her açılışta sıfırdan başlar.**
- VPN varken bilgisayarın toplamı VPN'in eklediği veriyi de sayar.

## Bir şey ters giderse

- **Başlık çubuğunda "Yalnızca toplam"**: Windows trafik izlemesine izin vermedi, nedeni durum çubuğunda yazar.
  Başka ağ izleyicileri kapatıp netSwitch'i yeniden açın.
- **"already running but does not answer"**: netSwitch'i Görev Yöneticisi'nden sonlandırıp yeniden açın.
- Ayarlar `%APPDATA%\com.croxz.netswitch` klasöründedir. Sıfırlamak için klasörü silin; engeller kalır.

## Tuşlar

| Tuş | Ne yapar |
|---|---|
| Ctrl+K | Komut ya da ayar bul |
| Ctrl+1 ile Ctrl+4 | Genel bakış, Uygulamalar, Bağlantılar, Engellenenler |
| Ctrl+F | Bu sayfada ara |
| Ctrl+Z | Son değişikliği geri al |
| Ctrl+, | Ayarlar |
| Ctrl ve + - 0 | Arayüz boyutu: büyük, küçük, %100 |
| F11 | Tam ekran |
| F1 | Tüm tuşlar |
| Esc | En üstte açık olanı kapat |
