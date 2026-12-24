/* Username/password UX. Credentials are verified by Supabase Auth on the server. */
// Public anon JWT for the Edge gateway; account access still requires password/code.
const authGatewayKey="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InphaHVobXZtcXZ4YXVucWVicWFhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTExNDQ1MTcsImV4cCI6MjEwNjcyMDUxN30.0tszsvlScd-IG4YoJ0LMs9F4J-q1ukiMTHeWFixom7o";
let authMode='login',authRecoveryNeedsLogin=false;
/* Only the latest publication request is retained, until completion or dismissal. */
let aePendingPublication=null,aePublicationRequest=0;
function aeClearPendingPublication(){
 aePublicationRequest++;
 aePendingPublication=null;
 const hint=document.getElementById('aeAuthPublishHint');
 if(hint){hint.hidden=true;hint.textContent='';}
}
function aeResumePendingPublication(){
 const next=aePendingPublication;
 aeClearPendingPublication();
 if(typeof next==='function')next();
}
async function aeRequestPublication(kind,continueToComposer,onAuthRequired){
 if(typeof continueToComposer!=='function')return;
 const request=++aePublicationRequest;
 try{
  if(!db?.auth?.getUser)throw Error('No se pudo conectar con CAM SPORTS.');
  const result=await db.auth.getUser();
  if(request!==aePublicationRequest)return;
  if(result.error&&result.error.name!=='AuthSessionMissingError'&&result.error.code!=='session_not_found')throw result.error;
  if(result.data?.user){
   aeClearPendingPublication();
   continueToComposer();
   return;
  }
  aePendingPublication=continueToComposer;
  const hint=document.getElementById('aeAuthPublishHint');
  if(hint){
   hint.textContent=kind==='vote'
    ? 'Para votar, crea tu cuenta o inicia sesión. Tu voto se guardará al entrar.'
    : kind==='reply'
    ? 'Para responder, crea tu cuenta o inicia sesión. Después volverás directamente a la conversación.'
    : 'Para publicar tu '+(kind==='pick'?'Pick':'Take')+', crea tu cuenta o inicia sesión. Después volverás directamente al formulario.';
   hint.hidden=false;
  }
  if(typeof onAuthRequired==='function')onAuthRequired();
  openUserAuthModal();
 }catch(error){
  if(request!==aePublicationRequest)return;
  aeClearPendingPublication();
  window.alert(error.message||'No se pudo comprobar tu sesión. Inténtalo de nuevo.');
 }
}
/* El login es repetible, pero registrar y recuperar contraseñas NO: no se
   reintentan automáticamente para evitar cuentas o códigos duplicados. */
async function aeAuthRequest(payload, bearer=authGatewayKey){
 if(!db?.supabaseUrl||!db?.supabaseKey)throw Error('No se pudo inicializar la conexión con CAM SPORTS. Recarga la página.');
 const endpoint=db.supabaseUrl+'/functions/v1/username-auth';
 const maxAttempts=payload.action==='login'?2:1;
 for(let attempt=0;attempt<maxAttempts;attempt++){
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),15000);
  try{
   const response=await fetch(endpoint,{
    method:'POST',
    headers:{'Content-Type':'application/json','apikey':db.supabaseKey,'Authorization':'Bearer '+bearer},
    body:JSON.stringify(payload),
    signal:controller.signal
   });
   const result=await response.json().catch(()=>null);
   if(!response.ok)throw Error(result?.error||'El servicio de cuentas devolvió un error. Inténtalo de nuevo.');
   if(!result||typeof result!=='object')throw Error('Respuesta inválida del servicio de cuentas. Vuelve a intentarlo.');
   return result;
  }catch(error){
   const detail=String(error?.message||'');
   const timeout=error?.name==='AbortError';
   const network=timeout||/failed to fetch|networkerror|network request failed|load failed/i.test(detail);
   if(!network)throw error;
   if(attempt+1<maxAttempts)continue;
   throw Error(timeout
    ?'La conexión con el servicio de cuentas tardó demasiado. Inténtalo de nuevo.'
    :'No pudimos conectar con el servicio de cuentas. Comprueba tu conexión, recarga la página e inténtalo otra vez.');
  }finally{clearTimeout(timer);}
 }
 throw Error('No pudimos conectar con el servicio de cuentas.');
}
const authQuestionLabels=new Map([
 ['city','¿En qué ciudad naciste?'],
 ['team','¿Cuál es tu equipo favorito?'],
 ['stadium','¿Qué estadio visitaste primero?'],
 ['nickname','¿Qué apodo tenías de niño?'],
 ['school','¿Cómo se llamaba tu primaria?'],
 ['pet','¿Cuál era el nombre de tu primera mascota?']
]);
const authField=id=>document.getElementById(id);
let authOfferQuestions=false,camAuthFormRevision=0;

