export type StartLocale = "tr" | "en";

export interface StartStep {
  title: string;
  body: string;
}

export interface StartCopy {
  untitled: string;
  eyebrow: string;
  title: string;
  lede: string;
  stepsTitle: string;
  steps: readonly [StartStep, StartStep, StartStep];
  status: { pending: string; ready: string; error: string };
  temporary: string;
}

export const startCopy: Record<StartLocale, StartCopy> = {
  en: {
    untitled: "Your new site",
    eyebrow: "Welcome",
    title: "Your site will take shape here",
    lede: "Answer the questions in the chat, then press “Yes, build it” if the plan looks right. Your site takes shape on this screen, step by step.",
    stepsTitle: "What happens next",
    steps: [
      {
        title: "Answer a few questions",
        body: "A short reply to each question in the chat is enough. If you haven't yet, just say what you want.",
      },
      {
        title: "Press “Yes, build it”",
        body: "When the plan is ready, read it over. If it looks right, press the button and building begins.",
      },
      {
        title: "Watch it appear here",
        body: "Pages, pictures and text appear here as they are made.",
      },
    ],
    status: { pending: "Getting ready…", ready: "Ready to start", error: "Almost ready…" },
    temporary: "This page is temporary. Your site replaces it as it is built.",
  },
  tr: {
    untitled: "Yeni siteniz",
    eyebrow: "Hoş geldiniz",
    title: "Siteniz burada şekillenecek",
    lede: "Sohbetteki sorulara kısaca cevap verin, plan size uygunsa “Evet, yap” düğmesine basın. Siteniz adım adım bu ekranda oluşur.",
    stepsTitle: "Sırada ne var?",
    steps: [
      {
        title: "Sorulara cevap verin",
        body: "Sohbette size sorulanlara kısa bir cevap yeter. Henüz yazmadıysanız ne istediğinizi anlatın.",
      },
      {
        title: "“Evet, yap” düğmesine basın",
        body: "Plan hazır olunca okuyun. Size uygunsa düğmeye basın, yapım başlar.",
      },
      {
        title: "Burada izleyin",
        body: "Sayfalar, resimler ve yazılar hazırlandıkça bu ekranda belirir.",
      },
    ],
    status: { pending: "Hazırlanıyor…", ready: "Başlamaya hazır", error: "Birazdan hazır…" },
    temporary: "Bu sayfa geçicidir. Siteniz hazırlandıkça bu sayfanın yerini alır.",
  },
};

export function startLocale(language: string): StartLocale {
  return language.toLowerCase().startsWith("tr") ? "tr" : "en";
}
