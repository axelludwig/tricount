const $ = (sel) => document.querySelector(sel);
const api = async (url, opts = {}) => {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...opts,
  });
  const data = res.status === 204 ? null : await res.json();
  if (!res.ok) throw new Error(data?.error || `Erreur ${res.status}`);
  return data;
};

let currentId = null;
let currency = 'EUR';

const money = (n) => `${Number(n).toFixed(2)} ${currency}`;

async function loadHealth() {
  try {
    const h = await api('/api/health');
    $('#health').textContent = `IAAPY: ${h.iaapy}`;
  } catch { /* ignore */ }
}

async function loadGroups() {
  const groups = await api('/api/groups');
  const ul = $('#groupList');
  ul.innerHTML = '';
  for (const g of groups) {
    const li = document.createElement('li');
    if (g.id === currentId) li.classList.add('active');
    li.innerHTML = `<span>${escapeHtml(g.name)}</span><span class="meta">${g.members} membres · ${g.expenses} dep.</span>`;
    li.onclick = () => selectGroup(g.id);
    ul.appendChild(li);
  }
}

async function selectGroup(id) {
  currentId = id;
  await loadGroups();
  await render();
}

async function render() {
  $('#empty').classList.add('hidden');
  $('#detail').classList.remove('hidden');
  const s = await api(`/api/groups/${currentId}`);
  currency = s.group.currency;
  $('#groupName').textContent = s.group.name;

  // Membres
  $('#members').innerHTML = s.members.map((m) => `<li>${escapeHtml(m.name)}</li>`).join('');
  $('#paidBy').innerHTML = s.members.map((m) => `<option value="${m.id}">${escapeHtml(m.name)}</option>`).join('');

  // Soldes
  $('#balances').innerHTML = s.balances.map((b) => {
    const cls = b.netCents > 0 ? 'pos' : b.netCents < 0 ? 'neg' : '';
    const sign = b.net > 0 ? '+' : '';
    return `<li><span>${escapeHtml(b.name)}</span><span class="${cls}">${sign}${money(b.net)}</span></li>`;
  }).join('');

  // Reglement
  $('#settlement').innerHTML = s.settlement.length
    ? s.settlement.map((t) =>
        `<li><span>${escapeHtml(t.fromName)} <span class="arrow">→</span> ${escapeHtml(t.toName)}</span><span class="neg">${money(t.amount)}</span></li>`,
      ).join('')
    : '<li><span class="exp-meta">Tout le monde est a jour 🎉</span></li>';

  $('#total').textContent = `Total des depenses : ${money(s.total)}`;

  // Depenses
  const names = Object.fromEntries(s.members.map((m) => [m.id, m.name]));
  $('#expenses').innerHTML = s.expenses.length
    ? s.expenses.slice().reverse().map((e) =>
        `<li>
          <div>
            <div>${escapeHtml(e.description)} <span class="exp-meta">· ${escapeHtml(e.category)}</span></div>
            <div class="exp-meta">${money(e.amountCents / 100)} · paye par ${escapeHtml(names[e.paidBy] || '?')} · ${e.date}</div>
          </div>
          <button class="del" data-id="${e.id}" title="Supprimer">✕</button>
        </li>`,
      ).join('')
    : '<li><span class="exp-meta">Aucune depense pour l\'instant.</span></li>';

  $('#expenses').querySelectorAll('.del').forEach((btn) => {
    btn.onclick = async () => {
      await api(`/api/groups/${currentId}/expenses/${btn.dataset.id}`, { method: 'DELETE' });
      await render();
    };
  });
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// --- Forms ---
$('#newGroupForm').onsubmit = async (e) => {
  e.preventDefault();
  const fd = new FormData(e.target);
  const members = String(fd.get('members') || '').split(',').map((x) => x.trim()).filter(Boolean);
  const g = await api('/api/groups', {
    method: 'POST',
    body: JSON.stringify({ name: fd.get('name'), members }),
  });
  e.target.reset();
  await selectGroup(g.group.id);
};

$('#memberForm').onsubmit = async (e) => {
  e.preventDefault();
  const fd = new FormData(e.target);
  try {
    await api(`/api/groups/${currentId}/members`, {
      method: 'POST', body: JSON.stringify({ name: fd.get('name') }),
    });
    e.target.reset();
    await render();
    await loadGroups();
  } catch (err) { alert(err.message); }
};

$('#expenseForm').onsubmit = async (e) => {
  e.preventDefault();
  const fd = new FormData(e.target);
  try {
    await api(`/api/groups/${currentId}/expenses`, {
      method: 'POST',
      body: JSON.stringify({
        description: fd.get('description'),
        amount: fd.get('amount'),
        paidBy: fd.get('paidBy'),
        category: fd.get('category'),
      }),
    });
    e.target.reset();
    await render();
    await loadGroups();
  } catch (err) { alert(err.message); }
};

$('#deleteGroup').onclick = async () => {
  if (!confirm('Supprimer ce groupe et toutes ses depenses ?')) return;
  await api(`/api/groups/${currentId}`, { method: 'DELETE' });
  currentId = null;
  $('#detail').classList.add('hidden');
  $('#empty').classList.remove('hidden');
  await loadGroups();
};

$('#assistantForm').onsubmit = async (e) => {
  e.preventDefault();
  const input = $('#assistantInput');
  const reply = $('#assistantReply');
  const msg = input.value.trim();
  if (!msg) return;
  reply.className = 'reply';
  reply.textContent = 'Reflexion...';
  try {
    const r = await api(`/api/groups/${currentId}/assistant`, {
      method: 'POST', body: JSON.stringify({ message: msg }),
    });
    reply.className = 'reply ok';
    reply.textContent = r.reply;
    input.value = '';
    await render();
    await loadGroups();
  } catch (err) {
    reply.className = 'reply err';
    reply.textContent = err.message;
  }
};

// Init
loadHealth();
loadGroups();
