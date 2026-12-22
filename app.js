
(function(){
  document.documentElement.classList.add('js');
  var entries=[].slice.call(document.querySelectorAll('.entry'));
  var track=document.getElementById('track');
  var fill=document.getElementById('fill');
  var yearEl=document.getElementById('year');
  var nowEl=document.getElementById('now');
  var spanFill=document.getElementById('spanfill');
  var TOP=2026, BOTTOM=1991, ticking=false, lastLabel='';

  function update(){
    ticking=false;
    var mid=window.innerHeight*0.45;
    var active=null, p=0;
    entries.forEach(function(e){
      var r=e.getBoundingClientRect();
      var reached=r.top<=mid;
      e.classList.toggle('reached',reached);
      if(reached){active=e; p=Math.min(1,Math.max(0,(mid-r.top)/r.height));}
    });
    var t=track.getBoundingClientRect();
    fill.style.height=Math.min(t.height,Math.max(0,mid-t.top))+'px';
    var y=TOP, label=entries[0].dataset.label;
    if(active){
      var end=parseFloat(active.dataset.end), start=parseFloat(active.dataset.start);
      y=end-(end-start)*p;
      label=active.dataset.label;
      if(active===entries[entries.length-1] && p>=1){y=BOTTOM;}
    }
    var shown=Math.min(TOP,Math.max(BOTTOM,Math.floor(y)));
    if(yearEl.textContent!=String(shown)) yearEl.textContent=shown;
    if(label!==lastLabel){nowEl.textContent=label; lastLabel=label;}
    spanFill.style.width=((TOP-y)/(TOP-BOTTOM)*100)+'%';
  }
  function onScroll(){ if(!ticking){ticking=true; requestAnimationFrame(update);} }
  window.addEventListener('scroll',onScroll,{passive:true});
  window.addEventListener('resize',onScroll);
  update();
})();



