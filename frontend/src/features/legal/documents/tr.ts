import type { LegalSlug } from "../pages";
import type { LegalDocument, LegalFacts } from "./types";

function sellerItems(facts: LegalFacts): string[] {
  return [
    `Satıcı: ${facts.controller}`,
    `Adres: ${facts.address}`,
    `Telefon: ${facts.phone}`,
    `E-posta: ${facts.email}`,
    `Vergi dairesi ve numarası: ${facts.taxOffice} / ${facts.taxNumber}`,
    `MERSIS numarası: ${facts.mersisNumber}`,
  ];
}

const WITHDRAWAL_EXCEPTIONS = [
  "Alıcının istekleri ya da kişisel ihtiyaçları doğrultusunda hazırlanan, kişiye özel ürünler.",
  "Çabuk bozulabilen ya da son kullanma tarihi geçebilecek ürünler.",
  "Tesliminden sonra ambalajı açılmış olup sağlık ve hijyen açısından iadesi uygun olmayan ürünler.",
  "Tesliminden sonra başka ürünlerle karışan ve doğası gereği ayrıştırılması mümkün olmayan ürünler.",
];

function privacy(facts: LegalFacts): LegalDocument {
  return {
    title: "Kişisel Verilerin Korunması Hakkında Aydınlatma Metni",
    summary: `Bu metin, 6698 sayılı Kişisel Verilerin Korunması Kanunu (KVKK) 10. maddesi uyarınca ${facts.business} internet sitesini (${facts.website}) kullanan kişileri bilgilendirmek için hazırlanmıştır.`,
    sections: [
      {
        heading: "Veri sorumlusu",
        paragraphs: [
          `Kişisel verileriniz veri sorumlusu sıfatıyla ${facts.controller} tarafından işlenir. Adres: ${facts.address}. Telefon: ${facts.phone}. E-posta: ${facts.email}.`,
        ],
      },
      {
        heading: "İşlenen kişisel veriler",
        items: [
          "Kimlik bilgileri: adınız ve soyadınız.",
          "İletişim bilgileri: telefon numaranız, e-posta adresiniz ve sipariş verirseniz teslimat adresiniz.",
          "Müşteri işlem bilgileri: iletişim formuyla gönderdiğiniz mesajlar, talep ve sipariş içerikleri.",
          "İşlem güvenliği bilgileri: siteyi kullanırken sunucu kayıtlarına düşen IP adresi, tarih-saat ve tarayıcı bilgileri.",
        ],
      },
      {
        heading: "İşleme amaçları",
        items: [
          "Mesajlarınıza ve taleplerinize yanıt vermek.",
          "Sipariş, rezervasyon ya da randevu taleplerinizi almak ve yerine getirmek.",
          "Sitenin güvenliğini sağlamak ve kötüye kullanımı önlemek.",
          "Yasal yükümlülükleri yerine getirmek ve yetkili kurumların taleplerini karşılamak.",
        ],
      },
      {
        heading: "Hukuki sebepler",
        paragraphs: [
          "Kişisel verileriniz KVKK 5. maddesinin 2. fıkrasındaki şu sebeplere dayanılarak işlenir: bir sözleşmenin kurulması veya ifasıyla doğrudan ilgili olması (c bendi), veri sorumlusunun hukuki yükümlülüğünü yerine getirmesi için zorunlu olması (ç bendi) ve temel hak ve özgürlüklerinize zarar vermemek kaydıyla veri sorumlusunun meşru menfaatleri için zorunlu olması (f bendi). Bu sebeplerin dışında bir işleme gerekirse ayrıca açık rızanız istenir.",
        ],
      },
      {
        heading: "Toplama yöntemi",
        paragraphs: [
          "Kişisel verileriniz bu sitedeki formlar aracılığıyla ve site kullanılırken otomatik olarak oluşan sunucu kayıtlarıyla elektronik ortamda toplanır.",
        ],
      },
      {
        heading: "Aktarım",
        paragraphs: [
          "Kişisel verileriniz satılmaz ve reklam amacıyla paylaşılmaz. Yalnız yukarıdaki amaçlar için gerektiği ölçüde sitenin barındırıldığı altyapı hizmeti sağlayıcısına, sipariş varsa kargo ve teslimat firmalarına, yasal zorunluluk hâlinde yetkili kamu kurum ve kuruluşlarına aktarılabilir.",
        ],
        note: "Sitenizin sunucuları yurt dışındaysa KVKK 9. maddesindeki yurt dışına aktarım şartlarını bir uzmanla değerlendirip bu bölümü güncelleyin.",
      },
      {
        heading: "Saklama süresi",
        paragraphs: [
          "Kişisel verileriniz, işlenme amacının gerektirdiği süre ve ilgili mevzuattaki saklama süreleri boyunca tutulur; süre dolunca silinir, yok edilir ya da anonim hâle getirilir.",
        ],
        note: "Saklama sürelerinizi (örneğin mesajlar ve sipariş kayıtları için) bir uzmanla belirleyip buraya yazın.",
      },
      {
        heading: "Haklarınız",
        paragraphs: ["KVKK 11. maddesi uyarınca veri sorumlusuna başvurarak:"],
        items: [
          "Kişisel verilerinizin işlenip işlenmediğini öğrenme ve işlenmişse bilgi talep etme,",
          "İşlenme amacını ve amacına uygun kullanılıp kullanılmadığını öğrenme,",
          "Yurt içinde veya yurt dışında aktarıldığı üçüncü kişileri bilme,",
          "Eksik veya yanlış işlenmişse düzeltilmesini, KVKK 7. maddesindeki şartlarla silinmesini veya yok edilmesini isteme ve bu işlemlerin aktarılan üçüncü kişilere bildirilmesini isteme,",
          "Yalnız otomatik sistemlerle analiz edilmesi sonucu aleyhinize bir sonuç çıkmasına itiraz etme,",
          "Kanuna aykırı işleme nedeniyle zarara uğrarsanız zararın giderilmesini talep etme haklarına sahipsiniz.",
        ],
      },
      {
        heading: "Başvuru",
        paragraphs: [
          `Taleplerinizi kimliğinizi doğrulayan bilgilerle birlikte yazılı olarak ${facts.address} adresine ya da ${facts.email} adresine iletebilirsiniz. Başvurunuz en geç 30 gün içinde sonuçlandırılır.`,
        ],
        note: "Veri Sorumlusuna Başvuru Usul ve Esasları Hakkında Tebliğ’deki başvuru yollarını (örneğin KEP adresi) bir uzmanla kontrol edin.",
      },
    ],
  };
}

