/**
 * Central place for official Vantta Clube contact data.
 */
export const WHATSAPP_NUMBER = "5511966274674";
export const WHATSAPP_URL = `https://wa.me/${WHATSAPP_NUMBER}`;

/** Supabase project that stores Vantta Clube signups (publishable key is public by design; RLS allows anon INSERT only). */
export const SUPABASE_URL = "https://wiulegwshqyqssnkmlbf.supabase.co";
export const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_ASLxUAKFIAdC3E65Noy1vA_7pWMhKmQ";

export const contactHref = WHATSAPP_URL;
export const contactIsExternal = true;

export const PLANS = [
  { name: "Individual", people: 1, price: "149,90" },
  { name: "Duplo", people: 2, price: "269,90" },
  { name: "Triplo", people: 3, price: "369,90" },
  { name: "Quarteto", people: 4, price: "469,90" },
] as const;
