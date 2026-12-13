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
              <svg width="34" height="26" viewBox="0 0 34 26" fill="none" aria-hidden="true">
                <path d="M17 13C9 -1 2 6 2 13s7 14 15 0S32 6 32 13s-7 14-15 0Z"
                  transform="rotate(-13 17 13)" stroke="var(--accent)" strokeWidth="3.5" />
              </svg>
              OpenFlow
            </Link>
            <div className="top-links">
              <Link href="/tracks">Learn</Link>
              <Link href="/dashboard">Practice</Link>
              <Link href="/mock">Mock</Link>
              <Link href="/study">Study tools</Link>
              <AccountLink />
              <a href="https://github.com/ali0786mehdi/OpenFlow/blob/main/CONTRIBUTING.md">
                Contribute
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M5 19 19 5M6 5h13v13" />
                </svg>
              </a>
            </div>
          </nav>
        </header>
        <div id="content">{children}</div>
      </AccountProvider></body>
    </html>
  );
}
