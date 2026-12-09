import "./pick-hand.css";

/** 原型的線條手：拇指在豆袋後面、其他手指在前面，像真的捏起來。 */
export function Hand({ thumb = false, style }: { thumb?: boolean; style: React.CSSProperties }) {
  return <span className={thumb ? "cm-dc-hand is-thumb" : "cm-dc-hand"} style={style} aria-hidden="true"><svg viewBox="130 -300 140 520">
    <g fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">{thumb
      ? <><path d="M196 -6V-300" /><path d="M196 -6C196 22 194 48 190 70C178 82 162 98 152 114C146 124 144 134 150 140C158 146 170 134 180 120" /></>
      : <><path d="M240 -6V-300" /><path d="M180 116C181 126 183 134 183 142L183 202C183 215.2 201 215.2 201 202L200.5 150L201.5 150L201 212C201 225.8 220 225.8 220 212L219.5 152L220.5 152L220 206C220 219.2 238 219.2 238 206L237.5 154L238.5 154L238 188C238 199.9 254 199.9 254 188L254 140C256 128 258 118 257 108C256 94 250 82 244 70C240 48 239 22 240 -6" /></>}</g></svg></span>;
}
