# ilkdeneme

Bu, GitHub'ı öğrenmek için oluşturduğum ilk deneme reposu. 🚀

Burada şunları öğreniyorum:

- **Repository**: Projemin dosyalarının tutulduğu klasör (işte bu repo!)
- **Commit**: Yaptığım her değişikliğe düşülen not
- **Branch**: Ana dosyayı bozmadan deneme yapabileceğim ayrı bir kopya
- **Pull Request**: Bir denemeyi ana hale eklemek için verdiğim teklif

Adım adım ilerliyorum ve her şeyi anlıyorum. 💪

Zaman zaman halledebiliriz.

---

## ⛵ Okyanus Gemisi — 3B Yelken Simülasyonu

Açık denizde, gerçek dalga fiziğiyle sallanan üç direkli bir yelkenliyi yönettiğin 3B oyun.

### Nasıl oynanır?

**`OkyanusGemisi.html`** dosyasına çift tıkla; tarayıcıda (Chrome / Edge / Firefox) açılır. İnternet gerekmez, kurulum yoktur. Masaüstüne kopyalayıp oradan da açabilirsin.
En iyi görüntü için tam ekran (`F`) ve ekran kartını kullanan bir tarayıcı önerilir.

| Tuş | İşlev |
| --- | --- |
| `W` / `S` | Yelken aç / topla |
| `A` / `D` (veya ←/→) | Dümen sol / sağ |
| `Boşluk` | Çapa at / fren |
| Fare sürükle, tekerlek | Kamerayı döndür, yakınlaştır |
| `C` | Kamera: dış / dümen başı |
| `1`–`5` | Deniz durumu (sakin → fırtına) |
| `R` | Rüzgâr yönünü değiştir |
| `Q` / `E` | Günün saatini ileri / geri al (gün batımı, gece) |
| `G` / `B` | Grafik kalitesi / parlama efekti |
| `M`, `F`, `P`, `H` | Ses, tam ekran, arayüzü gizle, yardım |

**İpucu:** Rüzgârı tam arkandan ya da yandan almak en hızlı gidişi sağlar. Rüzgâra doğru (yaklaşık 35° içinde) yelkenler çırpınır ve gemi ilerlemez; bu yüzden "orsa" giderek zikzak çizmen gerekir. Adalara çok yaklaşırsan karaya oturursun.

### Gerçekçilik özellikleri
- Gerstner dalga toplamı ile hesaplanan okyanus; Fresnel yansıması, gökyüzü yansıması, güneş parıltısı, dalga sırtlarında su altı ışık saçılması, dalga köpüğü, atmosfer sisi
- Gemi, dalga yüksekliğini 5 noktadan örnekleyip yüzer: ttekne dalgayla yükselir, yalpa ve baş-kıç vurur; rüzgârla yatar
- Rüzgâr açısına göre yelken kuvveti (polar diyagram), yelkenler rüzgârı alıp şişer, rüzgârı kaybedince çırpınır
- Gemi izi, pruva köpüğü ve sıçrayan su damlaları
- Fiziksel gökyüzü, bulutlar, yıldızlar, gün batımı ve gece (gemide fenerler yanar)
- Ağaçlı adalar, kıyı köpüğü ve sığ su rengi, mini harita
- Dosya gerektirmeyen, prosedürel ses (dalga, rüzgâr, gıcırtı, yelken çırpıntısı)

### Geliştirme

Kaynak kod `src/` klasöründedir ([Three.js](https://threejs.org) kullanır). Değişiklik yaptıktan sonra tek dosyalık oyunu yeniden üretmek için:

```bash
npm install
npm run build
```
