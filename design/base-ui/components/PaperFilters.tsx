/** 剪紙與筆跡的 SVG filter。App 根部放一次：<PaperFilters />。 */
export function PaperFilters() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" focusable="false">
      <filter id="cm-pap" x="-15%" y="-25%" width="130%" height="160%">
        <feTurbulence type="fractalNoise" baseFrequency=".05" numOctaves={2} seed={9} result="w" />
        <feDisplacementMap in="SourceGraphic" in2="w" scale={4} result="d" />
        <feGaussianBlur in="d" stdDeviation={1.6} result="bl" />
        <feOffset in="bl" dx={0} dy={1.8} result="o" />
        <feFlood floodColor="#000" floodOpacity={0.13} />
        <feComposite in2="o" operator="in" result="sh" />
        <feMerge><feMergeNode in="sh" /><feMergeNode in="d" /></feMerge>
      </filter>
      <filter id="cm-torn" x="-6%" y="-10%" width="112%" height="125%">
        <feTurbulence type="fractalNoise" baseFrequency=".09" numOctaves={3} seed={11} result="w" />
        <feDisplacementMap in="SourceGraphic" in2="w" scale={8} result="d" />
        <feGaussianBlur in="d" stdDeviation={1.8} result="bl" />
        <feOffset in="bl" dx={0} dy={2} result="o" />
        <feFlood floodColor="#000" floodOpacity={0.12} />
        <feComposite in2="o" operator="in" result="sh" />
        <feMerge><feMergeNode in="sh" /><feMergeNode in="d" /></feMerge>
      </filter>
      <filter id="cm-pen" x="-10%" y="-30%" width="120%" height="160%">
        <feTurbulence type="fractalNoise" baseFrequency=".06" numOctaves={1} seed={2} />
        <feDisplacementMap in="SourceGraphic" scale={1.6} />
      </filter>
    </svg>
  );
}
