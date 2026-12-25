import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const COOKIE_EDIF = "edif"; // imóvel escolhido no menu (ver src/lib/edificacao-atual.ts)
const PUBLICAS = ["/login", "/auth", "/api/cron", "/manifest.webmanifest", "/icon.svg"];

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (list) => {
          list.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );
  const { data } = await supabase.auth.getUser();
  const publica = PUBLICAS.some((p) => request.nextUrl.pathname.startsWith(p));
  if (!data.user && !publica) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }

  // Links antigos com ?edif=... passam a valer como a escolha do menu.
  const edif = request.nextUrl.searchParams.get("edif");
  if (edif !== null && request.method === "GET" && !publica) {
    const url = request.nextUrl.clone();
    url.searchParams.delete("edif");
    const r = NextResponse.redirect(url);
    response.cookies.getAll().forEach((c) => r.cookies.set(c));
    r.cookies.set(COOKIE_EDIF, /^[0-9a-f-]{36}$/i.test(edif) ? edif : "", { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
    return r;
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
