"use client";
import {useEffect,useState} from "react";
import {parseBeanText} from "@/domain/bean-paste";
import {LocalBeanRepository} from "@/repositories/local-bean-repository";
import type {BeanRecord,BeanInput} from "@/domain/beans";
import {beanCopy as copy} from "./bean-copy";
import "./bean-editor.css";
import { LineChevron } from "./line-chevron";

type Key=keyof typeof copy.fields;
const MAIN:Key[]=["roaster","roastDate"],PAIRS:Key[]=["origin","process","roastLevel","variety"],MORE:Key[]=["farm","cropYear","altitude","agtron","blend","flavors"];
const HINT:Partial<Record<Key,string>>={roaster:"哪家烘的",roastDate:"哪一天烘的",origin:"國家或產區",process:"水洗、日曬…",roastLevel:"淺、中、深",variety:"例如：Gesha",farm:"莊園或處理廠",cropYear:"例如：2026",altitude:"例如：1900–2100m",agtron:"數字",blend:"拼了哪些豆子",flavors:"用逗號分開"};
const LABEL:Partial<Record<Key,string>>={agtron:"色值",flavors:"烘豆師寫的風味"};

/** 新增／編輯豆子（原型 v46 語彙：小標＋襯線大字＋一條底線；不常用的收在「更多」）。每一欄都可以空著。 */
/** paste：頁面右上「貼上」按下後帶進來的剪貼簿文字（讀不到就是空字串），null 表示沒打開。 */
export function BeanEditor({initial,beanId,onSaved,onCancel,standalone=false,paste=null,onPasteClose}:{initial?:BeanRecord;beanId?:string;onSaved(bean:BeanRecord):void;onCancel():void;standalone?:boolean;paste?:string|null;onPasteClose?():void}){
  const [id]=useState(()=>initial?.id??beanId??crypto.randomUUID()),[repository]=useState(()=>new LocalBeanRepository());
  const [fields,setFields]=useState<Record<Key,string>>(()=>Object.fromEntries(Object.keys(copy.fields).map(key=>{const value=initial?.[key as Key];return[key,Array.isArray(value)?value.join(", "):value===undefined?"":String(value)];})) as Record<Key,string>);
  const [more,setMore]=useState(()=>MORE.some(key=>fields[key].trim()!==""));
  const [error,setError]=useState<string|null>(null);
  const [lit,setLit]=useState<Key[]>([]);
  useEffect(()=>{if(!lit.length)return;const timer=setTimeout(()=>setLit([]),1400);return()=>clearTimeout(timer);},[lit]);
  /** 貼上的文字拆好填進去：只填還空著的欄，填到的亮一下；更多裡的欄有填到就打開更多。 */
  function fillFromPaste(draft:string){
    const found=parseBeanText(draft);const keys=(Object.keys(found) as Key[]).filter(key=>key in fields&&!fields[key].trim()&&found[key as keyof typeof found]);
    setFields(current=>({...current,...Object.fromEntries(keys.map(key=>[key,found[key as keyof typeof found]!]))}));
    if(keys.some(key=>MORE.includes(key)))setMore(true);setLit(keys);onPasteClose?.();
  }
  function save(){
    const {agtron,flavors,...rest}=fields;
    const input:BeanInput={...rest,...(agtron.trim()&&{agtron:Number(agtron)}),...(flavors.trim()&&{flavors:flavors.split(/[,，、]/).map(value=>value.trim()).filter(Boolean)})};
    const result=repository.save(input,id);if(result.ok)onSaved(result.value);else setError(result.message);
  }
  const field=(key:Key,className="cm-bed-f")=><label className={lit.includes(key)?`${className} lit`:className} key={key}><small>{LABEL[key]??copy.fields[key]}</small>
    {key==="roastDate" && !fields[key] && <span className="cm-bed-ph" aria-hidden="true">{HINT[key]}</span>}<input type={key==="roastDate"?"date":"text"} inputMode={key==="agtron"?"decimal":undefined} maxLength={key==="blend"?500:300} placeholder={HINT[key]} enterKeyHint="done" value={fields[key]} onChange={event=>setFields(current=>({...current,[key]:event.target.value}))}/></label>;
  return <fieldset className={`bean-editor cm-bed${standalone?" is-page":""}`} onKeyDown={event=>{if(event.key==="Enter" && event.target instanceof HTMLInputElement){event.preventDefault();save();}}}><legend>{initial?copy.edit:copy.add}</legend>
    {paste!==null && <PasteBox key={paste} initial={paste} onFill={fillFromPaste} onClose={()=>onPasteClose?.()}/>}
    <label className={lit.includes("name")?"cm-bed-name lit":"cm-bed-name"}><span className="cm-bed-sr">{copy.fields.name}</span><input type="text" maxLength={300} placeholder="豆名" enterKeyHint="done" value={fields.name} onChange={event=>setFields(current=>({...current,name:event.target.value}))}/></label>
    {MAIN.map(key=>field(key))}
    <div className="cm-bed-pairs">{PAIRS.map(key=>field(key))}</div>
    <button type="button" className="cm-bed-more" aria-expanded={more} onClick={()=>setMore(value=>!value)}><span>{more?"收起":"更多"}</span>{!more && <small>莊園・產季・海拔・色值・風味</small>}<LineChevron /></button>
    {more && <div className="cm-bed-pairs">{MORE.map(key=>field(key,key==="blend"||key==="flavors"?"cm-bed-f wide":"cm-bed-f"))}</div>}
    {error && <p className="cm-bed-err" role="alert">{error}</p>}
    <div className="cm-bed-acts"><button type="button" className="cm-bed-cancel" onClick={onCancel}>{copy.cancel}</button><button className="cm-bed-save" type="button" onClick={save}>{initial?"存好了":"放進豆櫃"}</button></div>
  </fieldset>;
}

function PasteBox({initial,onFill,onClose}:{initial:string;onFill(text:string):void;onClose():void}){
  const [draft,setDraft]=useState(initial);
  return <div className="cm-bed-paste"><textarea aria-label="貼上豆子資料" placeholder="把店家寫的豆子資料貼在這裡" value={draft} onChange={event=>setDraft(event.target.value)} autoFocus={!initial}/><div><button type="button" className="lt" onClick={onClose}>不用了</button><button type="button" disabled={!draft.trim()} onClick={()=>onFill(draft)}>填進去</button></div></div>;
}
