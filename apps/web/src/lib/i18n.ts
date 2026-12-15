import { useSyncExternalStore } from "react";

/** Citizen-facing copy in Bahasa Melayu and English (plan scope: BM and English text). */
export type Lang = "en" | "ms";

const en = {
  chooseService: "Choose your service",
  takeNumber: "Take a number",
  joining: "Joining…",
  waiting: "waiting",
  loading: "Loading…",
  noCounterOpen: "No counter open",
  youreNext: "You're next",
  estimate: "estimate",
  alreadyHave: "You already have ticket {n} on this phone.",
  viewTicket: "View my ticket →",
  privacyLine: "No name, phone or IC number needed. Your ticket is kept only on this phone and deleted at midnight.",
  yourTicket: "Your ticket",
  position: "Your position",
  estWait: "Estimated wait",
  nowServing: "Now serving",
  ahead: "{n} ahead of you · {c} counter(s) open",
  nextNote: "You're next. Please stay close to the counters.",
  nearTitle: "Almost your turn",
  nearBody: "Only {n} ahead of you. Please make your way back to the waiting hall.",
  yourTurn: "It's your turn",
  goTo: "Please go to {counter}",
  recalled: "Called again ({n}×). Staff are waiting for you.",
  imGoing: "OK, I'm going",
  served: "Served – thank you",
  survey: "Rate your visit (anonymous survey)",
  missed: "You missed your call",
  missedBody: "Please speak to staff at any counter. They can put your ticket back in line.",
  left: "You left the queue.",
  expired: "This ticket has expired.",
  checking: "Checking your ticket…",
  leave: "Leave the queue",
  leaving: "Leaving…",
  leaveConfirm: "Leave the queue and give up ticket {n}?",
  newTicket: "Get a new ticket",
  seeBoard: "See the display board",
  keepOpen: "Keep this page open, or come back to it. Updates arrive automatically.",
  fallback: "The digital queue is paused. Please take a paper number at the entrance.",
  live: "Live",
  connecting: "Connecting…",
  reconnecting: "Reconnecting…",
  counter: "Counter {n}",
  "svc.A": "Licence & permit renewal",
  "svc.B": "Payments & bills",
  "svc.C": "General enquiries",
  "svcd.A": "Renew a licence, permit or registration document.",
  "svcd.B": "Pay fines, fees, assessments and bills.",
  "svcd.C": "Questions, forms and document collection.",
};

type Key = keyof typeof en;

const ms: Record<Key, string> = {
  chooseService: "Pilih perkhidmatan anda",
  takeNumber: "Ambil nombor",
  joining: "Sedang mendaftar…",
  waiting: "menunggu",
  loading: "Memuatkan…",
  noCounterOpen: "Tiada kaunter dibuka",
  youreNext: "Giliran anda seterusnya",
  estimate: "anggaran",
  alreadyHave: "Anda sudah mempunyai tiket {n} di telefon ini.",
  viewTicket: "Lihat tiket saya →",
  privacyLine:
    "Tiada nama, nombor telefon atau nombor IC diperlukan. Tiket anda disimpan di telefon ini sahaja dan dipadam pada tengah malam.",
  yourTicket: "Tiket anda",
  position: "Kedudukan anda",
  estWait: "Anggaran masa menunggu",
  nowServing: "Sedang dilayan",
  ahead: "{n} di hadapan anda · {c} kaunter dibuka",
  nextNote: "Giliran anda seterusnya. Sila berada berhampiran kaunter.",
  nearTitle: "Hampir tiba giliran anda",
  nearBody: "Hanya {n} lagi di hadapan anda. Sila kembali ke ruang menunggu.",
  yourTurn: "Giliran anda",
  goTo: "Sila ke {counter}",
  recalled: "Dipanggil semula ({n}×). Kakitangan sedang menunggu anda.",
  imGoing: "Baik, saya pergi sekarang",
  served: "Selesai dilayan – terima kasih",
  survey: "Nilai lawatan anda (tinjauan tanpa nama)",
  missed: "Anda terlepas panggilan",
  missedBody:
    "Sila berjumpa kakitangan di mana-mana kaunter. Mereka boleh memasukkan semula tiket anda ke dalam barisan.",
  left: "Anda telah keluar dari barisan.",
  expired: "Tiket ini telah tamat tempoh.",
  checking: "Menyemak tiket anda…",
  leave: "Keluar dari barisan",
  leaving: "Sedang keluar…",
  leaveConfirm: "Keluar dari barisan dan lepaskan tiket {n}?",
  newTicket: "Dapatkan tiket baharu",
  seeBoard: "Lihat papan paparan",
  keepOpen: "Biarkan halaman ini terbuka atau kembali kemudian. Kemas kini diterima secara automatik.",
  fallback: "Sistem giliran digital dihentikan sementara. Sila ambil nombor kertas di pintu masuk.",
  live: "Langsung",
  connecting: "Menyambung…",
  reconnecting: "Menyambung semula…",
  counter: "Kaunter {n}",
  "svc.A": "Pembaharuan lesen & permit",
  "svc.B": "Bayaran & bil",
  "svc.C": "Pertanyaan umum",
  "svcd.A": "Perbaharui lesen, permit atau dokumen pendaftaran.",
  "svcd.B": "Bayar saman, fi, cukai taksiran dan bil.",
  "svcd.C": "Pertanyaan, borang dan pengambilan dokumen.",
};

const dict: Record<Lang, Record<Key, string>> = { en, ms };
const KEY = "ql.lang";
const listeners = new Set<() => void>();

function current(): Lang {
  try {
    return localStorage.getItem(KEY) === "ms" ? "ms" : "en";
  } catch {
    return "en";
  }
}

export function setLang(l: Lang): void {
  localStorage.setItem(KEY, l);
  document.documentElement.lang = l;
  for (const fn of listeners) fn();
}

export function translate(lang: Lang, key: Key, vars: Record<string, string | number> = {}): string {
  return dict[lang][key].replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ""));
}

export function useLang() {
  const lang = useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    current,
    () => "en" as Lang,
  );
  const t = (key: Key, vars?: Record<string, string | number>) => translate(lang, key, vars);
  /** Localised service name / description / counter name, falling back to the config text. */
  const svc = (id: string, fallback: string) => (`svc.${id}` in en ? t(`svc.${id}` as Key) : fallback);
  const svcDesc = (id: string, fallback: string) => (`svcd.${id}` in en ? t(`svcd.${id}` as Key) : fallback);
  const counter = (id: number) => t("counter", { n: id });
  return { lang, t, svc, svcDesc, counter };
}
