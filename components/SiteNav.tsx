"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import ParrotLogo from "@/components/ParrotLogo";
import { signIn, signOut, useSession } from "next-auth/react";
import PracticeProgress from "@/components/PracticeProgress";
import { useLaunchTrack } from "@/lib/useLaunchTrack";

export default function SiteNav() {
  const pathname = usePathname();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { launchTrack: handleLaunchTrack, loadingTrack, launchError } = useLaunchTrack(() => {
    setDropdownOpen(false);
    setMobileOpen(false);
  });
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [accountOpen, setAccountOpen] = useState(false);
  const accountRef = useRef<HTMLDivElement>(null);
  const { data: session, status } = useSession();
  const isSignedIn = status === "authenticated";
  const user = session?.user;

  // Close the mobile menu whenever the route changes
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setDropdownOpen(false);
      }
      if (accountRef.current && !accountRef.current.contains(event.target as Node)) {
        setAccountOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // The interview studio has its own toolbar; keep the candidate focused
  if (pathname?.startsWith("/interview/")) return null;

  return (
    <header className="sticky top-4 z-50 px-4 w-full max-w-6xl mx-auto">
      <div className="rounded-2xl bg-paper/85 backdrop-blur-xl border border-line pl-4 pr-2 sm:pl-5 py-2 flex items-center justify-between gap-2 transition-all duration-300">
        
        {/* Brand / Logo (Left) */}
        <Link href="/" className="flex items-center gap-2 group">
          <ParrotLogo className="w-9 h-9 group-hover:rotate-[-8deg] transition-transform" />
          <span className="text-lg font-semibold tracking-tight text-ink">
            Parrot
          </span>
        </Link>

        {/* Center Navigation Links & practice dropdown */}
        <nav className="hidden md:flex items-center gap-1 lg:gap-3">
          <Link
            href="/"
            className={`whitespace-nowrap text-sm font-medium px-3 py-1.5 rounded-full transition-colors ${
              pathname === "/"
                ? "text-ink bg-cream"
                : "text-stone-muted hover:text-ink"
            }`}
          >
            Home
          </Link>

          <Link
            href="/ielts"
            className={`whitespace-nowrap text-sm font-medium px-3 py-1.5 rounded-full transition-colors ${
              pathname?.startsWith("/ielts")
                ? "text-ink bg-cream"
                : "text-stone-muted hover:text-ink"
            }`}
          >
            IELTS
          </Link>

          <Link
            href="/pricing"
            className={`whitespace-nowrap text-sm font-medium px-3 py-1.5 rounded-full transition-colors ${
              pathname?.startsWith("/pricing")
                ? "text-ink bg-cream"
                : "text-stone-muted hover:text-ink"
            }`}
          >
            Pricing
          </Link>

          {/* Quick-start practices dropdown */}
          <div className="relative" ref={dropdownRef}>
            <button
              onClick={() => setDropdownOpen(!dropdownOpen)}
              className="flex items-center gap-1 whitespace-nowrap text-sm font-medium px-3 py-1.5 rounded-full text-stone-muted hover:text-ink transition-colors"
              aria-expanded={dropdownOpen}
            >
              <span>More practice</span>
              <svg
                className={`w-3.5 h-3.5 transition-transform duration-200 ${
                  dropdownOpen ? "rotate-180 text-ink" : "text-stone-soft"
                }`}
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </button>

            {/* Dropdown Menu: the quick-start practices (IELTS has its own nav link) */}
            {dropdownOpen && (
              <div className="absolute right-0 mt-3 w-64 rounded-2xl p-2 bg-paper border border-line shadow-[0_20px_40px_-20px_rgba(23,34,26,0.35)] z-50 animate-speech-pop">
                <div className="px-3 py-1.5 text-[11px] font-mono uppercase tracking-wider text-stone-muted font-semibold border-b border-line">
                  Choose a practice
                </div>

                <div className="mt-1 space-y-1">
                  {/* Communication Builder */}
                  <button
                    onClick={() => handleLaunchTrack("communication-builder")}
                    disabled={loadingTrack !== null}
                    className="w-full text-left p-2.5 rounded-xl hover:bg-cream group transition-all flex items-start gap-2.5"
                  >
                    <span className="mt-0.5 w-2 h-2 rounded-full bg-beak shrink-0" />
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-semibold text-ink group-hover:text-moss transition-colors">
                          Communication Builder
                        </span>
                        {loadingTrack === "communication-builder" && (
                          <span className="text-[11px] text-moss animate-pulse font-mono">Launching...</span>
                        )}
                      </div>
                      <p className="text-[11px] text-stone-muted font-normal leading-tight mt-0.5">
                        Small talk and speaking methods
                      </p>
                    </div>
                  </button>

                  {/* Debate Practice */}
                  <button
                    onClick={() => handleLaunchTrack("debate-practice")}
                    disabled={loadingTrack !== null}
                    className="w-full text-left p-2.5 rounded-xl hover:bg-cream group transition-all flex items-start gap-2.5"
                  >
                    <span className="mt-0.5 w-2 h-2 rounded-full bg-tealbird shrink-0" />
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-semibold text-ink group-hover:text-moss transition-colors">
                          Debate Practice
                        </span>
                        {loadingTrack === "debate-practice" && (
                          <span className="text-[11px] text-moss animate-pulse font-mono">Launching...</span>
                        )}
                      </div>
                      <p className="text-[11px] text-stone-muted font-normal leading-tight mt-0.5">
                        Argue a motion against Tota
                      </p>
                    </div>
                  </button>

                  {/* Negotiation Practice */}
                  <button
                    onClick={() => handleLaunchTrack("negotiation-practice")}
                    disabled={loadingTrack !== null}
                    className="w-full text-left p-2.5 rounded-xl hover:bg-cream group transition-all flex items-start gap-2.5"
                  >
                    <span className="mt-0.5 w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-semibold text-ink group-hover:text-moss transition-colors">
                          Negotiation Practice
                        </span>
                        {loadingTrack === "negotiation-practice" && (
                          <span className="text-[11px] text-moss animate-pulse font-mono">Launching...</span>
                        )}
                      </div>
                      <p className="text-[11px] text-stone-muted font-normal leading-tight mt-0.5">
                        Role-play a deal with Tota
                      </p>
                    </div>
                  </button>
                </div>
              </div>
            )}
          </div>
        </nav>

        {/* Right CTA button + mobile menu toggle */}
        <div className="flex items-center gap-2">
          {/* Today's minutes and the week's streak, refreshed on every page change */}
          {isSignedIn && <PracticeProgress refreshKey={pathname ?? ""} />}
          {status === "unauthenticated" && (
            <button
              onClick={() => signIn("google")}
              className="hidden md:block whitespace-nowrap text-sm font-medium px-3 py-2 rounded-xl text-stone-muted hover:text-ink transition-colors"
            >
              Sign in
            </button>
          )}
          {isSignedIn && (
            <Link
              href="/account"
              className={`hidden md:block whitespace-nowrap text-sm font-medium px-3 py-2 rounded-xl transition-colors ${
                pathname === "/account" ? "text-ink bg-cream" : "text-stone-muted hover:text-ink"
              }`}
            >
              My interviews
            </Link>
          )}
          <Link
            href="/mock-interview"
            className="text-sm font-semibold px-5 py-2.5 rounded-xl bg-moss hover:bg-moss-deep text-cream transition-all duration-200 active:scale-95 whitespace-nowrap"
          >
            Start practicing
          </Link>
          {isSignedIn && (
            <div className="relative hidden md:block whitespace-nowrap" ref={accountRef}>
              <button
                onClick={() => setAccountOpen(!accountOpen)}
                aria-label="Account menu"
                aria-expanded={accountOpen}
                className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full border border-line bg-cream text-sm font-semibold text-moss hover:ring-2 hover:ring-moss-light/40"
              >
                {user?.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={user.image} alt="" className="h-full w-full object-cover" referrerPolicy="no-referrer" />
                ) : (
                  (user?.name ?? user?.email ?? "?").charAt(0).toUpperCase()
                )}
              </button>
              {accountOpen && (
                <div className="absolute right-0 mt-3 w-60 rounded-2xl border border-line bg-paper p-2 shadow-[0_20px_40px_-20px_rgba(23,34,26,0.35)] z-50 animate-speech-pop">
                  <div className="px-3 py-2 border-b border-line mb-1">
                    <p className="text-sm font-semibold text-ink truncate">{user?.name}</p>
                    <p className="text-xs text-stone-muted truncate">{user?.email}</p>
                  </div>
                  <Link
                    href="/account"
                    onClick={() => setAccountOpen(false)}
                    className="block rounded-xl px-3 py-2 text-sm text-ink hover:bg-cream"
                  >
                    My interviews
                  </Link>
                  <button
                    onClick={() => signOut({ callbackUrl: "/" })}
                    className="w-full text-left rounded-xl px-3 py-2 text-sm text-ink hover:bg-cream"
                  >
                    Sign out
                  </button>
                </div>
              )}
            </div>
          )}
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className="md:hidden w-11 h-11 flex items-center justify-center rounded-full text-ink hover:bg-cream transition-colors"
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              {mobileOpen ? (
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 7h16M4 12h16M4 17h16" />
              )}
            </svg>
          </button>
        </div>
      </div>

      {launchError && (
        <div role="alert" className="mt-2 mx-auto max-w-md rounded-xl border border-beak/30 bg-beak-soft px-4 py-2.5 text-sm text-ink text-center">
          {launchError}
        </div>
      )}

      {/* Mobile Menu */}
      {mobileOpen && (
        <div className="md:hidden mt-2 rounded-3xl p-2 bg-paper border border-line shadow-[0_20px_40px_-20px_rgba(23,34,26,0.35)] animate-speech-pop">
          <Link
            href="/"
            className={`block px-4 py-3 rounded-2xl text-sm font-medium hover:bg-cream ${
              pathname === "/" ? "text-ink font-semibold" : "text-stone-muted"
            }`}
          >
            Home
          </Link>
          <Link
            href="/ielts"
            className={`block px-4 py-3 rounded-2xl text-sm font-medium hover:bg-cream ${
              pathname?.startsWith("/ielts") ? "text-ink font-semibold" : "text-stone-muted"
            }`}
          >
            IELTS Speaking
          </Link>
          <Link
            href="/pricing"
            className={`block px-4 py-3 rounded-2xl text-sm font-medium hover:bg-cream ${
              pathname?.startsWith("/pricing") ? "text-ink font-semibold" : "text-stone-muted"
            }`}
          >
            Pricing
          </Link>
          {isSignedIn ? (
            <>
              <Link
                href="/account"
                className={`block px-4 py-3 rounded-2xl text-sm font-medium hover:bg-cream ${
                  pathname === "/account" ? "text-ink font-semibold" : "text-stone-muted"
                }`}
              >
                My interviews
              </Link>
              <button
                onClick={() => signOut({ callbackUrl: "/" })}
                className="w-full text-left px-4 py-3 rounded-2xl text-sm font-medium text-stone-muted hover:bg-cream"
              >
                Sign out
              </button>
            </>
          ) : (
            <button
              onClick={() => signIn("google")}
              className="w-full text-left px-4 py-3 rounded-2xl text-sm font-medium text-stone-muted hover:bg-cream"
            >
              Sign in
            </button>
          )}
          <div className="px-4 pt-3 pb-1 text-[11px] font-mono uppercase tracking-wider text-stone-muted font-semibold border-t border-line mt-1">
            More practice
          </div>
          <button
            onClick={() => handleLaunchTrack("communication-builder")}
            disabled={loadingTrack !== null}
            className="w-full text-left px-4 py-3 rounded-2xl hover:bg-cream flex items-center gap-2.5"
          >
            <span className="mt-0.5 w-2 h-2 rounded-full bg-beak shrink-0" />
            <span className="text-sm font-medium text-ink">Communication Builder</span>
            {loadingTrack === "communication-builder" && (
              <span className="text-[11px] text-moss animate-pulse font-mono">Launching...</span>
            )}
          </button>
          <button
            onClick={() => handleLaunchTrack("debate-practice")}
            disabled={loadingTrack !== null}
            className="w-full text-left px-4 py-3 rounded-2xl hover:bg-cream flex items-center gap-2.5"
          >
            <span className="mt-0.5 w-2 h-2 rounded-full bg-tealbird shrink-0" />
            <span className="text-sm font-medium text-ink">Debate Practice</span>
            {loadingTrack === "debate-practice" && (
              <span className="text-[11px] text-moss animate-pulse font-mono">Launching...</span>
            )}
          </button>
          <button
            onClick={() => handleLaunchTrack("negotiation-practice")}
            disabled={loadingTrack !== null}
            className="w-full text-left px-4 py-3 rounded-2xl hover:bg-cream flex items-center gap-2.5"
          >
            <span className="mt-0.5 w-2 h-2 rounded-full bg-amber-500 shrink-0" />
            <span className="text-sm font-medium text-ink">Negotiation Practice</span>
            {loadingTrack === "negotiation-practice" && (
              <span className="text-[11px] text-moss animate-pulse font-mono">Launching...</span>
            )}
          </button>
        </div>
      )}
    </header>
  );
}
