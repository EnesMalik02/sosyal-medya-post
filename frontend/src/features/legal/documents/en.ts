import type { LegalSlug } from "../pages";
import type { LegalDocument, LegalFacts } from "./types";

const TURKISH_LAW_NOTE =
  "This draft follows Turkish law. If the business serves customers under another law (for example the GDPR), have an expert adapt it.";

export const englishDocuments: Record<LegalSlug, (facts: LegalFacts) => LegalDocument> = {
  privacy,
  cookies,
  "distance-sales": distanceSales,
  "pre-information": preInformation,
  returns,
};

function sellerItems(facts: LegalFacts): string[] {
  return [
    `Seller: ${facts.controller}`,
    `Address: ${facts.address}`,
    `Phone: ${facts.phone}`,
    `E-mail: ${facts.email}`,
    `Tax office and number: ${facts.taxOffice} / ${facts.taxNumber}`,
    `MERSIS number: ${facts.mersisNumber}`,
  ];
}

const WITHDRAWAL_EXCEPTIONS = [
  "Goods made to the buyer's specifications or clearly personalised.",
  "Goods that deteriorate quickly or may pass their expiry date.",
  "Sealed goods unsealed after delivery that are unsuitable for return for health or hygiene reasons.",
  "Goods inseparably mixed with other items after delivery.",
];

function privacy(facts: LegalFacts): LegalDocument {
  return {
    title: "Privacy Notice",
    summary: `This notice explains how ${facts.business} processes the personal data of people who use its website (${facts.website}), as required by Article 10 of the Turkish Personal Data Protection Law No. 6698 (KVKK).`,
    note: TURKISH_LAW_NOTE,
    sections: [
      {
        heading: "Data controller",
        paragraphs: [
          `Your personal data is processed by ${facts.controller} as the data controller. Address: ${facts.address}. Phone: ${facts.phone}. E-mail: ${facts.email}.`,
        ],
      },
      {
        heading: "Data we process",
        items: [
          "Identity: your name.",
          "Contact details: your phone number, e-mail address and, if you order, your delivery address.",
          "Requests: the messages, requests and orders you send through the site.",
          "Security records: IP address, date, time and browser details kept in server logs.",
        ],
      },
      {
        heading: "Why we process it",
        items: [
          "To answer your messages and requests.",
          "To take and fulfil your orders, reservations or appointments.",
          "To keep the site secure and prevent misuse.",
          "To meet legal obligations and requests from the authorities.",
        ],
      },
      {
        heading: "Legal grounds",
        paragraphs: [
          "We rely on the grounds in Article 5(2) KVKK: processing necessary to conclude or perform a contract (c), to meet a legal obligation (ç) and for our legitimate interests without harming your fundamental rights (f). Any other processing asks for your explicit consent first.",
        ],
      },
      {
        heading: "How we collect it",
        paragraphs: [
          "Electronically, through the forms on this site and the server logs created while you use it.",
        ],
      },
      {
        heading: "Who receives it",
        paragraphs: [
          "Your data is never sold or shared for advertising. Where needed for the purposes above it may go to the company that hosts this site, to delivery companies if you order, and to authorities when the law requires.",
        ],
        note: "If the site's servers are abroad, have an expert check the cross-border transfer rules of Article 9 KVKK and update this section.",
      },
      {
        heading: "How long we keep it",
        paragraphs: [
          "As long as the purpose and the applicable retention periods require; afterwards it is deleted, destroyed or anonymised.",
        ],
        note: "Set your retention periods (for example for messages and order records) with an expert and write them here.",
      },
      {
        heading: "Your rights",
        paragraphs: ["Under Article 11 KVKK you may ask the data controller to:"],
        items: [
          "tell you whether your data is processed and give you information about it,",
          "explain the purpose and whether the data is used for it,",
          "name the third parties in Turkey or abroad who received it,",
          "correct incomplete or wrong data, delete or destroy it under Article 7 and tell the recipients about this,",
          "object to a result against you that comes only from automated analysis,",
          "compensate damage caused by unlawful processing.",
        ],
      },
      {
        heading: "How to apply",
        paragraphs: [
          `Send your request in writing, with details that confirm who you are, to ${facts.address} or to ${facts.email}. We answer within 30 days at the latest.`,
        ],
      },
    ],
  };
}

function cookies(facts: LegalFacts): LegalDocument {
  return {
    title: "Cookie Notice",
    summary:
      "This site only uses cookies and browser storage that it needs to work. It uses no advertising, marketing or visitor-tracking (analytics) cookies, so it does not ask for cookie consent.",
    note: "If you add third-party services such as analytics, ads, maps or social media embeds, update this page and ask for consent where needed.",
    sections: [
      {
        heading: "What cookies are",
        paragraphs: [
          "Cookies are small text files a site stores in your browser. Similar information can be kept in the browser's local storage.",
        ],
      },
      {
        heading: "Essential cookies and storage we use",
        items: [
          "admin_session (cookie): remembers the site owner's sign-in to the admin panel for up to 7 days. Visitors never receive it.",
          "theme (local storage): keeps your light or dark display choice in your browser and is never sent to the server.",
        ],
      },
      {
        heading: "Managing cookies",
        paragraphs: [
          "You can delete or block cookies and site data in your browser settings. Blocking essential storage may stop parts of the site from working.",
        ],
      },
      {
        heading: "Contact",
        paragraphs: [`Questions? Write to ${facts.email} or call ${facts.phone}.`],
      },
    ],
  };
}

