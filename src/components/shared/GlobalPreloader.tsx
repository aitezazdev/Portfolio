'use client';

// Made by Aitezaz Sikandar - https://aitezazdev.vercel.app

import React, { useEffect, useRef } from 'react';
import { gsap } from '@/lib/gsap';

const MIN_DISPLAY_MS = 1500;
const HARD_CAP_MS = 4800;
const QUICK_MIN_MS = 450;
const QUICK_CAP_MS = 1400;

const STAGES = [
  { key: 'fonts', weight: 20, label: 'Fonts' },
  { key: 'page', weight: 40, label: 'Page' },
  { key: 'images', weight: 10, label: 'Images' },
  { key: 'portrait', weight: 30, label: 'Portrait' },
] as const;

interface Props {
  onReveal?: () => void;
  onComplete?: () => void;
  quick?: boolean;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

export default function GlobalPreloader({ onReveal, onComplete, quick = false }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const paperRef = useRef<HTMLDivElement>(null);
  const smoothRef = useRef<HTMLDivElement>(null);
  const dotsRef = useRef<HTMLDivElement>(null);
  const dotsInnerRef = useRef<HTMLElement>(null);
  const nameRef = useRef<HTMLDivElement>(null);
  const countRef = useRef<HTMLSpanElement>(null);
  const captionRef = useRef<HTMLSpanElement>(null);
  const counterWrapRef = useRef<HTMLDivElement>(null);

  const onRevealRef = useRef(onReveal);
  onRevealRef.current = onReveal;
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    const root = rootRef.current;
    const paper = paperRef.current;
    const smooth = smoothRef.current;
    const dots = dotsRef.current;
    const dotsInner = dotsInnerRef.current;
    const nameBlock = nameRef.current;
    const count = countRef.current;
    const caption = captionRef.current;
    const counterWrap = counterWrapRef.current;
    if (!root || !paper || !smooth || !dots || !dotsInner || !nameBlock || !count || !caption || !counterWrap) {
      onRevealRef.current?.();
      onCompleteRef.current?.();
      return;
    }

    requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.remove('pl')));

    const lines = Array.from(root.querySelectorAll<HTMLElement>('.ld-line'));
    const minMs = quick ? QUICK_MIN_MS : MIN_DISPLAY_MS;
    const capMs = quick ? QUICK_CAP_MS : HARD_CAP_MS;
    const startedAt = performance.now();

    const done: Record<string, boolean> = { fonts: false, page: false, images: false, portrait: false };
    let alive = true;

    document.fonts?.ready.then(() => {
      done.fonts = true;
    });
    if (document.readyState === 'complete') done.page = true;
    const onLoad = () => {
      done.page = true;
    };
    window.addEventListener('load', onLoad);

    const imgs = Array.from(document.images).filter((i) => i.loading !== 'lazy');
    if (!imgs.length) done.images = true;
    else {
      Promise.all(imgs.map((i) => (i.complete ? Promise.resolve() : i.decode().catch(() => undefined)))).then(() => {
        done.images = true;
      });
    }

    fetch('/portrait/map')
      .then((r) => (r.ok ? r.text() : ''))
      .catch(() => '')
      .then(() => {
        done.portrait = true;
      });

    const small = window.innerWidth < 640;
    const lockScale = small ? 0.52 : 0.3;
    const padTop = small ? 32 : 44;

    const place = () => {
      gsap.set(nameBlock, { clearProps: 'transform' });
      const top = nameBlock.getBoundingClientRect().top;
      gsap.set(nameBlock, {
        visibility: 'visible',
        transformOrigin: '50% 0%',
        scale: lockScale,
        y: padTop - top,
      });
    };
    place();

    let lastPitch = -1;
    const paintSun = (p: number) => {
      const k = p / 100;
      const blend = clamp01((p - 86) / 14);
      smooth.style.opacity = blend.toFixed(3);
      dots.style.opacity = (1 - blend).toFixed(3);
      const pitch = Math.round((18 - 14.5 * Math.pow(k, 1.3)) * 2) / 2;
      if (pitch !== lastPitch) {
        lastPitch = pitch;
        dotsInner.style.backgroundSize = `${pitch}px ${pitch}px`;
      }
    };
    paintSun(0);

    const intro = gsap.timeline();
    intro
      .fromTo(lines, { yPercent: 108 }, { yPercent: 0, duration: quick ? 0.6 : 1.1, ease: 'expo.out', stagger: quick ? 0.05 : 0.1 }, quick ? 0 : 0.1)
      .fromTo(counterWrap, { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: quick ? 0.4 : 0.9, ease: 'power3.out' }, quick ? 0 : 0.2)
      .fromTo(dots, { scale: 0.96 }, { scale: 1, duration: quick ? 0.5 : 1.4, ease: 'power2.out' }, 0);

    let shown = 0;
    let progRaf = 0;
    let exited = false;
    let exitTl: gsap.core.Timeline | null = null;
    let lastTextAt = 0;
    let lastText = '';
    let lastCaption = '';

    const reveal = () => {
      try {
        localStorage.setItem('preloader-seen-at', String(Date.now()));
      } catch {}
      onRevealRef.current?.();
    };

    const exit = () => {
      if (exited) return;
      exited = true;
      const t = quick ? 0.6 : 1;
      const curScale = Number(gsap.getProperty(nameBlock, 'scale'));
      const curY = Number(gsap.getProperty(nameBlock, 'y'));
      gsap.set(nameBlock, { scale: 1, y: 0 });
      const heroLine = document.querySelector<HTMLElement>('[data-hero-line]');
      const dy = heroLine ? heroLine.getBoundingClientRect().top - lines[0].getBoundingClientRect().top : 0;
      gsap.set(nameBlock, { scale: curScale, y: curY });
      const tl = gsap.timeline({ onComplete: () => onCompleteRef.current?.() });
      exitTl = tl;
      tl.to(counterWrap, { yPercent: 110, opacity: 0, duration: 0.6 * t, ease: 'expo.in' }, 0.25 * t)
        .to(nameBlock, { scale: 1, y: dy, duration: 1.1 * t, ease: 'expo.inOut' }, 0.3 * t)
        .add(reveal, 1.25 * t)
        .to(lines, { opacity: 0, duration: 0.25 * t, ease: 'power1.out' }, 1.2 * t)
        .to(paper, { opacity: 0, duration: 0.7 * t, ease: 'power2.inOut' }, 1.25 * t)
        .to(root, { pointerEvents: 'none', duration: 0 }, 1.25 * t);
    };

    const tick = (now: number) => {
      if (!alive) return;
      const elapsed = now - startedAt;
      let real = 0;
      for (const s of STAGES) if (done[s.key]) real += s.weight;
      const floor = easeInOut(clamp01(elapsed / minMs)) * 100;
      let target = Math.min(real, floor);
      if (elapsed >= capMs) target = 100;
      const rate = real === 100 ? 0.16 : 0.09;
      shown += (target - shown) * rate;
      if (shown >= 99.5) shown = 100;
      paintSun(shown);
      if (now - lastTextAt > 55 || shown === 100) {
        lastTextAt = now;
        const txt = String(Math.round(shown));
        if (txt !== lastText) {
          lastText = txt;
          count.textContent = txt;
        }
        const next = STAGES.find((s) => !done[s.key]);
        const cap = shown === 100 ? 'Ready' : next ? `Loading ${next.label.toLowerCase()}` : 'Almost ready';
        if (cap !== lastCaption) {
          lastCaption = cap;
          caption.textContent = cap;
        }
      }
      if (shown === 100) {
        exit();
        return;
      }
      progRaf = requestAnimationFrame(tick);
    };
    progRaf = requestAnimationFrame(tick);

    return () => {
      alive = false;
      cancelAnimationFrame(progRaf);
      window.removeEventListener('load', onLoad);
      intro.kill();
      exitTl?.kill();
      gsap.killTweensOf([paper, root, nameBlock, counterWrap, dots, ...lines]);
    };
  }, [quick]);

  return (
    <div
      ref={rootRef}
      role="status"
      aria-live="polite"
      aria-label="Loading"
      className="fixed inset-0 z-[99999] cursor-wait select-none pointer-events-auto overflow-hidden"
    >
      <div ref={paperRef} className="hero-aurora absolute inset-0 bg-cream text-ink">
        <div className="absolute inset-0">
          <div ref={smoothRef} className="absolute inset-0" style={{ opacity: 0 }}>
            <div className="ha-blob ha-sun" />
          </div>
          <div ref={dotsRef} className="ld-dots">
            <i ref={dotsInnerRef} />
          </div>
        </div>
        <div className="ha-grid" />
        <div className="ha-grain film-grain-static" />

        <div
          aria-hidden="true"
          className="absolute inset-0 flex items-center px-6 sm:px-8 md:px-12 lg:px-16 pt-28 pb-8 md:pt-20 md:pb-0"
        >
          <div ref={nameRef} className="max-w-7xl mx-auto w-full text-center leading-none" style={{ visibility: 'hidden' }}>
            <div className="overflow-hidden pb-[0.04em]">
              <div className="ld-line block font-display font-semibold text-hero tracking-[-0.055em]">Aitezaz</div>
            </div>
            <div className="overflow-hidden pb-[0.12em] md:ml-[14vw]">
              <div className="ld-line serif-accent block text-hero-sm leading-[0.85]">Sikandar</div>
            </div>
          </div>
        </div>

        <div ref={counterWrapRef} className="absolute left-5 bottom-3 sm:left-12 sm:bottom-4 lg:left-16 opacity-0">
          <span
            ref={captionRef}
            className="block mb-2 sm:mb-3 font-mono text-[10px] sm:text-xs tracking-[0.18em] uppercase text-ink/60"
          >
            Loading fonts
          </span>
          <span
            ref={countRef}
            className="block font-display font-semibold tabular-nums leading-[0.78] tracking-[-0.06em] text-ink text-[clamp(7.5rem,30vw,19rem)]"
          >
            0
          </span>
        </div>
      </div>
    </div>
  );
}