function cookies(facts: LegalFacts): LegalDocument {
  return {
    title: "Çerez Bilgilendirmesi",
    summary:
      "Bu sitede yalnız sitenin çalışması için zorunlu çerezler ve tarayıcı kayıtları kullanılır. Reklam, pazarlama ya da ziyaretçi izleme (analitik) çerezi kullanılmaz; bu nedenle çerez onayı istenmez.",
    note: "Siteye analitik, reklam, harita ya da sosyal medya gömme gibi üçüncü taraf hizmetler eklerseniz bu sayfayı güncelleyin ve gerekiyorsa çerez onayı alın.",
    sections: [
      {
        heading: "Çerez nedir?",
        paragraphs: [
          "Çerezler, bir sitenin ziyaretiniz sırasında tarayıcınıza kaydettiği küçük metin dosyalarıdır. Benzer bilgiler tarayıcının yerel depolamasında da tutulabilir.",
        ],
      },
      {
        heading: "Kullanılan zorunlu çerezler ve kayıtlar",
        items: [
          "admin_session (çerez): yalnız site sahibinin yönetim paneline girişini hatırlar, en fazla 7 gün saklanır. Ziyaretçilerin tarayıcısına kaydedilmez.",
          "theme (yerel depolama): açık ya da koyu görünüm tercihinizi tarayıcınızda tutar, sunucuya gönderilmez.",
        ],
      },
      {
        heading: "Çerezleri yönetme",
        paragraphs: [
          "Tarayıcınızın ayarlarından çerezleri ve site verilerini silebilir ya da engelleyebilirsiniz. Zorunlu kayıtları engellerseniz sitenin bazı bölümleri çalışmayabilir.",
        ],
      },
      {
        heading: "İletişim",
        paragraphs: [
          `Sorularınız için ${facts.email} adresine yazabilir ya da ${facts.phone} numarasını arayabilirsiniz.`,
        ],
      },
    ],
  };
}

