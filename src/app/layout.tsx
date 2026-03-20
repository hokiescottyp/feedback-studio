import type { Metadata, Viewport } from "next";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { SessionProvider } from "./SessionProvider";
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

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getServerSession(authOptions);

  return (
    <html lang="en">
      <body className="font-sans bg-white text-gray-900 antialiased">
        <SessionProvider session={session}>{children}</SessionProvider>
      </body>
    </html>
  );
}
