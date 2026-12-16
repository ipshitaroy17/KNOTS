'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Logo from '@/components/Logo';
import LandingFooter from './LandingFooter';
import type { Project } from '@/lib/catalogue/types';
import { getCategoryLabel, getDifficultyLabel } from '@/lib/catalogue/categories';

interface LandingClientProps {
  projects: Project[];
  navSlot: React.ReactNode;
}

const RING_CARDS = [
  ['Dashboard', 'Pick up where you left off', '--sg', '/dashboard'],
  ['Discover', 'Search and filter projects', '--pk', '/explore'],
  ['Workspace', 'Video, pattern and steps in sync', '--lc', '/projects/classic-granny-square'],
  ['AI Coach', 'Ask about your current step', '--bt', '/coach'],
  ['Make this', 'Upload a photo, get a pattern', '--pk', '/make'],
  ['My library', 'Planned, in progress, done', '--sg', '/my-projects'],
  ['Stash', 'Yarn and hooks you own', '--lc', '/stash'],
  ['Profile', 'Streaks, goals and badges', '--bt', '/profile'],
] as const;

const RING_ICON_PATHS = [
  'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13z M16 16l5 5',
  'M3 5h18v14H3z M10 9l5 3-5 3z',
  'M4 5h16v12H9l-5 4z M8 10h8 M8 13h5',
  'M3 4h18v16H3z M4 17l5-5 4 4 3-3 4 4 M14 8h2',
  'M4 4h4v16H4z M10 4h4v16h-4z M16 5l3-1 3 15-3 1z',
  'M4 8h16l-2 12H6z M8 8V6a4 4 0 0 1 8 0v2 M9 13h6',
  'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4 20a8 6 0 0 1 16 0z',
] as const;

function RingIcon({ index, size = 18 }: { index: number; size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={RING_ICON_PATHS[index]} />
    </svg>
  );
}

const RING_PREVIEWS = [
  ['Welcome back', ['Daisy keychain 60%', '2 planned', '1 done'], ['Continue where you left off', 'Picked for you: curated projects', 'Track your crochet streak']],
  ['Discover projects', ['Flowers', 'Bags', 'Amigurumi'], ['Classic Granny Square', 'Sweet Blossom Flower', 'Heart Keychain']],
  ['Workspace', ['Video', 'Pattern', 'Steps'], ['R1: 6 sc in magic ring', 'R2: inc in each stitch', 'Tutor: an increase adds width']],
  ['AI Coach', ['Yarn Buddy', 'US & UK terms'], ['You: what does inc mean?', 'Coach: two stitches in one hole', 'Context-aware crochet help']],
  ['I want to make this', ['Upload a photo', 'Gemini Vision'], ['Drop an inspiration photo here', 'Get materials, stitches & pattern', 'Compare with your yarn stash']],
  ['My library', ['Planned', 'In progress', 'Done'], ['Saved catalogue patterns', 'Custom Make This projects', 'Progress counters & notes']],
  ['Stash', ['Yarns', 'Yardage', 'Hooks'], ['Track yarn weights & colours', 'Save your crochet hook sizes', 'Match stash to any pattern']],
  ['Profile', ['Projects', 'Monthly goal'], ['Saved, in-progress & completed', 'Earned crochet badges', 'Edit your maker bio']],
] as const;

const STITCH_COLORS = ['var(--pk)', 'var(--bt)', 'var(--lc)', 'var(--sg)'];
const SWEEP_WORDS =
  'Most tutorials make you rewind, squint and guess. Knots keeps the video, the pattern and the tutor on the same stitch.'.split(
    /\s+/
  );

