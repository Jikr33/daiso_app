import type { TranslationKey } from '@/lib/i18n';

export type LegalDoc = 'terms' | 'privacy' | 'returns' | 'delivery';

export const LEGAL_DOCS: Record<LegalDoc, { title: TranslationKey; en: string[]; mn: string[] }> = {
  terms: {
    title: 'legal_terms',
    en: [
      'These terms apply when you use the Daiso Mall Mongolia app to browse products, create an account, and place orders.',
      'Prices are shown in Mongolian tugrik (MNT). Shipping fees are shown before you pay. Orders are processed after payment is confirmed.',
      'You agree to provide accurate name, phone number, and delivery details. Keep your account password private.',
      'We may change products, prices, and these terms. Changes take effect when published in the app.',
    ],
    mn: [
      'Эдгээр нөхцөл нь Daiso Mall Монгол апп-ыг бүтээгдэхүүн үзэх, бүртгэл үүсгэх, захиалга өгөхөд хамаарна.',
      'Үнэ нь Монгол төгрөгөөр (MNT) харагдана. Хүргэлтийн хөлс төлбөр төлөхөөс өмнө харагдана. Захиалга төлбөр баталгаажсаны дараа боловсруулагдана.',
      'Та нэр, утасны дугаар, хүргэлтийн мэдээллээ зөв оруулах үүрэгтэй. Нууц үгээ бусдад бүү дамжуулна уу.',
      'Бид бүтээгдэхүүн, үнэ, эдгээр нөхцлийг өөрчилж болно. Өөрчлөлт апп-д нийтлэгдсэн үеэс мөрдөгдөнө.',
    ],
  },
  privacy: {
    title: 'legal_privacy',
    en: [
      'We collect the details you give us: name, phone number, optional email, delivery address or pickup store, and order history.',
      'We use these details to process orders, arrange delivery or pickup, and respond to support requests. We do not sell your personal data.',
      'You can edit your profile or delete your account at any time from My Page. Deleting your account removes your profile and sign-in; order records are kept for accounting.',
    ],
    mn: [
      'Таны өгсөн мэдээлэл: нэр, утасны дугаар, сонголтоор имэйл, хүргэх хаяг эсвэл авах дэлгүүр, захиалгын түүхийг цуглуулна.',
      'Эдгээр мэдээллийг захиалга боловсруулах, хүргэлт эсвэл авалтыг зохион байгуулах, тусламжийн хүсэлтэд хариулахад ашиглана. Бид таны хувийн мэдээллийг худалдахгүй.',
      'Та My Page хуудсаас профайлаа засах эсвэл бүртгэлээ устгах боломжтой. Бүртгэл устгахад профайл болон нэвтрэлт устана; захиалгын бүртгэл нягтлан бодох зорилгоор хадгалагдана.',
    ],
  },
  returns: {
    title: 'legal_returns',
    en: [
      'Cancellation: you can ask us to cancel an order before it is handed over for pickup or dispatched for delivery. Send a cancellation request from the Support page with your order number and phone number.',
      'Returns: please contact us within the period shown by our team after receiving your order. Items must be unused and in their original packaging.',
      'Refunds are processed to the bank account or QPay wallet used for payment after the return is checked.',
    ],
    mn: [
      'Цуцлалт: захиалгыг дэлгүүрээс авах эсвэл хүргэлтэд гаргахаас өмнө цуцлуулах хүсэлт гаргаж болно. Тусламжийн хуудсаар захиалгын дугаар, утасны дугаараа оруулж хүсэлт илгээнэ үү.',
      'Буцаалт: захиалга хүлээн авснаас хойш манай багийн заасан хугацаанд холбогдоно уу. Бараа хэрэглээгүй, анхны баглаатай байх ёстой.',
      'Буцаалтыг шалгасны дараа төлбөр төлсөн банкны данс эсвэл QPay хэтэвчинд буцаан олгоно.',
    ],
  },
  delivery: {
    title: 'legal_delivery',
    en: [
      'Store pickup: choose the store where you will collect your order. We will confirm when it is ready.',
      'Delivery: choose land freight or air freight. The fee and expected time are shown at checkout. Land and air timelines are confirmed by our team after your order is placed.',
    ],
    mn: [
      'Дэлгүүрээс авах: захиалгаа авах дэлгүүрээ сонгоно уу. Бэлэн болсон үед бид танд мэдэгдэнэ.',
      'Хүргэлт: газрын эсвэл агаарын тээврийг сонгоно уу. Хөлс болон хүлээгдэх хугацааг захиалга хийх үед харуулна. Газрын болон агаарын хугацааг захиалга өгсний дараа манай баг баталгаажуулна.',
    ],
  },
};

export function isLegalDoc(value: string | undefined): value is LegalDoc {
  return value !== undefined && value in LEGAL_DOCS;
}
