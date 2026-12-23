/* AE SPORTS — Archivo de noticias, categorías + búsqueda.
 * Reutiliza exclusivamente "articles" de la fuente editorial existente.
 * No consulta tablas extra, no duplica notas ni modifica sus datos.
 * 22 dic 2026: la más nueva en grande y las demás en lista, agrupadas por mes.
 * Al cerrar una nota abierta desde aquí se vuelve al mismo punto de la lista. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const categories = new Set(['Todas','Picks','NFL','Fútbol']);
  const mobile = window.matchMedia('(max-width:760px)');
  let category = 'Todas', term = '', shown = 18, opener = null;
  // place: dónde estaba la lista al abrir una nota (null si la nota no salió de aquí).
  let place = null, stale = false, justReturned = false;
  const simplify = value => String(value || '').normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const normalizeCategory = value =>
    typeof categoryKey === 'function' ? categoryKey(value) : value;
  const allArticles = () => (typeof articles === 'undefined' ? [] : articles);
  const modal = () => $('aeNewsArchiveDialog');
  const element = (tag, text, cls) => {
    const node = document.createElement(tag);
    if(text !== undefined) node.textContent = String(text);
    if(cls) node.className = cls;
    return node;
  };
  function archiveLink(id){
    const url = new URL(location.href);
    url.searchParams.set('article', String(id));
    url.searchParams.delete('comment');
    url.searchParams.delete('pick');
    url.hash = '';
    return url.href;
  }
  function openArticle(article, event){
    if(event && (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey))return;
    event?.preventDefault();
    leaveList(article.id,event?.detail===0);
    if(typeof openArticleModal === 'function')openArticleModal(article.id);
    if(!articleOpen())place=null;
  }
  const articleOpen = () => {
    const reader=$('articleModal');
    return Boolean(reader)&&!reader.classList.contains('hidden');
  };
  function leaveList(id=null,keyboard=false){
    const dialog=modal();
    if(!dialog?.open)return;
    place={top:dialog.scrollTop,id:id==null?null:String(id),keyboard};
    dialog.close();
  }
  function returnToList(){
    const dialog=modal(),from=place;
    place=null;
    if(!dialog||dialog.open||!from)return;
    updateArchivePresentation();
    if(stale)render();
    if(typeof dialog.showModal==='function')dialog.showModal();
    else dialog.setAttribute('open','');
    // Con teclado, el foco vuelve a la nota; al tocar, al título, para que no quede un aro.
    const link=from.keyboard&&from.id?[...dialog.querySelectorAll('.ae-news-archive-card-link')].find(a=>a.dataset.articleId===from.id):null;
    (link||$('aeNewsArchiveTitle'))?.focus({preventScroll:true});
    dialog.scrollTop=from.top;
    justReturned=true;
    setTimeout(()=>{justReturned=false;},0);
  }
  const published = article => {
    const date=new Date(article.createdAt);
    return Number.isNaN(date.getTime())?null:date;
  };
  const monthOf = article => {
    const date=published(article);
    if(!date)return 'Anteriores';
    const name=date.toLocaleDateString('es',{month:'long'});
    return name.charAt(0).toUpperCase()+name.slice(1)+' '+date.getFullYear();
  };
  // En la lista el año ya lo dice el mes; la nota principal lleva la fecha completa.
  const dayOf = (article,lead) => {
    const date=published(article);
    if(lead||!date)return article.date||date?.toLocaleDateString('es')||'';
    return date.toLocaleDateString('es',{day:'numeric',month:'short'});
  };
  function articleCard(article,lead=false){
    const card=element('article',undefined,'ae-news-archive-card'+(lead?' is-lead':''));
    const link=element('a',undefined,'ae-news-archive-card-link');
    link.href=archiveLink(article.id);
    link.dataset.articleId=String(article.id);
    link.addEventListener('click',event=>openArticle(article,event));
    const media=element('span',undefined,'ae-news-archive-card-media');
    if(article.image){
      const img=element('img');
      const pos=key=>{const n=Number(article?.[key]);return Number.isFinite(n)?Math.max(0,Math.min(100,n)):50;};
      const focus=pos('image_focus_x')+'% '+pos('image_focus_y')+'%';
      const zoom=Number(article?.image_zoom_pct);
      const zoomPct=Number.isFinite(zoom)?Math.max(1,Math.min(300,Math.round(zoom))):100;
      img.style.setProperty('--ae-image-focus',focus);
      img.style.setProperty('--ae-image-zoom',String(zoomPct/100));
      img.alt='';img.loading=lead?'eager':'lazy';img.decoding='async';
      img.addEventListener('error',()=>img.remove());
      img.src=article.image;
      media.append(img);
    }
    const copy=element('div',undefined,'ae-news-archive-card-copy');
    copy.append(element(lead?'h3':'h4',article.title||'Sin título','ae-news-archive-card-title'));
    if(lead&&article.summary)copy.append(element('p',article.summary,'ae-news-archive-card-summary'));
    const meta=element('p',undefined,'ae-news-archive-card-meta');
    // Dentro de un deporte, repetirlo en cada nota sobra.
    if(category==='Todas')meta.append(element('span',normalizeCategory(article.category)||'Deportes','ae-news-archive-card-category'),' · ');
    meta.append(dayOf(article,lead));
    copy.append(meta);
    link.append(media,copy);
    card.append(link);
    return card;
  }
  function monthSections(list){
    const sections=[];
    let month='',items=null;
    for(const article of list){
      if(!items||monthOf(article)!==month){
        month=monthOf(article);
        items=element('ul',undefined,'ae-news-archive-month-list');
        const section=element('section',undefined,'ae-news-archive-month');
        section.append(element('h3',month,'ae-news-archive-month-title'),items);
        sections.push(section);
      }
      const item=element('li');
      item.append(articleCard(article));
      items.append(item);
    }
    return sections;
  }
  function render(){
    const grid=$('aeNewsArchiveGrid'),status=$('aeNewsArchiveStatus'),more=$('aeNewsArchiveMore');
    if(!grid||!status||!more)return;
    stale=false;
    const filtered=allArticles()
      .filter(a=>a&&a.id!=null&&(category==='Todas'||normalizeCategory(a.category)===category))
      .filter(a=>!term||simplify([a.title,a.summary,a.category,a.team,a.author].join(' ')).includes(term))
      .sort((a,b)=>new Date(b.createdAt)-new Date(a.createdAt)||String(a.id).localeCompare(String(b.id)));
    const visible=filtered.slice(0,shown);
    // Al buscar no hay nota principal: todos los resultados pesan lo mismo.
    const lead=term?null:visible.shift();
    grid.replaceChildren(...(lead?[articleCard(lead,true)]:[]),...monthSections(visible));
    const total=filtered.length;
    if(total===0){
      grid.append(element('p',term?'No encontramos noticias con esa búsqueda. Prueba otra palabra o categoría.':'Todavía no hay noticias en esta categoría.','ae-news-archive-empty'));
    }
    status.classList.toggle('is-search',Boolean(term));
    const plural=total===1?'noticia':'noticias';
    status.textContent=!total ? 'Sin resultados' : shown<total ? 'Mostrando '+shown+' de '+total+' '+plural : total+' '+plural;
    more.hidden=total<=shown;
    document.querySelectorAll('[data-ae-archive-filter]').forEach(b=>{
      const name=b.dataset.aeArchiveFilter;
      b.setAttribute('aria-pressed',String(name===category));
      // Una categoría sin notas (hoy, Picks) no sale hasta que tenga alguna.
      b.hidden=name!=='Todas'&&name!==category&&!allArticles().some(a=>a&&normalizeCategory(a.category)===name);
    });
  }
  // El archivo de cada deporte en el teléfono es una lista directa de noticias:
  // la categoría ya está definida, por lo que no necesita buscar ni filtrar.
  function updateArchivePresentation(){
    const sportMobile = mobile.matches && (category === 'NFL' || category === 'Fútbol');
    const filters = modal()?.querySelector('.ae-news-archive-filters');
    if(filters) filters.style.display = sportMobile ? 'none' : '';
    const title = $('aeNewsArchiveTitle');
    if(title) title.textContent = sportMobile ? 'Noticias de '+category : 'Todas las noticias';
  }
  function openArchive(requested='Todas',trigger=null){
    const dialog=modal();
    if(!dialog)return;
    opener=trigger||document.activeElement;
    category=categories.has(requested)?requested:'Todas';
    term='';shown=18;place=null;
    const input=$('aeNewsArchiveSearch');
    if(input)input.value='';
    updateArchivePresentation();
    render();
    if(!dialog.open){
      if(typeof dialog.showModal==='function')dialog.showModal();
      else dialog.setAttribute('open','');
    }
    dialog.scrollTop=0;
    // El foco va al título: ni el aro en la × ni el teclado del teléfono encima de las notas.
    $('aeNewsArchiveTitle')?.focus({preventScroll:true});
  }
  window.aeOpenNewsArchive=openArchive;
  window.aeRefreshNewsArchive=()=>{if(modal()?.open)render();else stale=true;};
  function init(){
    mobile.addEventListener('change',()=>{if(modal()?.open)updateArchivePresentation();});
    // La nota se cierra con la ×, Escape, fuera de ella o «atrás»: todas pasan por aquí.
    const reader=$('articleModal');
    if(reader)new MutationObserver(()=>{
      if(articleOpen()){if(modal()?.open)leaveList();}
      else if(place&&$('articleMissing')?.classList.contains('hidden')!==false)returnToList();
    }).observe(reader,{attributes:true,attributeFilter:['class']});
    // Otro «atrás» con la lista abierta la cierra; no deja la página cambiando debajo.
    window.addEventListener('popstate',()=>{
      if(!justReturned&&modal()?.open&&!new URLSearchParams(location.search).has('article'))modal().close();
    });
    document.addEventListener('click',event=>{
      const trigger=event.target.closest('[data-ae-news-category]');
      if(!trigger)return;
      event.preventDefault();
      openArchive(trigger.dataset.aeNewsCategory,trigger);
    });
    document.querySelectorAll('[data-ae-archive-filter]').forEach(button=>
      button.addEventListener('click',()=>{
        category=button.dataset.aeArchiveFilter;
        shown=18;
        render();
      })
    );
    $('aeNewsArchiveSearch')?.addEventListener('input',event=>{
      term=simplify(event.target.value);
      shown=18;
      render();
    });
    $('aeNewsArchiveMore')?.addEventListener('click',()=>{
      shown+=18;
      render();
    });
    $('aeNewsArchiveClose')?.addEventListener('click',()=>modal()?.close());
    modal()?.addEventListener('click',event=>{
      if(event.target===modal())modal()?.close();
    });
    modal()?.addEventListener('close',()=>{
      if(opener?.isConnected && !document.getElementById('articleModal')?.classList.contains('hidden')){
        // Si un artículo se ha abierto, mantener el foco en ese contenido.
        return;
      }
      opener?.focus?.({preventScroll:true});
    });
  }
  // The first archive interaction can happen after DOMContentLoaded.
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});
  else init();
})();