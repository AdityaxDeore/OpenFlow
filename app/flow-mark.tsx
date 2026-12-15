export default function FlowMark({ className }: { className?: string }) {
  return (
    <svg className={className} width="34" height="34" viewBox="-34 -34 68 68"
      fill="none" strokeWidth="6" strokeLinecap="round" aria-hidden="true">
      <circle r="28.5" stroke="#818CF8" strokeDasharray="139.3 39.8" />
      <circle r="18" stroke="#5EEAD4" strokeDasharray="88 25.1" transform="rotate(120)" />
      <circle r="8" stroke="#BEF264" strokeDasharray="39.1 11.2" transform="rotate(240)" />
    </svg>
  );
}
