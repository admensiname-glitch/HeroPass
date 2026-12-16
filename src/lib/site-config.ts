/**
 * Central place for official Vantta Clube contact data.
 */
export const WHATSAPP_NUMBER = "5511966274674";
export const WHATSAPP_URL = `https://wa.me/${WHATSAPP_NUMBER}`;
export const INSTAGRAM_URL = "https://instagram.com/vantta_clube";

/** Supabase project that stores Vantta Clube signups (publishable key is public by design; RLS allows anon INSERT only). */
export const SUPABASE_URL = "https://wiulegwshqyqssnkmlbf.supabase.co";
export const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_ASLxUAKFIAdC3E65Noy1vA_7pWMhKmQ";
export const VAPID_PUBLIC_KEY = import.meta.env.VITE_VAPID_PUBLIC_KEY ?? "";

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

/** Checkout Cakto por plano (Pix). Sem taxa adicional para o cliente: total = valor do plano. */
export const CAKTO_FEE = 0;
export const CAKTO_CHECKOUT: Record<string,string> = {
  Individual: "https://pay.cakto.com.br/cw2gfga_1472076",
  Duplo: "https://pay.cakto.com.br/ia9ghri",
  Triplo: "https://pay.cakto.com.br/327o55g",
  Quarteto: "https://pay.cakto.com.br/3emuvc4",
  "TotalPass Família": "https://pay.cakto.com.br/36w346h",
};

export type CaktoBuyer = { nome: string; email: string; cpf: string; telefone: string };

/**
 * Aplica o pré-preenchimento da Cakto em qualquer link de checkout:
 * nome, e-mail (+ confirmação), CPF (só dígitos) e telefone (DDD + número,
 * sem o 55 do Brasil — a Cakto já mostra o +55 fixo).
 * Parâmetros oficiais da Cakto: name, email, confirmEmail, document, phone.
 * Preserva parâmetros que já estejam no link e sobrescreve os de prefill.
 */
export const applyCaktoPrefill = (base: string, buyer: CaktoBuyer): string => {
  const nome = buyer.nome.trim();
  const email = buyer.email.trim();
  const document = buyer.cpf.replace(/\D/g, "");
  let phone = buyer.telefone.replace(/\D/g, "");
  if (phone.length > 11 && phone.startsWith("55")) phone = phone.slice(2);

  const prefill: Record<string, string> = {};
  if (nome) prefill.name = nome;
  if (email) {
    prefill.email = email;
    prefill.confirmEmail = email;
  }
  if (document) prefill.document = document;
  if (phone) prefill.phone = phone;
  if (Object.keys(prefill).length === 0) return base;

  try {
    const url = new URL(base);
    for (const [key, value] of Object.entries(prefill)) url.searchParams.set(key, value);
    return url.toString();
  } catch {
    const params = new URLSearchParams(prefill);
    return `${base}${base.includes("?") ? "&" : "?"}${params.toString()}`;
  }
};

/**
 * Link do checkout Cakto fixo já pré-preenchido com os dados do titular
 * informados no formulário do site, para o cliente não digitar tudo de novo.
 */
export const caktoCheckoutUrl = (planName: string, buyer: CaktoBuyer) => {
  const base = CAKTO_CHECKOUT[planName];
  if (!base) return "#";
  return applyCaktoPrefill(base, buyer);
};
