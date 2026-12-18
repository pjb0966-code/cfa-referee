/* Firebase 연결: 앱 코드가 쓰는 저장소(db)·사용자(user)·내려받기(downloads) 모양을 그대로 흉내 냅니다. */
(function(){
  const C=window.CFA_CONFIG;firebase.initializeApp(C.firebase);
  const auth=firebase.auth(),fs=firebase.firestore();
  auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL).catch(()=>{});
  const pack=d=>({j:JSON.stringify(d)});
  const unpack=s=>{if(!s.exists)return undefined;const v=s.data();return v&&typeof v.j==='string'?JSON.parse(v.j):v};
  const wrap=s=>({exists:s.exists,id:s.id,data:()=>unpack(s),metadata:s.metadata});
  const db={
    doc(p){const r=fs.doc(p);return{
      get:async()=>wrap(await r.get()),
      set:d=>r.set(pack(d)),
      delete:()=>r.delete(),
      onSnapshot:(cb,err)=>r.onSnapshot(s=>cb(wrap(s)),err)}},
    collection(c){const r=fs.collection(c);return{
      onSnapshot:(cb,err)=>r.onSnapshot(s=>cb({docs:s.docs.map(wrap),metadata:s.metadata}),err)}}
  };
  const sha=async t=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t)))].map(x=>x.toString(16).padStart(2,'0')).join('');
  let adminP=null;
  async function checkAdmin(){const u=auth.currentUser;if(!u)return false;
    if(u.email&&C.ownerHash&&await sha(u.email.toLowerCase())===C.ownerHash){try{const s=await fs.doc('admins/'+u.uid).get();if(!s.exists)await fs.doc('admins/'+u.uid).set({email:u.email,at:Date.now(),owner:true})}catch(e){}return true}
    try{return (await fs.doc('admins/'+u.uid).get()).exists}catch(e){return false}}
  const user={id:async()=>auth.currentUser?.uid||null,isOwner:()=>adminP??=checkAdmin(),canEdit:async()=>false,email:()=>auth.currentUser?.email||''};
  const downloads={save:async({filename,data})=>{const b=new Blob([data]);const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=filename;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},2000);return{status:'saved'}}};
  window.claude={use:async k=>k==='db'?db:k==='user'?user:k==='downloads'?downloads:null};
  let first;const ready=new Promise(r=>first=r);auth.onAuthStateChanged(u=>{first(u)});
  const codeOf=e=>String(e?.code||'');
  window.CFA_FB={
    ready,auth,fs,
    user:()=>auth.currentUser,
    isRefAccount:()=>/@ref\.cfa-referee\.app$/.test(auth.currentUser?.email||''),
    async refLogin(hash,pin){const email=hash+'@ref.cfa-referee.app',pw='cfa-'+pin+'-ref';adminP=null;
      try{await auth.signInWithEmailAndPassword(email,pw);return 'ok'}catch(e){const c=codeOf(e);
        if(c.includes('too-many-requests'))return 'many';
        if(!/user-not-found|invalid-credential|invalid-login-credentials|wrong-password/.test(c))return 'err';}
      try{await auth.createUserWithEmailAndPassword(email,pw);return 'new'}catch(e){const c=codeOf(e);return c.includes('email-already-in-use')?'badpin':c.includes('too-many')?'many':'err'}},
    async adminLogin(email,pw){adminP=null;
      try{await auth.signInWithEmailAndPassword(email,pw);return 'ok'}catch(e){const c=codeOf(e);
        if(c.includes('too-many-requests'))return 'many';
        if(!/user-not-found|invalid-credential|invalid-login-credentials|wrong-password/.test(c))return c.includes('invalid-email')?'bademail':'err';}
      try{await auth.createUserWithEmailAndPassword(email,pw);return 'new'}catch(e){const c=codeOf(e);return c.includes('email-already-in-use')?'badpw':c.includes('weak-password')?'weak':c.includes('invalid-email')?'bademail':'err'}},
    resetPw:email=>auth.sendPasswordResetEmail(email),
    async requestAdmin(){const u=auth.currentUser;if(!u)return;try{await fs.doc('adminReq/'+u.uid).set({email:u.email,at:Date.now()})}catch(e){}},
    listenAdminReqs(cb){return fs.collection('adminReq').onSnapshot(s=>cb(s.docs.map(d=>({uid:d.id,...d.data()}))),()=>cb([]))},
    listenAdmins(cb){return fs.collection('admins').onSnapshot(s=>cb(s.docs.map(d=>({uid:d.id,...d.data()}))),()=>cb([]))},
    async approveAdmin(uid,email){await fs.doc('admins/'+uid).set({email,at:Date.now()});await fs.doc('adminReq/'+uid).delete()},
    async grantAdmin(uid,name){await fs.doc('admins/'+uid).set({name,at:Date.now()})},
    async rejectAdmin(uid){await fs.doc('adminReq/'+uid).delete()},
    async removeAdmin(uid){await fs.doc('admins/'+uid).delete()},
    signOut:()=>auth.signOut()
  };
})();
