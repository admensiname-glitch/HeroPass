/**
 * Central place for official HeroPass contact data.
 */
export const WHATSAPP_NUMBER = "5511966274674";
export const WHATSAPP_URL = `https://wa.me/${WHATSAPP_NUMBER}`;

/** Supabase project that stores HeroPass signups (publishable key is public by design; RLS allows anon INSERT only). */
export const SUPABASE_URL = "https://wiulegwshqyqssnkmlbf.supabase.co";
export const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_ASLxUAKFIAdC3E65Noy1vA_7pWMhKmQ";

export const contactHref = WHATSAPP_URL;
export const contactIsExternal = true;

export const PLANS = [
  { name: "Individual", people: 1, price: "149,90" },
  { name: "Duplo", people: 2, price: "249,90" },
  { name: "Trio", people: 3, price: "349,90" },
  { name: "Quarteto", people: 4, price: "449,90" },
] as const;