function distanceSales(facts: LegalFacts): LegalDocument {
  return {
    title: "Mesafeli Satış Sözleşmesi",
    summary:
      "Bu sözleşme, bilgileri aşağıda yer alan satıcı ile bu site üzerinden sipariş veren alıcı arasında, 6502 sayılı Tüketicinin Korunması Hakkında Kanun ve Mesafeli Sözleşmeler Yönetmeliği çerçevesinde kurulur.",
    sections: [
      {
        heading: "Taraflar",
        items: [
          ...sellerItems(facts),
          "Alıcı: Sipariş formunda adı, adresi ve iletişim bilgileri yazılı kişi.",
        ],
      },
      {
        heading: "Konu, ürün ve fiyat",
        paragraphs: [
          "Sözleşmenin konusu, alıcının siteden sipariş ettiği ürünlerin satışı ve teslimidir. Ürünlerin temel nitelikleri, adedi, vergiler dahil toplam fiyatı ve varsa teslimat ücreti sipariş onaylanmadan önce sipariş özetinde gösterilir. Sipariş özeti bu sözleşmenin parçasıdır.",
        ],
      },
      {
        heading: "Ödeme",
        paragraphs: [
          "Ödeme, sipariş sırasında seçilen yöntemle kapıda ödeme ya da havale/EFT olarak yapılır. Bu site üzerinden kartla ödeme alınmaz.",
        ],
        note: "Sitenizde sunduğunuz ödeme yöntemlerini ve havale bilgilerinin alıcıya nasıl iletileceğini buraya yazın.",
      },
      {
        heading: "Teslimat",
        paragraphs: [
          "Ürünler, sipariş özetindeki adrese, sitede belirtilen sürede ve en geç 30 gün içinde teslim edilir. Teslim anında paket hasarlıysa alıcının kargo görevlisine tutanak tutturması önerilir.",
        ],
      },
      {
        heading: "Cayma hakkı",
        paragraphs: [
          `Alıcı, ürünü teslim aldığı günden itibaren 14 gün içinde gerekçe göstermeden ve cezai şart ödemeden sözleşmeden cayabilir. Cayma bildirimi bu süre içinde ${facts.email} adresine ya da ${facts.phone} numarasına açık bir beyanla yapılır. Ayrıntılar İade ve Cayma Koşulları sayfasındadır.`,
        ],
      },
      { heading: "Cayma hakkının kullanılamayacağı ürünler", items: WITHDRAWAL_EXCEPTIONS },
      {
        heading: "Geri ödeme",
        paragraphs: [
          "Cayma bildiriminin satıcıya ulaşmasından itibaren 14 gün içinde ürün bedeli ve varsa teslimat ücreti alıcıya iade edilir. Alıcı, cayma bildiriminden itibaren 10 gün içinde ürünü geri gönderir.",
        ],
      },
      {
        heading: "Uyuşmazlıklar",
        paragraphs: [
          "Uyuşmazlıklarda, Ticaret Bakanlığınca her yıl ilan edilen parasal sınırlar içinde Tüketici Hakem Heyetine, bu sınırların üzerinde Tüketici Mahkemesine başvurulabilir.",
        ],
      },
      {
        heading: "Yürürlük",
        paragraphs: [
          "Alıcı, siparişi onaylamadan önce bu sözleşmeyi ve Ön Bilgilendirme Formu’nu okuduğunu kabul eder. Sözleşme siparişin onaylanmasıyla kurulur.",
        ],
        note: "Sipariş onayından önce alıcının bu metni ve ön bilgilendirme formunu okuduğunu gösteren bir onay kutusu ekleyin ve metnin siparişle birlikte saklandığından emin olun.",
      },
    ],
  };
}

