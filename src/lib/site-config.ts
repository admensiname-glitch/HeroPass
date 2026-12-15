/**
 * Central place for official HeroPass contact data.
 */
export const WHATSAPP_NUMBER = "5511966274674";
export const WHATSAPP_URL = `https://wa.me/${WHATSAPP_NUMBER}`;

export const contactHref = WHATSAPP_URL;
export const contactIsExternal = true;

export const PLANS = [
  { name: "Individual", people: 1, price: "149,90" },
  { name: "Duplo", people: 2, price: "249,90" },
  { name: "Trio", people: 3, price: "349,90" },
  { name: "Quarteto", people: 4, price: "449,90" },
] as const;
