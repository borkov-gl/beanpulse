(function () {
  'use strict';
  const byId = id => document.getElementById(id);
  const audio = byId('music'), play = byId('pb'), icon = byId('pi'), volume = byId('vol');
  const status = byId('musicStatus'), video = byId('av');
  const errorBox = byId('videoError'), videoStatus = byId('videoStatus'), retry = byId('vr');
  const track = {src: 'assets/evening-blend.mp3', names: ['Вечерний кофе', 'Evening Blend', 'Кешкі кофе']};
  const messages = {
    label: ['Фоновая AI-музыка','Background AI music','Фондық AI-музыка'],
    play: ['Включить музыку','Play music','Музыканы қосу'],
    pause: ['Поставить музыку на паузу','Pause music','Музыканы кідірту'],
    volume: ['Громкость','Volume','Дыбыс деңгейі'],
    paused: ['Пауза','Paused','Кідіртілді'],
    playing: ['Играет','Playing','Ойнатылуда'],
    loading: ['Загрузка…','Loading…','Жүктелуде…'],
    error: ['Ошибка — повторить','Error — retry','Қате — қайталау'],
    video: ['Видео о BeanPulse: обзор работы сайта','BeanPulse video: site walkthrough','BeanPulse бейнесі: сайт жұмысына шолу'],
    videoError: ['Видео не загрузилось. Попробуйте ещё раз.','The video could not load. Please try again.','Бейне жүктелмеді. Қайта көріңіз.'],
    stalled: ['Загрузка видео прервалась.','Video loading stalled.','Бейненің жүктелуі тоқтады.'],
    retry: ['Повторить','Retry','Қайталау'],
    galleryTitle: ['Атмосфера кофейни','Café atmosphere','Кофехана атмосферасы'],
    galleryNote: ['Иллюстрации, созданные ИИ для учебного проекта.','AI-generated illustrations for this student project.','Оқу жобасына арнап ЖИ жасаған иллюстрациялар.'],
    fallback: ['Фото недоступно','Photo unavailable','Фото қолжетімсіз'],
    cafe: ['Бариста за стойкой уютной кофейни','Barista behind the counter of a cozy café','Жайлы кофехана сөресінің артындағы бариста'],
    latte: ['Капучино с рисунком из молочной пены','Cappuccino with latte art','Сүт көбігіндегі өрнегі бар капучино'],
    guests: ['Гости общаются за чашкой кофе','Guests chatting over coffee','Кофе үстінде әңгімелескен қонақтар'],
    service: ['Бариста подаёт чашку кофе гостю','Barista serving coffee to a guest','Қонаққа кофе ұсынып тұрған бариста'],
    review: ['Гость со смартфоном за столиком кофейни','Guest using a smartphone at a café table','Кофехана үстелінде смартфон пайдаланып отырған қонақ'],
    barista: ['Бариста готовит напитки у кофемашины','Barista preparing drinks at an espresso machine','Кофе машинасында сусын дайындап тұрған бариста']
  };
  const lang = () => ({ru:0,en:1,kk:2}[document.documentElement.lang] || 0);
  const tr = k => messages[k][lang()];
  const setText = (el, value) => { if (el.textContent !== value) el.textContent = value; };
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem('bp-music-v1') || '{}') || {}; } catch (_) {}
  let level = typeof saved.volume === 'number' && Number.isFinite(saved.volume) ? Math.max(0,Math.min(1,saved.volume)) : .5;
  let resumeAt = (saved.source === track.src || saved.track === 1) && Number.isFinite(saved.time) ? Math.max(0,saved.time) : 0;
  let state = 'paused', requested = false, operation = 0, videoError = 'videoError', stallTimer = 0;
  let lastSave = 0, audioTimer = 0, resettingVideo = false, videoRequested = false;
  function clearAudioTimer(){clearTimeout(audioTimer);audioTimer=0;}
  function watchAudio(){clearAudioTimer();audioTimer=setTimeout(()=>{if(requested && state==='loading'){operation++;requested=false;audio.pause();setState('error');save();}},12000);}
  const playSvg = '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2l10 6-10 6z" fill="currentColor"/></svg>';
  const pauseSvg = '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 2h4v12H3zM9 2h4v12H9z" fill="currentColor"/></svg>';
  const imgs = [...document.querySelectorAll('img[data-photo]')];
  function localize() {
    setText(byId('musicLabel'),tr('label'));
    setText(status,tr(state)+' · '+track.names[lang()]);
    play.setAttribute('aria-label',tr(requested?'pause':'play'));
    play.setAttribute('aria-pressed',String(requested));
    volume.setAttribute('aria-label',tr('volume'));
    video.setAttribute('aria-label',tr('video'));
    setText(videoStatus,tr(videoError)); setText(retry,tr('retry'));
    setText(byId('galleryTitle'),tr('galleryTitle')); setText(byId('galleryNote'),tr('galleryNote'));
    imgs.forEach(img=>img.alt=tr(img.dataset.fallback?'fallback':img.dataset.photo));
  }
  function setState(value) {
    state=value;
    const svg=requested?pauseSvg:playSvg;
    if(icon.innerHTML!==svg) icon.innerHTML=svg;
    localize();
  }
  function save() {
    try { localStorage.setItem('bp-music-v1',JSON.stringify({source:track.src,volume:level,time:audio.readyState?audio.currentTime:resumeAt,playing:requested})); } catch (_) {}
  }
  function setVolume() {
    audio.volume=level; volume.value=Math.round(level*100); save();
  }
  function loadTrack(time=0) {
    resumeAt=time; audio.src=track.src;
    audio.load(); localize(); save();
  }
  function stop() {
    operation++; requested=false; clearAudioTimer(); audio.pause(); setState('paused'); save();
  }
  function start() {
    const token=++operation, retrying=state==='error';
    requested=true; setState('loading'); watchAudio();
    if (!audio.getAttribute('src') || audio.error || retrying) loadTrack(audio.readyState?audio.currentTime:resumeAt);
    const promise=audio.play();
    if (promise && typeof promise.catch==='function') promise.catch(()=>{
      if(token!==operation) return;
      requested=false; clearAudioTimer(); setState('error'); save();
    });
    save();
  }
  audio.addEventListener('loadedmetadata',()=>{
    if(resumeAt>0 && Number.isFinite(audio.duration)) {
      try {audio.currentTime=Math.min(resumeAt,Math.max(0,audio.duration-.1));} catch (_) {}
    }
    resumeAt=0;
  });
  audio.addEventListener('playing',()=>{clearAudioTimer();if(requested)setState('playing');else audio.pause();save();});
  ['waiting','stalled'].forEach(name=>audio.addEventListener(name,()=>{if(requested){setState('loading');watchAudio();}}));
  audio.addEventListener('pause',()=>{if(!requested&&state!=='error')setState('paused');save();});
  audio.addEventListener('error',()=>{operation++;requested=false;clearAudioTimer();setState('error');save();});
  audio.addEventListener('timeupdate',()=>{if(Date.now()-lastSave>1500){lastSave=Date.now();save();}});
  play.addEventListener('click',()=>{if(requested)stop();else start();});
  volume.addEventListener('input',()=>{level=Number(volume.value)/100;setVolume();});
  window.addEventListener('pagehide',save);
  setVolume(); setState('paused'); // Never resume sound on page load, even if the previous session was playing.

  // All photo assets are local. A second failure leaves native alt text and the theme-colored frame.
  imgs.forEach(img=>{
    const fallback=()=>{
      if(img.dataset.fallback){img.dataset.unavailable='true';return;}
      img.dataset.fallback='true';img.alt=tr('fallback');img.src='assets/photo-fallback.webp';
    };
    img.addEventListener('error',fallback);
    if(img.complete && !img.naturalWidth) fallback();
  });
  function clearStall(){clearTimeout(stallTimer);stallTimer=0;}
  function onAbout(){return location.hash==='#about'&&!document.querySelector('[data-page="about"]').hidden;}
  function failVideo(key){
    clearStall();videoRequested=false;resettingVideo=false;videoError=key;video.pause();errorBox.hidden=false;localize();
  }
  function watchStall(){
    clearStall();
    if(onAbout()&&!video.paused)stallTimer=setTimeout(()=>{
      if(onAbout()&&!video.paused&&video.readyState<3)failVideo('stalled');
    },8000);
  }
  video.addEventListener('error',()=>failVideo('videoError'));
  video.addEventListener('stalled',watchStall);
  video.addEventListener('waiting',watchStall);
  video.addEventListener('emptied',()=>{clearStall();if(onAbout()&&videoRequested&&!resettingVideo)failVideo('stalled');});
  video.addEventListener('loadedmetadata',()=>{resettingVideo=false;});
  ['playing','canplay','pause','loadeddata','seeked'].forEach(name=>video.addEventListener(name,clearStall));
  video.addEventListener('pause',()=>{if(video.readyState>0&&!resettingVideo)videoRequested=false;});
  video.addEventListener('play',()=>{if(!onAbout())video.pause();else {videoRequested=true;if(requested)stop();watchStall();}});
  function leaveAbout(){
    if(location.hash!=='#about'||document.hidden){videoRequested=false;clearStall();video.pause();}
  }
  window.addEventListener('hashchange',leaveAbout);
  document.addEventListener('visibilitychange',leaveAbout);
  retry.addEventListener('click',()=>{
    errorBox.hidden=true;clearStall();resettingVideo=true;videoRequested=true;
    video.load();
    const p=video.play();
    if(p&&typeof p.catch==='function')p.catch(e=>{if(e.name!=='AbortError'&&onAbout())failVideo('videoError');});
  });
  if(video.error)failVideo('videoError');
  new MutationObserver(localize).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  localize();
})();
