/**
 * Central place for official Vantta Clube contact data.
 */
export const WHATSAPP_NUMBER = "5511966274674";
export const WHATSAPP_URL = `https://wa.me/${WHATSAPP_NUMBER}`;
export const INSTAGRAM_URL = "https://instagram.com/vantta_clube";

/** Supabase project that stores Vantta Clube signups (publishable key is public by design; RLS allows anon INSERT only). */
export const SUPABASE_URL = "https://wiulegwshqyqssnkmlbf.supabase.co";
export const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_ASLxUAKFIAdC3E65Noy1vA_7pWMhKmQ";

export const whatsappUrl = (msg: string) => `${WHATSAPP_URL}?text=${encodeURIComponent(msg)}`;
export const contactHref = WHATSAPP_URL;
export const contactIsExternal = true;

/** TotalPass: plano único anual — 1 titular + até 4 dependentes. */
export const TOTALPASS_PLAN = { name: "TotalPass Família", people: 5, price: "250,00" } as const;

export const PLANS = [
  { name: "Individual", people: 1, price: "149,90" },
  { name: "Duplo", people: 2, price: "269,90" },
  { name: "Triplo", people: 3, price: "369,90" },
  { name: "Quarteto", people: 4, price: "469,90" },
] as const;

/** Checkout Cakto por plano (Pix). Taxa de R$ 0,99 somada ao comprador. */
export const CAKTO_FEE = 0.99;
export const CAKTO_CHECKOUT: Record<string,string> = {
  Individual: "https://pay.cakto.com.br/ryh7yi9_1471216",
  Duplo: "https://pay.cakto.com.br/97byckz_1471237",
  Triplo: "https://pay.cakto.com.br/x2wd7za_1471241",
  Quarteto: "https://pay.cakto.com.br/wp62qmw_1471245",
  "TotalPass Família": "https://pay.cakto.com.br/ggcr24p_1471247",
};
