import { carregarAgenda, obterPacientes, dataHoje} from "./dados.js";

const ESTILOS_STATUS = {
    'aguardando': { rotulo: 'Aguardando', classeCard: '', classeSelo: ''},
    'confirmado': { rotulo: 'Confirmado', classeCard: 'confirmada', classeSelo: 'confirmado'},
    'em-atendimento': { rotulo: 'Em atendimento', classeCard: '', classeSelo: ''},
    'concluido': { rotulo: 'Concluído', classeCard: 'concluida', classeSelo: ''},
    'cancelado': { rotulo: 'Cancelado', classeCard: '', classeSelo: ''}
}

export function iniciarAgenda() {
    const lista = document.getElementById('agenda-lista');
    const dataSelecionada = dataHoje();

    function escaparHtml(valor) {
        return String(valor).replace(/[&<>"']/g, caractere => ({
            '&': '&amp', '<': '&lt;', ">": '&gt;', '"': '&quot;', "'": '&#39;'
        })[caractere]);
    }

    function desenharAgenda () {
        const pacientes = obterPacientes()
        const doDia = carregarAgenda()
        .filter(item => item.data === dataSelecionada)
        .sort((a, b) => a.hora.localeCompare(b.hora));

        if (doDia.length === 0) {
            lista.innerHTML = '<p class="texto-apoio">Nenhum atendimento neste dia. <p>';
            return;
        }

        lista.innerHTML = doDia.map(item =>{
            const pet = pacientes.find(paciente => paciente.id === item.pacienteId);
            const nomePet = pet ? pet.nome : 'Paciente removido';
            const tutor = pet ? pet.tutor : '-';
            const estilo = ESTILOS_STATUS[item.status];

            return `
                  <div class="agenda-linha">
            <time class="agenda-horario">${escaparHtml(item.hora)}</time>
            <div class="agenda-slot">
                <article class="agenda-consulta ${estilo.classeCard}">
              <div class="agenda-paciente">
                <span class="agenda-avatar" aria-hidden="true">${escaparHtml(nomePet.slice(0, 2).toUpperCase())}</span>
                <div class="agenda-detalhes"><strong>${escaparHtml(nomePet)} · ${escaparHtml(item.tipo)}</strong><small>${escaparHtml(tutor)} · ${escaparHtml(item.profissional)}</small></div>
              </div>
              <div class="agenda-info"><span class="selo agenda-status ${estilo.classeSelo}">${estilo.rotulo}</span><span class="agenda-duracao">${item.duracao} min</span></div>
            </article>
            </div>
            </div>
            `; 
        }).join('');
    }
    desenharAgenda();
}