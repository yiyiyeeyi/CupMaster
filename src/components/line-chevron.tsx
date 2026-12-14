/** 連結後面的細線箭頭（原型 polish.js：「›」字元換成同粗細的線條）。 */
export function LineChevron() {
  return <svg className="cm-chev" viewBox="0 0 12 12" aria-hidden="true" width="11" height="11" style={{ display: "inline-block", marginLeft: 4, verticalAlign: "-1px", fill: "none", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round", strokeLinejoin: "round" }}><path d="M4.4 2.4 8 6 4.4 9.6" /></svg>;
}
