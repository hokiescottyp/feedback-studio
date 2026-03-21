import type { Metadata, Viewport } from "next";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { SessionProvider } from "./ThemeProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: "markdown-docs — GitHub Markdown Review",
  description:
    "Annotate GitHub markdown files with inline comments. Save feedback back to GitHub for Claude Code.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

// Runs synchronously before React hydrates to prevent flash of wrong theme
const themeScript = `(function(){var t=localStorage.getItem('theme')||'auto';var d=window.matchMedia('(prefers-color-scheme:dark)').matches;if(t==='dark'||(t==='auto'&&d))document.documentElement.classList.add('dark')})()`;

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getServerSession(authOptions);

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="font-sans bg-white text-gray-900 antialiased dark:bg-gray-950 dark:text-gray-100">
        <SessionProvider session={session}>{children}</SessionProvider>
      </body>
    </html>
  );
}
