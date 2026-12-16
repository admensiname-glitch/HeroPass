import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { whatsappUrl } from "../lib/site-config";
import { MessageCircle } from "lucide-react";
import { trackFunnelEvent } from "../lib/funnel-analytics";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Página não encontrada</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          A página que você procura não existe ou foi movida.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-[#073D46] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-primary/90"
          >
            Voltar ao início
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          Esta página não carregou
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Algo deu errado por aqui. Você pode tentar de novo ou voltar para o início.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-[#073D46] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-primary/90"
          >
            Tentar de novo
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Voltar ao início
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    // Replace these placeholders with the app's name and description when first building the app.
    // Each content route, /, must still set its own head(). Never add og:image or
    // twitter:image here: every page without its own would inherit the root's preview image.
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { name: "theme-color", content: "#063344" },
      { title: "Vantta Clube | Um clube, muitas vantagens" },
      { name: "description", content: "Um clube completo com vantagens em saúde, bem-estar, odontologia, educação, compras, lazer e muito mais." },
      { property: "og:title", content: "Vantta Clube | Um clube, muitas vantagens" },
      { property: "og:description", content: "Um clube completo com vantagens em saúde, bem-estar, odontologia, educação, compras, lazer e muito mais." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://vanttaclube.lovable.app/" },
      { property: "og:site_name", content: "Vantta Clube" },
      { property: "og:locale", content: "pt_BR" },
      { property: "og:image", content: "https://wiulegwshqyqssnkmlbf.supabase.co/storage/v1/object/public/site-assets/vantta-hero.jpg" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "Vantta Clube | Um clube, muitas vantagens" },
      { name: "twitter:description", content: "Um clube completo com vantagens em saúde, bem-estar, odontologia, educação, compras, lazer e muito mais." },
      { name: "twitter:image", content: "https://wiulegwshqyqssnkmlbf.supabase.co/storage/v1/object/public/site-assets/vantta-hero.jpg" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "preconnect", href: "https://wiulegwshqyqssnkmlbf.supabase.co" },
      { rel: "dns-prefetch", href: "https://wa.me" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Sora:wght@400;500;600;700;800&display=swap",
      },
      { rel: "icon", href: "https://wiulegwshqyqssnkmlbf.supabase.co/storage/v1/object/public/site-assets/vantta-logo.jpg", type: "image/jpeg" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const pathname = useRouterState({ select: (state) => state.location.pathname });

  useEffect(() => {
    trackFunnelEvent({ event_name: "page_view", route: pathname });
  }, [pathname]);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (!(event.target instanceof Element)) return;
      const anchor = event.target.closest("a");
      if (!anchor) return;
      const href = anchor.getAttribute("href") ?? "";
      let cta: Parameters<typeof trackFunnelEvent>[0]["cta"];
      let event_name: Parameters<typeof trackFunnelEvent>[0]["event_name"];
      if (href.startsWith("/contratar")) {
        event_name = "plan_cta_clicked";
        cta = href.includes("plano=TotalPass") ? "totalpass_card" : "plan_card";
        const url = new URL(href, window.location.origin);
        trackFunnelEvent({ event_name, cta, plan: url.searchParams.get("plano") ?? undefined });
        return;
      }
      if (href === "#planos") {
        event_name = "plans_cta_clicked";
        cta = anchor.closest(".vt-nav") ? "nav_plans" : anchor.closest(".vt-final-actions") ? "footer_plans" : anchor.closest(".vt-wellhub-info") ? "wellhub_plans" : "hero_plans";
      } else if (href === "#beneficios") {
        event_name = "benefits_cta_clicked";
        cta = "hero_benefits";
      } else if (href.includes("wa.me")) {
        event_name = "contact_cta_clicked";
        cta = anchor.classList.contains("vt-whatsapp-float") ? "floating_whatsapp" : anchor.closest(".vt-nav") ? "nav_contact" : anchor.closest(".vt-footer-links") ? "footer_contact" : "faq_contact";
      } else {
        return;
      }
      trackFunnelEvent({ event_name, cta, route: window.location.pathname });
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    let registration: ServiceWorkerRegistration | null = null;
    let disposed = false;
    let hadController = Boolean(navigator.serviceWorker.controller);
    const safeToActivate = () =>
      !["/contratar", "/adm-vantta"].includes(window.location.pathname);

    const activateWhenSafe = () => {
      if (!registration?.waiting) return;
      if (!safeToActivate()) {
        return;
      }
      registration.waiting.postMessage({ type: "SKIP_WAITING" });
    };

    const onControllerChange = () => {
      if (!hadController) {
        hadController = true;
        return;
      }
      if (!safeToActivate()) {
        return;
      }
      const controller = navigator.serviceWorker.controller;
      if (!controller) return;
      const channel = new MessageChannel();
      channel.port1.onmessage = (message) => {
        const version = typeof message.data?.version === "string"
          ? message.data.version
          : controller.scriptURL;
        const key = `vantta-sw-reloaded-${version}`;
        try {
          if (sessionStorage.getItem(key) !== "1") {
            sessionStorage.setItem(key, "1");
            window.location.reload();
          }
        } catch {
          // If storage is unavailable, do not risk a reload loop.
        }
      };
      controller.postMessage({ type: "GET_VERSION" }, [channel.port2]);
    };

    const checkForUpdate = () => {
      if (document.visibilityState === "hidden" || !registration) return;
      void registration.update().then(activateWhenSafe).catch(() => undefined);
    };

    navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);
    void navigator.serviceWorker.register("/sw.js?v=2", { scope: "/" })
      .then((reg) => {
        if (disposed) return;
        registration = reg;
        void reg.update().then(activateWhenSafe).catch(() => undefined);
        reg.addEventListener("updatefound", () => {
          const installing = reg.installing;
          installing?.addEventListener("statechange", () => {
            if (installing.state === "installed" && navigator.serviceWorker.controller) {
              activateWhenSafe();
            }
          });
        });
      })
      .catch(() => undefined);

    window.addEventListener("focus", checkForUpdate);
    window.addEventListener("pageshow", checkForUpdate);
    document.addEventListener("visibilitychange", checkForUpdate);
    return () => {
      disposed = true;
      navigator.serviceWorker.removeEventListener("controllerchange", onControllerChange);
      window.removeEventListener("focus", checkForUpdate);
      window.removeEventListener("pageshow", checkForUpdate);
      document.removeEventListener("visibilitychange", checkForUpdate);
    };
  }, []);

  useEffect(() => {
    if (!["/contratar", "/adm-vantta"].includes(pathname)) {
      void navigator.serviceWorker?.getRegistration("/").then((reg) => {
        if (reg?.waiting) reg.waiting.postMessage({ type: "SKIP_WAITING" });
      }).catch(() => undefined);
    }
  }, [pathname]);

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <Outlet />
      {pathname !== "/contratar" && pathname !== "/adm-vantta" && (
        <a
          className="vt-whatsapp-float"
          href={whatsappUrl("Olá! Quero saber mais sobre o Vantta Clube.")}
          target="_blank"
          rel="noreferrer"
          aria-label="Falar com o Vantta Clube no WhatsApp"
        >
          <MessageCircle size={26} aria-hidden="true" />
          <span>Falar no WhatsApp</span>
        </a>
      )}
    </QueryClientProvider>
  );
}