export default function LandingClient({ projects, navSlot }: LandingClientProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const sweepRef = useRef<HTMLElement>(null);
  const yarnSvgRef = useRef<SVGSVGElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const ringWrapRef = useRef<HTMLDivElement>(null);

  const [searchQuery, setSearchQuery] = useState('granny');
  const [activeRing, setActiveRing] = useState(0);
  const [ringAngle, setRingAngle] = useState(0);
  const [showIntro, setShowIntro] = useState(false);

  const matchingProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    return projects
      .filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.skills.some((s) => s.toLowerCase().includes(q))
      )
      .slice(0, 3);
  }, [projects, searchQuery]);

  const stitchDots = useMemo(() => {
    const count = Math.min(26, searchQuery.length);
    return Array.from({ length: count }, (_, i) => STITCH_COLORS[i % 4]);
  }, [searchQuery.length]);

  const spinRingTo = (nextAngle: number, duration = 1) => {
    setRingAngle(nextAngle);
    const rg = ringRef.current;
    if (rg) {
      if (typeof window !== 'undefined' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        gsap.to(rg, { rotationY: nextAngle, duration, ease: 'power3.out', overwrite: true });
      } else {
        rg.style.transform = `rotateY(${nextAngle}deg)`;
      }
    }
    const idx = ((Math.round(-nextAngle / 45) % 8) + 8) % 8;
    setActiveRing(idx);
  };

  // GSAP Animations, ScrollTrigger, Yarn Sweep, Cursor Trail, Horizontal Walkthrough
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    gsap.registerPlugin(ScrollTrigger);
    document.documentElement.classList.add('js');

    const root = rootRef.current;
    if (!root) return;

    let cursorCleanup: (() => void) | undefined;
    let resizeTimer: ReturnType<typeof setTimeout> | undefined;

    const ctx = gsap.context(() => {
      // 1. Thread progress bar + reading chip
      gsap.to('#pg', {
        scaleX: 1,
        ease: 'none',
        scrollTrigger: { start: 0, end: 'max', scrub: 0.2 },
      });

      const cir = root.querySelector('#cir') as SVGCircleElement | null;
      const cp = root.querySelector('#cp') as HTMLElement | null;
      ScrollTrigger.create({
        start: 0,
        end: 'max',
        onUpdate: (s) => {
          if (cir) cir.style.strokeDashoffset = String(94.2 * (1 - s.progress));
          if (cp) cp.textContent = String(Math.round(s.progress * 100));
        },
      });

      ScrollTrigger.create({
        trigger: '#sweep',
        start: 'top 85%',
        onEnter: () => root.querySelector('#chip')?.classList.add('on'),
        onLeaveBack: () => root.querySelector('#chip')?.classList.remove('on'),
      });

      // 2. Desktop-only yarn ball cursor with thread trail
      if (window.matchMedia('(pointer: fine)').matches) {
        document.documentElement.classList.add('cur');
        const cb = root.querySelector('#cb') as HTMLElement | null;
        const t1 = root.querySelector('#t1') as SVGPathElement | null;
        const t2 = root.querySelector('#t2') as SVGPathElement | null;
        const P: Array<{ x: number; y: number }> = [];
        const N = 24;
        let mx = window.innerWidth / 2;
        let my = window.innerHeight / 2;
        for (let i = 0; i < N; i++) P.push({ x: mx, y: my });

        const onMouseMove = (e: MouseEvent) => {
          mx = e.clientX;
          my = e.clientY;
        };
        const onMouseOver = (e: MouseEvent) => {
          const target = e.target as HTMLElement | null;
          cb?.classList.toggle('big', Boolean(target?.closest?.('a,button,input,.rc')));
        };
        const tick = () => {
          const h = P[0];
          h.x += (mx - h.x) * 0.4;
          h.y += (my - h.y) * 0.4;
          for (let i = 1; i < N; i++) {
            P[i].x += (P[i - 1].x - P[i].x) * 0.4;
            P[i].y += (P[i - 1].y - P[i].y) * 0.4;
          }
          const d = 'M' + P.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' L');
          t1?.setAttribute('d', d);
          t2?.setAttribute('d', d);
          if (cb) cb.style.transform = `translate(${h.x}px,${h.y}px)`;
        };

        window.addEventListener('mousemove', onMouseMove);
        document.addEventListener('mouseover', onMouseOver);
        gsap.ticker.add(tick);

        cursorCleanup = () => {
          document.documentElement.classList.remove('cur');
          window.removeEventListener('mousemove', onMouseMove);
          document.removeEventListener('mouseover', onMouseOver);
          gsap.ticker.remove(tick);
        };
      }

      // 3. Card hover lighting + magnetic buttons
      root.querySelectorAll<HTMLElement>('.gl,.rc').forEach((el) => {
        el.addEventListener('pointermove', (ev) => {
          const r = el.getBoundingClientRect();
          el.style.setProperty('--mx', `${ev.clientX - r.left}px`);
          el.style.setProperty('--my', `${ev.clientY - r.top}px`);
        });
      });

      root.querySelectorAll<HTMLElement>('.mag').forEach((el) => {
        el.addEventListener('mousemove', (ev) => {
          const r = el.getBoundingClientRect();
          gsap.to(el, {
            x: (ev.clientX - r.left - r.width / 2) * 0.25,
            y: (ev.clientY - r.top - r.height / 2) * 0.25,
            duration: 0.3,
          });
        });
        el.addEventListener('mouseleave', () => {
          gsap.to(el, { x: 0, y: 0, duration: 0.7, ease: 'elastic.out(1,.4)' });
        });
      });

      // 4. Hero entrance & 3D tilt
      const tl = gsap.timeline({ defaults: { ease: 'power4.out' } });
      tl.from('.hw', { yPercent: 115, duration: 0.85, stagger: 0.12 })
        .from('#hero .tag, #hero .sub, #hero .btns', { y: 28, opacity: 0, stagger: 0.1, duration: 0.55 }, '-=0.45')
        .from('#hc', { x: 80, rotate: 4, opacity: 0, duration: 0.9 }, '-=0.8')
        .from('.fc', { scale: 0, stagger: 0.14, duration: 0.65, ease: 'elastic.out(1,.5)' }, '-=0.45');

      gsap.to('.fc', {
        y: '-=12',
        rotate: 3,
        duration: 2.4,
        ease: 'sine.inOut',
        yoyo: true,
        repeat: -1,
        stagger: 0.5,
        delay: 1.4,
      });

      gsap.set('#hc', { transformPerspective: 900 });
      const rx = gsap.quickTo('#hc', 'rotationX', { duration: 0.5 });
      const ry = gsap.quickTo('#hc', 'rotationY', { duration: 0.5 });
      const heroEl = root.querySelector('#hero') as HTMLElement | null;
      heroEl?.addEventListener('mousemove', (e) => {
        const r = heroEl.getBoundingClientRect();
        ry(((e.clientX - r.left) / r.width - 0.5) * 14);
        rx(-((e.clientY - r.top) / r.height - 0.5) * 14);
      });

      // 5. Continuous unspooling yarn thread through #sweep
      const sweep = sweepRef.current;
      const sv = yarnSvgRef.current;
      let yp = 0;

      const lerp2 = (a: number[], b: number[], ta: number, tb: number, t: number) => {
        const u = (tb - t) / (tb - ta);
        const v = (t - ta) / (tb - ta);
        return [u * a[0] + v * b[0], u * a[1] + v * b[1]];
      };
      const tj = (t: number, a: number[], b: number[]) =>
        t + Math.sqrt(Math.max(Math.hypot(b[0] - a[0], b[1] - a[1]), 1e-6));
      const crp = (pts: number[][], n: number) => {
        const p = [pts[0], ...pts, pts[pts.length - 1]];
        const o: number[][] = [];
        for (let i = 1; i < p.length - 2; i++) {
          const p0 = p[i - 1], p1 = p[i], p2 = p[i + 1], p3 = p[i + 2];
          const t0 = 0, t1 = tj(t0, p0, p1), t2 = tj(t1, p1, p2), t3 = tj(t2, p2, p3);
          for (let k = 0; k < n; k++) {
            const t = t1 + ((t2 - t1) * k) / n;
            const A1 = lerp2(p0, p1, t0, t1, t);
            const A2 = lerp2(p1, p2, t1, t2, t);
            const A3 = lerp2(p2, p3, t2, t3, t);
            const B1 = lerp2(A1, A2, t0, t2, t);
            const B2 = lerp2(A2, A3, t1, t3, t);
            o.push(lerp2(B1, B2, t1, t2, t));
          }
        }
        o.push(pts[pts.length - 1]);
        return o;
      };
      const loopPts = (xs: number, yb: number, r: number, dir: number, up: number) => {
        const a = r * 0.5;
        const p: number[][] = [];
        for (let i = 0; i <= 30; i++) {
          const th = -Math.PI + (2 * Math.PI * i) / 30;
          p.push([xs + dir * (a * (th + Math.PI) - r * Math.sin(th)), yb - up * r * (1 + Math.cos(th))]);
        }
        return { p, ex: p[p.length - 1][0] };
      };

      const setP = (v: number) => {
        yp = v;
        const ymp = root.querySelector('#ymp') as SVGPathElement | null;
        const yb = root.querySelector('#yb') as HTMLElement | null;
        if (ymp) ymp.style.strokeDashoffset = String(1 - v);
        if (yb) yb.style.transform = `rotate(${v * 1800}deg)`;
      };

      const buildYarn = () => {
        if (!sweep || !sv) return;
        const W = sweep.clientWidth;
        const H = sweep.clientHeight;
        const Hp = H / 3;
        let r = Math.min(58, W * 0.085);
        let P: number[][] = [];
        const mk = root.querySelector('#ym') as SVGMaskElement | null;
        sv.setAttribute('width', String(W));
        sv.setAttribute('height', String(H));
        sv.setAttribute('viewBox', `0 0 ${W} ${H}`);
        if (mk) {
          mk.setAttribute('x', '0');
          mk.setAttribute('y', '0');
          mk.setAttribute('width', String(W));
          mk.setAttribute('height', String(H));
        }

        if (W < 700) {
          r = Math.min(30, W * 0.075);
          P.push([0.1 * W, 0.08 * Hp], [0.2 * W, 0.11 * Hp]);
          const A = loopPts(0.28 * W, 0.12 * Hp, r, 1, 1);
          P = P.concat(A.p);
          P.push([A.ex + 0.1 * W, 0.13 * Hp], [0.9 * W, 0.2 * Hp], [0.97 * W, 0.45 * Hp], [0.97 * W, 0.75 * Hp], [0.82 * W, 0.94 * Hp]);
          const B = loopPts(0.6 * W, 1.06 * Hp, r, -1, -1);
          P = P.concat(B.p);
          P.push([B.ex - 0.1 * W, 1.1 * Hp], [0.1 * W, 1.16 * Hp], [0.02 * W, 1.4 * Hp], [0.02 * W, 1.75 * Hp], [0.16 * W, 1.94 * Hp]);
          const C = loopPts(0.3 * W, 2.05 * Hp, r, 1, 1);
          P = P.concat(C.p);
          P.push([C.ex + 0.1 * W, 2.1 * Hp], [0.9 * W, 2.2 * Hp], [0.97 * W, H - 260], [0.97 * W, H - 110], [0.88 * W, H - 62], [0.74 * W, H - 52]);
          const D = loopPts(0.6 * W, H - 52, 12, -1, -1);
          P = P.concat(D.p);
          P.push([D.ex - 0.05 * W, H - 52]);
        } else {
          P.push([0.1 * W, 0.16 * Hp], [0.18 * W, 0.21 * Hp]);
          const A = loopPts(0.27 * W, 0.23 * Hp, r, 1, 1);
          P = P.concat(A.p);
          P.push([A.ex + 0.08 * W, 0.25 * Hp], [0.84 * W, 0.36 * Hp], [0.94 * W, 0.64 * Hp], [0.82 * W, 0.93 * Hp], [0.6 * W, 1.05 * Hp]);
          const B = loopPts(0.52 * W, 1.14 * Hp, r, -1, -1);
          P = P.concat(B.p);
          P.push([B.ex - 0.08 * W, 1.2 * Hp], [0.12 * W, 1.38 * Hp], [0.025 * W, 1.62 * Hp], [0.03 * W, 1.82 * Hp], [0.15 * W, 1.98 * Hp], [0.42 * W, 2.07 * Hp]);
          const C = loopPts(0.5 * W, 2.12 * Hp, r, 1, 1);
          P = P.concat(C.p);
          P.push([C.ex + 0.08 * W, 2.2 * Hp], [0.9 * W, 2.42 * Hp], [0.96 * W, H - 190], [0.9 * W, H - 100], [0.78 * W, H - 80]);
          const D = loopPts(0.62 * W, H - 80, r * 0.32, -1, -1);
          P = P.concat(D.p);
          P.push([D.ex - 0.06 * W, H - 80]);
        }

        const d = 'M' + crp(P, 6).map((q) => `${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join(' L');
        ['.y1', '.y2', '.y3', '.y4'].forEach((s) => sv.querySelector(s)?.setAttribute('d', d));
        sv.querySelector('#ymp')?.setAttribute('d', d);
        const yb = root.querySelector('#yb') as HTMLElement | null;
        if (yb) {
          yb.style.left = `${P[0][0]}px`;
          yb.style.top = `${P[0][1]}px`;
        }
        setP(yp);
      };

      buildYarn();
      const onResize = () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
          buildYarn();
          ScrollTrigger.refresh();
        }, 200);
      };
      window.addEventListener('resize', onResize);

      const ypr = { v: 0 };
      gsap.to(ypr, {
        v: 1,
        ease: 'none',
        onUpdate: () => setP(ypr.v),
        scrollTrigger: { trigger: '#sweep', start: 'top 70%', end: 'bottom 55%', scrub: 0.6 },
      });

      // 6. Watch it / Read it / Ask it interactive scroll demos
      const sws = Array.from(root.querySelectorAll<HTMLElement>('.sweep-panel'));
      const sp = (p: HTMLElement | undefined, fn: (pr: number) => void) => {
        if (!p) return;
        ScrollTrigger.create({
          trigger: p,
          start: 'top 75%',
          end: 'bottom 45%',
          onUpdate: (s) => fn(s.progress),
        });
        fn(0);
      };

      sws.forEach((p) => {
        const h2 = p.querySelector('h2');
        const demo = p.querySelector('.demo');
        if (h2) {
          gsap.from(h2, {
            yPercent: 45,
            opacity: 0,
            skewY: 6,
            duration: 1,
            ease: 'power4.out',
            scrollTrigger: { trigger: p, start: 'top 70%' },
          });
        }
        if (demo) {
          gsap.from(demo, {
            y: 70,
            rotate: 3,
            opacity: 0,
            duration: 0.9,
            ease: 'back.out(1.5)',
            scrollTrigger: { trigger: p, start: 'top 65%' },
          });
        }
      });

      const TS = [0, 112, 225, 337];
      const chp = Array.from(root.querySelectorAll('#ch1 .chp'));
      sp(sws[0], (pr) => {
        const s = Math.round(pr * 450);
        let k = 0;
        const tm = root.querySelector('#tm');
        const pb1 = root.querySelector('#pb1') as HTMLElement | null;
        if (tm) tm.textContent = `${Math.floor(s / 60)}:${('0' + (s % 60)).slice(-2)}`;
        if (pb1) pb1.style.width = `${pr * 100}%`;
        TS.forEach((t, i) => {
          if (s >= t) k = i;
        });
        chp.forEach((c, i) => c.classList.toggle('on', i === k));
      });

      const pl = Array.from(root.querySelectorAll('#d2 .ln'));
      sp(sws[1], (pr) => {
        const k = Math.min(4, Math.floor(pr * 5));
        pl.forEach((l, i) => {
          l.classList.toggle('on', i === k);
          l.classList.toggle('dn', i < k);
        });
        const ask = root.querySelector('#ask') as HTMLElement | null;
        if (ask) ask.style.opacity = pr > 0.75 ? '1' : '0';
      });

      const RE = 'Two stitches in one hole. It adds width so your circle lies flat.';
      sp(sws[2], (pr) => {
        const cu = root.querySelector('#cu') as HTMLElement | null;
        const cy = root.querySelector('#cy') as HTMLElement | null;
        const cd = root.querySelector('#cd') as HTMLElement | null;
        const cdt = root.querySelector('#cdt') as HTMLElement | null;
        if (cu) cu.style.opacity = pr > 0.1 ? '1' : '0';
        if (cy) cy.style.opacity = pr > 0.3 && pr < 0.5 ? '1' : '0';
        if (cd) cd.style.opacity = pr >= 0.5 ? '1' : '0';
        if (cdt) {
          cdt.textContent =
            pr < 0.5
              ? ''
              : RE.slice(0, Math.min(RE.length, Math.round(((pr - 0.5) / 0.4) * RE.length)));
        }
      });

      // 7. Scroll-based word reveal
      gsap.to('#wr span', {
        color: '#2A2528',
        stagger: 0.12,
        ease: 'none',
        scrollTrigger: { trigger: '#wr', start: 'top 80%', end: 'bottom 45%', scrub: true },
      });

      // 8. Progress counter + drawing line
      const cv = { v: 0 };
      gsap.to(cv, {
        v: 100,
        ease: 'none',
        onUpdate: () => {
          const cn = root.querySelector('#cn');
          if (cn) cn.textContent = String(Math.round(cv.v));
        },
        scrollTrigger: { trigger: '#count', start: 'top 75%', end: 'bottom 60%', scrub: true },
      });
      gsap.to('#cl', {
        strokeDashoffset: 0,
        ease: 'none',
        scrollTrigger: { trigger: '#count', start: 'top 75%', end: 'bottom 55%', scrub: true },
      });

      // 9. Four-step horizontal walkthrough on desktop + vertical on mobile
      const W2T = [0, 112, 225, 337];
      const W2N = ['Intro', 'Magic ring', 'Centre', 'Petals'];
      const w2 = (pr: number) => {
        const lp = Math.max(0, Math.min(1, (pr - 0.25) / 0.25));
        const sec = Math.round(lp * 450);
        let k = 0;
        W2T.forEach((t, i) => {
          if (sec >= t) k = i;
        });
        const w2t = root.querySelector('#w2t');
        const w2b = root.querySelector('#w2b') as HTMLElement | null;
        const w2k = root.querySelector('#w2k') as HTMLElement | null;
        const w2c = root.querySelector('#w2c');
        if (w2t) w2t.textContent = `${Math.floor(sec / 60)}:${('0' + (sec % 60)).slice(-2)}`;
        if (w2b) w2b.style.width = `${lp * 100}%`;
        if (w2k) w2k.style.left = `${lp * 100}%`;
        root.querySelectorAll('#w2ch .chp').forEach((c, i) => c.classList.toggle('on', i === k));
        if (w2c) w2c.textContent = `Now: ${W2N[k]}`;
      };

      const mm = gsap.matchMedia();
      mm.add('(min-width:861px)', () => {
        gsap.to('#tr', {
          xPercent: -75,
          ease: 'none',
          scrollTrigger: {
            trigger: '#method',
            start: 'top top',
            end: '+=2600',
            pin: true,
            scrub: 0.6,
            onUpdate: (s) => {
              const ms = root.querySelector('#ms');
              const mbb = root.querySelector('#mbb');
              if (ms) ms.textContent = `Step 0${Math.min(3, Math.floor(s.progress * 4)) + 1} / 04`;
              if (mbb) gsap.set(mbb, { scaleX: s.progress });
              w2(s.progress);
            },
          },
        });
      });

      mm.add('(max-width:860px)', () => {
        ScrollTrigger.create({
          trigger: '#w2',
          start: 'top 85%',
          end: 'bottom 25%',
          onUpdate: (s) => w2(0.25 + s.progress * 0.25),
        });
      });

      gsap.from('.rc', {
        opacity: 0,
        scale: 0.6,
        stagger: 0.08,
        duration: 0.7,
        ease: 'back.out(1.6)',
        scrollTrigger: { trigger: '#ringw', start: 'top 80%' },
      });
      gsap.from('#cta', {
        y: 60,
        rotate: -2,
        opacity: 0,
        duration: 0.8,
        ease: 'back.out(1.5)',
        scrollTrigger: { trigger: '#cta', start: 'top 88%' },
      });
    }, rootRef);

    return () => {
      clearTimeout(resizeTimer);
      cursorCleanup?.();
      document.documentElement.classList.remove('js');
      ctx.revert();
    };
  }, []);

  // Optional brief intro curtain on first visit per session
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    try {
      if (sessionStorage.getItem('knots_intro_seen') === '1') return;
      sessionStorage.setItem('knots_intro_seen', '1');
    } catch {
      return;
    }
    const startTimer = setTimeout(() => setShowIntro(true), 0);
    const hideTimer = setTimeout(() => setShowIntro(false), 1600);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowIntro(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(startTimer);
      clearTimeout(hideTimer);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  // Pointer drag for 3D carousel
  const dragState = useRef({ down: false, sx: 0, sa: 0, lx: 0, lt: 0, vl: 0 });
  const handleRingDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragState.current = {
      down: true,
      sx: e.clientX,
      sa: ringAngle,
      lx: e.clientX,
      lt: performance.now(),
      vl: 0,
    };
    try {
      ringWrapRef.current?.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };
  const handleRingMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragState.current;
    if (!d.down) return;
    const now = performance.now();
    d.vl = (e.clientX - d.lx) / Math.max(1, now - d.lt);
    d.lx = e.clientX;
    d.lt = now;
    spinRingTo(d.sa + (e.clientX - d.sx) * 0.4, 0);
  };
  const handleRingUp = () => {
    const d = dragState.current;
    if (!d.down) return;
    d.down = false;
    const m = Math.max(-135, Math.min(135, d.vl * 56));
    spinRingTo(Math.round((ringAngle + m) / 45) * 45, 0.9);
  };

  const activePreview = RING_PREVIEWS[activeRing];

  return (
    <div ref={rootRef} className="knots-landing">
      {/* Intro Curtain */}
      {showIntro && (
        <div
          id="ov"
          aria-hidden="true"
          onClick={() => setShowIntro(false)}
          className="fixed inset-0 z-[200] bg-lilac flex flex-col items-center justify-center p-6 cursor-pointer"
          style={{
            backgroundImage: 'radial-gradient(rgba(42,37,40,.14) 1.5px, transparent 1.5px)',
            backgroundSize: '22px 22px',
          }}
        >
          <div className="w-[min(86vw,560px)]">
            <Logo size="fluid" />
          </div>
          <p className="mt-4 font-display font-bold text-sm text-ink/80">
            Crochet, learn by video, pattern and tutor
          </p>
        </div>
      )}

      {/* Thread Scroll Progress Bar */}
      <div id="pg" />

      {/* Sticky Navigation */}
      <div className="wrap pt-5" style={{ position: 'relative' }}>
        {navSlot}
      </div>

      {/* Hero Section */}
      <div className="wrap">
        <header id="hero">
          <div className="flex flex-col gap-6">
            <span className="tag bg-butter self-start">Crochet, but connected</span>
            <h1>
              <span className="ov">
                <span className="hw inline-block">Watch&nbsp;it.</span>
              </span>{' '}
              <span className="ov">
                <span className="hw inline-block">Read&nbsp;it.</span>
              </span>{' '}
              <span className="ov">
                <span className="hw hl">Ask it.</span>
              </span>
            </h1>
            <p className="sub">
              One workspace where the tutorial video, the written pattern and an AI tutor all know which stitch you are on.
            </p>
            <div className="btns">
              <Link
                className="bt mag bg-sage text-[19px] px-8 py-4"
                href="/signup"
              >
                Start for free
              </Link>
              <a className="bt mag" href="#sweep">
                See how it works
              </a>
            </div>
            <p className="sg text-[13px] tracking-[0.14em]">SCROLL</p>
          </div>

          <div className="relative">
            <div className="c fc -right-3.5 -top-6 px-3.5 py-1.5 bg-pink font-bold">
              Step 3 of 5
            </div>
            <div className="c fc -left-6 bottom-14 px-3.5 py-1.5 bg-butter font-bold">
              3:40 magic ring
            </div>
            <div className="c fc -right-2.5 -bottom-6 px-3.5 py-1.5 bg-sage font-bold">
              Ask the tutor
            </div>

            <div id="hc" className="c gl">
              <div className="flex gap-1.5 items-center">
                <i className="d bg-pink" />
                <i className="d bg-butter" />
                <i className="d bg-sage" />
                <span className="tag ml-auto text-xs bg-butter">
                  Workspace, sample
                </span>
              </div>
              <div className="c vid">
                <svg width="44" height="44" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M8 5v14l11-7z" fill="#2A2528" />
                </svg>
                <span className="tag absolute left-2.5 bottom-2.5 text-xs bg-card">
                  Sample video
                </span>
              </div>
              <div className="ln">
                <i className="ck" />
                R1: 6 sc in magic ring
              </div>
              <div className="ln">
                <i className="ck" />
                R2: inc in each stitch
              </div>
              <div className="ln">
                <i className="ck bg-card" />
                R3: [sc, inc] x6
              </div>
              <div className="c bg-sage px-3.5 py-2.5 shadow-[4px_4px_0_#2A2528] text-[15px] font-bold">
                An increase adds width, so the circle lies flat.
              </div>
            </div>
          </div>
        </header>
      </div>

      {/* Three Animated Feature Sections with Unspooling Yarn */}
      <section id="sweep" ref={sweepRef}>
        <svg id="yarn" ref={yarnSvgRef} aria-hidden="true">
          <defs>
            <mask id="ym" maskUnits="userSpaceOnUse">
              <path
                id="ymp"
                fill="none"
                stroke="#fff"
                strokeWidth="44"
                strokeLinecap="round"
                strokeLinejoin="round"
                pathLength={1}
                strokeDasharray="1"
                strokeDashoffset="1"
              />
            </mask>
          </defs>
          <g id="yg" mask="url(#ym)">
            <path className="y1" />
            <path className="y2" />
            <path className="y3" />
            <path className="y4" />
          </g>
        </svg>
        <div className="rb" id="yb" />

        <div className="sweep-panel bg-butter">
          <div className="swi">
            <div>
              <span className="tag bg-card">Video</span>
              <h2 className="dsp big">Watch it.</h2>
              <p className="t">
                Tutorials play right inside Knots. Tap a timestamp and the video jumps there.
              </p>
            </div>
            <div className="c demo" id="d1">
              <div className="c vid">
                <svg width="44" height="44" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M8 5v14l11-7z" fill="#2A2528" />
                </svg>
                <span className="tag absolute right-2.5 bottom-2.5 text-xs bg-butter">
                  <b id="tm">3:45</b> / 7:30
                </span>
              </div>
              <div className="pl2">
                <b id="pb1" style={{ width: '50%' }} />
              </div>
              <div className="chs" id="ch1">
                <span className="tag chp">0:00 Intro</span>
                <span className="tag chp">1:52 Magic ring</span>
                <span className="tag chp on">3:45 Centre</span>
                <span className="tag chp">5:37 Petals</span>
              </div>
              <p className="text-xs">Sample, not a real video.</p>
            </div>
          </div>
        </div>

        <div className="sweep-panel bg-pink">
          <div className="swi">
            <div>
              <span className="tag bg-card">Pattern</span>
              <h2 className="dsp big">Read it.</h2>
              <p className="t">
                Clear rounds, stitch counts and abbreviations. Select any line and ask.
              </p>
            </div>
            <div className="c demo" id="d2">
              <div className="ln dn">
                <i className="ck" />
                R1: 6 sc in magic ring (6)
              </div>
              <div className="ln dn">
                <i className="ck" />
                R2: inc in each stitch (12)
              </div>
              <div className="ln on">
                <i className="ck" />
                R3: [sc, inc] x6 (18)
              </div>
              <div className="ln">
                <i className="ck" />
                R4: [2 sc, inc] x6 (24)
              </div>
              <div
                className="c self-start bg-lilac px-3.5 py-1.5 font-bold text-sm"
                id="ask"
              >
                Ask about this line
              </div>
            </div>
          </div>
        </div>

        <div className="sweep-panel bg-lilac">
          <div className="swi">
            <div>
              <span className="tag bg-card">AI tutor</span>
              <h2 className="dsp big">Ask it.</h2>
              <p className="t">
                A tutor that knows your video time, your pattern line and your step.
              </p>
            </div>
            <div className="c demo" id="d3">
              <div className="flex gap-2 flex-wrap">
                <span className="tag chp bg-butter">At 3:45</span>
                <span className="tag chp bg-pink">Line R2</span>
              </div>
              <div className="bb bg-card self-end" id="cu">
                What does inc mean?
              </div>
              <div className="bb bg-card self-start opacity-0" id="cy">
                <span className="dtt" /> typing
              </div>
              <div className="bb bg-sage self-start" id="cd">
                <span id="cdt">
                  Two stitches in one hole. It adds width so your circle lies flat.
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Scroll Text Reveal & Progress Tracking */}
      <div className="wrap">
        <p id="wr">
          {SWEEP_WORDS.map((w, i) => (
            <React.Fragment key={i}>
              <span>{w}</span>{' '}
            </React.Fragment>
          ))}
        </p>

        <section id="count" className="c">
          <div>
            <span className="tag bg-card">Progress</span>
            <h2 className="dsp text-[clamp(34px,5vw,60px)] leading-[1.05] mt-3.5">
              Progress, not perfection. Saved at every stitch.
            </h2>
          </div>
          <div className="relative">
            <div className="cn">
              <span id="cn">100</span>%
            </div>
            <svg viewBox="0 0 300 80" className="w-full h-20" aria-hidden="true">
              <path
                id="cl"
                d="M5 60 C40 10 70 70 110 40 S190 10 230 40 S280 20 295 14"
                pathLength={1}
                fill="none"
                stroke="#2A2528"
                strokeWidth="5"
                strokeLinecap="round"
                strokeDasharray="1"
                strokeDashoffset="1"
              />
            </svg>
            <p className="text-[13px]">Sample numbers for the design.</p>
          </div>
        </section>
      </div>

      {/* 4-Step Horizontal Walkthrough on Desktop */}
      <section id="method">
        <div className="tr" id="tr">
          <div className="s4">
            <div>
              <span className="tag bg-card">Step 01</span>
              <h2 className="dsp text-[clamp(44px,7vw,96px)] leading-none my-3.5">Find</h2>
              <p className="t text-[21px] max-w-[440px]">
                Search any design, like a granny square or flower, and pick a tutorial from many creators.
              </p>
            </div>
            <div className="c bg-card p-4 flex flex-col gap-3">
              <div className="in min-h-[48px] py-2 px-3.5 text-[17px]">granny</div>
              <div className="ln">
                <i className="ck bg-pink" />
                Classic Granny Square
              </div>
              <div className="ln">
                <i className="ck bg-lilac" />
                Sunburst Granny Square
              </div>
            </div>
          </div>

          <div className="s4">
            <div>
              <span className="tag bg-card">Step 02</span>
              <h2 className="dsp text-[clamp(44px,7vw,96px)] leading-none my-3.5">Watch</h2>
              <p className="t text-[21px] max-w-[440px]">
                The video plays inside Knots, with chapters you can tap.
              </p>
              <div className="chs mt-4">
                <span className="tag bg-pink">Chapters</span>
                <span className="tag bg-lilac">0.5x to 2x speed</span>
                <span className="tag bg-sage">Captions</span>
              </div>
            </div>
            <div className="wst" id="w2">
              <span className="c fl2 bobc right-0.5 -top-2.5 bg-pink">Tap 1:52 to jump</span>
              <span
                className="c fl2 bobc -left-6 top-[44%] bg-butter"
                style={{ animationDelay: '-1s' }}
              >
                Speed 1x
              </span>
              <span
                className="c fl2 bobc -right-1 -bottom-1 bg-sage"
                style={{ animationDelay: '-2s' }}
              >
                Captions on
              </span>
              <div className="c bg-card p-3.5 flex flex-col gap-3">
                <div className="flex items-center gap-1.5">
                  <i className="d bg-pink" />
                  <i className="d bg-butter" />
                  <i className="d bg-sage" />
                  <span className="tag ml-auto text-xs bg-lilac">
                    Lily flower, by Mira
                  </span>
                </div>
                <div className="c vid h-[200px]">
                  <span className="pbtn">
                    <svg width="30" height="30" viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M8 5v14l11-7z" fill="#2A2528" />
                    </svg>
                  </span>
                  <span className="tag absolute left-2.5 top-2.5 text-xs bg-card">HD</span>
                  <span className="tag absolute right-2.5 top-2.5 text-xs bg-butter">
                    Plays inside Knots
                  </span>
                  <div className="cap" id="w2c">
                    Now: Centre
                  </div>
                </div>
                <div className="pw">
                  <div className="pl2">
                    <b id="w2b" style={{ width: '50%' }} />
                  </div>
                  <i className="mk" style={{ left: '25%' }} />
                  <i className="mk" style={{ left: '50%' }} />
                  <i className="mk" style={{ left: '75%' }} />
                  <i className="knob" id="w2k" style={{ left: '50%' }} />
                </div>
                <div className="flex justify-between text-[13px] font-bold">
                  <span id="w2t">3:45</span>
                  <span>7:30</span>
                </div>
                <div className="chs" id="w2ch">
                  <span className="tag chp">0:00 Intro</span>
                  <span className="tag chp">1:52 Magic ring</span>
                  <span className="tag chp on">3:45 Centre</span>
                  <span className="tag chp">5:37 Petals</span>
                </div>
              </div>
            </div>
          </div>

          <div className="s4">
            <div>
              <span className="tag bg-card">Step 03</span>
              <h2 className="dsp text-[clamp(44px,7vw,96px)] leading-none my-3.5">Follow</h2>
              <p className="t text-[21px] max-w-[440px]">
                Written steps light up as the video plays. Tick them off as you go.
              </p>
            </div>
            <div className="c bg-card p-4 flex flex-col gap-3">
              <div className="ln">
                <i className="ck" />
                R1: 6 sc in magic ring
              </div>
              <div className="ln">
                <i className="ck" />
                R2: inc in each stitch
              </div>
              <div className="ln">
                <i className="ck bg-card" />
                R3: [sc, inc] x6
              </div>
            </div>
          </div>

          <div className="s4">
            <div>
              <span className="tag bg-card">Step 04</span>
              <h2 className="dsp text-[clamp(44px,7vw,96px)] leading-none my-3.5">Ask</h2>
              <p className="t text-[21px] max-w-[440px]">
                Stuck on a stitch? The tutor answers using exactly where you are.
              </p>
            </div>
            <div className="flex flex-col gap-3">
              <div className="c bg-card px-3.5 py-2.5 self-end">What does inc mean?</div>
              <div className="c bg-sage px-3.5 py-2.5">
                Two stitches in one hole, to add width.
              </div>
            </div>
          </div>
        </div>

        <div className="mn">
          <span className="sg" id="ms">
            Step 01 / 04
          </span>
          <div className="mb">
            <b id="mbb" />
          </div>
        </div>
      </section>

      {/* Crochet Design Search (Live Firestore Results) */}
      <div className="wrap">
        <section id="srch">
          <span className="tag bg-lilac">Try it</span>
          <h2 className="dsp text-[clamp(36px,6vw,72px)] leading-none my-3.5">
            Type a design. Pick a project.
          </h2>
          <p className="max-w-[560px]">
            Every letter adds a stitch. Search our live crochet catalogue below.
          </p>

          <div className="mt-5">
            <input
              className="in"
              id="q"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search for a crochet design"
              placeholder="Try granny, coaster, flower, or tote..."
              autoComplete="off"
            />
            <div className="row" id="row">
              {stitchDots.map((col, idx) => (
                <i key={idx} className="sti" style={{ background: col }} />
              ))}
            </div>
          </div>

          {searchQuery.trim().length >= 2 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-4">
              {matchingProjects.length > 0 ? (
                matchingProjects.map((proj, idx) => (
                  <Link
                    key={proj.id}
                    href={`/projects/${proj.slug}`}
                    className="c vc block no-underline hover:shadow-[9px_9px_0_#2A2528] transition-shadow"
                  >
                    <div
                      className={`vt ${
                        ['bg-pink', 'bg-butter', 'bg-sage'][idx % 3]
                      }`}
                    >
                      <svg width="34" height="34" viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M8 5v14l11-7z" fill="#2A2528" />
                      </svg>
                    </div>
                    <div className="p-3.5">
                      <h3 className="text-[19px]">{proj.title}</h3>
                      <p className="text-sm text-ink/75">
                        {getCategoryLabel(proj.category)} · {getDifficultyLabel(proj.difficulty)}
                      </p>
                    </div>
                  </Link>
                ))
              ) : (
                <div className="c bg-card p-6 md:col-span-3 flex items-center justify-between gap-4 flex-wrap">
                  <p className="text-sm font-bold">
                    No exact match for &ldquo;{searchQuery}&rdquo; in preview — explore all {projects.length} projects or upload a photo in Make This!
                  </p>
                  <Link href="/make" className="bt bg-pink text-sm px-4 py-2 min-h-[40px]">
                    Open Make This →
                  </Link>
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      {/* Interactive 3D Rotating Application Preview */}
      <section className="pt-8 pb-5">
        <div className="wrap text-center">
          <span className="tag bg-sage">Spin through the app</span>
          <h2 className="dsp text-[clamp(34px,5vw,64px)] leading-[1.05] mt-3.5">
            Every card is a page you can open.
          </h2>
        </div>

        <div
          id="ringw"
          ref={ringWrapRef}
          tabIndex={0}
          role="group"
          aria-label="Carousel of app pages. Drag, swipe, or use the arrow keys."
          onPointerDown={handleRingDown}
          onPointerMove={handleRingMove}
          onPointerUp={handleRingUp}
          onPointerCancel={handleRingUp}
          onKeyDown={(e) => {
            const b = Math.round(ringAngle / 45) * 45;
            if (e.key === 'ArrowRight') spinRingTo(b - 45, 0.9);
            if (e.key === 'ArrowLeft') spinRingTo(b + 45, 0.9);
          }}
        >
          <div id="rg" ref={ringRef}>
            {RING_CARDS.map((card, i) => (
              <div
                key={card[0]}
                className="rc"
                style={{
                  background: `var(${card[2]})`,
                  transform: `rotateY(${i * 45}deg) translateZ(275px)`,
                }}
              >
                <h3 className="text-[22px]">{card[0]}</h3>
                <span className="ring-card-icon"><RingIcon index={i} size={32} /></span>
                <p className="text-sm mt-auto">{card[1]}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="text-center px-6">
          <div className="sg text-[28px]" id="rn">
            0{activeRing + 1} / 08
          </div>
          <div id="rt" className="font-bold">
            {RING_CARDS[activeRing][0]}
          </div>
          <p className="text-sm mt-1">Swipe or drag the cards to look around</p>
          <div className="dots" id="dots">
            {RING_CARDS.map((t, i) => (
              <button
                key={t[0]}
                type="button"
                aria-label={`Show ${t[0]}`}
                aria-pressed={activeRing === i}
                onClick={() =>
                  spinRingTo(-i * 45 + Math.round(ringAngle / 360) * 360, 1)
                }
                className={`ring-dot ${activeRing === i ? 'on' : ''}`}
                title={t[0]}
              >
                <RingIcon index={i} />
              </button>
            ))}
          </div>
        </div>

        <div className="wrap">
          <div
            className="c max-w-[640px] mx-auto mt-2.5 p-4.5 flex flex-col gap-2.5 bg-card"
            id="pvb"
            aria-live="polite"
          >
            <div className="flex gap-2 flex-wrap items-center">
              <h3 className="text-[22px] mr-auto">{activePreview[0]}</h3>
              {activePreview[1].map((chip, j) => (
                <span
                  key={chip}
                  className="tag text-xs"
                  style={{ background: `var(${['--pk', '--bt', '--lc'][j % 3]})` }}
                >
                  {chip}
                </span>
              ))}
            </div>
            {activePreview[2].map((line, j) => (
              <div key={line} className="flex items-center gap-2.5 font-bold text-[15px]">
                <i
                  className="w-5 h-5 border-3 border-ink rounded-[6px] shrink-0"
                  style={{ background: `var(${['--sg', '--pk', '--bt'][j % 3]})` }}
                />
                {line}
              </div>
            ))}
            <div className="pt-1">
              <Link
                href={RING_CARDS[activeRing][3]}
                className="bt bg-butter text-xs px-4 py-1.5 min-h-[38px]"
              >
                Open {RING_CARDS[activeRing][0]} →
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Final CTA & Branded Footer */}
      <div className="wrap">
        <section id="cta" className="c">
          <div className="w-[min(520px,90%)]">
            <Logo size="fluid" variant="cream" />
          </div>
          <h2 className="dsp text-[clamp(34px,5vw,60px)] leading-[1.05]">
            Tie your first knot today.
          </h2>
          <Link
            className="bt mag bg-butter text-[19px] px-9 py-4"
            href="/signup"
          >
            Create my account
          </Link>
        </section>

        <LandingFooter />
      </div>

      {/* Floating Reading Chip */}
      <div id="chip" className="c">
        <svg width="34" height="34" viewBox="0 0 36 36" aria-hidden="true">
          <circle cx="18" cy="18" r="15" fill="none" stroke="#2A2528" strokeWidth="7" />
          <circle
            id="cir"
            cx="18"
            cy="18"
            r="15"
            fill="none"
            stroke="#BDDBB6"
            strokeWidth="4"
            strokeDasharray="94.2"
            strokeDashoffset="94.2"
            transform="rotate(-90 18 18)"
          />
        </svg>
        <span>
          Read so far <b id="cp">0</b>%
        </span>
      </div>

      {/* Desktop Yarn Ball Cursor Trail */}
      <svg id="ct" aria-hidden="true">
        <path id="t1" stroke="#2A2528" strokeWidth="10" />
        <path id="t2" stroke="#F7C4D0" strokeWidth="5.5" />
      </svg>
      <div id="cb" aria-hidden="true">
        <i />
      </div>

      <style jsx global>{`
        .knots-landing .knots-nav {
          position: sticky;
          top: calc(env(safe-area-inset-top, 0px) + 18px);
          z-index: 50;
          max-width: 1152px;
          margin: 0 auto;
        }
        .knots-landing #pg {
          position: fixed;
          top: env(safe-area-inset-top, 0px);
          left: 0;
          right: 0;
          height: 11px;
          z-index: 70;
          transform: scaleX(0);
          transform-origin: left;
          background: repeating-linear-gradient(135deg, var(--pk) 0 4px, #d58aa0 4px 6px);
          border-bottom: 3px solid var(--ink);
        }
        .knots-landing #hero {
          position: relative;
          display: grid;
          grid-template-columns: 1.05fr 1fr;
          gap: 44px;
          align-items: center;
          padding: 70px 0 90px;
        }
        .knots-landing #hero h1 {
          font-size: clamp(46px, 7vw, 86px);
          line-height: 1;
        }
        .knots-landing .ov {
          display: inline-block;
          overflow: hidden;
          vertical-align: bottom;
          padding: 0 6px 8px 0;
        }
        .knots-landing .hl {
          background: var(--sg);
          border: 3px solid var(--ink);
          border-radius: 14px;
          padding: 0 12px;
          display: inline-block;
          box-shadow: 5px 5px 0 var(--ink);
          transform: rotate(-2deg);
        }
        .knots-landing .sub {
          font-size: 20px;
          max-width: 500px;
        }
        .knots-landing .btns {
          display: flex;
          gap: 16px;
          flex-wrap: wrap;
        }
        .knots-landing #hc {
          background: var(--card);
          padding: 16px;
          display: flex;
          flex-direction: column;
          gap: 12px;
          position: relative;
          background-image: radial-gradient(
            circle at var(--mx, 50%) var(--my, 0%),
            rgba(255, 255, 255, 0.9),
            transparent 60%
          );
        }
        .knots-landing .d {
          width: 12px;
          height: 12px;
          border: 3px solid var(--ink);
          border-radius: 50%;
          display: inline-block;
        }
        .knots-landing .vid {
          background: var(--lc);
          height: 150px;
          display: flex;
          align-items: center;
          justify-content: center;
          position: relative;
          box-shadow: 4px 4px 0 var(--ink);
        }
        .knots-landing .ln {
          display: flex;
          align-items: center;
          gap: 10px;
          font-weight: 700;
          font-size: 15px;
        }
        .knots-landing .ck {
          width: 20px;
          height: 20px;
          border: 3px solid var(--ink);
          border-radius: 6px;
          background: var(--sg);
          flex: none;
        }
        .knots-landing .fc {
          position: absolute;
          z-index: 3;
        }
        .knots-landing #sweep {
          position: relative;
          overflow: hidden;
        }
        .knots-landing #yarn {
          position: absolute;
          left: 0;
          top: 0;
          pointer-events: none;
          z-index: 1;
        }
        .knots-landing #yg path {
          fill: none;
          stroke-linecap: round;
          stroke-linejoin: round;
        }
        .knots-landing .y1 {
          stroke: var(--ink);
          stroke-width: 13;
        }
        .knots-landing .y2 {
          stroke: var(--sg);
          stroke-width: 8.4;
        }
        .knots-landing .y3 {
          stroke: #fffdf6;
          stroke-width: 1.3;
          stroke-dasharray: 3 5;
          opacity: 0.9;
        }
        .knots-landing .y4 {
          stroke: #6fa57a;
          stroke-width: 8.4;
          stroke-dasharray: 1.2 3.2;
          opacity: 0.75;
        }
        .knots-landing .rb {
          position: absolute;
          width: 78px;
          height: 78px;
          margin: -39px 0 0 -39px;
          border: 3px solid var(--ink);
          border-radius: 50%;
          box-shadow: 5px 5px 0 var(--ink);
          background: repeating-linear-gradient(
            45deg,
            var(--pk) 0 7px,
            var(--lc) 7px 14px,
            var(--bt) 14px 21px
          );
          z-index: 2;
          pointer-events: none;
        }
        .knots-landing .sweep-panel {
          position: relative;
          overflow: hidden;
          width: 100%;
          min-height: 92vh;
          display: flex;
          flex-direction: column;
          justify-content: center;
          padding: 80px 6vw;
          border-block: 3px solid var(--ink);
          margin-top: -3px;
        }
        .knots-landing .big {
          font-size: clamp(56px, 11vw, 160px);
          line-height: 0.95;
          margin: 14px 0 18px;
        }
        .knots-landing .sweep-panel p.t {
          font-size: 22px;
          max-width: 520px;
          position: relative;
          z-index: 3;
        }
        .knots-landing .swi {
          position: relative;
          z-index: 3;
          display: grid;
          grid-template-columns: 1.1fr 1fr;
          gap: 40px;
          align-items: center;
          max-width: 1200px;
          margin: 0 auto;
          width: 100%;
        }
        .knots-landing .demo {
          position: relative;
          padding: 16px;
          display: flex;
          flex-direction: column;
          gap: 12px;
          background: var(--card);
        }
        .knots-landing .pl2 {
          height: 14px;
          border: 3px solid var(--ink);
          border-radius: 99px;
          background: var(--card);
          overflow: hidden;
        }
        .knots-landing .pl2 b {
          display: block;
          height: 100%;
          background: var(--pk);
        }
        .knots-landing .chs {
          display: flex;
          gap: 8px;
          flex-wrap: wrap;
        }
        .knots-landing .chp {
          background: var(--card);
          font-size: 12px;
          transition: background 0.25s, color 0.25s;
        }
        .knots-landing .chp.on {
          background: var(--ink);
          color: var(--card);
        }
        .knots-landing #d2 .ln {
          padding: 8px 10px;
          border: 3px solid transparent;
          border-radius: 10px;
          transition: background 0.25s;
        }
        .knots-landing #d2 .ln .ck {
          background: var(--card);
        }
        .knots-landing #d2 .ln.dn .ck {
          background: var(--sg);
        }
        .knots-landing #d2 .ln.on {
          background: var(--bt);
          border-color: var(--ink);
        }
        .knots-landing .dtt {
          display: inline-block;
          width: 10px;
          height: 10px;
          border-radius: 50%;
          background: #2a2528;
          animation: knots-bn 1s ease-in-out infinite;
        }
        @keyframes knots-bn {
          50% {
            transform: translateY(-5px);
          }
        }
        .knots-landing .bb {
          border: 3px solid var(--ink);
          border-radius: 16px;
          padding: 10px 14px;
          box-shadow: 4px 4px 0 var(--ink);
          color: #2a2528;
          font-weight: 700;
          font-size: 15px;
          transition: opacity 0.3s;
        }
        .knots-landing #wr {
          font: 700 clamp(30px, 5vw, 60px) / 1.12 var(--font-display), sans-serif;
          letter-spacing: -0.03em;
          max-width: 1000px;
          margin: 110px auto;
        }
        html.js .knots-landing #wr span {
          color: rgba(42, 37, 40, 0.18);
        }
        .knots-landing #count {
          background: var(--lc);
          margin: 40px 0;
          padding: 60px 32px;
          position: relative;
          overflow: hidden;
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 30px;
          align-items: center;
        }
        .knots-landing .cn {
          font: 700 clamp(80px, 16vw, 200px) / 1 var(--font-display), sans-serif;
        }
        .knots-landing #method {
          position: relative;
          height: 100vh;
          overflow: hidden;
          background: var(--bt);
          border-block: 3px solid var(--ink);
        }
        .knots-landing .tr {
          display: flex;
          width: 400%;
          height: 100%;
        }
        .knots-landing .s4 {
          width: 25%;
          padding: 90px 6vw;
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 40px;
          align-items: center;
        }
        .knots-landing .mn {
          position: absolute;
          left: 6vw;
          bottom: 34px;
          right: 6vw;
          display: flex;
          align-items: center;
          gap: 16px;
          z-index: 4;
        }
        .knots-landing .mb {
          flex: 1;
          height: 14px;
          border: 3px solid var(--ink);
          border-radius: 99px;
          background: var(--card);
          overflow: hidden;
        }
        .knots-landing .mb b {
          display: block;
          height: 100%;
          background: var(--pk);
          transform: scaleX(0);
          transform-origin: left;
        }
        .knots-landing .wst {
          position: relative;
          padding: 10px 20px 26px 0;
        }
        .knots-landing .pbtn {
          width: 66px;
          height: 66px;
          border-radius: 50%;
          border: 3px solid var(--ink);
          background: var(--card);
          box-shadow: 4px 4px 0 var(--ink);
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .knots-landing .cap {
          position: absolute;
          left: 10px;
          right: 10px;
          bottom: 10px;
          background: var(--ink);
          color: var(--card);
          border-radius: 10px;
          padding: 6px 12px;
          font-size: 14px;
          font-weight: 700;
        }
        .knots-landing .pw {
          position: relative;
          padding: 6px 0;
        }
        .knots-landing .pw .mk {
          position: absolute;
          top: 0;
          width: 3px;
          height: 26px;
          background: var(--ink);
          border-radius: 2px;
        }
        .knots-landing .knob {
          position: absolute;
          top: 2px;
          width: 26px;
          height: 26px;
          margin-left: -13px;
          border: 3px solid var(--ink);
          border-radius: 50%;
          background: var(--bt);
          box-shadow: 2px 2px 0 var(--ink);
        }
        .knots-landing .fl2 {
          position: absolute;
          z-index: 3;
          padding: 6px 14px;
          font-weight: 700;
          font-size: 14px;
        }
        @keyframes knots-bob {
          50% {
            transform: translateY(-9px) rotate(2deg);
          }
        }
        .knots-landing .bobc {
          animation: knots-bob 3.2s ease-in-out infinite;
        }
        .knots-landing #srch {
          padding: 100px 0;
        }
        .knots-landing .row {
          display: flex;
          gap: 6px;
          min-height: 34px;
          flex-wrap: wrap;
          margin: 14px 0;
        }
        .knots-landing .sti {
          width: 26px;
          height: 26px;
          border: 3px solid var(--ink);
          border-radius: 50%;
          display: block;
        }
        .knots-landing .vc {
          background: var(--card);
          overflow: hidden;
        }
        .knots-landing .vt {
          height: 120px;
          border-bottom: 3px solid var(--ink);
          display: flex;
          align-items: center;
          justify-content: center;
          position: relative;
        }
        .knots-landing #ringw {
          touch-action: pan-y;
          user-select: none;
          -webkit-user-select: none;
          perspective: 1500px;
          height: 420px;
          display: flex;
          align-items: center;
          justify-content: center;
          overflow: hidden;
        }
        .knots-landing #rg {
          position: relative;
          width: 200px;
          height: 260px;
          transform-style: preserve-3d;
        }
        .knots-landing .rc {
          position: absolute;
          inset: 0;
          border: 3px solid var(--ink);
          border-radius: 18px;
          box-shadow: 6px 6px 0 var(--ink);
          padding: 16px;
          display: flex;
          flex-direction: column;
          gap: 10px;
          color: #2a2528;
          backface-visibility: hidden;
          background-image: radial-gradient(
            circle at var(--mx, 50%) var(--my, 0%),
            rgba(255, 255, 255, 0.75),
            transparent 60%
          );
        }
        .knots-landing .ring-card-icon,
        .knots-landing .ring-dot {
          display: grid;
          place-items: center;
          border: 2px solid var(--ink);
          border-radius: 10px;
          background: var(--card);
        }
        .knots-landing .ring-card-icon {
          width: 52px;
          height: 52px;
        }
        .knots-landing .dots {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
          justify-content: center;
          margin: 14px auto;
          max-width: 440px;
        }
        .knots-landing .ring-dot {
          width: 44px;
          height: 44px;
          cursor: pointer;
        }
        .knots-landing .ring-dot:hover,
        .knots-landing .ring-dot.on {
          background: var(--bt);
        }
        .knots-landing .ring-dot.on {
          box-shadow: 3px 3px 0 var(--ink);
        }
        .knots-landing .ring-dot:focus-visible {
          outline: 2px solid var(--ink);
          outline-offset: 3px;
        }
        .knots-landing #cta {
          margin: 80px auto;
          text-align: center;
          background: var(--pk);
          padding: 60px 24px;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 20px;
        }
        .knots-landing #chip {
          position: fixed;
          left: 16px;
          bottom: calc(env(safe-area-inset-bottom, 0px) + 16px);
          z-index: 60;
          background: var(--card);
          padding: 8px 16px 8px 10px;
          display: flex;
          align-items: center;
          gap: 10px;
          transform: translateY(160%);
          transition: transform 0.6s cubic-bezier(0.3, 1.5, 0.5, 1);
          font-weight: 700;
          font-size: 14px;
        }
        .knots-landing #chip.on {
          transform: none;
        }
        html.cur,
        html.cur * {
          cursor: none !important;
        }
        .knots-landing #ct {
          position: fixed;
          inset: 0;
          width: 100%;
          height: 100%;
          pointer-events: none;
          z-index: 90;
        }
        .knots-landing #ct path {
          fill: none;
          stroke-linecap: round;
          stroke-linejoin: round;
        }
        .knots-landing #cb {
          position: fixed;
          left: 0;
          top: 0;
          z-index: 91;
          pointer-events: none;
          margin: -14px 0 0 -14px;
        }
        .knots-landing #cb i {
          display: block;
          width: 28px;
          height: 28px;
          border: 3px solid var(--ink);
          border-radius: 50%;
          background: repeating-linear-gradient(
            45deg,
            var(--pk) 0 5px,
            var(--lc) 5px 10px
          );
          transition: transform 0.25s cubic-bezier(0.3, 1.6, 0.5, 1);
        }
        .knots-landing #cb.big i {
          transform: scale(1.9);
        }
        .knots-landing .knots-auth-actions .bt {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-height: 44px;
          white-space: nowrap;
        }
        @media (max-width: 1023px) {
          .knots-landing .knots-nav .lk > a[href^="#"] {
            display: none;
          }
          .knots-landing .knots-nav {
            margin: 0 8px;
            padding: 6px 8px;
            gap: 6px;
          }
          .knots-landing .knots-nav .logo {
            flex: 0 1 min(27vw, 110px);
            min-width: 58px;
          }
          .knots-landing .knots-nav .logo svg {
            width: 100% !important;
            height: auto !important;
          }
          .knots-landing .knots-auth-actions {
            gap: 6px;
          }
          .knots-landing .knots-auth-actions .bt {
            padding: 0 8px;
            font-size: 12px;
            box-shadow: 2px 2px 0 var(--ink);
          }
        }
        @media (max-width: 360px) {
          .knots-landing .knots-nav {
            margin-inline: 4px;
            padding-inline: 6px;
            gap: 5px;
          }
          .knots-landing .knots-nav .logo {
            flex-basis: min(23vw, 80px);
          }
          .knots-landing .knots-auth-actions .bt {
            padding-inline: 6px;
          }
        }
        @media (max-width: 860px) {
          .knots-landing #hero,
          .knots-landing #count,
          .knots-landing .s4,
          .knots-landing .swi {
            grid-template-columns: 1fr;
          }
          .knots-landing #method {
            height: auto;
            overflow: visible;
          }
          .knots-landing .tr {
            display: block;
            width: auto;
          }
          .knots-landing .s4 {
            width: auto;
            padding: 60px 6vw;
          }
          .knots-landing .mn,
          .knots-landing .fc {
            display: none;
          }
          .knots-landing .sweep-panel {
            min-height: 70vh;
          }
        }
      `}</style>
    </div>
  );
}
