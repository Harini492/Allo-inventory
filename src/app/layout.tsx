import type { Metadata } from "next";
import Navbar from "@/components/Navbar";
// @ts-ignore
import "./globals.css";

export const metadata: Metadata = {
  title: "Allo Inventory",
  description: "Multi-warehouse inventory and reservation platform",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=DM+Serif+Display:ital@0;1&family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,600;1,9..40,300&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="flex flex-col min-h-screen bg-slate-50">
        <Navbar />
        <div className="flex-grow">
          {children}
        </div>
        <footer className="bg-slate-900 text-slate-400 py-8 border-t border-slate-800">
          <p className="text-center text-sm font-medium tracking-wide">&copy; {new Date().getFullYear()} <span className="text-slate-200">Harini R</span>. All rights reserved.</p>
        </footer>
      </body>
    </html>
  );
}
