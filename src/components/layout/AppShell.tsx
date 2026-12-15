'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Logo from '@/components/Logo';
import CommunityIcon from '@/components/community/CommunityIcon';
import { useUnreadInbox } from './useUnreadInbox';

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [prevPathname, setPrevPathname] = useState(pathname);
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Close drawer on navigation (render-time sync avoids cascading effect renders)
  if (pathname !== prevPathname) {
    setPrevPathname(pathname);
    setDrawerOpen(false);
  }

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Lock body scroll when drawer is open
  useEffect(() => {
    if (drawerOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [drawerOpen]);

  // Hide the app shell on landing, login, signup, and onboarding
  const hideShell =
    pathname === '/' ||
    pathname === '/about' ||
    pathname === '/login' ||
    pathname === '/signup' ||
    pathname.startsWith('/onboarding');

  const unread = useUnreadInbox(!hideShell, pathname);
  const inboxLabel = unread ? `Inbox, ${unread} unread ${unread === 1 ? 'notification' : 'notifications'}` : 'Inbox';

  if (hideShell) {
    return <>{children}</>;
  }

  const isCurrent = (href: string) => {
    if (href === '/dashboard' && pathname === '/dashboard') return true;
    if (href === '/profile') return pathname === href;
    if (href === '/community' && pathname === '/community/portfolio') return false;
    if (href !== '/dashboard' && (pathname === href || pathname.startsWith(href + '/'))) return true;
    return false;
  };

  return (
    <div className="wrap shell-grid pt-5">
      {/* ── Left Sidebar / Mobile Drawer Navigation ──────────────────── */}
      <nav
        className={`c app-nav ${drawerOpen ? 'open' : ''}`}
        aria-label="Application navigation"
      >
        {/* Mobile close button */}
        <button
          className="tb md:hidden self-start mb-2 mx-2 text-sm"
          onClick={() => setDrawerOpen(false)}
          aria-label="Close menu"
        >
          Close menu
        </button>

        {/* Logo */}
        <Link
          href="/dashboard"
          aria-label="Knots dashboard"
          className="logo flex items-center p-2 mb-2"
        >
          <Logo size="sm" />
        </Link>

        {/* ── Section: LEARN ── */}
        <p className="gl font-display font-bold text-xs tracking-wider text-ink/70 px-2.5 mt-3 mb-1">
          LEARN
        </p>
        <Link
          href="/dashboard"
          className={`nav-link ${isCurrent('/dashboard') ? 'on' : ''}`}
        >
          <i className="dd bg-sage">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#2A2528" strokeWidth="2.6" strokeLinecap="square">
              <path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z" />
            </svg>
          </i>
          Dashboard
        </Link>
        <Link
          href="/explore"
          className={`nav-link ${isCurrent('/explore') ? 'on' : ''}`}
        >
          <i className="dd bg-pink">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#2A2528" strokeWidth="2.6" strokeLinecap="square">
              <path d="M4 4h11v11H4zM15 15l5 5" />
            </svg>
          </i>
          Discover
        </Link>
        <Link
          href="/my-projects"
          className={`nav-link ${isCurrent('/my-projects') ? 'on' : ''}`}
        >
          <i className="dd bg-butter">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#2A2528" strokeWidth="2.6" strokeLinecap="square">
              <path d="M4 5h16v4H4zM4 11h16v4H4zM4 17h16v3H4z" />
            </svg>
          </i>
          My library
        </Link>
        <Link
          href="/workspace"
          className={`nav-link ${(isCurrent('/workspace') || isCurrent('/projects')) ? 'on' : ''}`}
        >
          <i className="dd bg-lilac">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#2A2528" strokeWidth="2.6" strokeLinecap="square">
              <path d="M3 5h18v14H3zM10 9v6l5-3z" />
            </svg>
          </i>
          Workspace
        </Link>
        <Link
          href="/stash"
          className={`nav-link ${isCurrent('/stash') ? 'on' : ''}`}
        >
          <i className="dd bg-pink">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#2A2528" strokeWidth="2.6" strokeLinecap="square">
              <path d="M3 8h18v12H3zM3 8l3-4h12l3 4M10 12h4" />
            </svg>
          </i>
          Stash
        </Link>

        {/* ── Section: AI ── */}
        <p className="gl font-display font-bold text-xs tracking-wider text-ink/70 px-2.5 mt-3 mb-1">
          AI
        </p>
        <Link
          href="/coach"
          className={`nav-link ${isCurrent('/coach') ? 'on' : ''}`}
        >
          <i className="dd bg-sage">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#2A2528" strokeWidth="2.6" strokeLinecap="square">
              <path d="M4 4h16v12h-9l-5 4v-4H4z" />
            </svg>
          </i>
          AI Coach
        </Link>
        <Link
          href="/make"
          className={`nav-link ${isCurrent('/make') ? 'on' : ''}`}
        >
          <i className="dd bg-pink">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#2A2528" strokeWidth="2.6" strokeLinecap="square">
              <path d="M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 6" />
            </svg>
          </i>
          Make this
        </Link>

        {/* ── Section: COMMUNITY ── */}
        <p className="gl font-display font-bold text-xs tracking-wider text-ink/70 px-2.5 mt-3 mb-1">
          COMMUNITY
        </p>
        <Link
          href="/creators"
          className={`nav-link ${isCurrent('/creators') ? 'on' : ''}`}
        >
          <i className="dd bg-lilac">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#2A2528" strokeWidth="2.6" strokeLinecap="square">
              <path d="M8 4h8v7H8zM4 20v-5h16v5z" />
            </svg>
          </i>
          Creators
        </Link>
        <Link
          href="/community"
          aria-current={isCurrent('/community') ? 'page' : undefined}
          className={`nav-link ${isCurrent('/community') ? 'on' : ''}`}
        >
          <i className="dd bg-butter">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#2A2528" strokeWidth="2.6" strokeLinecap="square">
              <path d="M3 4h13v9H7l-4 4zM19 9h2v10l-4-3h-8v-3" />
            </svg>
          </i>
          Community
        </Link>
        <Link
          href="/community/portfolio"
          aria-current={isCurrent('/community/portfolio') ? 'page' : undefined}
          className={`nav-link ${isCurrent('/community/portfolio') ? 'on' : ''}`}
        >
          <i className="dd bg-lilac"><CommunityIcon kind="portfolio" /></i>
          Portfolio
        </Link>
        <Link
          href="/sell"
          className={`nav-link ${isCurrent('/sell') ? 'on' : ''}`}
        >
          <i className="dd bg-pink">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#2A2528" strokeWidth="2.6" strokeLinecap="square">
              <path d="M3 3h9l9 9-9 9-9-9zM8 8h.01" />
            </svg>
          </i>
          Seller tools
        </Link>

        {/* ── Section: ACCOUNT ── */}
        <p className="gl font-display font-bold text-xs tracking-wider text-ink/70 px-2.5 mt-3 mb-1">
          ACCOUNT
        </p>
        <Link
          href="/profile"
          aria-current={isCurrent('/profile') ? 'page' : undefined}
          className={`nav-link ${isCurrent('/profile') ? 'on' : ''}`}
        >
          <i className="dd bg-lilac">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#2A2528" strokeWidth="2.6" strokeLinecap="square">
              <path d="M8 4h8v7H8zM4 20v-5h16v5z" />
            </svg>
          </i>
          Profile
        </Link>
        <Link
          href="/inbox"
          aria-current={isCurrent('/inbox') ? 'page' : undefined}
          aria-label={inboxLabel}
          className={`nav-link ${isCurrent('/inbox') ? 'on' : ''}`}
        >
          <i className="dd bg-pink">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#2A2528" strokeWidth="2.6" strokeLinecap="square">
              <path d="M4 6h16v12H4zM4 7l8 6 8-6" />
            </svg>
          </i>
          Inbox
          {unread > 0 && <span aria-hidden="true" className="inbox-unread-badge">{unread > 99 ? '99+' : unread}</span>}
        </Link>
        <Link
          href="/settings"
          className={`nav-link ${isCurrent('/settings') ? 'on' : ''}`}
        >
          <i className="dd bg-butter">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#2A2528" strokeWidth="2.6" strokeLinecap="square">
              <path d="M4 7h16M4 12h16M4 17h16M8 4v6M15 9v6M10 14v6" />
            </svg>
          </i>
          Settings
        </Link>
        <form action="/auth/signout" method="POST" className="w-full">
          <button
            type="submit"
            className="nav-link w-full text-left"
          >
            <i className="dd bg-card">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#2A2528" strokeWidth="2.6" strokeLinecap="square">
                <path d="M4 4h9v16H4zM10 12h11M17 8l4 4-4 4" />
              </svg>
            </i>
            Log out
          </button>
        </form>
      </nav>

      {/* ── Backdrop for Mobile Drawer ──────────────────────────────── */}
      <div
        id="bd"
        className={`fixed inset-0 bg-ink/50 z-35 transition-opacity ${
          drawerOpen ? 'block' : 'hidden'
        }`}
        onClick={() => setDrawerOpen(false)}
        aria-hidden="true"
      />

      {/* ── Main App View ────────────────────────────────────────────── */}
      <main id="app" className="min-w-0 flex-1">
        {children}
      </main>

      {/* ── Floating Bottom Tab Bar (Screens <= 860px) ────────────────── */}
      <div
        id="tabs"
        className="app-bottom-tabs"
        role="navigation"
        aria-label="Main Mobile Navigation"
      >
        <Link
          href="/dashboard"
          className={isCurrent('/dashboard') ? 'on' : ''}
        >
          <i className="dd bg-sage">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#2A2528" strokeWidth="2.6" strokeLinecap="square">
              <path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z" />
            </svg>
          </i>
          Home
        </Link>
        <Link
          href="/explore"
          className={isCurrent('/explore') ? 'on' : ''}
        >
          <i className="dd bg-pink">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#2A2528" strokeWidth="2.6" strokeLinecap="square">
              <path d="M4 4h11v11H4zM15 15l5 5" />
            </svg>
          </i>
          Discover
        </Link>
        <Link
          href="/coach"
          className={isCurrent('/coach') ? 'on' : ''}
        >
          <i className="dd bg-sage">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#2A2528" strokeWidth="2.6" strokeLinecap="square">
              <path d="M4 4h16v12h-9l-5 4v-4H4z" />
            </svg>
          </i>
          Coach
        </Link>
        <Link
          href="/my-projects"
          className={isCurrent('/my-projects') ? 'on' : ''}
        >
          <i className="dd bg-butter">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#2A2528" strokeWidth="2.6" strokeLinecap="square">
              <path d="M4 5h16v4H4zM4 11h16v4H4zM4 17h16v3H4z" />
            </svg>
          </i>
          Library
        </Link>
        <button
          onClick={() => setDrawerOpen(true)}
          aria-label={unread ? `More pages, ${inboxLabel}` : 'More pages'}
        >
          <i className="dd relative bg-lilac">
            {unread > 0 && <span aria-hidden="true" className="inbox-mobile-dot" />}
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#2A2528" strokeWidth="2.6" strokeLinecap="square">
              <path d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </i>
          More
        </button>
      </div>

      <style jsx global>{`
        /* ── Desktop Shell Layout (>= 861px) ── */
        .shell-grid {
          display: grid;
          grid-template-columns: 250px 1fr;
          gap: 32px;
        }

        .app-nav {
          position: sticky;
          top: calc(env(safe-area-inset-top, 0px) + 16px);
          align-self: start;
          background: var(--card);
          padding: 18px 14px;
          display: flex;
          flex-direction: column;
          gap: 4px;
          max-height: calc(100vh - 32px);
          overflow-y: auto;
        }

        .app-nav .nav-link {
          display: flex;
          align-items: center;
          gap: 10px;
          color: #2A2528;
          font-weight: 700;
          text-decoration: none;
          padding: 8px 12px;
          border: 3px solid transparent;
          border-radius: 12px;
          min-height: 44px;
          transition: transform 0.15s, background 0.15s;
          cursor: pointer;
        }

        .app-nav .nav-link:hover {
          background: var(--bt);
          transform: translateX(4px);
        }

        .app-nav .nav-link.on {
          background: var(--sg);
          border-color: var(--ink);
          box-shadow: 3px 3px 0 var(--ink);
        }

        .app-nav .dd,
        .app-bottom-tabs .dd {
          width: 30px;
          height: 30px;
          border: 3px solid var(--ink);
          border-radius: 8px;
          box-shadow: 2px 2px 0 var(--ink);
          flex: none;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: transform 0.2s;
        }

        .app-nav .nav-link:hover .dd {
          transform: rotate(-8deg) scale(1.1);
        }

        .inbox-unread-badge, .inbox-mobile-dot {
          color: var(--ink);
          background: var(--pk);
          border: 2px solid var(--ink);
          border-radius: 999px;
          box-shadow: 0 0 0 3px var(--bt);
        }

        .inbox-unread-badge {
          margin-inline-start: auto;
          padding: 1px 6px;
          min-width: 22px;
          text-align: center;
          font-size: 0.75rem;
          font-weight: 800;
        }

        .inbox-mobile-dot {
          position: absolute;
          width: 10px;
          height: 10px;
          top: -5px;
          right: -5px;
        }

        @media (prefers-reduced-motion: no-preference) {
          .inbox-unread-badge, .inbox-mobile-dot {
            animation: inbox-glow 1s ease-out 2;
          }
        }

        @keyframes inbox-glow {
          50% { box-shadow: 0 0 0 5px var(--bt); }
        }

        .app-bottom-tabs {
          display: none;
        }

        @keyframes navin {
          from {
            opacity: 0;
            transform: translateX(-60px);
          }
        }

        @keyframes tabin {
          from {
            transform: translateY(90px);
          }
        }

        @media (min-width: 861px) {
          .app-nav {
            animation: navin 0.6s cubic-bezier(0.3, 1.4, 0.5, 1) backwards;
          }
        }

        /* ── Mobile Layout (<= 860px) ── */
        @media (max-width: 860px) {
          .shell-grid {
            grid-template-columns: 1fr !important;
          }

          .app-bottom-tabs {
            display: flex;
            position: fixed;
            left: 12px;
            right: 12px;
            bottom: calc(env(safe-area-inset-bottom, 0px) + 12px);
            z-index: 30;
            background: var(--card);
            border: 3px solid var(--ink);
            border-radius: 20px;
            box-shadow: 5px 5px 0 var(--ink);
            padding: 6px;
            justify-content: space-between;
            gap: 4px;
            animation: tabin 0.6s cubic-bezier(0.3, 1.4, 0.5, 1) backwards;
          }

          .app-bottom-tabs a,
          .app-bottom-tabs button {
            flex: 1;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            gap: 3px;
            min-height: 52px;
            color: #2A2528;
            text-decoration: none;
            font-family: var(--font-display);
            font-weight: 700;
            font-size: 11px;
            background: none;
            border: 3px solid transparent;
            border-radius: 14px;
            cursor: pointer;
            padding: 4px;
          }

          .app-bottom-tabs .on {
            background: var(--sg);
            border-color: var(--ink);
          }

          .app-nav {
            position: fixed;
            left: 0;
            top: 0;
            bottom: 0;
            width: min(300px, 85vw);
            height: 100vh;
            height: 100dvh;
            align-self: stretch;
            overflow-y: auto;
            overscroll-behavior: contain;
            -webkit-overflow-scrolling: touch;
            padding-bottom: calc(env(safe-area-inset-bottom, 0px) + 24px);
            max-height: none;
            z-index: 40;
            border-radius: 0 18px 18px 0;
            padding-top: calc(env(safe-area-inset-top, 0px) + 18px);
            transform: translateX(-110%);
            transition: transform 0.4s cubic-bezier(0.3, 1.3, 0.5, 1);
          }

          .app-nav.open {
            transform: translateX(0);
          }
        }
      `}</style>
    </div>
  );
}