function toggleAuthAnswers(show=authField('authAnswer1').type==='password'){
 for(const i of [1,2])authField('authAnswer'+i).type=show?'text':'password';
 const button=authField('authShowAnswers');
 button.textContent=show?'Ocultar respuestas':'Mostrar respuestas';
 button.setAttribute('aria-pressed',String(show));
}
function syncAuthQuestions(changed){
 if(changed)authField('authAnswer'+changed).value='';
 for(const i of [1,2]){
  const select=authField('authQuestion'+i);
  const other=authField('authQuestion'+(3-i)).value;
  for(const option of select.options)option.disabled=option.value===other;
  authField('authPrompt'+i).textContent=authQuestionLabels.get(select.value);
 }
}
function prepareAuthQuestions(setup,ids){
 const visible=setup||ids.length===2;
 authField('authQuestions').hidden=!visible;
 authField('authQuestionsIntro').textContent=setup
  ?'Elige dos preguntas. Para recuperar tu cuenta necesitarás tu código y ambas respuestas.'
  :'Responde las dos preguntas que elegiste.';
 for(const i of [1,2]){
  const select=authField('authQuestion'+i);
  const answer=authField('authAnswer'+i);
  select.hidden=!setup;
  select.disabled=!setup;
  select.labels[0].hidden=!setup;
  answer.value='';
  answer.required=visible;
  answer.disabled=!visible;
  if(!visible)continue;
  if(!select.options.length){
   for(const [key,label] of authQuestionLabels){
    const option=document.createElement('option');
    option.value=key;option.textContent=label;select.append(option);
   }
  }
  select.value=setup?(i===1?'city':'team'):ids[i-1];
 }
 if(visible)syncAuthQuestions();
 toggleAuthAnswers(false);
}
function setAuthMode(mode,ids=[]){
 camAuthFormRevision++;
 authMode=mode;
 const setup=mode==='enroll'||mode==='questions';
 const extra=mode==='register'||mode==='reset';
 const username=authField('userAuthUsername'),password=authField('userAuthPassword');
 authField('userAuthForm').dataset.camAuthMode=mode;
 authField('camAuthTitle').textContent={
  login:'Entra a la comunidad',register:'Únete a CAM SPORTS',recover:'Recupera tu acceso',
  reset:ids.length?'Verifica tu identidad':'Nueva contraseña',code:'Renueva tu código',
  enroll:'Protege tu cuenta',questions:'Preguntas de verificación'
 }[mode];
 authField('camAuthTabs').hidden=mode!=='login'&&mode!=='register';
 for(const [id,selected] of [['camAuthLoginTab',mode==='login'],['camAuthRegisterTab',mode==='register']]){
  authField(id).setAttribute('aria-pressed',String(selected));
 }
 const options=authField('camAuthRecoveryOptions');
 options.hidden=mode!=='login';options.open=false;
 authField('camAuthBackToLogin').hidden=!['recover','reset','code'].includes(mode);
 authField('authSkipQuestions').hidden=mode!=='enroll';
 authField('authUsernameWrap').hidden=setup||mode==='reset';
 username.readOnly=setup||mode==='reset';
 authField('authPasswordWrap').hidden=mode==='recover'||mode==='enroll';
 password.required=!authField('authPasswordWrap').hidden;
 password.disabled=!password.required;
 password.minLength=extra?8:1;password.maxLength=128;password.value='';password.type='password';
 password.autocomplete=extra?'new-password':'current-password';
 authField('authPasswordLabel').textContent=mode==='reset'?'Nueva contraseña':mode==='questions'?'Contraseña actual':'Contraseña';
 password.placeholder=mode==='reset'?'Al menos 8 caracteres':'Tu contraseña';
 syncAuthPasswordControl();
 authField('authConfirmWrap').hidden=!extra;
 authField('authPasswordConfirm').required=extra;
 authField('authPasswordConfirm').value='';
 authField('authCodeWrap').hidden=mode!=='recover';
 authField('authRecoveryCode').required=mode==='recover';
 if(mode!=='reset')authField('authRecoveryCode').value='';
 prepareAuthQuestions(setup,ids);
 authField('authSubmit').textContent={
  login:'Iniciar sesión',register:'Crear cuenta',recover:'Continuar',reset:'Restablecer contraseña',
  code:'Generar código de recuperación',questions:'Guardar preguntas',enroll:'Guardar preguntas'
 }[mode];
 authField('authModeHelp').textContent={
  login:'También puedes usar tu correo anterior.',
  register:'Usa al menos 8 caracteres. No necesitas correo. Al terminar, guarda tu código de recuperación.',
  recover:'Usa el código que guardaste. Si activaste las preguntas, te pediremos las dos respuestas en el siguiente paso.',
  reset:ids.length?'Las mayúsculas y los acentos no cambian tus respuestas.':'Usa al menos 8 caracteres. Recibirás un código nuevo.',
  code:'Confirma tu usuario y contraseña actual. El código nuevo sustituirá al anterior.',
  questions:'Confirma tu contraseña para guardar las dos respuestas. Sustituirán a las anteriores.',
  enroll:'Usa respuestas distintas y difíciles de adivinar. Puedes cambiarlas en Editar perfil.'
 }[mode];
 authField('userAuthError').classList.add('hidden');
 authField('userAuthModal').querySelector('.cam-access-shell').scrollTop=0;
}
/* 23 dic 2026: al abrirse sin sesión, quien nunca ha entrado en este teléfono ve «Crear cuenta»
   y, si ya votó o eligió partidos sin cuenta, se le dice que se guardan (cam-sin-cuenta.js). */
