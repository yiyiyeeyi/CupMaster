/** 剪紙豆袋：袋子＋手寫豆名。外觀（角度、陰影、大小）由 className 決定。 */
export function PaperBag({ name, className }: { name: string; className?: string }) {
  return <span className={className ? `cm-bag ${className}` : "cm-bag"}>
    <svg viewBox="0 0 100 136" aria-hidden="true"><path d="M6 14 L10 6 L50 4 L90 6 L94 14 L96 128 L88 131 L72 129 L56 132 L40 129 L24 132 L8 130 L4 128 Z" className="bag" /><path d="M10 6 L50 4 L90 6 L94 14 L6 14 Z" className="lip" /><path d="M7 22 C35 21 65 23 93 22" className="fold" /><path d="M16 52 L84 50 L86 92 L14 94 Z" className="label" /><circle cx="50" cy="111" r="4.5" className="valve" /></svg>
    <span className="cm-bag-name">{name}</span>
  </span>;
}
