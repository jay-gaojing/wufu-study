(function () {
  'use strict';
  const D = window.STUDY_DATA;
  const STORAGE = 'wufu-study-v1';
  const $ = (selector, root = document) => root.querySelector(selector);
  const esc = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  const icons = {
    book: '<path d="M12 6c-3-2-6-2-9-1v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1Zm0 0v14"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
    cards: '<rect x="6" y="6" width="15" height="15" rx="3"/><path d="M16 3H6a3 3 0 0 0-3 3v10m8-4h5m-5 4h7"/>',
    pen: '<path d="m15 4 5 5M4 20l5-1L21 7a2 2 0 0 0-4-4L5 15l-1 5ZM12 20h8"/>',
    wrong: '<path d="M5 4h13a2 2 0 0 1 2 2v14H7a3 3 0 0 1-3-3V6a2 2 0 0 1 1-2Zm0 12h15M9 8l5 5m0-5-5 5"/>',
    file: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9l-6-6Zm0 0v6h6M8 13h8m-8 4h5"/>',
    search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
    arrow: '<path d="M4 12h16m-6-6 6 6-6 6"/>',
    chevron: '<path d="m9 5 7 7-7 7"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    shuffle: '<path d="M3 5h3c5 0 7 14 12 14h3m-4-4 4 4-4 4M3 19h3c2 0 4-3 6-7s4-7 6-7h3m-4-4 4 4-4 4"/>',
    download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',
    up: '<path d="m6 14 6-6 6 6"/>',
    down: '<path d="m6 10 6 6 6-6"/>',
    flag: '<path d="M5 21V4c5-4 9 4 14 0v10c-5 4-9-4-14 0"/>',
    light: '<path d="M9 18h6m-6 3h6M8 14a6 6 0 1 1 8 0c-1 1-1 2-1 2H9s0-1-1-2ZM12 1v1M2 10h1m18 0h1M4 3l1 1m14 0 1-1"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    leaf: '<path d="M20 3C9 2 3 6 4 14a6 6 0 0 0 10 4c4-4 5-9 6-15ZM4 21l10-11"/>',
    trophy: '<path d="M8 3h8v7a4 4 0 0 1-8 0V3Zm0 2H4v3a4 4 0 0 0 4 4m8-7h4v3a4 4 0 0 1-4 4m-4 2v6m-4 1h8"/>'
  };
  const icon = (name, className = '') => `<svg class="icon ${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
  const nav = [['overview', '学习总览', 'grid'], ['lessons', '工艺精读', 'book'], ['cards', '记忆卡片', 'cards'], ['quiz', '自测练习', 'pen'], ['wrong', '错题本', 'wrong'], ['source', '原文对照', 'file']];
  const typeNames = { single: '单选题', multiple: '多选题', boolean: '判断题', fill: '数值填空', order: '排序题' };
  const topicNames = { all: '全部知识点', main: '生产主流程', aux: '助剂与三单体', environment: '尾气与回收', parameters: '关键参数' };
  const lessonIds = new Set(D.lessons.map(item => item.id));
  const questionIds = new Set(D.questions.map(item => item.id));
  const cardIds = new Set(D.cards.map(item => item.id));
  const freshState = () => ({ version: 1, read: [], mastered: [], difficult: [], wrong: [], attempts: [], notes: {} });
  let state = freshState();
  let storageAvailable = true;
  try {
    const raw = localStorage.getItem(STORAGE);
    if (raw !== null) {
      const value = JSON.parse(raw);
      if (value && value.version === 1) {
        for (const key of ['read', 'mastered', 'difficult', 'wrong']) {
          const allowed = key === 'read' ? lessonIds : (key === 'wrong' ? questionIds : cardIds);
          if (Array.isArray(value[key])) state[key] = [...new Set(value[key].filter(id => allowed.has(id)))];
        }
        if (Array.isArray(value.attempts)) state.attempts = value.attempts.filter(a => a && questionIds.has(a.id) && typeof a.correct === 'boolean' && Number.isFinite(a.at)).slice(-500);
        if (value.notes && typeof value.notes === 'object') {
          for (const id of lessonIds) if (typeof value.notes[id] === 'string') state.notes[id] = value.notes[id].slice(0, 20000);
        }
      }
    }
  } catch { storageAvailable = false; }
  let route = nav.some(item => item[0] === location.hash.slice(1)) ? location.hash.slice(1) : 'overview';
  let lessonId = 'feed';
  let stageId = 'ester1';
  let cardFilter = 'all';
  let cardIndex = 0;
  let cardFlipped = false;
  let quizTopic = 'all';
  let quizType = 'all';
  let quizCount = 10;
  let quiz = null;
  let sourcePage = 98;
  let sourceZoom = 100;
  let toastTimeout;
  let noteTimeout;
  const app = $('#app');
  const percent = (n, total) => total === 0 ? 0 : Math.round(n / total * 100);
  const progress = () => percent(state.read.length, D.lessons.length);
  const sourceLinks = pages => pages.map(page => `<button class="source-chip" data-action="source-modal" data-page="${page}" aria-label="查看原文第 ${page} 页">原文 p.${page}${icon('chevron')}</button>`).join('');
  function toast(message) {
    clearTimeout(toastTimeout);
    const element = $('#toast');
    element.textContent = message;
    element.classList.add('visible');
    toastTimeout = setTimeout(() => element.classList.remove('visible'), 2800);
  }
  function save() {
    try { localStorage.setItem(STORAGE, JSON.stringify(state)); storageAvailable = true; }
    catch { storageAvailable = false; toast('浏览器未能保存记录，本次学习仍可继续。可导出笔记备份。'); }
    const saved = $('#save-status');
    if (saved) saved.innerHTML = `<span class="status-dot ${storageAvailable ? '' : 'unsaved'}"></span>${storageAvailable ? '记录保存在本机' : '当前仅保留本次记录'}`;
  }
  function shuffle(items) {
    const result = [...items];
    for (let i = result.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [result[i], result[j]] = [result[j], result[i]]; }
    return result;
  }
  function go(next) {
    if (!nav.some(item => item[0] === next)) return;
    route = next;
    history.replaceState(null, '', '#' + next);
    render();
    window.scrollTo({ top: 0, behavior: 'instant' });
    $('#main').focus({ preventScroll: true });
  }
  function shell() {
    return `<aside class="sidebar" aria-label="学习导航">
      <a class="brand" href="#overview" data-route="overview"><span class="brand-symbol"><svg viewBox="0 0 36 36" fill="none" aria-hidden="true"><path d="M12 5v6m12-6v6M8 12h20v15q-10 8-20 0V12ZM18 10v20m-5-9h10M8 16H4v9h4m20-9h4v9h-4" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></span><span>工艺研习室<small>把流程学明白</small></span></a>
      <div class="nav-label">我的学习空间</div>
      <nav class="nav-list">${nav.map(([id, label, glyph]) => `<button class="nav-item ${route === id ? 'active' : ''}" data-route="${id}" aria-label="${label}" ${route === id ? 'aria-current="page"' : ''}>${icon(glyph)}<span>${label}</span>${id === 'wrong' && state.wrong.length > 0 ? `<span class="nav-count">${state.wrong.length}</span>` : ''}${id === 'quiz' ? '<span class="nav-mini">练一练</span>' : ''}</button>`).join('')}</nav>
      <div class="sidebar-study"><div class="sidebar-study-icon">${icon('book')}</div><strong>每次理解一点点</strong><p>先理解物料去向，<br>再把关键参数记牢。</p><button class="text-button" data-action="continue">继续学习 ${icon('arrow')}</button></div>
      <div class="sidebar-bottom"><div class="progress-label"><span>精读进度</span><strong>${state.read.length}<span> / ${D.lessons.length}</span></strong></div><div class="progress-track"><span style="width:${progress()}%"></span></div><p>基于你选定的原文 98–103 页</p></div>
    </aside>
    <div class="workspace"><header class="topbar"><div class="breadcrumb"><span class="breadcrumb-home">我的学习</span>${icon('chevron')}<span>${nav.find(item => item[0] === route)[1]}</span></div><div class="topbar-actions"><button class="search-trigger" data-action="search-open" aria-label="搜索知识点或参数">${icon('search')}<span>搜索知识点或参数</span><kbd>/</kbd></button><span id="save-status" class="save-status"><span class="status-dot ${storageAvailable ? '' : 'unsaved'}"></span>${storageAvailable ? '记录保存在本机' : '当前仅保留本次记录'}</span><span class="user-avatar" aria-label="本机学习者">学</span></div></header>
    <main id="main" tabindex="-1">${({ overview: overviewView, lessons: lessonView, cards: cardsView, quiz: quizView, wrong: wrongView, source: sourceView })[route]()}</main>
    <footer class="page-footer"><span>慢慢理解，反复练习。</span><span>资料范围：原文页脚 98–103 页</span></footer></div>`;
  }
  function render() { app.innerHTML = shell(); }
  function heading(title, description, actions = '') {
    return `<div class="page-heading"><div><h1>${title}</h1><p>${description}</p></div>${actions ? `<div class="heading-actions">${actions}</div>` : ''}</div>`;
  }
  function vessel(horizontal, number, active) {
    return `<svg class="vessel ${active ? 'selected' : ''}" viewBox="0 0 112 110" fill="none" aria-hidden="true">${horizontal ? '<path class="vessel-fill" d="M22 35h68a11 11 0 0 1 11 11v24a11 11 0 0 1-11 11H22a11 11 0 0 1-11-11V46a11 11 0 0 1 11-11Z"/><path d="M22 35h68a11 11 0 0 1 11 11v24a11 11 0 0 1-11 11H22a11 11 0 0 1-11-11V46a11 11 0 0 1 11-11Zm9 0v46m50-46v46M24 81v12m64-12v12M56 23v12M4 57h7m90 0h7"/><path class="vessel-liquid" d="M33 63h46v15H33z"/><path d="M40 53h32m-24-8v25m16-25v25"/>' : '<path class="vessel-fill" d="M28 26q28-16 56 0v54q-28 18-56 0V26Z"/><path d="M28 26q28-16 56 0v54q-28 18-56 0V26Zm0 8q28 13 56 0M41 19v-9m30 9v-9M28 53H17m67 0h11M40 87v13m32-13v13"/><path class="vessel-liquid" d="M31 60q25 10 50 0v18q-25 15-50 0V60Z"/><path d="M56 28v48M42 58h28m-23-9 18 19m0-19L47 68"/>'}<circle cx="91" cy="18" r="12" class="vessel-number-bg"/><text x="91" y="22" text-anchor="middle" class="vessel-number">${number}</text></svg>`;
  }
  function overviewView() {
    const stages = [
      { id: 'ester1', label: '第一酯化', value: '约 91%', unit: '酯化率' },
      { id: 'ester2', label: '第二酯化', value: '约 96.5%', unit: '酯化率' },
      { id: 'pre1', label: '第一预缩聚', value: '10 kPa(A)', unit: '操作压力' },
      { id: 'pre2', label: '第二预缩聚', value: '1 kPa(A)', unit: '操作压力' },
      { id: 'finish', label: '终缩聚', value: '1 mbar', unit: '操作压力' }
    ];
    const selected = D.lessons.find(item => item.id === stageId);
    const recent = state.attempts.slice(-20);
    const accuracy = recent.length === 0 ? '尚未自测' : percent(recent.filter(item => item.correct).length, recent.length) + '%';
    return `${heading('五釜工艺学习手册', '先串起流程，再理解细节。今天也把一个知识点学扎实。', `<button class="button secondary" data-route="source">${icon('file')}查看原文</button>`)}
    <section class="intro-banner"><div class="intro-copy"><span class="intro-tag"><span></span> PET 聚酯装置专题</span><h2>从原料，到聚酯熔体。</h2><p>用一张流程图串起五台反应器，<br class="desktop-break">把参数、设备和物料去向放回流程里记。</p><button class="button primary" data-action="continue">${state.read.length === 0 ? '开始学习' : '继续学习'}${icon('arrow')}</button></div><div class="intro-map" aria-hidden="true"><div class="formula-tag formula-pta">PTA<span>精对苯二甲酸</span></div><div class="formula-tag formula-eg">EG<span>乙二醇</span></div><svg viewBox="0 0 380 220" fill="none"><path d="M42 70h92v38m-22 60H64v-26M190 108V67h68v41m-45 60h48v-34m49-6h43" stroke="#9fb2e8" stroke-width="2"/><path d="m347 122 7 6-7 6" stroke="#6686d8" stroke-width="2"/><path d="M112 84q24-15 48 0v73q-24 17-48 0V84Z" fill="#f6f9ff" stroke="#7897e1" stroke-width="2"/><path d="M115 126q21 12 42 0v28q-21 15-42 0v-28Z" fill="#ccdafa"/><path d="M136 82v65m-14-25h28m-38-29q24 13 48 0m-37 72v16m26-16v16m-13-98V58" stroke="#6686d8" stroke-width="2"/><rect x="188" y="107" width="122" height="49" rx="15" fill="#f6f9ff" stroke="#7897e1" stroke-width="2"/><path d="M207 139h84v10h-84z" fill="#b5c9f6"/><path d="M207 109v45m84-45v45m-71-35v25m19-25v25m19-25v25m19-25v25m-64 12v17m72-17v17" stroke="#6686d8" stroke-width="2"/><circle cx="175" cy="51" r="3" fill="#6686d8"/><circle cx="331" cy="80" r="5" fill="#b8caef"/></svg><div class="formula-output">PET<span>聚对苯二甲酸乙二酯</span></div><span class="map-caption">“一头一尾”五釜工艺</span></div></section>
    <div class="overview-stats"><div>${icon('book')}<span><strong>${D.lessons.length}</strong> 个精读单元</span></div><div>${icon('cards')}<span><strong>${D.cards.length}</strong> 张记忆卡片</span></div><div>${icon('pen')}<span><strong>${D.questions.length}</strong> 道原文练习</span></div><div>${icon('check')}<span>最近练习 <strong class="stat-accuracy">${accuracy}</strong></span></div></div>
    <section class="panel flow-panel" aria-labelledby="flow-title"><div class="section-heading"><div><h2 id="flow-title">一条主线，五台反应器</h2><p>点击设备，查看这一步的作用与关键参数</p></div><span class="quiet-tag">交互流程图</span></div>
    <div class="flow-scroll"><div class="reactor-flow"><div class="flow-endpoint"><span class="material-dot"></span><strong>PTA + EG</strong><span>配制浆料</span></div>${stages.map((stage, i) => `<span class="pipe-link">${icon('arrow')}${i === 4 ? '<small>过滤</small>' : ''}</span><button class="reactor-step ${stageId === stage.id ? 'active' : ''}" data-action="select-stage" data-id="${stage.id}" aria-pressed="${stageId === stage.id}">${vessel(i >= 3, i + 1, stageId === stage.id)}<strong>${stage.label}</strong><span class="reactor-value">${stage.value}</span><small>${stage.unit}</small></button>${stageId === stage.id ? `<div class="mobile-stage-extra"><p>${D.lessons.find(item => item.id === stage.id).lead}</p><button class="text-button" data-action="open-lesson" data-id="${stage.id}">学习这一节${icon('arrow')}</button></div>` : ''}`).join('')}<span class="pipe-link">${icon('arrow')}</span><div class="flow-endpoint output"><span class="material-dot"></span><strong>PET 熔体</strong><span>送直接纺</span></div></div></div>
    <div class="stage-detail"><span class="stage-detail-icon">${icon('light')}</span><div><strong>${selected.short}</strong><p>${selected.lead}</p></div><button class="text-button" data-action="open-lesson" data-id="${selected.id}">深入学习${icon('arrow')}</button></div><p class="diagram-note">根据原文文字整理的学习示意。进入终缩聚前含预聚物输送与过滤；原文图 3.2-1 未包含在这 6 页节选中。</p></section>
    <div class="dashboard-bottom"><section class="panel learning-path"><div class="section-heading"><h2>按这个顺序，逐步理解</h2><span class="subtle">已读 ${state.read.length} / ${D.lessons.length}</span></div>${[
      ['book', '看懂生产主流程', '从原料配制到五釜反应，再到熔体与切粒。', 'feed', '7 个单元', D.lessons.filter(x => x.group === 'main')],
      ['leaf', '理清助剂与回收系统', '分清加入点、浓度变化和各路物料去向。', 'additives', '5 个单元', D.lessons.filter(x => x.group !== 'main')],
      ['pen', '把理解变成自己的知识', '随机抽一组题，看看哪里还需要再读一遍。', 'quiz', D.questions.length + ' 道题', []]
    ].map(([glyph, title, text, id, meta, items], i) => `<button class="path-row" data-action="${id === 'quiz' ? 'practice' : 'open-lesson'}" data-id="${id}"><span class="path-icon path-${i}">${icon(glyph)}</span><span class="path-copy"><strong>${title}</strong><span>${text}</span></span><span class="path-meta">${items.length > 0 ? state.read.filter(x => items.some(y => y.id === x)).length + ' / ' + items.length : meta}</span>${icon('chevron')}</button>`).join('')}</section>
    <section class="pressure-card"><div class="pressure-heading">${icon('light')}<h2>先记住，这组压力</h2></div><div class="pressure-values"><div><strong>10<span> kPa</span></strong><span>第一预缩聚</span></div><span class="pressure-arrow">↘</span><div><strong>1<span> kPa</span></strong><span>第二预缩聚</span></div><span class="pressure-arrow">↘</span><div><strong>1<span> mbar</span></strong><span>终缩聚</span></div></div><p>1 mbar = 0.1 kPa。沿主线压力逐级降低，真空程度逐步提高。</p><button class="text-button" data-action="parameter-quiz">练练参数题${icon('arrow')}</button></section></div>
    <div class="reading-note">${icon('file')}<span>所有讲解与题目均来自你选定的页脚 98–103 页。点击“原文 p.xx”随时核对；学习记录保存在当前浏览器。</span></div>`;
  }
  function lessonView() {
    const lesson = D.lessons.find(item => item.id === lessonId);
    const index = D.lessons.indexOf(lesson);
    const isRead = state.read.includes(lesson.id);
    return `${heading('工艺精读', '把“进来什么、发生什么、出去哪里”放在一起理解。', `<button class="button secondary" data-action="export-notes">${icon('download')}导出学习笔记</button>`)}
    <div class="lesson-layout"><nav class="lesson-toc panel" aria-label="学习单元"><div class="toc-heading">学习目录 <span>${state.read.length} / 12</span></div>${D.lessons.map((item, i) => `<button class="toc-item ${item.id === lessonId ? 'active' : ''}" data-action="open-lesson" data-id="${item.id}" ${item.id === lessonId ? 'aria-current="step"' : ''}><span class="toc-number ${state.read.includes(item.id) ? 'done' : ''}">${state.read.includes(item.id) ? icon('check') : String(i + 1).padStart(2, '0')}</span><span>${item.short}<small>p.${item.pages.join('、')}</small></span></button>`).join('')}</nav>
    <article class="lesson-article panel"><div class="lesson-meta"><span>单元 ${String(index + 1).padStart(2, '0')} / 12</span><div class="source-links">${sourceLinks(lesson.pages)}</div></div><h2>${lesson.title}</h2><p class="lesson-lead">${lesson.lead}</p><div class="topic-tags">${lesson.tags.map(tag => `<span>${tag}</span>`).join('')}</div><div class="input-output"><div><span>进来什么</span><p>${lesson.input}</p></div><span class="io-arrow">${icon('arrow')}</span><div><span>出去哪里</span><p>${lesson.output}</p></div></div><div class="lesson-facts">${lesson.facts.map(([label, value]) => `<div><span>${label}</span><strong>${value}</strong></div>`).join('')}</div>
    <div class="lesson-prose">${lesson.blocks.map(([title, text]) => `<section><h3>${title}</h3><p>${text}</p></section>`).join('')}</div><aside class="lesson-tip">${icon('light')}<div><strong>容易记混的地方</strong><p>${lesson.tip}</p></div></aside>
    <details class="recall-block"><summary><span><small>读完，先问问自己 · 自行对照，不计分</small>${lesson.recall}</span>${icon('chevron')}</summary><p>${lesson.answer}</p></details>
    <section class="notes-block"><label for="lesson-notes">${icon('pen')}我的理解与笔记<span>自动保存在本机</span></label><textarea id="lesson-notes" data-lesson="${lesson.id}" maxlength="20000" placeholder="用自己的话，写下这一步的作用或容易混淆的地方……">${esc(typeof state.notes[lesson.id] === 'string' ? state.notes[lesson.id] : '')}</textarea></section><div class="lesson-actions"><button class="button ${isRead ? 'completed-button' : 'secondary'}" data-action="mark-read" data-id="${lesson.id}">${icon('check')}${isRead ? '已标记为已读' : '标记为已读'}</button><div>${index > 0 ? `<button class="button ghost" data-action="open-lesson" data-id="${D.lessons[index - 1].id}">上一单元</button>` : ''}${index < 11 ? `<button class="button primary" data-action="open-lesson" data-id="${D.lessons[index + 1].id}">下一单元${icon('arrow')}</button>` : '<button class="button primary" data-action="practice">开始自测' + icon('arrow') + '</button>'}</div></div></article></div>`;
  }
  function filteredCards() {
    if (cardFilter === 'unmastered') return D.cards.filter(card => !state.mastered.includes(card.id));
    if (cardFilter === 'difficult') return D.cards.filter(card => state.difficult.includes(card.id));
    return D.cards;
  }
  function cardsView() {
    const cards = filteredCards();
    if (cardIndex >= cards.length) cardIndex = 0;
    const card = cards[cardIndex];
    return `${heading('记忆卡片', '先回想，再翻面。用自己的话回答，对照参考答案，不自动计分。')}<div class="review-toolbar"><div class="segmented" role="group" aria-label="卡片范围">${[['all', '全部卡片'], ['unmastered', '尚未掌握'], ['difficult', '需要复习']].map(([id, title]) => `<button class="${cardFilter === id ? 'active' : ''}" data-action="card-filter" data-id="${id}" aria-pressed="${cardFilter === id}">${title}</button>`).join('')}</div><span>已掌握 <strong>${state.mastered.length}</strong> / ${D.cards.length}</span></div>
    ${!card ? `<section class="panel empty-state"><span class="empty-icon">${icon('check')}</span><h2>${cardFilter === 'difficult' ? '暂时没有需要复习的卡片' : '这一组卡片已经全部掌握'}</h2><p>可以回到全部卡片巩固，或者做一组练习检查理解。</p><button class="button primary" data-action="card-filter" data-id="all">查看全部卡片</button></section>` : `<section class="flashcard-area"><div class="flashcard-meta"><span>卡片 ${cardIndex + 1} / ${cards.length}</span><span>${state.mastered.includes(card.id) ? icon('check') + ' 已掌握' : '留几秒，试着回忆'}</span></div><button class="flashcard ${cardFlipped ? 'flipped' : ''}" data-action="flip-card" aria-pressed="${cardFlipped}" aria-label="${cardFlipped ? '收起答案' : '翻看答案'}"><span class="flashcard-label">${cardFlipped ? '参考答案' : '想一想'}</span><h2>${cardFlipped ? card.back : card.front}</h2><p>${cardFlipped ? card.detail : '先在心里回答，再点击卡片查看答案。'}</p><span class="flip-hint">${icon('cards')}${cardFlipped ? '点击回到问题' : '点击翻看答案'}</span></button><div class="flashcard-source">${sourceLinks(card.pages)}</div><div class="flashcard-navigation"><button class="button secondary" data-action="card-prev" aria-label="上一张">上一张</button><div><button class="button secondary" data-action="card-difficult">${icon('flag')}还需复习</button><button class="button primary" data-action="card-mastered">${icon('check')}记住了</button></div><button class="button secondary" data-action="card-next" aria-label="下一张">下一张</button></div><p class="keyboard-hint">键盘也可以：空格翻面，← / → 切换卡片</p></section>`}`;
  }
  function availableQuestions() { return D.questions.filter(q => (quizTopic === 'all' || q.topic === quizTopic) && (quizType === 'all' || q.type === quizType)); }
  function quizView() {
    if (quiz && quiz.finished) return resultView();
    if (quiz) return activeQuizView();
    const available = availableQuestions().length;
    return `${heading('自测练习', '按知识点随机组卷，每一题都能回到原文核对。')}<div class="quiz-setup-layout"><section class="panel quiz-setup"><span class="setup-icon">${icon('pen')}</span><h2>给自己出一组题</h2><p>不用一次记住所有内容。先做一小组，找到还没想明白的地方。</p><div class="setup-field"><label for="quiz-topic">这次练什么</label><select id="quiz-topic">${Object.entries(topicNames).map(([id, name]) => `<option value="${id}" ${quizTopic === id ? 'selected' : ''}>${name}</option>`).join('')}</select></div><div class="setup-field"><label for="quiz-type">题目类型</label><select id="quiz-type"><option value="all">混合题型</option>${Object.entries(typeNames).map(([id, name]) => `<option value="${id}" ${quizType === id ? 'selected' : ''}>${name}</option>`).join('')}</select></div><fieldset class="setup-field"><legend>练习题量</legend><div class="count-options">${[5, 10, 15].map(count => `<button class="${quizCount === count ? 'active' : ''}" data-action="quiz-count" data-count="${count}" aria-pressed="${quizCount === count}">${count} 道</button>`).join('')}</div></fieldset><div class="setup-summary">${icon('shuffle')}该范围有 ${available} 道题，本次随机抽取 ${Math.min(quizCount, available)} 道，不重复。</div><button class="button primary wide" data-action="start-quiz" ${available === 0 ? 'disabled' : ''}>${available === 0 ? '当前范围暂无题目，请调整选项' : '生成练习，开始作答'}${icon('arrow')}</button><p class="setup-footnote">基于已核对的原文题库随机组卷，无需联网。</p></section><aside class="quiz-side"><section class="panel"><h3>这次练习，带走什么？</h3><ul class="benefit-list"><li>${icon('check')}每题作答后即刻判分</li><li>${icon('check')}给出解释与对应原文页码</li><li>${icon('check')}答错的题自动进入错题本</li><li>${icon('check')}重新答对后移出待复习列表</li></ul></section><section class="practice-tip">${icon('light')}<h3>怎么判分？</h3><p>只给答案明确的客观题判分。数值填空按数值核对，不要求格式完全一致。主观回忆在精读和卡片中自行对照，不计分。</p><button class="text-button" data-route="lessons">回到精读${icon('arrow')}</button></section><div class="question-bank-info"><strong>${D.questions.length}</strong><span>道原文题库<br>5 种题型，按需组合</span></div></aside></div>`;
  }
  function startQuiz(fromWrong = false) {
    const pool = fromWrong ? D.questions.filter(q => state.wrong.includes(q.id)) : availableQuestions();
    if (pool.length === 0) { toast('当前范围没有可练习的题目。'); return; }
    const selected = shuffle(pool).slice(0, fromWrong ? pool.length : quizCount).map(q => ({ q, optionOrder: q.options ? shuffle(q.options.map((_, i) => i)) : [], order: q.items ? shuffle(q.items.map((_, i) => i)) : [], selected: [], text: '', submitted: false, correct: null }));
    for (const item of selected) { if (item.q.type === 'order' && item.order.every((value, i) => value === i)) item.order.push(item.order.shift()); }
    quiz = { items: selected, index: 0, finished: false, fromWrong };
    go('quiz');
  }
  function activeQuizView() {
    const item = quiz.items[quiz.index];
    const q = item.q;
    let body = '';
    if (['single', 'multiple', 'boolean'].includes(q.type)) {
      body = `<div class="answer-options" role="group" aria-label="答案选项">${item.optionOrder.map((original, display) => {
        const selected = item.selected.includes(original);
        const isAnswer = q.type === 'multiple' ? q.correct.includes(original) : q.correct === original;
        let status = '';
        if (item.submitted && isAnswer) status = 'correct-option';
        if (item.submitted && selected && !isAnswer) status = 'wrong-option';
        return `<button class="answer-option ${selected ? 'selected' : ''} ${status}" data-action="choose-answer" data-index="${original}" aria-pressed="${selected}" ${item.submitted ? 'disabled' : ''}><span class="option-letter">${String.fromCharCode(65 + display)}</span><span>${q.options[original]}</span>${item.submitted && isAnswer ? icon('check') : ''}</button>`;
      }).join('')}</div>`;
    } else if (q.type === 'fill') { body = `<label class="fill-label" for="fill-answer">填写答案（输入数值即可）</label><div class="fill-answer"><input id="fill-answer" type="text" autocomplete="off" inputmode="decimal" aria-describedby="fill-hint" value="${esc(item.text)}" placeholder="在这里输入答案" ${item.submitted ? 'disabled' : ''}><span>${q.unit}</span></div><p id="fill-hint" class="fill-hint">数值相同即算对，忽略空格、全半角和末尾标点；也可带上右侧单位。</p>`; }
    else { body = `<p class="sort-instruction">用右侧上 / 下按钮调整顺序，第一项在最上方。</p><ol class="sort-items">${item.order.map((original, position) => `<li><span class="sort-number">${position + 1}</span><span>${q.items[original]}</span><div><button data-action="sort-up" data-index="${position}" aria-label="上移：${esc(q.items[original])}" ${position === 0 || item.submitted ? 'disabled' : ''}>${icon('up')}</button><button data-action="sort-down" data-index="${position}" aria-label="下移：${esc(q.items[original])}" ${position === item.order.length - 1 || item.submitted ? 'disabled' : ''}>${icon('down')}</button></div></li>`).join('')}</ol>`; }
    return `${heading(quiz.fromWrong ? '错题再练' : '自测练习', '先独立思考，提交后查看解析。', '<button class="button secondary" data-action="end-quiz">结束本次练习</button>')}<section class="quiz-active panel"><div class="quiz-progress-row"><span>第 <strong>${quiz.index + 1}</strong> / ${quiz.items.length} 题</span><span>${typeNames[q.type]}</span></div><div class="progress-track quiz-progress"><span style="width:${percent(quiz.index + (item.submitted ? 1 : 0), quiz.items.length)}%"></span></div><div class="question-header"><span class="quiet-tag">${topicNames[q.topic]}</span>${q.type === 'multiple' ? '<span class="subtle">选出所有正确项</span>' : ''}</div><h2 class="question-title">${q.prompt}</h2>${body}${item.submitted ? `<div class="answer-feedback ${item.correct ? 'is-correct' : 'is-wrong'}" role="status"><strong>${icon(item.correct ? 'check' : 'light')}${item.correct ? '回答正确，继续保持。' : '再理解一下这个知识点。'}</strong>${!item.correct ? `<p class="correct-answer-text">参考答案：${esc(answerText(q))}</p>` : ''}<p>${q.explanation}</p><div class="source-links">${sourceLinks(q.pages)}</div></div>` : ''}<div class="question-actions"><span>${item.submitted ? (item.correct ? '已经掌握，再向前一步。' : '已加入错题本，可稍后复习。') : '提交前可以修改选择。'}</span><button class="button primary" data-action="${item.submitted ? 'next-question' : 'submit-answer'}">${item.submitted ? (quiz.index === quiz.items.length - 1 ? '查看练习结果' : '下一题') : '提交答案'}${icon('arrow')}</button></div></section>`;
  }
  function answerText(q) {
    if (q.type === 'fill') return q.answers[0] + ' ' + q.unit;
    if (q.type === 'order') return q.items.join(' → ');
    if (q.type === 'multiple') return q.correct.map(index => q.options[index]).join('；');
    return q.options[q.correct];
  }
  function normalizeFill(value) {
    return value.normalize('NFKC').toLowerCase().replace(/\s/g, '').replace(/[。.!?,;、]+$/u, '');
  }
  function isCorrectFillAnswer(q, text) {
    let value = normalizeFill(text);
    const unit = normalizeFill(q.unit);
    if (value.endsWith(unit)) value = value.slice(0, -unit.length);
    const numeric = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/;
    return q.answers.some(answer => {
      const expected = normalizeFill(answer);
      if (numeric.test(value) && numeric.test(expected)) {
        return Number.isFinite(Number(value)) && Number(value) === Number(expected);
      }
      return value === expected;
    });
  }
  function submitAnswer() {
    const item = quiz.items[quiz.index];
    if (item.submitted) return;
    const q = item.q;
    if (['single', 'multiple', 'boolean'].includes(q.type) && item.selected.length === 0) { toast('先选择一个答案，再提交。'); return; }
    if (q.type === 'fill' && item.text.trim() === '') { toast('先填写答案，再提交。'); $('#fill-answer').focus(); return; }
    if (q.type === 'fill') item.correct = isCorrectFillAnswer(q, item.text);
    else if (q.type === 'order') item.correct = item.order.every((value, index) => value === index);
    else if (q.type === 'multiple') item.correct = item.selected.length === q.correct.length && q.correct.every(index => item.selected.includes(index));
    else item.correct = item.selected[0] === q.correct;
    item.submitted = true;
    state.attempts.push({ id: q.id, correct: item.correct, at: Date.now() });
    state.attempts = state.attempts.slice(-500);
    if (item.correct) state.wrong = state.wrong.filter(id => id !== q.id);
    else if (!state.wrong.includes(q.id)) state.wrong.push(q.id);
    save(); render();
  }
  function resultView() {
    const done = quiz.items.filter(item => item.submitted);
    const correct = done.filter(item => item.correct).length;
    const wrong = done.filter(item => !item.correct);
    return `${heading('练习结果', '每次发现一个薄弱点，下一次就能理解得更清楚。')}<section class="panel result-summary"><span class="result-icon">${icon('trophy')}</span><h2>${done.length === 0 ? '本次还没有提交答案' : wrong.length === 0 ? '这一组，掌握得不错。' : '知道哪里需要再读，就是收获。'}</h2><div class="result-score"><strong>${percent(correct, done.length)}<small>%</small></strong><span>已答题目正确率</span></div><div class="result-metrics"><span>已作答 <strong>${done.length} / ${quiz.items.length}</strong></span><span>答对 <strong>${correct}</strong></span><span>待巩固 <strong>${wrong.length}</strong></span><span>未作答 <strong>${quiz.items.length - done.length}</strong></span></div><div class="result-actions"><button class="button secondary" data-route="wrong">${icon('wrong')}查看错题本</button><button class="button primary" data-action="new-quiz">${icon('shuffle')}再出一组题</button></div></section><section class="panel result-review"><h2>这次练习的回顾</h2>${done.length === 0 ? '<p class="subtle">重新组卷，提交一道题试试看。</p>' : done.map((item, index) => `<details class="result-item"><summary><span class="result-mark ${item.correct ? 'right' : 'wrong'}">${icon(item.correct ? 'check' : 'close')}</span><span>${index + 1}. ${item.q.prompt}</span>${icon('chevron')}</summary><div><p><strong>参考答案：</strong>${esc(answerText(item.q))}</p><p>${item.q.explanation}</p>${sourceLinks(item.q.pages)}</div></details>`).join('')}</section>`;
  }
  function wrongView() {
    const wrongs = D.questions.filter(q => state.wrong.includes(q.id));
    return `${heading('错题本', '把容易混淆的地方留下来，理解后重新作答，答对即可移出。', wrongs.length > 0 ? '<button class="button primary" data-action="retry-wrong">' + icon('shuffle') + '重练全部错题</button>' : '')}${wrongs.length === 0 ? `<section class="panel empty-state"><span class="empty-icon">${icon('check')}</span><h2>这里还没有待复习的错题</h2><p>练习中答错的题会自动收集到这里。完成复习、重新答对后会移出。</p><button class="button primary" data-action="practice">做一组练习${icon('arrow')}</button></section>` : `<div class="wrong-summary">${icon('wrong')}还有 <strong>${wrongs.length}</strong> 道题值得再理解一次</div><div class="wrong-list">${wrongs.map((q, index) => `<article class="panel wrong-card"><div class="wrong-card-meta"><span>${String(index + 1).padStart(2, '0')}</span><span>${typeNames[q.type]}</span><span>${topicNames[q.topic]}</span></div><h2>${q.prompt}</h2><details><summary>展开答案与解析${icon('chevron')}</summary><div><p><strong>参考答案：</strong>${esc(answerText(q))}</p><p>${q.explanation}</p></div></details><div class="wrong-card-bottom"><div>${sourceLinks(q.pages)}</div><button class="text-button" data-action="open-lesson" data-id="${q.lesson}">重读这个知识点${icon('arrow')}</button></div></article>`).join('')}</div>`}`;
  }
  function pageControls(page, modal) {
    return `<div class="page-selector" role="group" aria-label="选择原文页码">${D.sourcePages.map(p => `<button class="${p === page ? 'active' : ''}" data-action="${modal ? 'modal-page' : 'source-page'}" data-page="${p}" aria-pressed="${p === page}">${p}</button>`).join('')}</div>`;
  }
  function sourceView() {
    const related = D.lessons.filter(lesson => lesson.pages.includes(sourcePage));
    return `${heading('原文对照', '这里的页码指原文页脚；对应已提取 PDF 的第 1–6 页。', '<a class="button secondary" href="assets/source.pdf" download="五釜工艺流程_页脚98-103页.pdf">' + icon('download') + '下载原文 PDF</a>')}<div class="source-layout"><section class="panel source-reader"><div class="reader-toolbar">${pageControls(sourcePage, false)}<div class="zoom-controls"><button data-action="zoom-out" aria-label="缩小原文" ${sourceZoom <= 75 ? 'disabled' : ''}>−</button><span>${sourceZoom}%</span><button data-action="zoom-in" aria-label="放大原文" ${sourceZoom >= 175 ? 'disabled' : ''}>+</button></div></div><div class="source-image-scroll"><img class="source-image" style="width:${sourceZoom}%" src="assets/page-${sourcePage}.png" alt="原文件页脚第 ${sourcePage} 页完整扫描图" width="1072" height="1516"></div><div class="reader-footer"><button class="text-button" data-action="source-prev" ${sourcePage === 98 ? 'disabled' : ''}>上一页</button><span>原文 p.${sourcePage} / 提取后第 ${sourcePage - 97} 页</span><button class="text-button" data-action="source-next" ${sourcePage === 103 ? 'disabled' : ''}>下一页</button></div></section><aside class="source-aside"><section class="panel"><h3>这一页对应的知识点</h3>${related.map(lesson => `<button class="related-lesson" data-action="open-lesson" data-id="${lesson.id}">${icon('book')}<span>${lesson.short}</span>${icon('chevron')}</button>`).join('')}</section><section class="source-scope"><h3>阅读范围说明</h3><p>学习内容来自页脚 98–103 页。原文提到的图 3.2-1、图 3.2-2 未包含在本节选内，网页流程图由文字内容整理。</p><p>第 103 页装车压力等表述存在疑点，未据此出题。其他装置参数、缺失图纸和温度设定均未补入。</p></section></aside></div>`;
  }
  function openSource(page) {
    const p = Number(page);
    if (!D.sourcePages.includes(p)) return;
    const dialog = $('#source-dialog');
    dialog.innerHTML = `<div class="modal-reader-heading"><div><strong>原文对照</strong><span>页脚第 ${p} 页</span></div><button class="icon-button" data-action="source-close" aria-label="关闭原文">${icon('close')}</button></div><div class="modal-reader-controls">${pageControls(p, true)}<a href="assets/source.pdf#page=${p - 97}" target="_blank" rel="noopener">打开 PDF${icon('arrow')}</a></div><div class="modal-source-image"><img src="assets/page-${p}.png" alt="原文页脚第 ${p} 页完整内容" width="1072" height="1516"></div>`;
    if (!dialog.open) dialog.showModal();
    $('.modal-source-image', dialog).scrollTop = 0;
  }
  function openSearch() {
    const dialog = $('#search-dialog');
    dialog.innerHTML = `<div class="search-dialog-top">${icon('search')}<label class="sr-only" for="search-input" id="search-title">搜索知识点、设备或参数</label><input id="search-input" placeholder="搜索知识点、设备或参数…" autocomplete="off"><button class="icon-button" data-action="search-close" aria-label="关闭搜索">${icon('close')}</button></div><div id="search-results" class="search-results"><p>试试这些关键词</p><div class="search-suggestions">${['预缩聚', '压力', '消光剂', '乙二醇', 'COD'].map(term => `<button data-action="search-suggestion" data-term="${term}">${term}</button>`).join('')}</div></div><div class="search-dialog-footer"><span>搜索精读单元和记忆卡片</span><kbd>Esc 关闭</kbd></div>`;
    dialog.showModal();
    $('#search-input').focus();
  }
  function search(value) {
    const term = value.trim().toLowerCase();
    const target = $('#search-results');
    if (term.length === 0) { target.innerHTML = '<p>输入你想了解的工艺、设备或参数。</p>'; return; }
    const lessons = D.lessons.filter(l => JSON.stringify(l).toLowerCase().includes(term));
    const cards = D.cards.filter(c => [c.front, c.back, c.detail].join(' ').toLowerCase().includes(term));
    target.innerHTML = `<div class="search-result-count">找到 ${lessons.length + cards.length} 条结果</div>${lessons.map(l => `<button class="search-result" data-action="search-lesson" data-id="${l.id}">${icon('book')}<span><strong>${l.title}</strong><small>${l.lead}</small></span><span class="search-result-page">p.${l.pages.join(' / ')}</span></button>`).join('')}${cards.map(c => `<button class="search-result" data-action="search-card" data-id="${c.id}">${icon('cards')}<span><strong>${c.front}</strong><small>${c.back}</small></span><span class="search-result-page">记忆卡片</span></button>`).join('')}${lessons.length + cards.length === 0 ? '<div class="search-empty">没有找到匹配内容，试试“酯化”“SIPE”或“冷却水”。</div>' : ''}`;
  }
  function exportNotes() {
    const lines = ['# 五釜工艺学习笔记', '', '资料范围：原文页脚 98–103 页', ''];
    for (const lesson of D.lessons) {
      if (typeof state.notes[lesson.id] !== 'string' || state.notes[lesson.id].trim() === '') continue;
      lines.push('## ' + lesson.title, '原文：p.' + lesson.pages.join('、'), '', state.notes[lesson.id], '');
    }
    if (lines.length === 4) { toast('先在精读单元写一条笔记，再来导出。'); return; }
    const blob = new Blob(['\ufeff' + lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = '五釜工艺学习笔记.md'; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000); toast('学习笔记已导出。');
  }
  document.addEventListener('click', event => {
    const routeButton = event.target.closest('[data-route]');
    if (routeButton) { event.preventDefault(); go(routeButton.dataset.route); return; }
    const button = event.target.closest('[data-action]');
    if (!button || button.disabled) return;
    const action = button.dataset.action;
    const id = button.dataset.id;
    if (action === 'search-open') openSearch();
    else if (action === 'search-close') $('#search-dialog').close();
    else if (action === 'source-modal' || action === 'modal-page') openSource(button.dataset.page);
    else if (action === 'source-close') $('#source-dialog').close();
    else if (action === 'continue') { const next = D.lessons.find(item => !state.read.includes(item.id)); lessonId = next ? next.id : 'feed'; go('lessons'); }
    else if (action === 'select-stage') { stageId = id; const y = window.scrollY; render(); window.scrollTo(0, y); $(`[data-action="select-stage"][data-id="${id}"]`).focus({ preventScroll: true }); }
    else if (action === 'open-lesson') { lessonId = id; go('lessons'); }
    else if (action === 'mark-read') { if (state.read.includes(id)) state.read = state.read.filter(value => value !== id); else state.read.push(id); save(); const y = window.scrollY; render(); window.scrollTo(0, y); toast(state.read.includes(id) ? '已记录学习进度。' : '已取消已读标记。'); }
    else if (action === 'export-notes') exportNotes();
    else if (action === 'practice') { if (quiz && !quiz.finished) { go('quiz'); } else { quiz = null; go('quiz'); } }
    else if (action === 'parameter-quiz') { quiz = null; quizTopic = 'parameters'; quizType = 'all'; go('quiz'); }
    else if (action === 'card-filter') { cardFilter = id; cardIndex = 0; cardFlipped = false; render(); }
    else if (action === 'flip-card') { cardFlipped = !cardFlipped; render(); $('.flashcard').focus({ preventScroll: true }); }
    else if (action === 'card-next' || action === 'card-prev') { const count = filteredCards().length; if (count > 0) cardIndex = (cardIndex + (action === 'card-next' ? 1 : -1) + count) % count; cardFlipped = false; render(); }
    else if (action === 'card-mastered' || action === 'card-difficult') {
      const card = filteredCards()[cardIndex]; if (!card) return;
      if (action === 'card-mastered') { if (!state.mastered.includes(card.id)) state.mastered.push(card.id); state.difficult = state.difficult.filter(value => value !== card.id); }
      else { if (!state.difficult.includes(card.id)) state.difficult.push(card.id); state.mastered = state.mastered.filter(value => value !== card.id); }
      save(); if (cardFilter === 'all' || (cardFilter === 'difficult' && action === 'card-difficult') || (cardFilter === 'unmastered' && action === 'card-difficult')) cardIndex++;
      cardFlipped = false; render(); toast(action === 'card-mastered' ? '记住了，继续下一张。' : '已加入需要复习的卡片。');
    }
    else if (action === 'quiz-count') { quizCount = Number(button.dataset.count); render(); }
    else if (action === 'start-quiz') startQuiz();
    else if (action === 'retry-wrong') startQuiz(true);
    else if (action === 'choose-answer') {
      const item = quiz.items[quiz.index]; if (item.submitted) return;
      const choice = Number(button.dataset.index);
      if (item.q.type === 'multiple') { if (item.selected.includes(choice)) item.selected = item.selected.filter(value => value !== choice); else item.selected.push(choice); }
      else item.selected = [choice];
      const y = window.scrollY; render(); window.scrollTo(0, y); $(`[data-action="choose-answer"][data-index="${choice}"]`).focus({ preventScroll: true });
    }
    else if (action === 'sort-up' || action === 'sort-down') { const item = quiz.items[quiz.index]; if (item.submitted) return; const index = Number(button.dataset.index); const other = index + (action === 'sort-up' ? -1 : 1); if (other < 0 || other >= item.order.length) return; [item.order[index], item.order[other]] = [item.order[other], item.order[index]]; const y = window.scrollY; render(); window.scrollTo(0, y); $(`[data-action="${action}"][data-index="${other}"]`).focus({ preventScroll: true }); }
    else if (action === 'submit-answer') submitAnswer();
    else if (action === 'next-question') { if (quiz.index === quiz.items.length - 1) quiz.finished = true; else quiz.index++; render(); window.scrollTo({ top: 0, behavior: 'instant' }); }
    else if (action === 'end-quiz') { quiz.finished = true; render(); }
    else if (action === 'new-quiz') { quiz = null; go('quiz'); }
    else if (action === 'source-page') { sourcePage = Number(button.dataset.page); render(); }
    else if (action === 'source-prev' || action === 'source-next') { sourcePage += action === 'source-prev' ? -1 : 1; render(); }
    else if (action === 'zoom-in' || action === 'zoom-out') { sourceZoom += action === 'zoom-in' ? 25 : -25; render(); }
    else if (action === 'search-suggestion') { $('#search-input').value = button.dataset.term; search(button.dataset.term); $('#search-input').focus(); }
    else if (action === 'search-lesson') { $('#search-dialog').close(); lessonId = id; go('lessons'); }
    else if (action === 'search-card') { $('#search-dialog').close(); cardFilter = 'all'; cardIndex = D.cards.findIndex(card => card.id === id); cardFlipped = false; go('cards'); }
  });
  document.addEventListener('input', event => {
    const target = event.target;
    if (target.id === 'search-input') search(target.value);
    if (target.id === 'fill-answer' && quiz) quiz.items[quiz.index].text = target.value;
    if (target.id === 'lesson-notes') { state.notes[target.dataset.lesson] = target.value; clearTimeout(noteTimeout); noteTimeout = setTimeout(save, 350); }
  });
  document.addEventListener('change', event => {
    if (event.target.id === 'quiz-topic') { quizTopic = event.target.value; render(); $('#quiz-topic').focus(); }
    if (event.target.id === 'quiz-type') { quizType = event.target.value; render(); $('#quiz-type').focus(); }
  });
  document.addEventListener('keydown', event => {
    const formFocus = event.target.matches('input, textarea, select, button, a, summary');
    if (event.key === '/' && !formFocus && !$('#source-dialog').open && !$('#search-dialog').open) { event.preventDefault(); openSearch(); }
    if (route === 'cards' && !event.target.matches('input, textarea, select') && (event.key !== ' ' || !formFocus) && !$('#source-dialog').open && !$('#search-dialog').open) {
      if ([' ', 'ArrowLeft', 'ArrowRight'].includes(event.key)) { event.preventDefault(); const action = event.key === ' ' ? 'flip-card' : event.key === 'ArrowLeft' ? 'card-prev' : 'card-next'; const button = $(`[data-action="${action}"]`); if (button) button.click(); }
    }
    if (event.key === 'Enter' && event.target.id === 'fill-answer') { event.preventDefault(); submitAnswer(); }
  });
  for (const dialog of [$('#search-dialog'), $('#source-dialog')]) { dialog.addEventListener('click', event => { if (event.target === dialog) { const rect = dialog.getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close(); } }); }
  window.addEventListener('hashchange', () => { const next = location.hash.slice(1); if (nav.some(item => item[0] === next)) go(next); });
  window.addEventListener('pagehide', () => { clearTimeout(noteTimeout); save(); });
  render();
})();
