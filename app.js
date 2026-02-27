const STORAGE = 'atlas-data-v1';
const quotes = [
  'Disciplina diária vence motivação passageira.',
  'Ordem interior, frutos exteriores.',
  'Uma vida estruturada é uma vida elevada.'
];

const state = JSON.parse(localStorage.getItem(STORAGE) || `{
  "agenda":[],"peso":[],"treinos":[],"dieta":[],"plano":[],"sessoes":[],"regra":[],"virtudes":[],"metas":[]
}`);

const save = () => localStorage.setItem(STORAGE, JSON.stringify(state));
const q = (s) => document.querySelector(s);
const byId = (id) => document.getElementById(id);

function toHours(start, end) {
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  return Math.max(0, (eh * 60 + em - (sh * 60 + sm)) / 60);
}

function weekStart(date = new Date()) {
  const d = new Date(date);
  const day = d.getDay() || 7;
  d.setDate(d.getDate() - day + 1);
  d.setHours(0, 0, 0, 0);
  return d;
}

function renderDashboard() {
  const now = new Date();
  byId('greeting').textContent = `Olá, ${now.toLocaleDateString('pt-BR')} — construa seu dia com fidelidade.`;
  byId('quote').textContent = quotes[now.getDate() % quotes.length];

  const start = weekStart();
  const weekAgenda = state.agenda.filter((a) => new Date(a.date) >= start);
  const planned = weekAgenda.reduce((s, a) => s + a.hours, 0);
  const executed = weekAgenda.filter((a) => a.done).reduce((s, a) => s + a.hours, 0);

  const fidelity = planned ? Math.round((executed / planned) * 100) : 0;
  const consistency = Math.min(100, Math.round((state.regra.slice(-7).length / 7) * 100));
  const overall = Math.round((fidelity * 0.5) + (consistency * 0.5));

  updateRing('overallRing', overall);
  updateRing('consistencyRing', consistency);
  updateRing('fidelityRing', fidelity);

  const axes = ['Corpo', 'Mente', 'Espírito'];
  axes.forEach((axis) => {
    const h = weekAgenda.filter((a) => a.done && a.axis === axis).reduce((s, a) => s + a.hours, 0);
    byId(`axis${axis.replace('í','i')}`).textContent = `${h.toFixed(1)}h concluídas`;
  });
}

function updateRing(id, value) {
  const el = byId(id);
  el.style.setProperty('--p', value);
  el.querySelector('span').textContent = `${value}%`;
}

function renderAgenda() {
  const timeline = byId('timeline');
  timeline.innerHTML = '';
  state.agenda
    .sort((a, b) => `${a.date}${a.start}`.localeCompare(`${b.date}${b.start}`))
    .slice(-20)
    .forEach((a) => {
      const item = document.createElement('div');
      item.className = `timeline-item ${a.axis.toLowerCase()}`;
      item.innerHTML = `<strong>${a.date} ${a.start}-${a.end}</strong> • ${a.activity} (${a.axis})<br>${a.type} | ${a.priority} |
        <label><input data-id="${a.id}" class="done-check" type="checkbox" ${a.done ? 'checked' : ''}> Concluído</label>`;
      timeline.appendChild(item);
    });

  document.querySelectorAll('.done-check').forEach((c) => c.addEventListener('change', (e) => {
    const row = state.agenda.find((a) => a.id === e.target.dataset.id);
    row.done = e.target.checked;
    save();
    renderAll();
  }));

  renderAxisBars();
  renderWeekly();
}

function renderAxisBars() {
  const start = weekStart();
  const rows = state.agenda.filter((a) => new Date(a.date) >= start);
  const planned = ['Corpo', 'Mente', 'Espírito'].map((axis) => {
    const p = rows.filter((r) => r.axis === axis).reduce((s, r) => s + r.hours, 0);
    const d = rows.filter((r) => r.axis === axis && r.done).reduce((s, r) => s + r.hours, 0);
    return { axis, pct: p ? Math.round((d / p) * 100) : 0 };
  });

  byId('axisBars').innerHTML = planned.map(({ axis, pct }) => {
    const color = axis === 'Corpo' ? 'var(--corpo)' : axis === 'Mente' ? 'var(--mente)' : 'var(--espirito)';
    return `<div class="bar"><div style="width:${pct}%;background:${color}">${axis} ${pct}%</div></div>`;
  }).join('');

  const low = planned.filter((p) => p.pct < 50).map((p) => p.axis);
  byId('balanceAlert').textContent = low.length ? `Atenção: equilíbrio abaixo de 50% em ${low.join(', ')}.` : '';
}

function renderWeekly() {
  const grid = byId('weeklyGrid');
  const start = weekStart();
  const days = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
  grid.innerHTML = days.map((name, i) => {
    const day = new Date(start); day.setDate(start.getDate() + i);
    const key = day.toISOString().slice(0, 10);
    const rows = state.agenda.filter((a) => a.date === key);
    const planned = rows.reduce((s, a) => s + a.hours, 0);
    const done = rows.filter((a) => a.done).reduce((s, a) => s + a.hours, 0);
    const pct = planned ? Math.round((done / planned) * 100) : 0;
    return `<div class="week-day"><strong>${name}</strong><br>${planned.toFixed(1)}h planejadas<br>${pct}% executado</div>`;
  }).join('');
}

