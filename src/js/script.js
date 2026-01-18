let userData = {}; // Cache local dos dados
let myChart = null; // Instância global do gráfico para controle

async function fetchAllData() {
  const user = document.getElementById('username').value;
  if (!user) return;

  const loader = document.getElementById('loader');
  loader.classList.remove('hidden');
  document.getElementById('display-area').innerHTML = '';

  try {
    // Buscamos 100 repositórios para o gráfico ser mais preciso
    const [profile, repos, events, orgs] = await Promise.all([
      fetch(`https://api.github.com/users/${user}`).then((r) => r.json()),
      fetch(
        `https://api.github.com/users/${user}/repos?sort=updated&per_page=100`
      ).then((r) => r.json()),
      fetch(`https://api.github.com/users/${user}/events/public`).then((r) =>
        r.json()
      ),
      fetch(`https://api.github.com/users/${user}/orgs`).then((r) => r.json()),
    ]);

    if (profile.message === 'Not Found') throw new Error('Usuário inexistente');

    userData = { profile, repos, events, orgs };

    renderStatsSummary();
    document.getElementById('controls').classList.remove('hidden');
    renderSection('profile'); // Começa exibindo o perfil
  } catch (err) {
    alert('Erro: ' + err.message);
  } finally {
    loader.classList.add('hidden');
  }
}

function renderStatsSummary() {
  const stats = document.getElementById('stats-summary');
  stats.classList.remove('hidden');
  stats.innerHTML = `
        <div class="stat-item"><strong>${userData.profile.public_repos}</strong><br>Repos</div>
        <div class="stat-item"><strong>${userData.profile.followers}</strong><br>Seguidores</div>
        <div class="stat-item"><strong>${userData.profile.following}</strong><br>Seguindo</div>
        <div class="stat-item"><strong>${userData.profile.public_gists}</strong><br>Gists</div>
    `;
}

async function renderSection(type) {
  const display = document.getElementById('display-area');

  // Se mudarmos de aba, garantimos que o gráfico anterior seja destruído se ele existir
  if (myChart) {
    myChart.destroy();
    myChart = null;
  }

  let html = '';

  switch (type) {
    case 'profile':
      html = `
                <div class="card">
                    <div style="display:flex; gap:20px; align-items:center">
                        <img src="${userData.profile.avatar_url}" width="120" style="border-radius:50%; border:3px solid var(--accent)">
                        <div>
                            <h2>${userData.profile.name || userData.profile.login}</h2>
                            <p>@${userData.profile.login}</p>
                            <p>${userData.profile.bio || 'Sem bio'}</p>
                        </div>
                    </div>
                    <hr style="border:0; border-top:1px solid var(--border); margin:20px 0">
                    <p>📧 Email: ${userData.profile.email || 'Privado'}</p>
                    <p>🏢 Empresa: ${userData.profile.company || 'Nenhuma'}</p>
                    <p>🔗 Site: <a href="${userData.profile.blog}" target="_blank" style="color:var(--accent)">${userData.profile.blog || 'N/A'}</a></p>
                </div>
            `;
      break;

    case 'repos':
      html =
        '<h2>Repositórios Recentes</h2>' +
        userData.repos
          .slice(0, 10)
          .map(
            (r) => `
                <div class="card">
                    <div style="display:flex; justify-content:space-between">
                        <strong>${r.name}</strong>
                        <span>⭐ ${r.stargazers_count}</span>
                    </div>
                    <p style="font-size:0.9em; color:#8b949e">${r.language || 'Markdown'}</p>
                    <a href="${r.html_url}" target="_blank">Acessar Código</a>
                </div>
            `
          )
          .join('');
      break;

    case 'languages':
      // Cria o container para o gráfico
      html = `<h2>Análise de Tecnologia</h2>
                    <div class="card">
                        <canvas id="langChart"></canvas>
                    </div>`;
      display.innerHTML = html;
      generateLangChart(); // Chama a função do gráfico após inserir o canvas
      return; // Sai da função pois o HTML já foi inserido

    case 'commits':
      const pushes = userData.events
        .filter((e) => e.type === 'PushEvent')
        .slice(0, 10);
      html =
        '<h2>Últimas Atividades</h2>' +
        pushes
          .map(
            (p) => `
                <div class="card" style="border-left: 4px solid var(--primary)">
                    <small>${new Date(p.created_at).toLocaleString()}</small>
                    <p><strong>Repo:</strong> ${p.repo.name}</p>
                    <p><strong>Msg:</strong> ${p.payload.commits[0]?.message || 'Sem mensagem'}</p>
                </div>
            `
          )
          .join('');
      break;

    case 'orgs':
      html =
        '<h2>Organizações</h2>' +
        (userData.orgs.length
          ? userData.orgs
              .map(
                (o) => `
                <div class="card" style="display:flex; align-items:center; gap:10px">
                    <img src="${o.avatar_url}" width="40">
                    <span>${o.login}</span>
                </div>
            `
              )
              .join('')
          : '<p>Nenhuma organização pública.</p>');
      break;

    case 'followers':
      const followersRes = await fetch(userData.profile.followers_url).then(
        (r) => r.json()
      );
      html =
        "<h2>Seguidores</h2><div style='display:grid; grid-template-columns: repeat(2, 1fr); gap:10px'>" +
        followersRes
          .map(
            (f) =>
              `<div class="card"><img src="${f.avatar_url}" width="30" style="border-radius:50%"> ${f.login}</div>`
          )
          .join('') +
        '</div>';
      break;
  }

  display.innerHTML = html;
}

// Função específica para processar os dados e criar o gráfico
function generateLangChart() {
  const langMap = {};
  userData.repos.forEach((repo) => {
    if (repo.language) {
      langMap[repo.language] = (langMap[repo.language] || 0) + 1;
    }
  });

  const ctx = document.getElementById('langChart').getContext('2d');
  myChart = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: Object.keys(langMap),
      datasets: [
        {
          data: Object.values(langMap),
          backgroundColor: [
            '#58a6ff',
            '#238636',
            '#f0883e',
            '#d29922',
            '#8b949e',
            '#f85149',
          ],
          hoverOffset: 10,
          borderWidth: 0,
        },
      ],
    },
    options: {
      responsive: true,
      plugins: {
        legend: {
          position: 'bottom',
          labels: { color: '#c9d1d9', font: { size: 14 } },
        },
      },
    },
  });
}
