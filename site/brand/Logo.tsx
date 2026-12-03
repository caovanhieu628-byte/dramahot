// 站点的字标和圆环标记：页面用 Wordmark 画站名（size 是高度，单位像素），RingMark 是小标记，转起来就是加载动画。
// 这里用站名排字；有自己的 Logo 时，把 Wordmark 换成你的 SVG（保持同样的参数）。
import { SITE } from "../site.ts";

/**
 * DramaHOT 的字标：前面一枚竖屏短剧的小图标（9:16 的屏幕 + 播放三角），后面是站名。
 * 想换成自己的 Logo，把这段 SVG 整体换掉、参数保持不变即可。
 */
export function Wordmark({ size = 24, className = "", title = SITE.name }: { size?: number; className?: string; title?: string }) {
  const h = Math.round(size * 0.92);
  return (
    <span className={`inline-flex items-center font-black leading-none tracking-[-0.03em] ${className}`} style={{ fontSize: h }} aria-label={title} role="img">
      <svg aria-hidden="true" viewBox="0 0 18 26" width={Math.round(h * 0.7)} height={Math.round(h * 0.96)} className="mr-[0.34em] shrink-0">
        <rect x="1" y="1" width="16" height="24" rx="4.5" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M7.2 9.2v7.6l6.1-3.8z" className="fill-accent" />
      </svg>
      <span aria-hidden="true">{SITE.name}</span>
    </span>
  );
}

/** A ring with a dot; spinning, it is the loader. */
export function RingMark({ className = "", spinning = false }: { className?: string; spinning?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <g style={spinning ? { transformOrigin: "12px 12px", animation: "spin-slow 1.1s linear infinite" } : undefined}>
        <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeDasharray="42 15" />
      </g>
      <circle cx="12" cy="12" r="2.6" fill="currentColor" />
    </svg>
  );
}