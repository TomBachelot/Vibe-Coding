import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Trokéo",
  description: "Propose ce que tu sais faire, trouve ce dont tu as besoin.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
