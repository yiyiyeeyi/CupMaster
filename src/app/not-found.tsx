import Link from "next/link";
import "./not-found.css";

export default function NotFound() {
  return <main className="cm-nf">
    <p className="cm-nf-k">找不到這一頁</p>
    <h1>這一頁不見了。</h1>
    <p className="cm-nf-s">可能是連結打錯，或已經刪掉了。</p>
    <Link className="cm-nf-go" href="/discover">回探索</Link>
  </main>;
}