/* pointers: type the detail in, growing the section as it goes */
(function(){
  var reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var pts=[].slice.call(document.querySelectorAll('.pt'));
  pts.forEach(function(li){
    var p=li.querySelector('.full-text');
    li._text=p.textContent.trim(); p.textContent='';
    li._outer=li.querySelector('.full'); li._p=p; li._head=li.querySelector('.pt-head');
  });
  function fit(li){ li._outer.style.height=li._p.offsetHeight+'px'; }
  function expand(li,delay){
    if(li._open) return; li._open=true; li.classList.add('open');
    li._head.setAttribute('aria-expanded','true');
    clearTimeout(li._wait); cancelAnimationFrame(li._raf);
    if(reduce){ li._p.textContent=li._text; li._outer.style.height='auto'; return; }
    li._wait=setTimeout(function(){
      var text=li._text, len=text.length, i=0;
      var secs=Math.min(1.6,Math.max(.7,len/800)), perFrame=Math.max(1,Math.ceil(len/(secs*60)));
      var caret=document.createElement('span'); caret.className='caret';
      li._outer.style.height=li._outer.offsetHeight+'px';
      (function step(){
        if(!li._open) return;
        i=Math.min(len,i+perFrame);
        li._p.textContent=text.slice(0,i); li._p.appendChild(caret);
        fit(li);
        if(i<len){ li._raf=requestAnimationFrame(step); }
        else { setTimeout(function(){ if(li._open){ caret.remove(); fit(li);} },500); }
      })();
    },delay||0);
  }
  function collapse(li){
    if(!li._open) return; li._open=false; li.classList.remove('open');
    li._head.setAttribute('aria-expanded','false');
    clearTimeout(li._wait); cancelAnimationFrame(li._raf);
    var o=li._outer;
    o.style.transition='height .35s cubic-bezier(.4,0,.2,1)';
    o.style.height=o.offsetHeight+'px'; o.offsetHeight;
    o.style.height='0px';
    setTimeout(function(){ if(!li._open){ li._p.textContent=''; } o.style.transition=''; },380);
  }
  function syncView(entry){
    var all=entry.querySelectorAll('.pt'), open=entry.querySelectorAll('.pt.open').length;
    var detailed=all.length>0 && open===all.length, b=entry.querySelector('.v-toggle');
    if(!b) return;
    b.setAttribute('aria-pressed',detailed);
    b.textContent=detailed?'Collapse all':'Expand all';
  }
  var touchOnly=window.matchMedia('(hover: none)').matches||window.matchMedia('(pointer: coarse)').matches;
  var peeked=null, mouseY=null, mouseX=null, settle=null, ticking=false;
  function entryOf(li){ return li.closest('.entry'); }
  function release(li){ /* collapse a hover-opened pointer unless it was pinned by a click */
    if(li && li._open && !li._pinned){ collapse(li); syncView(entryOf(li)); }
  }
  function nearest(){
    if(mouseY===null) return null;
    var best=null, bd=1e9;
    pts.forEach(function(li){
      var list=li.parentElement.getBoundingClientRect();
      if(mouseY<list.top-18||mouseY>list.bottom+18) return;   /* y only: x is ignored */
      var r=li.getBoundingClientRect();
      var d=mouseY<r.top?r.top-mouseY:(mouseY>r.bottom?mouseY-r.bottom:0);
      if(d<bd){ bd=d; best=li; }
    });
    return best;
  }
  var overProfile=false;
  function follow(){
    if(overProfile) return;
    var li=nearest();
    if(!li || li===peeked) return;
    if(peeked && peeked!==li) release(peeked);
    peeked=li;
    if(!li._open){ li._pinned=false; expand(li,0); syncView(entryOf(li)); }
  }
  /* a pointer scrolled out above the viewport folds away instantly, and the scroll position is corrected so the view does not move */
  function foldPast(){
    if(overProfile) return;
    var shift=0;
    pts.forEach(function(li){
      if(!li._open||li._pinned) return;
      var r=li.getBoundingClientRect();
      if(r.bottom<0){
        var h=li._outer.offsetHeight;
        li._open=false; li.classList.remove('open'); li._head.setAttribute('aria-expanded','false');
        clearTimeout(li._wait); cancelAnimationFrame(li._raf);
        li._outer.style.transition=''; li._outer.style.height='0px'; li._p.textContent='';
        shift+=h; if(peeked===li) peeked=null; syncView(entryOf(li));
      }
    });
    if(shift) window.scrollTo({top:window.scrollY-shift,behavior:'instant'});
  }
  window.addEventListener('pointermove',function(e){
    if(e.pointerType==='touch') return;
    mouseX=e.clientX; mouseY=e.clientY;
    var t=e.target, was=overProfile;
    overProfile=!!(t&&t.closest&&t.closest('#profile,#ptab'));
    if(was&&!overProfile){ clearTimeout(settle); settle=setTimeout(function(){ foldPast(); follow(); },120); }
    if(overProfile) return;
    if(!ticking){ ticking=true; requestAnimationFrame(function(){ ticking=false; follow(); }); }
  },{passive:true});
  window.addEventListener('scroll',function(){
    foldPast();
    clearTimeout(settle);
    settle=setTimeout(function(){
      if(touchOnly){ mouseX=window.innerWidth/2; mouseY=window.innerHeight/2; } /* phones: follow the middle of the screen */
      follow();
    },touchOnly?220:160);
  },{passive:true});
  pts.forEach(function(li){
    var entry=entryOf(li);
    function toggle(){
      if(li._open && li._pinned){ li._pinned=false; collapse(li); if(peeked===li) peeked=null; }
      else if(li._open){ li._pinned=true; }            /* click on a hover-opened pointer keeps it open */
      else { li._pinned=true; expand(li,0); }
      syncView(entry);
    }
    li._head.addEventListener('click',toggle);
    li._head.addEventListener('keydown',function(e){ if(e.key==='Enter'||e.key===' '){e.preventDefault();toggle();} });
  });
  document.querySelectorAll('.v-toggle').forEach(function(b){
    var entry=b.closest('.entry');
    b.addEventListener('click',function(){
      var list=[].slice.call(entry.querySelectorAll('.pt'));
      if(b.getAttribute('aria-pressed')==='true'){
        list.forEach(function(li){ li._pinned=false; collapse(li); if(peeked===li) peeked=null; });
      } else {
        var k=0; list.forEach(function(li){ li._pinned=true; if(!li._open){ expand(li,k*170); k++; } });
      }
      syncView(entry);
    });
  });
})();

