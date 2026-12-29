import {useRef,useState} from "react";
import {decode,initial,type Workspace} from "./model";

export function Backup({state,local,busy,save}:{state:Workspace;local:boolean;busy:boolean;save:(w:Workspace)=>Promise<boolean>}){
  const file=useRef<HTMLInputElement>(null);
  const [status,setStatus]=useState("");
  const [reading,setReading]=useState(false);
  function download(){
    const url=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:"application/json"}));
    const link=document.createElement("a");
    link.href=url;
    link.download="evo-workspace.json";
    link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  async function restore(f:File){
    setReading(true);
    try{
      if(f.size>5000000)throw Error();
      const data=decode(JSON.parse(await f.text()));
      if(data===initial||new Set(data.tasks.map(t=>t.id)).size!==data.tasks.length||
        data.tasks.some(t=>!t.title.trim()||!t.id||Array.from(t.title).length>180))throw Error();
      if(!confirm("Replace this browser’s local profile, goal and tasks with "+data.tasks.length+" imported tasks? Chats and cloud data stay unchanged."))return;
      const tasks=data.tasks.map(({id,title,done})=>({id,title,done}));
      setStatus(await save({...data,tasks})?"Local workspace restored.":"Restore failed. Check browser storage.");
    }catch{setStatus("Choose a valid EVO workspace JSON backup up to 5 MB.")}
    finally{setReading(false)}
  }
  return <>
    <p>Backups contain your profile, goal, tasks and activity. They exclude your study library, messages and login credentials. Keep the file private.</p>
    <button className="secondary" disabled={busy||reading} onClick={download}>Export workspace</button>
    {local&&<>
      <input hidden type="file" accept=".json,application/json" ref={file} onChange={e=>{
        const selected=e.target.files?.[0];e.target.value="";if(selected)void restore(selected);
      }}/>
      <button className="secondary" disabled={busy||reading} onClick={()=>file.current?.click()}>Restore local backup</button>
    </>}
    {status&&<p role="status">{status}</p>}
  </>
}
