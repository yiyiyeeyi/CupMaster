import { redirect } from "next/navigation";
/** 原型 v46 的杯子頁沒有這一頁：舊網址導回這一杯。 */
export default async function Page({ params }: { params: Promise<{ brewId: string }> }) { redirect(`/journal/${encodeURIComponent((await params).brewId)}`); }
