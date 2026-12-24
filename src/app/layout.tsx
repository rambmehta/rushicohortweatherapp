import type { Metadata, Viewport } from "next";
import { connection } from "next/server";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Weather by location",
  description: "Enter a city or postal code to see the current weather and the next few days.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#e9f1f7" },
    { media: "(prefers-color-scheme: dark)", color: "#0c1a26" },
  ],
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  // Pages render per request, because the Content Security Policy nonce changes each time.
  await connection();
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