function prepareAuthModal(){
 if(currentUser)return;
 setAuthMode(window.camSinCuenta?.known()===false?'register':'login');
 const hint=authField('aeAuthPublishHint'),kept=window.camSinCuenta?.hint();
 if(hint?.hidden&&kept){hint.textContent=kept;hint.hidden=false;}
}
function clearAuthSecrets(){
 authOfferQuestions=false;
 authRecoveryNeedsLogin=false;
 authField('authRecoveryOutput').value='';
 authField('userAuthForm').hidden=false;
 authField('authRecoveryResult').hidden=true;
 authField('authQuestionsSaved').hidden=true;
 setAuthMode('login');
}
function syncAuthPasswordControl(){
 const shown=authField('userAuthPassword').type==='text';
 const button=authField('authShowPassword');
 const label=shown?'Ocultar contraseña':'Mostrar contraseña';
 button.setAttribute('aria-label',label);button.setAttribute('aria-pressed',String(shown));button.title=label;
}
function toggleAuthPassword(){const p=authField('userAuthPassword');p.type=p.type==='password'?'text':'password';syncAuthPasswordControl();}
function handleUserRegister(){setAuthMode('register');}
function authFormError(message){
 showUserAuthError(message);
 authField('userAuthError').scrollIntoView?.({block:'nearest'});
}
function showAuthCode(result,sessionError){
 authRecoveryNeedsLogin=!!result.recovered||!result.session||sessionError;
 authOfferQuestions=!!result.created&&!authRecoveryNeedsLogin;
 authField('userAuthUsername').value=result.username;
 authField('userAuthForm').hidden=true;
 authField('authRecoveryResult').hidden=false;
 authField('camAuthTabs').hidden=true;
 authField('camAuthTitle').textContent=result.recovered?'Contraseña actualizada':result.created?'Cuenta creada':'Tu código nuevo';
 authField('authRecoveryOutput').value=result.recovery_code;
 authField('authRecoveryMessage').textContent=result.recovered?'Guarda este código e inicia sesión.':
  authRecoveryNeedsLogin?'Guarda este código y vuelve a iniciar sesión.':
  authOfferQuestions?'Después podrás elegir dos preguntas de verificación.':'Tu sesión está abierta.';
 authField('authRecoveryOutput').focus();
}
async function handleUserLogin(event){
 event.preventDefault();if(authSubmitting)return;
 const revision=camAuthFormRevision,mode=authMode;
 const username=normalizeUsername(authField('userAuthUsername').value),password=authField('userAuthPassword').value;
 if((mode==='register'||mode==='reset')&&password!==authField('authPasswordConfirm').value){
  authFormError('Las contraseñas no coinciden.');return;
 }
 setAuthBusy(true);authField('userAuthError').classList.add('hidden');
 try{
  if(!db)throw Error('No se pudo conectar.');
  const payload={action:mode,username};
  let bearer=authGatewayKey;
  if(mode!=='recover'&&mode!=='enroll')payload.password=password;
  if(mode==='recover'||mode==='reset'){
   payload.action=mode==='recover'?'challenge':'recover';
   payload.recovery_code=authField('authRecoveryCode').value;
  }
  if(!authField('authQuestions').hidden){
   payload.answers=[1,2].map(i=>authField('authAnswer'+i).value.trim());
   if(payload.answers.some(s=>s.length<2))throw Error('Escribe las dos respuestas con al menos 2 caracteres cada una.');
   if(mode!=='reset')payload.questions=[1,2].map(i=>authField('authQuestion'+i).value);
  }
  if(mode==='enroll'){
   const session=await db.auth.getSession();
   if(revision!==camAuthFormRevision)return;
   bearer=session.data?.session?.access_token;
   if(!bearer)throw Error('Inicia sesión y guarda las preguntas en Editar perfil.');
  }
  const result=await aeAuthRequest(payload,bearer);
  if(revision!==camAuthFormRevision)return;
  if(mode==='recover'){
   const ids=result.questions;
   if(!Array.isArray(ids)||![0,2].includes(ids.length)||!ids.every(id=>authQuestionLabels.has(id)))
    throw Error('No se pudieron cargar las preguntas. Actualiza la página.');
   authField('userAuthUsername').value=username;
   authField('authRecoveryCode').value=payload.recovery_code;
   setAuthMode('reset',ids);
   authField(ids.length?'authAnswer1':'userAuthPassword').focus({preventScroll:true});
   return;
  }
  if(mode==='questions'||mode==='enroll'){
   if(!result.questions_saved)throw Error('No se pudieron guardar las preguntas.');
   clearAuthSecrets();
   authField('camAuthTabs').hidden=true;
   authField('userAuthForm').hidden=true;
   authField('camAuthTitle').textContent='Preguntas guardadas';
   authField('authQuestionsSaved').hidden=false;
   authField('authQuestionsSaved').querySelector('button').focus();
   return;
  }
  let sessionError=false;
  if(result.session){
   const saved=await db.auth.setSession({access_token:result.session.access_token,refresh_token:result.session.refresh_token});
   if(saved.error)sessionError=true;
   else{currentUser={id:saved.data.user.id,username:result.username};await loadAdminSession();updateCommentAuthUI();}
  }
  if(revision!==camAuthFormRevision)return;
  if(result.recovery_code){
   clearAuthSecrets();
   showAuthCode(result,sessionError);
  }else{
   if(sessionError)throw Error('No se pudo guardar la sesión. Vuelve a iniciar sesión.');
   closeUserAuthModal(true);
  }
  if(activeModalArticleId){await loadCommentsFromSupabase(activeModalArticleId);refreshCommunity();}
 }catch(error){if(revision===camAuthFormRevision)authFormError(error.message||'No se pudo conectar. Inténtalo de nuevo.');}
 finally{setAuthBusy(false);}
}
async function copyRecoveryCode(){
 const input=authField('authRecoveryOutput'),message=authField('authRecoveryMessage');
 try{await navigator.clipboard.writeText(input.value);message.textContent='Código copiado. Guárdalo en un lugar privado.';}
 catch{input.focus();input.select();message.textContent='Copia el código seleccionado y guárdalo.';}
}
function finishRecoveryCode(){
 const login=authRecoveryNeedsLogin,offer=authOfferQuestions;
 clearAuthSecrets();
 if(offer)setAuthMode('enroll');
 else if(!login)closeUserAuthModal(true);
 else authField('userAuthUsername').focus();
}
function finishAuthQuestions(){closeUserAuthModal(true);}
