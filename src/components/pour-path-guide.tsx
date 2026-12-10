"use client";
import { useEffect, useRef, useState } from "react";
import type { PourPathPlaybackProps } from "@/domain";
import { brewSheetCopy } from "./brew-sheet-copy";
import { methodGuide, pouredRuns, pourRuns, sampleMethod, sampleTrace, type PathPoint } from "./pour-path-geometry";
import "./pour-path-guide.css";

export type PourPathGuideProps = PourPathPlaybackProps & {
  /** While paused the dot holds exactly at elapsedSeconds instead of gliding between timer ticks. */
  paused?: boolean;
  /** Draw the filter edge. Off when the guide sits on the real dripper in the camera view. */
  rim?: boolean;
};

/** The timer ticks every 250 ms; glide at most this far past the last tick so a missed tick never runs ahead. */
const MAX_GLIDE_SECONDS = 0.3;
const TRAIL_DOTS = 10;
const TRAIL_STEP_SECONDS = 0.1;

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const query = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (!query) return;
    const update = () => setReduced(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return reduced;
}

/**
 * 原型 v46 live.js .spi 的樣子：白色細線。整段路線是淡虛線，倒過的部分是實線，
 * 水柱落點是一個會呼吸的圈加一顆小白點，後面拖著逐漸變小的點；還沒倒時起點在呼吸。
 * px 是一個 CSS 像素在畫布上的大小（devicePixelRatio）。
 */
function draw(canvas: HTMLCanvasElement, { method, pourPath }: PourPathPlaybackProps, t: number, reduced: boolean, px: number, rim: boolean) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const size = canvas.width, c = size / 2, r = size * 0.44, full = Math.PI * 2;
  const now = performance.now() / 1000;
  const at = (p: PathPoint) => [c + p.x * r, c + p.y * r] as const;
  const white = (alpha: number) => `rgba(255,255,255,${alpha})`;
  const circle = (p: PathPoint, radius: number) => { const [x, y] = at(p); ctx.beginPath(); ctx.arc(x, y, radius, 0, full); };
  const line = (points: readonly PathPoint[]) => { ctx.beginPath(); points.forEach((p, i) => { const [x, y] = at(p); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }); ctx.stroke(); };
  /** r 9→15→9 CSS px with opacity .9→.3, like @keyframes spr. */
  const breathe = (p: PathPoint, period: number, width: number) => {
    const u = reduced ? 0 : (1 - Math.cos(((now % period) / period) * full)) / 2;
    ctx.strokeStyle = white(0.9 - 0.6 * u); ctx.lineWidth = width * px; circle(p, (9 + 6 * u) * px); ctx.stroke();
  };
  ctx.clearRect(0, 0, size, size);
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  if (rim) { ctx.strokeStyle = white(0.28); ctx.lineWidth = px; ctx.beginPath(); ctx.arc(c, c, r, 0, full); ctx.stroke(); }

  const traced = pourPath && pourPath.points.length > 0 ? pourPath.points : undefined;
  if (!traced && method === "drain") {
    const u = reduced ? 0.5 : (t % 5) / 5, level = r * (0.8 - 0.7 * u);
    ctx.strokeStyle = white(0.6); ctx.lineWidth = 1.2 * px; ctx.beginPath(); ctx.arc(c, c, level, 0, full); ctx.stroke();
    return;
  }

  if (traced) {
    ctx.setLineDash([2.5 * px, 4 * px]); ctx.strokeStyle = white(0.5); ctx.lineWidth = px;
    pourRuns(traced).forEach(line);
    ctx.setLineDash([]);
    ctx.strokeStyle = white(0.95); ctx.lineWidth = 1.8 * px;
    pouredRuns(traced, t).forEach(line);
    const head = sampleTrace(traced, t);
    if (!head) { if (t < traced[0].t || t === 0) breathe(traced[0], 1.2, 1.2); return; }
    if (!reduced) {
      for (let q = 0; q < TRAIL_DOTS; q += 1) {
        const p = sampleTrace(traced, t - (q + 1) * TRAIL_STEP_SECONDS);
        if (!p) continue;
        const k = 1 - q / TRAIL_DOTS;
        ctx.fillStyle = white(0.6 * k); circle(p, 2.6 * k * px); ctx.fill();
      }
    }
    breathe(head, 1.6, 1.1);
    ctx.fillStyle = white(1); circle(head, 3 * px); ctx.fill();
    return;
  }

  // 沒有路線可以描的手法（中心定點、硬幣小圈、戳洞）：在該倒的位置放同樣的落點記號。
  if (!method) return;
  const guide = methodGuide(method);
  if (guide.length) { ctx.setLineDash([2.5 * px, 4 * px]); ctx.strokeStyle = white(0.5); ctx.lineWidth = px; line(guide); ctx.setLineDash([]); }
  const head = sampleMethod(method, reduced ? 0 : t);
  if (!head) return;
  breathe(head, method === "excavate" ? 0.7 : 1.6, 1.1);
  ctx.fillStyle = white(1); circle(head, 3 * px); ctx.fill();
}

/** Top view of the filter with the route to pour along. Draws a real traced pourPath when present, otherwise the illustrative route for pourMethod. */
export function PourPathGuide({ method, pourPath, elapsedSeconds, paused = false, rim = true }: PourPathGuideProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reduced = usePrefersReducedMotion();
  const tick = useRef({ seconds: elapsedSeconds, at: 0 });

  useEffect(() => { tick.current = { seconds: elapsedSeconds, at: performance.now() }; }, [elapsedSeconds]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const box = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const pixels = Math.max(1, Math.round((box.width || 220) * dpr));
    if (canvas.width !== pixels) { canvas.width = pixels; canvas.height = pixels; }
    const playback = { method, pourPath, elapsedSeconds };
    const now = () => {
      const { seconds, at } = tick.current;
      return paused || reduced ? seconds : seconds + Math.min(MAX_GLIDE_SECONDS, Math.max(0, (performance.now() - at) / 1000));
    };
    if (reduced) { draw(canvas, playback, now(), true, dpr, rim); return; }
    let frame = 0;
    const loop = () => { draw(canvas, playback, now(), false, dpr, rim); frame = requestAnimationFrame(loop); };
    loop();
    return () => cancelAnimationFrame(frame);
  }, [method, pourPath, elapsedSeconds, paused, reduced, rim]);

  if (!method && !pourPath?.points.length) return null;
  const name = method ? brewSheetCopy.pourMethods[method] : undefined;
  return (
    <div className="pour-path-guide" role="img" aria-label={`${brewSheetCopy.pourPathLabel}${name ? `：${name}` : ""}`}>
      <canvas ref={canvasRef} width={440} height={440} aria-hidden="true" />
    </div>
  );
}
