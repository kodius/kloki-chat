import type { Messages } from "@/lib/i18n/types";

export const hr: Messages = {
  common: {
    close: "Zatvori",
    retry: "Pokušaj ponovno",
  },
  signIn: {
    title: "Kloki Chat",
    subtitle: "Chat tvog tima, uz prijavu Kloki računom.",
    withKloki: "Prijava putem Klokija",
    browserFailed: "Preglednik se nije mogao otvoriti. Pokušaj ponovno.",
  },
  klokiLogin: {
    signingIn: "Prijava u tijeku…",
    failedTitle: "Prijava nije uspjela",
    failedMessage:
      "Poveznica za prijavu je istekla ili chat poslužitelj nije dostupan.",
    signInHere: "Prijavi se ovdje",
    backToKlokiGo: "Natrag u Kloki GO",
  },
  dms: {
    title: "Privatne poruke",
    empty: "Još nema privatnih poruka.",
    you: "ti",
  },
  conversation: {
    back: "Natrag",
    loading: "Učitavam poruke…",
    loadFailed: "Poruke se nisu mogle učitati.",
    empty: "Još nema poruka. Pozdravi!",
    composePlaceholder: "Poruka za {name}",
    composePlaceholderSelf: "Zapiši si bilješku",
    send: "Pošalji",
    sending: "Šaljem…",
    failed: "Nije poslano. Dodirni za ponovni pokušaj.",
    unreadMarker: "Nove poruke",
    today: "Danas",
    yesterday: "Jučer",
  },
  account: {
    loading: "Učitavam tvoj chat…",
    connected: "Povezano",
    reconnecting: "Ponovno povezivanje…",
    signedInAs: "Prijavljen kao {name}",
    klokiSessionKept: "Kloki sesija je spremljena",
    noKlokiSession: "Nema Kloki sesije",
    signOut: "Odjava",
    events: "Događaji s poslužitelja",
    noEvents: "Još nema događaja. Pošalji poruku s drugog uređaja.",
    debug: "Debug",
    lastEvent: "Zadnji događaj: {id}",
  },
};
