"use client";
import { TopBar } from "./top-bar";
import { BeanToolIcon } from "./bean-tool-icons";
import { BagPhotoCapture } from "./bag-photo-capture";
import {useEffect,useState} from "react";
import {useRouter} from "next/navigation";
import {LocalBeanRepository} from "@/repositories/local-bean-repository";
import {BeanService} from "@/application/bean-service";
import type {BeanRecord} from "@/domain/beans";
import {BeanEditor} from "./bean-editor";
import {beanCopy as copy} from "./bean-copy";
import "./bean-editor.css";
export function BeanEditPage({beanId}:{beanId?:string}){
  const router=useRouter(),[repository]=useState(()=>new LocalBeanRepository());
  const [state,setState]=useState<{ready:boolean;bean?:BeanRecord;error?:string}>(()=>({ready:!beanId}));
  const [confirmDelete,setConfirmDelete]=useState(false),[error,setError]=useState<string|null>(null);
  const [paste,setPaste]=useState<string|null>(null),[toast,setToast]=useState(0),[newId]=useState(()=>crypto.randomUUID());
  const id=beanId??newId;
  /** 在按下的那一刻讀剪貼簿（iPhone 只在點擊當下允許）；讀不到就打開空白格讓人自己貼。 */
  const openPaste=()=>{const read=navigator.clipboard?.readText?.();if(!read){setPaste("");return;}read.then(text=>setPaste(text),()=>setPaste(""));};
  useEffect(()=>{if(!beanId)return;const timer=setTimeout(()=>{const read=repository.read();const bean=read.ok?read.value.beans.find(bean=>bean.id===beanId&&!bean.deletedAt):undefined;setState({ready:true,bean,...(!read.ok?{error:read.message}:!bean?{error:"找不到這包豆子。"}:{})});},0);return()=>clearTimeout(timer);},[beanId,repository]);
  const back=beanId?`/beans/${beanId}`:"/collection";
  return <main className="cm-bed-page">
    <TopBar back={{ href: back, label: "回去" }} title={beanId?copy.edit:"加一包豆子"}><button type="button" className="cm-tb-btn" aria-label="掃描豆袋" onClick={()=>setToast(value=>value+1)}>{BeanToolIcon.scan}</button><button type="button" className={paste!==null?"cm-tb-btn on":"cm-tb-btn"} aria-label="貼上文字" aria-pressed={paste!==null} onClick={()=>paste!==null?setPaste(null):openPaste()}>{BeanToolIcon.paste}</button></TopBar>{toast>0 && <p key={toast} className="cm-tb-toast" role="status">掃描豆袋上的字還沒開放，先用貼上</p>}<div className="cm-bed-head"><h1 className="cm-pg-h">{beanId?copy.edit:"加一包豆子"}</h1>{state.ready && !state.error && <BagPhotoCapture beanId={id} slot={{ name: state.bean?.name ?? "" }} />}</div>
    {!state.ready?<p className="cm-bed-status" role="status">正在讀取豆子…</p>:state.error?<p className="cm-bed-status" role="alert">{state.error}</p>:<BeanEditor standalone beanId={id} paste={paste} onPasteClose={()=>setPaste(null)} initial={state.bean} onCancel={()=>router.push(back)} onSaved={bean=>router.push(beanId?`/beans/${bean.id}`:"/collection")}/>}
    {state.bean && <section className="cm-bed-del">{confirmDelete?<><p>{copy.deleteQuestion}</p><button type="button" onClick={()=>setConfirmDelete(false)}>{copy.cancel}</button><button type="button" className="arm" onClick={()=>{const result=new BeanService().remove(state.bean!.id);if(result.ok)router.push("/collection");else setError(result.message);}}>確定刪除</button></>:<button type="button" onClick={()=>setConfirmDelete(true)}>{copy.delete}</button>}</section>}
    {error && <p className="cm-bed-status" role="alert">{error}</p>}
  </main>;
}
