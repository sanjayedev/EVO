import {Component,type ReactNode} from "react";

export class AppBoundary extends Component<{children:ReactNode},{failed:boolean}>{
  state={failed:false};
  static getDerivedStateFromError(){return {failed:true}}
  componentDidCatch(){
    // Avoid logging learner inputs, credentials or the URL of a recovery link.
    try{sessionStorage.setItem("evo.lastRenderFailure",new Date().toISOString())}catch{}
  }
  render(){
    if(!this.state.failed)return this.props.children;
    return <main className="access-screen"><section className="access-card" role="alert">
      <h1>EVO couldn’t display this page</h1>
      <p>Reload the workspace to try again. Unsaved edits may be lost.</p>
      <button className="primary" onClick={()=>location.reload()}>Reload workspace</button>
    </section></main>
  }
}
