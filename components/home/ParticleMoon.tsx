"use client";
import { useEffect, useRef } from "react";

export const STIR_EVENT = "erz:stir";
/** Stir the field (typing in the search). x/y are viewport coordinates of the source. */
export function stirField(x?: number, y?: number) {
  window.dispatchEvent(new CustomEvent(STIR_EVENT, { detail: { x, y } }));
}

const LIT = "rgba(35,66,166,.78)"; // lapis
const LIMB = "rgba(23,22,43,.42)"; // ink
const FREE = "rgba(23,22,43,.17)";

/**
 * Flow-field particles on paper. Part of them gathers into today's moon phase inside the element
 * marked [data-moon-slot] of the same hero, then drifts apart again. Purely decorative.
 */
export default function ParticleMoon({ lit, waxing }: { lit: number; waxing: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = ref.current;
    const hero = cv?.parentElement;
    const ctx = cv?.getContext("2d");
    if (!cv || !hero || !ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const K = Math.min(0.97, Math.max(0.03, lit));
    const side = waxing ? 1 : -1;

    let W = 0, H = 0, N = 0, NM = 0, NR = 0;
    let px = new Float32Array(0), py = px, vx = px, vy = px, tx = px, ty = px;
    let cx = 0, cy = 0, R = 80;
    let mx = -9999, my = -9999, mOn = 0;
    let stir = 0;
    let wave: { x: number; y: number; t: number } | null = null;
    let t0 = 0, last = 0, raf = 0, visible = true, running = false, dead = false;

    function sampleLit(i: number) {
      const lim = 1 - 2 * K;
      let x = 0, y = 0;
      do {
        x = Math.random() * 2 - 1;
        y = Math.random() * 2 - 1;
      } while (x * x + y * y > 1 || x < lim * Math.sqrt(1 - y * y));
      tx[i] = x * side;
      ty[i] = y;
    }
    function build() {
      const r = hero!.getBoundingClientRect();
      W = Math.round(r.width);
      H = Math.round(r.height);
      if (!W || !H) return;
      const dpr = Math.min(window.devicePixelRatio || 1, W < 760 ? 1.5 : 1.5);
      cv!.width = Math.round(W * dpr);
      cv!.height = Math.round(H * dpr);
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx!.lineCap = "round";
      const slot = hero!.querySelector<HTMLElement>("[data-moon-slot]");
      if (slot) {
        const s = slot.getBoundingClientRect();
        cx = s.left - r.left + s.width / 2;
        cy = s.top - r.top + s.height / 2;
        R = (Math.min(s.width, s.height) / 2) * 0.86;
      }
      const n = Math.max(1500, Math.min(3400, Math.round((W * H) / 300)));
      if (n !== N) {
        N = n;
        NM = Math.round(N * 0.52);
        NR = Math.round(N * 0.1);
        px = new Float32Array(N); py = new Float32Array(N); vx = new Float32Array(N); vy = new Float32Array(N); tx = new Float32Array(N); ty = new Float32Array(N);
        for (let i = 0; i < N; i++) {
          if (i < NM) sampleLit(i);
          else if (i < NM + NR) {
            // the unlit limb
            const a = Math.PI / 2 + Math.random() * Math.PI;
            tx[i] = Math.cos(a) * side;
            ty[i] = Math.sin(a);
          }
          if (i < NM + NR) {
            // start as a loose cloud around the slot, not all over the page
            const a = Math.random() * 6.283, d = R * (0.7 + Math.random() * 0.8);
            px[i] = cx + Math.cos(a) * d;
            py[i] = cy + Math.sin(a) * d;
          } else {
            px[i] = Math.random() * W;
            py[i] = Math.random() * H;
          }
        }
      }
    }
    const field = (x: number, y: number, t: number) =>
      Math.sin(x * 0.0031 + t * 0.21) * 1.9 + Math.cos(y * 0.0043 - t * 0.17) * 1.9 + Math.sin((x + y) * 0.0017 + t * 0.11) * 1.4;
    /** 0.3 — the moon is a loose cloud, 1 — gathered. */
    function cohesion(t: number) {
      const p = (t + 5) % 30, lo = 0.3;
      let s: number;
      if (p < 8) { s = p / 8; return lo + (1 - lo) * s * s * (3 - 2 * s); }
      if (p < 20) return 1;
      if (p < 26) { s = (p - 20) / 6; return 1 - (1 - lo) * s * s * (3 - 2 * s); }
      return lo;
    }
    function step(t: number, dt: number) {
      const c = cohesion(t) * (1 - Math.min(0.8, stir * 0.6)), f = dt * 60;
      const flow = 0.1 * (1 + stir * 2.2), damp = Math.pow(0.9, f), NB = NM + NR;
      let wr = -1, wx = 0, wy = 0, wa = 0;
      if (wave) {
        const age = t - wave.t;
        if (age > 1.6) wave = null;
        else { wr = age * 520; wx = wave.x; wy = wave.y; wa = (1 - age / 1.6) * 1.4; }
      }
      for (let i = 0; i < N; i++) {
        let x = px[i], y = py[i];
        const a = field(x, y, t + (i % 7) * 0.05);
        let ax: number, ay: number;
        if (i < NB) {
          const k = 1 - 0.88 * c;
          ax = Math.cos(a) * flow * k + (cx + tx[i] * R - x) * 0.012 * c;
          ay = Math.sin(a) * flow * k + (cy + ty[i] * R - y) * 0.012 * c;
        } else {
          ax = Math.cos(a) * flow * 0.8;
          ay = Math.sin(a) * flow * 0.8;
        }
        if (mOn > 0.01) {
          const dx = x - mx, dy = y - my, d2 = dx * dx + dy * dy;
          if (d2 < 19600) {
            const d = Math.sqrt(d2) + 0.01, w = (1 - d / 140) * mOn * 0.9;
            ax += ((dx / d) * 0.5 - dy / d) * w;
            ay += ((dy / d) * 0.5 + dx / d) * w;
          }
        }
        if (wr >= 0) {
          const ex = x - wx, ey = y - wy, e = Math.sqrt(ex * ex + ey * ey) + 0.01, band = Math.abs(e - wr);
          if (band < 60) { const q = (1 - band / 60) * wa; ax += (ex / e) * q; ay += (ey / e) * q; }
        }
        vx[i] = vx[i] * damp + ax * f;
        vy[i] = vy[i] * damp + ay * f;
        x += vx[i] * f;
        y += vy[i] * f;
        if (i >= NB) {
          if (x < -8) x = W + 8; else if (x > W + 8) x = -8;
          if (y < -8) y = H + 8; else if (y > H + 8) y = -8;
        }
        px[i] = x;
        py[i] = y;
      }
      stir *= Math.pow(0.965, f);
      mOn *= Math.pow(0.985, f);
    }
    function strokeRange(a: number, b: number, style: string, lw: number) {
      ctx!.beginPath();
      for (let i = a; i < b; i++) {
        const x = px[i], y = py[i];
        let dx = vx[i] * 4, dy = vy[i] * 4;
        const l2 = dx * dx + dy * dy;
        if (l2 < 0.5) { dx = 0.7; dy = 0; }
        else if (l2 > 49) { const k = 7 / Math.sqrt(l2); dx *= k; dy *= k; }
        ctx!.moveTo(x - dx, y - dy);
        ctx!.lineTo(x, y);
      }
      ctx!.strokeStyle = style;
      ctx!.lineWidth = lw;
      ctx!.stroke();
    }
    function draw() {
      ctx!.clearRect(0, 0, W, H);
      strokeRange(NM + NR, N, FREE, 1.1);
      strokeRange(NM, NM + NR, LIMB, 1.1);
      strokeRange(0, NM, LIT, 1.25);
    }
    function frame(now: number) {
      raf = 0;
      if (!running) return;
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
      last = now;
      step((now - t0) / 1000, dt);
      draw();
      raf = requestAnimationFrame(frame);
    }
    function still() {
      for (let i = 0; i < N; i++) {
        if (i < NM + NR) { px[i] = cx + tx[i] * R; py[i] = cy + ty[i] * R; vx[i] = 0; vy[i] = 0; }
        else { const a = field(px[i], py[i], 0); vx[i] = Math.cos(a) * 0.9; vy[i] = Math.sin(a) * 0.9; }
      }
      draw();
    }
    function sync() {
      if (dead) return;
      const want = visible && !document.hidden && !reduce.matches && N > 0;
      if (want && !running) {
        running = true;
        last = performance.now();
        if (!t0) t0 = last;
        raf = requestAnimationFrame(frame);
      } else if (!want && running) {
        running = false;
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
      }
      if (reduce.matches) still();
    }

    build();
    const io = new IntersectionObserver((e) => { visible = e[0].isIntersecting; sync(); }, { threshold: 0 });
    io.observe(hero);
    let rz: ReturnType<typeof setTimeout> | undefined;
    const onResize = () => {
      clearTimeout(rz);
      rz = setTimeout(() => { if (dead) return; build(); if (reduce.matches) still(); else sync(); }, 150);
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(hero);
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const r = hero.getBoundingClientRect();
      mx = e.clientX - r.left;
      my = e.clientY - r.top;
      mOn = 1;
    };
    const onStir = (e: Event) => {
      stir = Math.min(1.4, stir + 0.32);
      const d = (e as CustomEvent<{ x?: number; y?: number }>).detail;
      if (d && d.x != null && d.y != null && t0) {
        const r = hero.getBoundingClientRect();
        wave = { x: d.x - r.left, y: d.y - r.top, t: (performance.now() - t0) / 1000 };
      }
    };
    document.addEventListener("visibilitychange", sync);
    reduce.addEventListener("change", sync);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener(STIR_EVENT, onStir);
    sync();
    return () => {
      dead = true;
      running = false;
      if (raf) cancelAnimationFrame(raf);
      clearTimeout(rz);
      io.disconnect();
      ro.disconnect();
      document.removeEventListener("visibilitychange", sync);
      reduce.removeEventListener("change", sync);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener(STIR_EVENT, onStir);
    };
  }, [lit, waxing]);

  return <canvas ref={ref} aria-hidden className="pointer-events-none absolute inset-0 z-0 h-full w-full" />;
}
