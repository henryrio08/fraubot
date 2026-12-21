import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "fraubot — LEUTE!",
  description: "Understand German, find a reply, and know it next time. Live translation, classroom humor, and free practice with explanations.",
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
