/** 沒拍照的豆袋（原型 v46 的白紙袋）：袋子＋手寫豆名。外觀（角度、陰影、大小）由 className 決定。 */
export function PaperBag({ name, className }: { name: string; className?: string }) {
  return <span className={className ? `cm-bag ${className}` : "cm-bag"}>
    <svg viewBox="0 0 100 130" aria-hidden="true"><path d="M7.5 15 L12.5 5 L50 3.5 L87.5 5 L92.5 15 L95 122.5 L75 126 L50 124 L25 126.5 L5 123.5 Z" className="bag" /><path d="M12.5 5 L50 3.5 L87.5 5 L92.5 15 L7.5 15 Z" className="lip" /><path d="M20 50 L80 48.5 L81.5 90 L18.5 91.5 Z" className="label" /></svg>
    <span className="cm-bag-name">{name.trim().split(/\s+/)[0] || name}</span>
  </span>;
}
