import type { SVGProps } from "react";

export default function ArrowIcon({ className = "inline-block h-4 w-4 shrink-0 align-middle", ...props }: SVGProps<SVGSVGElement>) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className} {...props}><path d="M4 12h15m-6-6 6 6-6 6" /></svg>;
}
