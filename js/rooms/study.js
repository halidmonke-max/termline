/* Study: your satchel. One clear next step on top, the exams coming up beside it, then every tool for learning the material. */
(function (TL) {
  const esc = TL.esc, L = TL.logic;
  const many = (n, one) => n + ' ' + one + (n === 1 ? '' : 's');

  /* The one thing worth doing now: cards that are due, a first page, a test before an exam, or the weakest subject. */
  function nextStep(now) {
    const S = TL.S, due = S.cards.filter(c => c.sched.state !== 'new' && c.sched.due <= now).length, fresh = S.cards.filter(c => c.sched.state === 'new').length;
    if (due) return { title: many(due, 'card') + (due === 1 ? ' is' : ' are') + ' ready to review', line: 'About ' + many(Math.max(1, Math.round(due * 0.15)), 'minute') + '. Seeing them today is what keeps them in your memory.', cta: 'Review now', href: '#cards' };
    if (!S.sources.length && !S.cards.length) return { title: 'Start with one page', line: 'Add a PDF, a photo of your notes or some text. Termline turns it into notes, cards and a test.', cta: 'Add your first page', href: '#sources' };
    const next = S.subjects.filter(s => s.exam && s.exam > now).sort((a, b) => a.exam - b.exam)[0];
    const tested = next && S.tests.some(t => t.created > now - 7 * L.DAY && (t.items || []).some(i => i.subjectId === next.id));
    if (next && !tested && TL.daysUntil(next.exam) <= 45) return { title: 'Test yourself on ' + next.name, line: 'The exam is in ' + many(TL.daysUntil(next.exam), 'day') + ', and you have not tried a test on it this week.', cta: 'Make a test', href: '#exam' };
    if (fresh) return { title: many(fresh, 'new card') + ' to learn', line: 'Learn a few now, and Termline brings each one back just before you would forget it.', cta: 'Learn cards', href: '#cards' };
    const w = TL.study.weakness(S, now).subjects[0];
    if (w && w.risk > 0.2) return { title: w.name + ' needs you most', line: w.reasons[0] || 'It has had the least time lately.', cta: 'See the plan', href: '#line' };
    return { title: 'You are up to date', line: 'Nothing is due. A short test is a good way to find out what has stuck.', cta: 'Make a test', href: '#exam' };
  }

  function examsHTML(now) {
    const list = TL.S.subjects.filter(s => s.exam && TL.daysUntil(s.exam) >= 0).sort((a, b) => a.exam - b.exam).slice(0, 3);
    if (!list.length) return '<a class="hubExams empty" href="#line"><b>When are your exams?</b><span class="t2">Add your subjects and dates, and Termline plans the days in between.</span><span class="btn sm">Add exams</span></a>';
    return '<section class="hubExams" aria-labelledby="h-exams"><h2 class="ph" id="h-exams">Exams coming up</h2><ul>' + list.map(s => {
      const h = TL.subjectMinutes(s.id) / 60, d = TL.daysUntil(s.exam), f = Math.min(1, h / Math.max(1, s.target));
      return '<li><b>' + esc(s.name) + '</b><span class="num">' + (d === 0 ? 'Today' : many(d, 'day')) + '</span><i class="bar"><i style="width:' + Math.round(f * 100) + '%;background:' + esc(s.color) + '"></i></i>' +
        '<small class="num">' + (h >= s.target ? 'Target met, ' + Math.round(h) + 'h studied' : Math.round(h * 10) / 10 + ' of ' + s.target + ' hours') + '</small></li>';
    }).join('') + '</ul></section>';
  }

  function render(el) {
    const now = Date.now(), S = TL.S, due = S.cards.filter(c => c.sched.state !== 'new' && c.sched.due <= now).length, srcs = S.sources.length, tests = S.tests.length, n = nextStep(now);
    const tool = (href, icon, name, line, note) => '<li><a class="hubTool" href="' + href + '"><span class="hubIcon">' + TL.icon(icon) + '</span><span class="hubText"><b>' + name + '</b><small>' + line + '</small></span>' + (note ? '<em class="num">' + note + '</em>' : '') + '</a></li>';
    el.innerHTML = '<div class="head"><div><h1 id="h-study">Study</h1></div></div>' + (TL.solve ? '<section class="hubAsk">' + TL.solve.boxHTML() + '</section>' : '') +
      '<div class="hubTop">' + TL.lead(n.title, n.line, '<a class="btn sig" href="' + n.href + '">' + n.cta + '</a>') + examsHTML(now) + '</div>' +
      '<ul class="hubTools">' +
      tool('#sources', 'sources', 'Notes', srcs ? 'Ask your notes anything, or turn them into study notes' : 'Add a PDF, slides or a photo, then ask it anything', '') +
      tool('#cards', 'cards', 'Cards', S.cards.length ? many(S.cards.length, 'card') + ' in ' + many(S.decks.length, 'deck') : 'Make a deck, or let a PDF make one', due ? due + ' due' : '') +
      tool('#exam', 'exam', 'Exam', tests ? many(tests, 'quiz') .replace(/quizs$/, 'quizzes') + ' taken. Practise a topic, or sit a mock exam' : 'Practise any topic or your own notes, or sit a mock exam', '') +
      (TL.guides ? tool('#guide', 'hint', 'Exam guide', 'Biology notes, quizzes and written answers for the 2027 exam. The first 3 topics are free', '') : '') +
      tool('#line', 'line', 'Plan', S.subjects.length ? 'Your subjects, exam dates and what to do today' : 'Add your subjects and exam dates', '') +
      tool('#words', 'words', 'Words', 'Find a better word for your essay', '') + '</ul>';
    if (TL.solve) TL.solve.bindBox(el);
  }
  /* The buddy's panel: what to do next, or where to start when a page is still empty. action is ready-made HTML. */
  TL.lead = (title, line, action) => {
    const sp = (TL.accounts && TL.accounts.animal()) || 'capy';
    return '<section class="hubLead"><div><h2>' + esc(title) + '</h2><p>' + esc(line) + '</p>' + action + '</div><img src="img/kapi/f/' + (sp === 'capy' ? 'idle' : sp + '_idle') + '_01.png" alt="" width="190" height="190"></section>';
  };

  TL.rooms.study = { render };
})(window.TL = window.TL || {});
