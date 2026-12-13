import type { Localized } from "@/lib/i18n";

export interface AdminCopy {
  panel: string;
  navLabel: string;
  signOut: string;
  opening: string;
  retry: string;
  signInAgain: string;
  loadFailed: string;
  emailLabel: string;
  passwordLabel: string;
  emailInvalid: string;
  setupClosed: { title: string; body: string };
  setup: {
    title: string;
    body: string;
    passwordHint: string;
    passwordRule: string;
    confirm: string;
    mismatch: string;
    submit: string;
    submitting: string;
    closed: string;
    exists: string;
  };
  signIn: {
    title: string;
    body: string;
    passwordRequired: string;
    submit: string;
    submitting: string;
    failed: string;
  };
  list: {
    all: string;
    filterLabel: string;
    noneInFilter: string;
    moveTo: (status: string) => string;
  };
}

export const adminCopy: Localized<AdminCopy> = {
  tr: {
    panel: "Yönetim paneli",
    navLabel: "Panel bölümleri",
    signOut: "Çıkış yap",
    opening: "Panel açılıyor",
    retry: "Tekrar dene",
    signInAgain: "Yeniden giriş yap",
    loadFailed: "Bilgiler yüklenemedi",
    emailLabel: "E-posta adresi",
    passwordLabel: "Şifre",
    emailInvalid: "Geçerli bir e-posta adresi yazın.",
    setupClosed: {
      title: "Yönetim paneli henüz kurulmadı",
      body: "Paneli sitenin sahibi kurar. Sahibiyseniz sitenizi Komuta Sandbox'taki önizlemeden açın ve yönetim panelinde şifrenizi belirleyin. Site yayındaysa ardından yeniden yayınlayın.",
    },
    setup: {
      title: "Yönetici şifrenizi oluşturun",
      body: "Bu adım bir kez yapılır. Panel için kendi e-posta adresinizi ve şifrenizi belirleyin. Siteyi yayınladığınızda orada da aynı bilgilerle giriş yaparsınız.",
      passwordHint: "En az 10 karakter. Başka bir yerde kullanmadığınız bir şifre seçin.",
      passwordRule: "Şifre en az 10, en fazla 128 karakter olmalı.",
      confirm: "Şifre (tekrar)",
      mismatch: "Şifreler aynı değil.",
      submit: "Şifremi oluştur",
      submitting: "Oluşturuluyor…",
      closed: "Panel burada kurulamıyor. Sayfayı yenileyip tekrar deneyin.",
      exists: "Panel zaten kurulmuş. Giriş yapabilirsiniz.",
    },
    signIn: {
      title: "Yönetim paneline giriş",
      body: "Gelen mesajları ve işletme bilgilerinizi buradan yönetirsiniz.",
      passwordRequired: "Şifrenizi girin.",
      submit: "Giriş yap",
      submitting: "Giriş yapılıyor…",
      failed: "E-posta adresi ya da şifre hatalı.",
    },
    list: {
      all: "Tümü",
      filterLabel: "Duruma göre süz",
      noneInFilter: "Bu durumda kayıt yok.",
      moveTo: (status) => `${status} yap`,
    },
  },
  en: {
    panel: "Admin panel",
    navLabel: "Panel sections",
    signOut: "Sign out",
    opening: "Opening the panel",
    retry: "Try again",
    signInAgain: "Sign in again",
    loadFailed: "We couldn't load this",
    emailLabel: "E-mail address",
    passwordLabel: "Password",
    emailInvalid: "Enter a valid e-mail address.",
    setupClosed: {
      title: "The admin panel is not set up yet",
      body: "The site owner sets up the panel. If that is you, open your site from the preview in Komuta Sandbox and choose your password in the admin panel. If the site is already published, publish it again afterwards.",
    },
    setup: {
      title: "Create your admin password",
      body: "You do this once. Choose your own e-mail address and password for the panel. When you publish the site, you sign in there with the same details.",
      passwordHint: "At least 10 characters. Pick one you don't use anywhere else.",
      passwordRule: "Use a password of 10 to 128 characters.",
      confirm: "Password (again)",
      mismatch: "The passwords don't match.",
      submit: "Create my password",
      submitting: "Creating…",
      closed: "The panel can't be set up here. Reload the page and try again.",
      exists: "The panel is already set up. You can sign in.",
    },
    signIn: {
      title: "Sign in to the admin panel",
      body: "Manage incoming messages and your business details here.",
      passwordRequired: "Enter your password.",
      submit: "Sign in",
      submitting: "Signing in…",
      failed: "The e-mail address or password is not correct.",
    },
    list: {
      all: "All",
      filterLabel: "Filter by status",
      noneInFilter: "Nothing with this status.",
      moveTo: (status) => `Mark as ${status.toLowerCase()}`,
    },
  },
};
