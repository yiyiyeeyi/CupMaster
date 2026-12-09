"use client";
import Link from "next/link";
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
  useEffect(()=>{if(!beanId)return;const timer=setTimeout(()=>{const read=repository.read();const bean=read.ok?read.value.beans.find(bean=>bean.id===beanId&&!bean.deletedAt):undefined;setState({ready:true,bean,...(!read.ok?{error:read.message}:!bean?{error:"找不到這包豆子。"}:{})});},0);return()=>clearTimeout(timer);},[beanId,repository]);
  const back=beanId?`/beans/${beanId}`:"/collection";
  return <main className="cm-bed-page">
    <header className="cm-bed-top"><Link href={back} aria-label="回去"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.6 4.2C10.4 6.3 8.4 8.2 6.6 10c1.9 1.8 3.9 3.8 6 5.9" /></svg></Link><h1>{beanId?copy.edit:"加一包豆子"}</h1></header>
    {!state.ready?<p className="cm-bed-status" role="status">正在讀取豆子…</p>:state.error?<p className="cm-bed-status" role="alert">{state.error}</p>:<BeanEditor standalone initial={state.bean} onCancel={()=>router.push(back)} onSaved={bean=>router.push(beanId?`/beans/${bean.id}`:"/collection")}/>}
    {state.bean && <section className="cm-bed-del">{confirmDelete?<><p>{copy.deleteQuestion}</p><button type="button" onClick={()=>setConfirmDelete(false)}>{copy.cancel}</button><button type="button" className="arm" onClick={()=>{const result=new BeanService().remove(state.bean!.id);if(result.ok)router.push("/collection");else setError(result.message);}}>確定刪除</button></>:<button type="button" onClick={()=>setConfirmDelete(true)}>{copy.delete}</button>}</section>}
    {error && <p className="cm-bed-status" role="alert">{error}</p>}
  </main>;
}
