(() => {
  const key='verbo:google-profile:v1',localKey='verbo:local-profile-active:v1';
  function profile(){try{const p=JSON.parse(localStorage.getItem(key)||'null');return typeof p?.name==='string'&&p.name.trim()?p:null;}catch{return null;}}
  function local(){try{return localStorage.getItem(localKey)==='1';}catch{return false;}}
  function rememberLocal(){try{localStorage.setItem(localKey,'1');}catch{}}
  function clear(){try{localStorage.removeItem(key);localStorage.removeItem(localKey);}catch{}}
  function mobile(){const choice=new URLSearchParams(location.search).get('view');return choice?choice==='mobile':matchMedia('(max-width: 767px)').matches;}
  function goHome(){const q=new URLSearchParams(location.search);const view=q.get('view');location.replace((mobile()?'HomeMobile.html':'HomeV2.html')+(view?'?view='+encodeURIComponent(view):''));}
  function guard(){if(profile()||local())goHome();}
  window.VerboRememberedProfile={profile,local,rememberLocal,clear,guard};
})();