function preInformation(facts: LegalFacts): LegalDocument {
  return {
    title: "Ön Bilgilendirme Formu",
    summary:
      "Mesafeli Sözleşmeler Yönetmeliği uyarınca, siparişinizi onaylamadan önce aşağıdaki konularda bilgilendirilirsiniz.",
    sections: [
      { heading: "Satıcı bilgileri", items: sellerItems(facts) },
      {
        heading: "Ürün, fiyat ve teslimat",
        paragraphs: [
          "Ürünlerin temel nitelikleri, vergiler dahil toplam satış fiyatı ve varsa teslimat ücreti sipariş özetinde gösterilir. Ödeme kapıda ödeme ya da havale/EFT ile yapılır. Ürünler en geç 30 gün içinde sipariş özetindeki adrese teslim edilir.",
        ],
      },
      {
        heading: "Cayma hakkı",
        paragraphs: [
          `Teslimattan itibaren 14 gün içinde gerekçe göstermeden cayma hakkınız vardır. Bildiriminizi ${facts.email} adresine ya da ${facts.phone} numarasına iletebilirsiniz. Aşağıdaki ürünlerde cayma hakkı kullanılamaz:`,
        ],
        items: WITHDRAWAL_EXCEPTIONS,
      },
      {
        heading: "Şikâyet ve başvuru",
        paragraphs: [
          `Şikâyetlerinizi ${facts.address} adresine ya da ${facts.email} adresine iletebilirsiniz. Uyuşmazlıklarda Tüketici Hakem Heyetlerine veya Tüketici Mahkemelerine başvurabilirsiniz.`,
        ],
      },
    ],
  };
}

function returns(facts: LegalFacts): LegalDocument {
  return {
    title: "İade ve Cayma Koşulları",
    summary:
      "Siteden aldığınız ürünü, teslim aldığınız günden itibaren 14 gün içinde gerekçe göstermeden iade edebilirsiniz.",
    sections: [
      {
        heading: "Cayma hakkını kullanma",
        items: [
          `${facts.email} adresine e-posta gönderin ya da ${facts.phone} numarasını arayın; sipariş numaranızı ve iade etmek istediğiniz ürünü belirtin.`,
          "Bildiriminizden itibaren 10 gün içinde ürünü faturası ve varsa orijinal ambalajıyla birlikte geri gönderin.",
          `İade adresi: ${facts.address}.`,
        ],
      },
      {
        heading: "Ücret iadesi",
        paragraphs: [
          "Cayma bildiriminiz bize ulaştıktan sonra en geç 14 gün içinde ödediğiniz tutar, ödeme yönteminize uygun şekilde iade edilir.",
        ],
        note: "İade kargo ücretini kimin ödeyeceğini ve hangi kargo firmasının kullanılacağını buraya yazın.",
      },
      { heading: "İade edilemeyen ürünler", items: WITHDRAWAL_EXCEPTIONS },
      {
        heading: "Hasarlı ya da hatalı ürün",
        paragraphs: [
          "Ürün hasarlı ya da ayıplı ulaştıysa cayma süresinden bağımsız olarak 6502 sayılı Kanun’daki seçimlik haklarınızı (onarım, değişim, bedel iadesi ya da indirim) kullanabilirsiniz.",
        ],
      },
    ],
  };
}

export const turkishDocuments: Record<LegalSlug, (facts: LegalFacts) => LegalDocument> = {
  privacy,
  cookies,
  "distance-sales": distanceSales,
  "pre-information": preInformation,
  returns,
};