/* profile: hero title morphs into the profile box once scrolled past */
(function(){
  var panel=document.getElementById('profile'), tab=document.getElementById('ptab'),
      closeBtn=document.getElementById('p-close'), link=document.getElementById('skills-link'),
      h1=document.querySelector('.hero h1'), pName=panel.querySelector('.p-name');
  var reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var open=false, by=null, animating=false, morphDone=false, openedAt=0, hideTimer=null;
  var EASE='cubic-bezier(.65,0,.35,1)', DUR=650, HIDE_AFTER=700;

  function heroGone(){ return h1.getBoundingClientRect().bottom < 150; }
  function setState(o,source){
    open=o; by=o?source:null;
    document.body.classList.toggle('p-collapsed',!o);
    tab.setAttribute('aria-expanded',o); tab.classList.remove('peek');
    if(o) openedAt=window.scrollY;
  }
  function textRect(el){ var r=document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect(); }

  function slide(o,source,focus){            // edge open / close, no morph
    panel.classList.remove('no-anim');
    panel.classList.toggle('is-open',o); pName.style.opacity='';
    setState(o,source);
    if(focus) (o?panel:tab).focus({preventScroll:true});
  }

  function morph(toPanel){
    if(reduce){ panel.classList.add('no-anim'); panel.classList.toggle('is-open',toPanel); h1.classList.toggle('is-flown',toPanel); setState(toPanel,'morph'); return; }
    animating=true;
    panel.classList.add('no-anim','is-open');           // lay out at final spot to measure
    var from=textRect(h1), to=textRect(pName);
    var ghost=document.createElement('div'); ghost.className='morph-ghost'; ghost.setAttribute('aria-hidden','true');
    var cs=getComputedStyle(h1);
    ['fontFamily','fontSize','fontWeight','letterSpacing','lineHeight','color'].forEach(function(k){ghost.style[k]=cs[k];});
    ghost.textContent=h1.textContent;
    ghost.style.left=from.left+'px'; ghost.style.top=from.top+'px';
    document.body.appendChild(ghost);
    var g=ghost.getBoundingClientRect();
    var s=to.width/g.width, dx=to.left-g.left, dy=to.top-g.top - (g.height*s - to.height)/2;
    var big='translate(0,0) scale(1)', small='translate('+dx+'px,'+dy+'px) scale('+s+')';
    var shut='inset(0 0 100% 0)', full='inset(0 0 0 0)';
    h1.classList.add('is-flown'); pName.style.opacity='0';
    if(toPanel) setState(true,'morph');
    ghost.animate([{transform:toPanel?big:small},{transform:toPanel?small:big}],{duration:DUR,easing:EASE,fill:'forwards'});
    var a=panel.animate([{clipPath:toPanel?shut:full,opacity:toPanel?.4:1},{clipPath:toPanel?full:shut,opacity:toPanel?1:.4}],{duration:DUR,easing:EASE});
    a.onfinish=function(){
      ghost.remove();
      if(toPanel){ pName.style.opacity=''; }
      else { panel.classList.remove('is-open'); h1.classList.remove('is-flown'); pName.style.opacity=''; setState(false); }
      requestAnimationFrame(function(){ panel.classList.remove('no-anim'); animating=false; sync(); });
    };
  }

  function sync(){
    if(animating) return;
    var gone=heroGone();
    if(gone){
      // the title morph runs once per visit: the first time the title is scrolled past
      if(!morphDone){ morphDone=true; if(!open) morph(true); return; }
      if(open && Math.abs(window.scrollY-openedAt)>HIDE_AFTER){ slide(false); }
    } else {
      // back at the top: show the title again, without any reverse transition
      h1.classList.remove('is-flown');
      if(by==='morph') by='manual';
    }
  }
  window.addEventListener('scroll',function(){ requestAnimationFrame(sync); },{passive:true});

  document.addEventListener('mousemove',function(e){
    if(open||animating) return;
    var near=e.clientX>window.innerWidth-90 && e.clientY<window.innerHeight/2;
    if(near){ clearTimeout(hideTimer); tab.classList.add('peek'); }
    else if(tab.classList.contains('peek')){ clearTimeout(hideTimer); hideTimer=setTimeout(function(){tab.classList.remove('peek');},500); }
  });
  tab.addEventListener('click',function(){ if(!animating) slide(true,'manual',true); });
  closeBtn.addEventListener('click',function(){ if(!animating) slide(false,null,true); });
  link.addEventListener('click',function(e){ e.preventDefault(); if(animating) return;
    if(!open) slide(true,'manual',true);
    var s=panel.querySelector('.p-sec'); if(s) panel.scrollTop=s.offsetTop-12; });
  document.addEventListener('keydown',function(e){ if(e.key==='Escape' && open && !animating) slide(false,null,true); });

  panel.classList.add('no-anim'); panel.classList.remove('is-open'); setState(false);
  requestAnimationFrame(function(){ panel.classList.remove('no-anim'); sync(); });
})();
