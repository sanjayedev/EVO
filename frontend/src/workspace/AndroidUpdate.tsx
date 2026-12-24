import {useEffect,useState} from "react";
import {Download,X} from "lucide-react";
const build=Number((import.meta as ImportMeta & {env:Record<string,string|undefined>}).env.VITE_ANDROID_BUILD||0);
const releases="https://github.com/sanjayedev/EVO/releases";
export function AndroidUpdate(){
 const [update,setUpdate]=useState<number>(0),[dismissed,setDismissed]=useState(false);
 useEffect(()=>{
  if(!build||location.hostname!=="localhost")return;
  const controller=new AbortController();
  async function check(){try{
   const response=await fetch("https://api.github.com/repos/sanjayedev/EVO/releases/latest",{signal:controller.signal,cache:"no-store"});
   if(!response.ok)return;
   const data=await response.json() as {tag_name?:string;assets?:{name:string}[]};
   const match=/^android-(\d+)$/.exec(data.tag_name||"");
   const next=Number(match?.[1]||0);
   if(next>build&&data.assets?.some(a=>a.name==="EVO.apk"))setUpdate(next);
  }catch{/* Offline or unavailable: continue using installed app. */}}
  void check();
  const resume=()=>{if(document.visibilityState==="visible")void check()};
  document.addEventListener("visibilitychange",resume);
  return()=>{controller.abort();document.removeEventListener("visibilitychange",resume)};
 },[]);
 if(!update||dismissed)return null;
 return <aside className="android-update" role="status"><Download size={20}/><div><strong>EVO update available</strong><p>Version 0.1.{update} is ready.</p><a href={releases+"/tag/android-"+update} target="_blank" rel="noopener noreferrer">Update app</a></div><button aria-label="Dismiss update" onClick={()=>setDismissed(true)}><X size={18}/></button></aside>;
}
