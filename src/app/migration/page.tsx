import { redirect } from "next/navigation";
/** 原型 v46 沒有這一頁：登入後會在背景自動同步，舊網址導回設定。 */
export default function MigrationPage() { redirect("/me/settings"); }
