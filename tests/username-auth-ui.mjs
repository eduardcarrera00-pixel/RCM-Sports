import assert from 'node:assert/strict';import fs from 'node:fs';
const {Window}=await import(process.env.AE_HAPPY_DOM||'happy-dom');
const w=new Window({url:'https://example.test'}),d=w.document;
d.body.innerHTML=fs.readFileSync('index.html','utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'');
w.normalizeUsername=s=>s.trim().toLowerCase();w.authSubmitting=false;w.activeModalArticleId=null;w.setAuthBusy=b=>{w.authSubmitting=b};w.showUserAuthError=s=>{w.lastError=s};w.loadAdminSession=async()=>{};w.updateCommentAuthUI=()=>{};w.openUserAuthModal=()=>{w.authOpened=true;};w.closeUserAuthModal=resume=>{w.closed=true;w.clearAuthSecrets();if(resume)w.aeResumePendingPublication();else w.aeClearPendingPublication();};
let calls=0,sessionUser=null;w.db={supabaseUrl:'https://example.test',supabaseKey:'fake',auth:{getUser:async()=>({data:{user:sessionUser},error:null}),setSession:async()=>{sessionUser={id:'reader'};return {data:{user:sessionUser}};}}};
w.fetch=async()=>{calls++;return {ok:true,json:async()=>({username:'reader',session:{access_token:'test',refresh_token:'test'},recovery_code:'a'.repeat(64)})}};
w.eval(fs.readFileSync('assets/username-auth.js','utf8'));
let publicationOpens=0;
await w.aeRequestPublication('take',()=>publicationOpens++);
assert.equal(w.authOpened,true);assert.equal(publicationOpens,0);assert.match(d.getElementById('aeAuthPublishHint').textContent,/Take/);
w.aeClearPendingPublication();w.aeResumePendingPublication();assert.equal(publicationOpens,0,'Cancellation must prevent unwanted continuation');
await w.aeRequestPublication('pick',()=>publicationOpens++);
assert.match(d.getElementById('aeAuthPublishHint').textContent,/Pick/);
w.setAuthMode('register');assert.equal(d.getElementById('authConfirmWrap').hidden,false);assert.equal(d.getElementById('userAuthPassword').minLength,8);
d.getElementById('userAuthUsername').value='Reader';d.getElementById('userAuthPassword').value='password123';d.getElementById('authPasswordConfirm').value='different';
await w.handleUserLogin({preventDefault(){}});assert.equal(calls,0);assert.match(w.lastError,/coinciden/);
d.getElementById('authPasswordConfirm').value='password123';await w.handleUserLogin({preventDefault(){}});assert.equal(calls,1);assert.equal(w.currentUser.id,'reader');assert.equal(d.getElementById('authRecoveryResult').hidden,false);assert.equal(d.getElementById('authRecoveryOutput').value.length,64);assert.equal(d.getElementById('userAuthPassword').value,'');
w.finishRecoveryCode();assert.equal(w.closed,true);assert.equal(publicationOpens,1,'Registration resumes the requested Pick');assert.equal(d.getElementById('aeAuthPublishHint').hidden,true);assert.equal(d.getElementById('authRecoveryOutput').value,'');
await w.aeRequestPublication('take',()=>publicationOpens++);assert.equal(publicationOpens,2,'Logged-in users open a composer directly');w.setAuthMode('recover');assert.equal(d.getElementById('authRecoveryCode').required,true);w.setAuthMode('login');assert.equal(d.getElementById('authRecoveryCode').required,false);assert.equal(d.getElementById('userAuthPassword').minLength,1);
// The approved access screen opens directly, with registration and recovery
// reachable from the same form rather than a separate acknowledgment dialog.
assert.equal(d.getElementById('aeAuthIntroNotice'),null);
assert.equal(d.getElementById('aeAuthIntroModal'),null);
assert.equal(d.getElementById('camAuthLoginTab').getAttribute('aria-pressed'),'true');
assert.equal(d.getElementById('camAuthRegisterTab').getAttribute('aria-pressed'),'false');
const recovery=d.getElementById('camAuthRecoveryOptions');
assert.equal(recovery.hidden,false);
recovery.open=true;
w.setAuthMode('recover');
assert.equal(recovery.hidden,true);
assert.equal(recovery.open,false);
assert.equal(d.getElementById('camAuthBackToLogin').hidden,false);
assert.equal(d.getElementById('authRecoveryCode').required,true);
w.setAuthMode('register');
assert.equal(d.getElementById('camAuthRegisterTab').getAttribute('aria-pressed'),'true');
assert.equal(d.getElementById('camAuthLoginTab').getAttribute('aria-pressed'),'false');
assert.equal(d.getElementById('camAuthBackToLogin').hidden,true);
w.setAuthMode('code');
assert.equal(d.getElementById('authRecoveryCode').required,false);
assert.equal(d.getElementById('authPasswordConfirm').required,false);
assert.equal(d.getElementById('camAuthBackToLogin').hidden,false);
w.setAuthMode('login');
assert.equal(recovery.hidden,false);
assert.equal(d.getElementById('authPasswordConfirm').required,false);
const eye=d.getElementById('authShowPassword');
w.toggleAuthPassword();
assert.equal(d.getElementById('userAuthPassword').type,'text');
assert.equal(eye.getAttribute('aria-label'),'Ocultar contraseña');
assert.equal(eye.getAttribute('aria-pressed'),'true');
assert.ok(eye.querySelector('svg'),'Visibility changes preserve the eye control');
w.clearAuthSecrets();
assert.equal(d.getElementById('userAuthPassword').type,'password');
assert.equal(eye.getAttribute('aria-pressed'),'false');
assert.equal(eye.getAttribute('aria-label'),'Mostrar contraseña');
assert.equal(recovery.open,false);

// The recovery code and the two answers travel only in the relevant requests.
const field=id=>d.getElementById(id);
const submit=()=>w.handleUserLogin({preventDefault(){}});
const credentials=()=>{
 field('userAuthUsername').value='Reader';
 field('userAuthPassword').value=field('authPasswordConfirm').value='password123';
};
const pair=()=>{field('authAnswer1').value='Puebla';field('authAnswer2').value='Atlas';};
let lastRequest,challenge=['city','team'];
w.db.auth.getSession=async()=>({data:{session:{access_token:'enrollment-session'}}});
w.fetch=async(_,options)=>{
 const body=JSON.parse(options.body);
 lastRequest={body,bearer:options.headers.Authorization};
 const result={
  register:{username:'reader',created:true,session:{access_token:'a',refresh_token:'b'},recovery_code:'c'.repeat(64)},
  enroll:{questions_saved:true},questions:{questions_saved:true},challenge:{questions:challenge},
  recover:{username:'reader',recovered:true,recovery_code:'d'.repeat(64)}
 }[body.action];
 return {ok:true,json:async()=>result};
};
sessionUser=null;
await w.aeRequestPublication('take',()=>publicationOpens++);
w.setAuthMode('register');credentials();await submit();w.finishRecoveryCode();
assert.equal(field('authRecoveryOutput').value,'');
assert.equal(field('authQuestions').hidden,false);
assert.equal(field('authSkipQuestions').hidden,false);
assert.equal(field('userAuthPassword').required,false);
assert.equal(field('authQuestion1').value,'city');
assert.equal(field('authQuestion2').value,'team');
assert.equal(field('authQuestion1').options[1].disabled,true);
pair();field('authQuestion1').value='pet';w.syncAuthQuestions(1);
assert.equal(field('authAnswer1').value,'');
pair();await submit();
assert.equal(lastRequest.bearer,'Bearer enrollment-session');
assert.deepEqual(lastRequest.body,{action:'enroll',username:'reader',questions:['pet','team'],answers:['Puebla','Atlas']});
assert.equal(field('authQuestionsSaved').hidden,false);
assert.equal(field('authAnswer1').value,'');
assert.equal(field('authAnswer2').value,'');
w.finishAuthQuestions();assert.equal(publicationOpens,3);

w.setAuthMode('questions');credentials();pair();await submit();
assert.equal(lastRequest.body.action,'questions');assert.equal(lastRequest.body.password,'password123');
assert.equal(field('userAuthPassword').value,'');w.finishAuthQuestions();

w.setAuthMode('recover');field('authRecoveryCode').value='c'.repeat(64);await submit();
assert.deepEqual(lastRequest.body,{action:'challenge',username:'reader',recovery_code:'c'.repeat(64)});
assert.equal(field('authQuestion1').hidden,true);
assert.equal(field('authAnswer2').required,true);
assert.equal(field('authPrompt1').textContent,'¿En qué ciudad naciste?');
assert.equal(field('authPrompt2').textContent,'¿Cuál es tu equipo favorito?');
credentials();field('authAnswer1').value='Puebla';await submit();
assert.equal(lastRequest.body.action,'challenge','A single answer never submits');
pair();await submit();
assert.deepEqual(lastRequest.body,{action:'recover',username:'reader',password:'password123',recovery_code:'c'.repeat(64),answers:['Puebla','Atlas']});
assert.equal(field('authRecoveryOutput').value,'d'.repeat(64));
assert.equal(field('authRecoveryCode').value,'');w.finishRecoveryCode();
challenge=[];w.setAuthMode('recover');field('authRecoveryCode').value='d'.repeat(64);await submit();
assert.equal(field('authQuestions').hidden,true);
assert.equal(field('authAnswer2').required,false);
credentials();await submit();assert.equal(lastRequest.body.action,'recover');assert.ok(!('answers' in lastRequest.body));
w.finishRecoveryCode();
w.setAuthMode('questions');pair();w.toggleAuthAnswers();w.clearAuthSecrets();
assert.equal(field('authAnswer1').type,'password');assert.equal(field('authAnswer2').value,'');
console.log('PASS: login, registration, recovery codes, optional questions, both answers, privacy and pending publication.');
await w.happyDOM.close();
