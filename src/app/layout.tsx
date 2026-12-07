import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Request Workflow",
  description: "Role-based request approval workflow",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
