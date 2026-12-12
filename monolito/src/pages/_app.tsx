import PageHead from "next/head";
import { ThemeProvider, CssBaseline } from "@mui/material";
import { muiTheme } from "@/layout/globalStyles/muiTheme";
import { appConfig } from "@/config/appConfig";
import Head from "@/layout/components/Head";
import Footer from "@/layout/components/Footer";
import { ToastProvider } from "@/components/Toast";
import "@/styles/globals.css";
import type { AppProps } from "next/app";
import type { Session } from "next-auth";
import { SessionProvider, signOut, useSession } from "next-auth/react";
import { useRouter } from "next/router";
import React, { useEffect } from "react";
import 'leaflet/dist/leaflet.css';

function AuthGate({ children }: { children: React.ReactNode }) {
  const { data: session, status } = useSession();
  const router = useRouter();

  const sessionExpired = session?.error === "AccessTokenExpired";
  const shouldRedirect = (status === "unauthenticated" || sessionExpired)
    && router.pathname !== "/login";

  useEffect(() => {
    if (status === "loading") return;
    if (sessionExpired) {
      void signOut({ callbackUrl: "/login" });
      return;
    }
    if (shouldRedirect) {
      void router.replace("/login");
    }
  }, [router, sessionExpired, shouldRedirect, status]);

  if (status === "loading" || shouldRedirect) return null;
  return <>{children}</>;
}

type PageProps = { session?: Session };

export default function App({ Component, pageProps }: AppProps<PageProps>) {
  const router = useRouter();
  const isLoginRoute = router.pathname === '/login' || router.pathname.startsWith('/login');

  return (
    <ThemeProvider theme={muiTheme}>
      <CssBaseline />
      <PageHead>
        <title>{appConfig.nomeSistema}</title>
        <meta name="description" content={appConfig.description} />
        <meta name="theme-color" content={muiTheme.palette.secondary.main} />
        <link rel="icon" href="/brand/favicon.svg" type="image/svg+xml" />
      </PageHead>
    <SessionProvider session={pageProps.session}>
      <ToastProvider>
        {!isLoginRoute && <Head />}
        <AuthGate>
          <Component {...pageProps} />
        </AuthGate>
        {!isLoginRoute && <Footer />}
      </ToastProvider>
    </SessionProvider>
    </ThemeProvider>
  );
}
