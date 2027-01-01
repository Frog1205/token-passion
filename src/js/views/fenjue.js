import data from '../data.js';
import { esc, $, $$, copy, submission, newId, store, ignite } from '../ui.js';
import { tr, loc } from '../i18n.js';
import { mini } from '../fx/glyphs.js';

const goals = [['', '全部'], ['省火', '省火：少花钱'], ['旺火', '旺火：出好活'], ['找柴', '找柴：有活干']];

export default function (root) {
  const all = data.fenjue.map(loc);
  const s = { goal: '', q: '', id: all.find((f) => f.id === 'one-task-one-fire')?.id ?? all[0].id };
  const d = store.get('fjDraft', {});
  root.innerHTML = `
  <section class="band head fj"><div><h1>${ignite(tr('焚诀'))}</h1><p class="lead">${tr('{0} 条，复制就能用', all.length)}</p></div><canvas id="lines" aria-hidden="true"></canvas></section>
  <div class="band find"><input id="q" type="search" placeholder="${tr('搜名字、做法或提示词')}" aria-label="${tr('搜索焚诀')}"><div class="seg" role="group" aria-label="${tr('目的')}">${goals.map(([k, n]) => `<button type="button" data-g="${k}">${tr(n)}</button>`).join('')}</div></div>
  <section class="band books"><div id="list" class="list"></div><article id="one"></article></section>
  <section class="band tint" id="write"><h2 class="up">${tr('献一条焚诀')}</h2>
    <form class="form two" id="f">
      <label>${tr('诀名')}<input id="w-name" name="name" maxlength="40" required value="${esc(d.name)}" placeholder="${tr('比如：一事一炉诀')}"></label>
      <label>${tr('目的')}<select id="w-goal" name="goal">${goals.slice(1).map(([k, n]) => `<option value="${k}" ${d.goal === k ? 'selected' : ''}>${tr(n)}</option>`).join('')}</select></label>
      <label>${tr('一句心法')}<input id="w-motto" name="motto" maxlength="100" required value="${esc(d.motto)}" placeholder="${tr('换一件事，就开一个新对话。')}"></label>
      <label>${tr('署名')}<input id="w-author" name="author" maxlength="30" required value="${esc(d.author)}" placeholder="${tr('昵称')}"></label>
      <label class="full">${tr('为什么管用')}<textarea id="w-why" name="why" rows="2" maxlength="500" required>${esc(d.why)}</textarea></label>
      <label class="full">${tr('步骤，一行一步')}<textarea id="w-steps" name="steps" rows="4" maxlength="1700" required>${esc(d.steps)}</textarea></label>
      <label class="full">${tr('提示词')}<textarea id="w-prompt" name="prompt" rows="4" maxlength="3000" required>${esc(d.prompt)}</textarea></label>
      <div class="acts full"><button class="btn">${tr('下一步')}</button></div></form><div id="sub"></div></section>`;

  const hit = (f) => (!s.goal || f.goal === s.goal) && (!s.q || [f.name, f.motto, f.why, f.prompt, f.author, ...f.steps].join(' ').toLowerCase().includes(s.q.toLowerCase()));
  let shown = '';
  function draw() {
    const l = all.filter(hit);
    if (l.length && !l.some((f) => f.id === s.id)) s.id = l[0].id;
    $$('[data-g]', root).forEach((b) => b.setAttribute('aria-pressed', b.dataset.g === s.goal));
    $('#list', root).innerHTML = l.map((f) => `<button type="button" data-id="${esc(f.id)}" aria-pressed="${f.id === s.id}"><b>${esc(f.name)}</b><i>${esc(tr(f.goal))}</i><span>${esc(f.motto)}</span></button>`).join('') || `<p class="empty">${tr('没找到')}</p>`;
    const f = l.find((x) => x.id === s.id);
    $('#one', root).hidden = !f;
    if (!f) return;
    if (shown === f.id) return;
    shown = f.id;
    $('#one', root).innerHTML = `<div class="lit"><h2>${esc(f.name)}</h2><p class="lead">${esc(f.motto)}</p><p>${esc(f.why)}</p><ol>${f.steps.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>
      <div class="prompt"><div><h3>${tr('提示词')}</h3><button type="button" class="btn" id="cp">${tr('复制')}</button></div><pre tabindex="0">${esc(f.prompt)}</pre></div><p class="note">${esc(f.author)}</p></div>`;
    $('#cp', root).onclick = () => copy(f.prompt, tr('提示词已复制'));
  }
  $('#q', root).oninput = (e) => { s.q = e.target.value.trim(); draw(); };
  $$('[data-g]', root).forEach((b) => { b.onclick = () => { s.goal = b.dataset.g; draw(); }; });
  $('#list', root).onclick = (e) => {
    const b = e.target.closest('[data-id]'); if (!b) return;
    s.id = b.dataset.id; draw(); $(`[data-id="${s.id}"]`, root).focus({ preventScroll: true });
    if (matchMedia('(max-width:800px)').matches) $('#one', root).scrollIntoView();
  };
  const form = $('#f', root), read = () => Object.fromEntries(new FormData(form));
  form.oninput = () => store.set('fjDraft', read());
  form.onsubmit = (e) => {
    e.preventDefault();
    const v = read(), steps = v.steps.split('\n').map((x) => x.replace(/^\s*(\d+[.、)]|[-*])\s*/, '').trim()).filter(Boolean);
    const bad = steps.length > 8 ? tr('步骤最多 8 行。') : steps.some((x) => x.length > 200) ? tr('每一步最多 200 个字。') : !steps.length ? tr('至少写一步。') : '';
    const st = form.elements.steps; st.setCustomValidity(bad);
    if (bad) { st.reportValidity(); st.addEventListener('input', () => st.setCustomValidity(''), { once: true }); return; }
    submission($('#sub', root), 'fenjue', { id: newId('fj'), name: v.name.trim(), goal: v.goal, motto: v.motto.trim(), why: v.why.trim(), steps, prompt: v.prompt.trim(), author: v.author.trim() });
  };
  draw();
  return [mini($('#lines', root), 'fenjue', { n: 200, size: 19 })];
}