function distanceSales(facts: LegalFacts): LegalDocument {
  return {
    title: "Distance Sales Contract",
    summary:
      "This contract is made between the seller below and the buyer who orders through this site, under the Turkish Consumer Protection Law No. 6502 and the Distance Contracts Regulation.",
    note: TURKISH_LAW_NOTE,
    sections: [
      {
        heading: "Parties",
        items: [
          ...sellerItems(facts),
          "Buyer: the person whose name, address and contact details appear on the order.",
        ],
      },
      {
        heading: "Subject, goods and price",
        paragraphs: [
          "The contract covers the sale and delivery of the goods the buyer orders. Their main features, quantity, total price including taxes and any delivery charge are shown in the order summary before the order is confirmed; the summary is part of this contract.",
        ],
      },
      {
        heading: "Payment",
        paragraphs: [
          "Payment is made by the method chosen when ordering: cash on delivery or bank transfer. This site does not take card payments.",
        ],
        note: "Write down the payment methods you offer and how buyers receive your bank details.",
      },
      {
        heading: "Delivery",
        paragraphs: [
          "Goods are delivered to the address in the order summary within the time shown on the site and no later than 30 days.",
        ],
      },
      {
        heading: "Right of withdrawal",
        paragraphs: [
          `The buyer may withdraw within 14 days of delivery without giving a reason or paying a penalty, by a clear statement sent to ${facts.email} or by calling ${facts.phone}. See the Returns page for details.`,
        ],
      },
      { heading: "Goods without a right of withdrawal", items: WITHDRAWAL_EXCEPTIONS },
      {
        heading: "Refunds",
        paragraphs: [
          "The price and any delivery charge are refunded within 14 days of the withdrawal notice reaching the seller. The buyer sends the goods back within 10 days of the notice.",
        ],
      },
      {
        heading: "Disputes",
        paragraphs: [
          "Disputes go to the Consumer Arbitration Committee within the monetary limits set each year by the Ministry of Trade, and above them to the Consumer Courts.",
        ],
      },
      {
        heading: "Effect",
        paragraphs: [
          "The buyer confirms reading this contract and the Pre-Information Form before ordering. The contract is made when the order is confirmed.",
        ],
        note: "Add a checkbox before order confirmation showing that the buyer read both texts, and keep the text with the order.",
      },
    ],
  };
}

function preInformation(facts: LegalFacts): LegalDocument {
  return {
    title: "Pre-Information Form",
    summary: "Before you confirm an order you are informed about the following.",
    note: TURKISH_LAW_NOTE,
    sections: [
      { heading: "Seller", items: sellerItems(facts) },
      {
        heading: "Goods, price and delivery",
        paragraphs: [
          "The order summary shows the goods' main features, total price including taxes and any delivery charge. Payment is cash on delivery or bank transfer. Goods are delivered to the address in the order summary within 30 days at the latest.",
        ],
      },
      {
        heading: "Right of withdrawal",
        paragraphs: [
          `You may withdraw within 14 days of delivery without giving a reason by writing to ${facts.email} or calling ${facts.phone}. The right does not apply to:`,
        ],
        items: WITHDRAWAL_EXCEPTIONS,
      },
      {
        heading: "Complaints",
        paragraphs: [
          `Send complaints to ${facts.address} or ${facts.email}. You may also apply to the Consumer Arbitration Committees or Consumer Courts.`,
        ],
      },
    ],
  };
}

function returns(facts: LegalFacts): LegalDocument {
  return {
    title: "Returns and Withdrawal",
    summary:
      "You can return goods bought on this site within 14 days of delivery without giving a reason.",
    sections: [
      {
        heading: "How to withdraw",
        items: [
          `E-mail ${facts.email} or call ${facts.phone} with your order number and the goods you want to return.`,
          "Send the goods back with the invoice and, if possible, the original packaging within 10 days of your notice.",
          `Return address: ${facts.address}.`,
        ],
      },
      {
        heading: "Refund",
        paragraphs: [
          "We refund what you paid within 14 days of receiving your notice, using a method that matches how you paid.",
        ],
        note: "Write down who pays for return shipping and which carrier to use.",
      },
      { heading: "Goods that cannot be returned", items: WITHDRAWAL_EXCEPTIONS },
      {
        heading: "Damaged or faulty goods",
        paragraphs: [
          "If goods arrive damaged or faulty you keep your rights under Law No. 6502 (repair, replacement, refund or price reduction) regardless of the withdrawal period.",
        ],
      },
    ],
  };
}
