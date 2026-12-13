import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { AccountProvider, AccountLink } from "@/lib/account";

export const metadata: Metadata = {
  title: "OpenFlow · Placement practice",
  description:
    "Open-source DSA, aptitude and CS interview practice with worked solutions and timed mocks.",
};
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body><AccountProvider>
        <a className="skip" href="#content">
          Skip navigation
        </a>
        <header>
          <nav className="wrap top" aria-label="Main navigation">
            <Link className="brand" href="/">
              OpenFlow
            </Link>
            <div className="top-links">
              <Link href="/tracks">Learn</Link>
              <Link href="/dashboard">Practice</Link>
              <Link href="/mock">Mock</Link>
              <Link href="/study">Study tools</Link>
              <AccountLink />
              <a href="https://github.com/ali0786mehdi/OpenFlow/blob/main/CONTRIBUTING.md">
                Contribute <span aria-hidden="true">↗</span>
              </a>
            </div>
          </nav>
        </header>
        <div id="content">{children}</div>
      </AccountProvider></body>
    </html>
  );
}
