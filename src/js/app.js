importScripts = undefined; // avoid worker environment issues in demo
// Main UI logic
(async function(){
  const FALLBACK_LESSONS = [
    { id: 'l1', title: 'Numbers & Arithmetic', language: 'Hindi/English', content: 'Basic numbers, addition, subtraction.' },
    { id: 'l2', title: 'Fractions', language: 'Hindi/English', content: 'Introduction to fractions and exercises.' }
  ];
  const FALLBACK_QUIZZES = [
    { id: 'q1', lessonId: 'l1', questions: [ { q: '2+3=?', options: ['3','4','5','6'], answer: 2 } ] },
    { id: 'q2', lessonId: 'l2', questions: [ { q: '1/2 + 1/4 = ?', options: ['3/4','2/4','1/4','1'], answer: 0 } ] }
  ];
  // load sample data and cache into idb if not present
  async function fetchAndCache() {
    try {
      if (window.__simulate_offline) throw new Error('Simulated offline');
      const res = await fetch('/public/sample-data/lessons.json');
      const lessons = await res.json();
      await saveLessons(lessons);
    } catch(e) {
      try {
        const cached = await caches.match('/public/sample-data/lessons.json');
        if (cached) {
          const lessons = await cached.json();
          await saveLessons(lessons);
          return;
        }
      } catch(_){ }
      await saveLessons(FALLBACK_LESSONS);
    }
  }

  // initial
  await fetchAndCache();
  const netEl = document.getElementById('net');
  const offlineBanner = document.getElementById('offline-banner');
  const toastEl = document.getElementById('toast');
  let deferredPrompt;
  // PWA install prompt
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    const btn = document.getElementById('install-app');
    if (btn) {
      btn.style.display = 'inline-block';
      btn.onclick = async () => {
        btn.disabled = true;
        deferredPrompt.prompt();
        await deferredPrompt.userChoice;
        btn.style.display = 'none';
        deferredPrompt = null;
      };
    }
  });
  function toast(msg){ if(!toastEl) return; toastEl.textContent = msg; toastEl.style.display='block'; clearTimeout(toastEl.__t); toastEl.__t = setTimeout(()=> toastEl.style.display='none', 2000); }
  function updateNetwork() { 
    netEl.textContent = navigator.onLine ? 'Online' : 'Offline';
    netEl.className = navigator.onLine ? 'online' : 'offline';
    if (offlineBanner) offlineBanner.style.display = (navigator.onLine && !window.__simulate_offline) ? 'none' : 'block';
  }
  window.addEventListener('online', updateNetwork);
  window.addEventListener('offline', updateNetwork);
  updateNetwork();

  const lessonList = document.getElementById('lesson-list');
  const lessonReader = document.getElementById('lesson-reader');
  const quizSection = document.getElementById('quiz');
  const outboxList = document.getElementById('outbox-list');

  async function loadLessons(){
    const lessons = await getAllLessons();
    if(!lessons || lessons.length===0){ 
      lessonList.innerHTML = '<div class="card">No lessons cached.</div>'; 
      return; 
    }
    lessonList.innerHTML = '';
    for(const l of lessons){
      const div = document.createElement('div');
      div.className='card lesson-card';
      const desc = l.description || (l.content ? String(l.content).slice(0,120) + '…' : '');
      div.innerHTML = `
        <h3>${l.title}</h3>
        <p>${desc}</p>
        <div class="actions">
          <button data-id="${l.id}" class="open-lesson primary">Open Lesson</button>
          <button data-id="${l.id}" class="start-quiz ghost">Start Quiz</button>
        </div>
      `;
      lessonList.appendChild(div);
    }
    document.querySelectorAll('.open-lesson').forEach(b=>b.addEventListener('click', openLesson));
    document.querySelectorAll('.start-quiz').forEach(b=>b.addEventListener('click', (e)=>{
      e.stopPropagation();
      startQuiz(e.target.dataset.id);
    }));
    renderAIRecommendation();
  }

  async function openLesson(e){
    const id = e.target.dataset.id;
    const lessons = await getAllLessons();
    const l = lessons.find(x=>x.id===id);
    document.getElementById('lesson-title').textContent = l.title;
    document.getElementById('lesson-content').innerHTML = l.content || '';
    document.getElementById('lesson-reader').style.display='block';
    document.getElementById('lessons').style.display='none';
    document.getElementById('start-quiz').onclick = ()=> startQuiz(l.id);
  }

  document.getElementById('back').addEventListener('click', ()=>{
    document.getElementById('lesson-reader').style.display='none';
    document.getElementById('lessons').style.display='block';
  });

  // Simple quiz starter (reads quizzes.json)
  async function startQuiz(lessonId){
    try {
      if (window.__simulate_offline) throw new Error('Simulated offline');
      const res = await fetch('/public/sample-data/quizzes.json');
      const quizzes = await res.json();
      const q = quizzes.find(x=>x.lessonId===lessonId);
      if(!q) { alert('No quiz for this lesson.'); return; }
      const qa = q.questions[0];
      const area = document.getElementById('quiz-area');
      area.innerHTML = `
        <div class="card">
          <div class="mt-1">${qa.q}</div>
          ${qa.options.map((opt,i)=>`<label class="quiz-option"><input name="opt" type="radio" value="${i}"> ${opt}</label>`).join('')}
        </div>`;
      document.getElementById('quiz').style.display='block';
      document.getElementById('lesson-reader').style.display='none';
      document.getElementById('submit-quiz').onclick = async ()=>{
        const selected = document.querySelector('input[name="opt"]:checked');
        const ans = selected ? parseInt(selected.value) : -1;
        const submission = { lessonId, question: qa.q, answer: ans, time: Date.now(), synced:false };
        await addToOutbox(submission);
        renderOutbox();
        toast('Saved offline to outbox');
      };
    } catch(e) {
      const quizzes = FALLBACK_QUIZZES;
      const q = quizzes.find(x=>x.lessonId===lessonId);
      if(!q) { alert('No quiz for this lesson.'); return; }
      const qa = q.questions[0];
      const area = document.getElementById('quiz-area');
      area.innerHTML = `
        <div class="card">
          <div class="mt-1">${qa.q}</div>
          ${qa.options.map((opt,i)=>`<label class="quiz-option"><input name="opt" type="radio" value="${i}"> ${opt}</label>`).join('')}
        </div>`;
      document.getElementById('quiz').style.display='block';
      document.getElementById('lesson-reader').style.display='none';
      document.getElementById('submit-quiz').onclick = async ()=>{
        const selected = document.querySelector('input[name="opt"]:checked');
        const ans = selected ? parseInt(selected.value) : -1;
        const submission = { lessonId, question: qa.q, answer: ans, time: Date.now(), synced:false };
        await addToOutbox(submission);
        renderOutbox();
        toast('Saved offline to outbox');
      };
    }
  }

  async function renderOutbox(){
    const all = await getOutbox();
    outboxList.innerHTML = '';
    for(const item of all){
      const li = document.createElement('li');
      const when = item.time ? new Date(item.time).toLocaleString() : (item.timestamp ? new Date(item.timestamp).toLocaleString() : '');
      const label = item.type === 'quiz' ? `Quiz ${item.score !== undefined ? `(${item.score}/${item.total})` : ''}` : 'Submission';
      li.textContent = `${when} • ${label} • lesson ${item.lessonId || ''} ${item.synced ? '(synced)' : '(pending)'}`.trim();
      li.className = item.synced ? 'synced' : 'pending';
      outboxList.appendChild(li);
    }
  }

  // Expose for other modules
  window.renderOutbox = renderOutbox;
  window.addEventListener('outbox-synced', renderOutbox);

  document.getElementById('simulate-offline').addEventListener('click', ()=>{
    // toggle offline simulation by blocking fetch with a flag
    window.__simulate_offline = !window.__simulate_offline;
    updateNetwork();
    toast('Simulation: ' + (window.__simulate_offline ? 'OFFLINE' : 'ONLINE'));
  });

  // initial render
  await loadLessons();
  await renderOutbox();

  // try processing outbox every 10s if online
  setInterval(()=>{ if(navigator.onLine) processOutbox(); }, 10000);

  function renderAIRecommendation(){
    const container = document.getElementById('ai-reco');
    const txt = document.getElementById('ai-reco-text');
    const btn = document.getElementById('ai-reco-open');
    if(!container || !txt || !btn) return;
    getAllLessons().then(lessons => {
      if(!lessons || lessons.length===0){
        txt.textContent = 'No lessons available yet.';
        btn.style.display='none';
        return;
      }
      const rec = lessons.find(l=>l.id==='l2') || lessons[0];
      txt.textContent = `We recommend: ${rec.title}`;
      btn.style.display='inline-block';
      btn.onclick = ()=>{
        const fakeEvent = { target: { dataset: { id: rec.id } } };
        openLesson(fakeEvent);
      };
    });
  }
  window.addEventListener('outbox-synced', ()=> toast('Outbox synced'));
})();
