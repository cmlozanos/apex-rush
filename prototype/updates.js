// Ask the active worker which complete bundle it serves, including after a missed change.
export function updates(atMenu){
  const sw=navigator.serviceWorker;
  if(!sw)return ()=>{};
  let pending=false,reloading=false;
  function apply(){
    if(pending&&!reloading&&atMenu()&&!document.hidden){
      reloading=true;
      location.reload();
    }
  }
  function identify(){sw.controller?.postMessage('apex-3d:version');}
  sw.addEventListener('message',event=>{
    if(event.source!==sw.controller||event.data?.type!=='apex-3d:version')return;
    pending=event.data.version!==document.documentElement.dataset.bundle;
    apply();
  });
  sw.addEventListener('controllerchange',identify);
  sw.register('./sw.js',{updateViaCache:'none'}).then(registration=>{
    identify();
    function check(){
      if(document.hidden)return;
      apply();
      if(navigator.onLine&&!registration.installing)registration.update().catch(()=>{});
    }
    document.addEventListener('visibilitychange',check);
    window.addEventListener('online',check);
    window.addEventListener('pageshow',check);
    window.addEventListener('focus',check);
    window.setInterval(()=>{if(atMenu())check();},60000);
    // register() checks on entry; check again when returning from a race.
    window.addEventListener('apex-3d:menu',check);
  }).catch(error=>console.warn('No se pudo actualizar Apex Rush 3D',error));
  return apply;
}
