import { carregarClientes, obterPacientes } from "./dados.js";

export function iniciarVisaoGeral() {
  const elementoData = document.getElementById('data-hoje');
  const totalPacientes = document.getElementById('total-pacientes');
  const totalClientes = document.getElementById('total-clientes');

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
}