function renderCorpo() {
  const last7 = state.peso.slice(-7);
  const avg = last7.length ? last7.reduce((s, p) => s + p.weight, 0) / last7.length : 0;
  const last = state.peso.at(-1)?.weight || 0;
  const target = Math.max(0, last - 35);
  const discipline = state.treinos.length ? Math.round((state.treinos.filter((t) => t.done).length / state.treinos.length) * 100) : 0;
  byId('corpoIndicators').innerHTML = `Média semanal de peso: <strong>${avg.toFixed(1)}kg</strong> · Projeção meta (-35kg): <strong>${target.toFixed(1)}kg</strong> · Disciplina semanal: <strong>${discipline}%</strong>`;
}

function renderMente() {
  const start = weekStart();
  const weekHours = state.sessoes.filter((s) => new Date(s.date) >= start).reduce((s, r) => s + r.minutes, 0) / 60;
  const books = state.plano.filter((p) => p.status === 'Concluído').length;
  const produced = state.sessoes.filter((s) => s.content).length;
  byId('menteIndicators').innerHTML = `Horas estudadas na semana: <strong>${weekHours.toFixed(1)}h</strong> · Livros/cursos concluídos: <strong>${books}</strong> · Conteúdos no mês: <strong>${produced}</strong>`;
}

function renderEspirito() {
  const total = state.regra.length;
  const faithful = state.regra.filter((r) => r.missa || r.rosario || r.exame || r.lectio >= 10).length;
  const pct = total ? Math.round((faithful / total) * 100) : 0;
  byId('espiritoIndicators').innerHTML = `Constância espiritual: <strong>${pct}%</strong> · Registros consecutivos: <strong>${Math.min(total, 30)} dias</strong> · Média semanal de práticas: <strong>${(faithful / Math.max(1, total / 7)).toFixed(1)}</strong>`;
}

function renderMetas() {
  state.metas.forEach((m) => {
    if (m.area === 'Corpo') m.progress = state.treinos.length ? Math.round((state.treinos.filter((t) => t.done).length / state.treinos.length) * 100) : 0;
    if (m.area === 'Mente') m.progress = Math.min(100, state.sessoes.reduce((s, r) => s + r.minutes, 0) / 30);
    if (m.area === 'Espírito') m.progress = state.regra.length ? Math.round((state.regra.filter((r) => r.missa || r.rosario).length / state.regra.length) * 100) : 0;
  });

  byId('metasList').innerHTML = state.metas.map((m) => `<div class="meta-item"><strong>${m.area}</strong> · ${m.target}<br>${m.status} · Progresso automático: ${Math.round(m.progress)}%</div>`).join('');
  save();
}

function bindForms() {
  q('#agendaForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target));
    state.agenda.push({ id: crypto.randomUUID(), ...d, hours: toHours(d.start, d.end), done: false });
    e.target.reset(); save(); renderAll();
  });

  q('#pesoForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target));
    state.peso.push({ ...d, weight: Number(d.weight), fat: Number(d.fat || 0) });
    e.target.reset(); save(); renderAll();
  });

  q('#treinoForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const form = new FormData(e.target);
    state.treinos.push({ type: form.get('type'), duration: Number(form.get('duration')), intensity: Number(form.get('intensity')), done: form.get('done') === 'on' });
    e.target.reset(); save(); renderAll();
  });

  q('#estudoPlanoForm').addEventListener('submit', (e) => {
    e.preventDefault();
    state.plano.push(Object.fromEntries(new FormData(e.target)));
    e.target.reset(); save(); renderAll();
  });

  q('#sessaoForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    state.sessoes.push({ date: f.get('date'), minutes: Number(f.get('minutes')), topic: f.get('topic'), focus: Number(f.get('focus')), content: f.get('content') === 'on' });
    e.target.reset(); save(); renderAll();
  });

  q('#regraForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    state.regra.push({ missa: f.get('missa') === 'on', rosario: f.get('rosario') === 'on', lectio: Number(f.get('lectio')), leitura: f.get('leitura'), exame: f.get('exame') === 'on', notes: f.get('notes') });
    e.target.reset(); save(); renderAll();
  });

  q('#virtudeForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target));
    state.virtudes.push({ ...d, score: Number(d.score), falls: Number(d.falls), wins: Number(d.wins) });
    e.target.reset(); save(); renderAll();
  });

  q('#metaForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target));
    state.metas.push({ ...d, progress: 0 });
    e.target.reset(); save(); renderAll();
  });

  byId('quickRegister').addEventListener('click', () => {
    const today = new Date().toISOString().slice(0, 10);
    state.regra.push({ missa: true, rosario: true, lectio: 15, leitura: 'Registro rápido', exame: true, notes: 'Dia registrado' });
    state.agenda.push({ id: crypto.randomUUID(), date: today, start: '20:00', end: '21:00', activity: 'Revisão diária', axis: 'Espírito', type: 'Fixo', priority: 'Alta', notes: 'Registro rápido', hours: 1, done: true });
    save(); renderAll();
  });
}

function setupTabs() {
  document.querySelectorAll('#tabs button').forEach((b) => b.addEventListener('click', () => {
    document.querySelectorAll('#tabs button').forEach((x) => x.classList.remove('active'));
    document.querySelectorAll('.tab-panel').forEach((x) => x.classList.remove('active'));
    b.classList.add('active');
    byId(b.dataset.tab).classList.add('active');
  }));
}

function renderAll() {
  renderDashboard();
  renderAgenda();
  renderCorpo();
  renderMente();
  renderEspirito();
  renderMetas();
}

setupTabs();
bindForms();
renderAll();
