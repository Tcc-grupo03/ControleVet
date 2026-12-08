import { carregarAgenda, carregarClientes, obterPacientes, dataHoje } from "./dados.js";

const STATUS_AGENDA = {
  aguardando: 'Aguardando',
  confirmado: 'Confirmado',
  'em-atendimento': 'Em atendimento',
  concluido: 'Concluído',
  cancelado: 'Cancelado'
};

let atualizarVisaoGeralHoje = null;
let temporizadorMeiaNoite = null;

window.addEventListener('storage', evento => {
  if (evento.key === 'maisvet-agenda' && atualizarVisaoGeralHoje) {
    atualizarVisaoGeralHoje();
  }
});

window.addEventListener('maisvet-agenda-atualizada', () => {
  if (atualizarVisaoGeralHoje) atualizarVisaoGeralHoje();
});

window.addEventListener('focus', () => {
  if (atualizarVisaoGeralHoje) atualizarVisaoGeralHoje();
});

document.addEventListener('visibilitychange', () => {
  if (!document.hidden && atualizarVisaoGeralHoje) atualizarVisaoGeralHoje();
});

export function iniciarVisaoGeral() {
  const elementoData = document.getElementById('data-hoje');
  const totalPacientes = document.getElementById('total-pacientes');
  const totalClientes = document.getElementById('total-clientes');
  const listaAgenda = document.getElementById('agenda-hoje-lista');

  if (elementoData) {
    const dataAtual = new Intl.DateTimeFormat('pt-BR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    }).format(new Date());

    elementoData.textContent = `Clínica Viva Pet · Unidade Jardins · ${dataAtual}`;
  }

  try {
    if (totalPacientes) totalPacientes.textContent = obterPacientes().length;
    if (totalClientes) totalClientes.textContent = carregarClientes().length;
  } catch (erro) {
    if (totalPacientes) totalPacientes.textContent = '—';
    if (totalClientes) totalClientes.textContent = '—';
  }

  function escaparHtml(valor) {
    return String(valor).replace(/[&<>"']/g, caractere => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    })[caractere]);
  }

  function desenharAgendaHoje() {
    if (!listaAgenda) return;

    try {
      const pacientes = carregarClientes().flatMap(cliente =>
        cliente.pets.map(pet => ({ ...pet, tutor: cliente.nome }))
      );
      const atendimentos = carregarAgenda()
        .filter(item => item.data === dataHoje())
        .sort((a, b) => a.hora.localeCompare(b.hora));

      if (atendimentos.length === 0) {
        listaAgenda.innerHTML = '<li>Nenhum atendimento cadastrado para hoje.</li>';
        return;
      }

      listaAgenda.innerHTML = atendimentos.map(item => {
        const paciente = pacientes.find(pet => pet.id === item.pacienteId);
        const nomePaciente = paciente ? paciente.nome : 'Paciente removido';
        const procedimentos = Array.isArray(item.tipos) ? item.tipos.join(', ') : item.tipo;
        const status = STATUS_AGENDA[item.status] || item.status;

        return `<li>${escaparHtml(item.hora)} · <strong>${escaparHtml(nomePaciente)}</strong> · ${escaparHtml(procedimentos)} · ${escaparHtml(item.profissional)} · <span class="selo">${escaparHtml(status)}</span></li>`;
      }).join('');
    } catch (erro) {
      listaAgenda.innerHTML = `<li class="erro">Não foi possível carregar a agenda de hoje: ${escaparHtml(erro.message)}</li>`;
    }
  }

  desenharAgendaHoje();
  atualizarVisaoGeralHoje = desenharAgendaHoje;

  if (temporizadorMeiaNoite) window.clearTimeout(temporizadorMeiaNoite);
  const agora = new Date();
  const meiaNoite = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + 1);
  temporizadorMeiaNoite = window.setTimeout(() => {
    location.hash === '#visao-geral' ? iniciarVisaoGeral() : atualizarVisaoGeralHoje();
  }, meiaNoite.getTime() - agora.getTime() + 100);
}