import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "fraubot — LEUTE!",
  description: "German classroom comebacks, gibberish, live translation, and the LEUTE button.",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
