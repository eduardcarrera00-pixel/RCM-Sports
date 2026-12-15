/* CAM SPORTS · Lo más leído en móvil y desplazamiento de los Takes de Inicio. */
(() => {
  'use strict';
  function setup(){
    const main=document.getElementById('mainContent');
    const trending=document.querySelector('.editorial-trending');
    const community=document.querySelector('.editorial-community');
    if(!main||!trending)return;
    const trendingAnchor=document.createComment('Lo más leído · columna de escritorio');
    // Escritorio (8 nov 2026): si la página abrió en Actualidad, Lo más leído ya está en
    // su hueco; su sitio de la portada es #aeHomeSidebarFeatures, no ese hueco.
    const trendingHome=document.getElementById('aeHomeSidebarFeatures');
    const mobile=window.matchMedia('(max-width: 760px)');
    if(!mobile.matches&&trendingHome&&trending.closest('#aeOpinionsTrendingSlot'))trendingHome.append(trendingAnchor);
    else trending.before(trendingAnchor);
    const footer=document.createElement('aside');
    footer.id='aeHomeTrendingMobileFooter';footer.setAttribute('aria-label','Lo más leído');
    footer.hidden=true;main.append(footer);
    function sync(){
      const home=document.body.classList.contains('ae-is-home');
      if(mobile.matches&&home){
        if(community?.parentNode&&footer.nextElementSibling!==community)community.before(footer);
        if(trending.parentNode!==footer)footer.append(trending);
        footer.hidden=false;
      }else{
        // En Actualidad «Lo más leído» vive en su propio hueco (syncOpinionHighlights);
        // devolverlo aquí lo dejaba oculto dentro de la columna de Inicio.
        const opinions=document.body.classList.contains('ae-is-opinions');
        if(!opinions&&trendingAnchor.nextSibling!==trending)trendingAnchor.after(trending);
        footer.hidden=true;
      }
    }
    // Touch uses native scrolling. Mouse dragging keeps links clickable on taps.
    for(const list of document.querySelectorAll('#camHomeTakesRecent, #aeHomeTakesPositiveList, #aeHomeTakesNegativeList')){
      let drag=null,suppressClick=false;
      list.addEventListener('pointerdown',event=>{
        if(event.pointerType!=='mouse'||event.button!==0||list.scrollWidth<=list.clientWidth)return;
        drag={id:event.pointerId,x:event.clientX,left:list.scrollLeft,moved:false};
        suppressClick=false;
      });
      list.addEventListener('pointermove',event=>{
        if(!drag||drag.id!==event.pointerId)return;
        const delta=event.clientX-drag.x;
        if(!drag.moved&&Math.abs(delta)<5)return;
        if(!drag.moved){drag.moved=true;list.setPointerCapture?.(event.pointerId);list.classList.add('is-dragging');}
        list.scrollLeft=drag.left-delta;event.preventDefault();
      });
      const end=()=>{suppressClick=Boolean(drag?.moved);drag=null;list.classList.remove('is-dragging');};
      list.addEventListener('pointerup',end);list.addEventListener('pointercancel',end);
      list.addEventListener('pointerleave',()=>{if(drag&&!drag.moved)drag=null;});
      list.addEventListener('click',event=>{if(suppressClick){event.preventDefault();event.stopPropagation();suppressClick=false;}},true);
      list.addEventListener('dragstart',event=>event.preventDefault());
      list.addEventListener('keydown',event=>{
        if(event.target!==list||event.ctrlKey||event.metaKey||event.altKey)return;
        const step=(list.firstElementChild?.getBoundingClientRect().width||164)+(parseFloat(getComputedStyle(list).columnGap)||0);
        const destinations={ArrowLeft:list.scrollLeft-step,ArrowRight:list.scrollLeft+step,Home:0,End:list.scrollWidth-list.clientWidth};
        if(!(event.key in destinations))return;
        event.preventDefault();suppressClick=false;list.scrollLeft=destinations[event.key];
      });
    }
    window.camHomeLayout=Object.freeze({sync});sync();
    new MutationObserver(sync).observe(document.body,{attributes:true,attributeFilter:['class']});
    mobile.addEventListener?.('change',sync);window.addEventListener('pageshow',sync);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',setup,{once:true});else setup();
})();
