import { carregarAgenda, obterPacientes, dataHoje} from "./dados.js";

const MINUTOS_POR_VAGA = 30;
const VAGAS_POR_DIA = 20;
const ESTILOS_STATUS = {
    'aguardando': { rotulo: 'Aguardando', classeCard: '', classeSelo: ''},
    'confirmado': { rotulo: 'Confirmado', classeCard: 'confirmada', classeSelo: 'confirmado'},
    'em-atendimento': { rotulo: 'Em atendimento', classeCard: '', classeSelo: ''},
    'concluido': { rotulo: 'Concluído', classeCard: 'concluida', classeSelo: ''},
    'cancelado': { rotulo: 'Cancelado', classeCard: '', classeSelo: ''}
}

function textoParaData(texto) {
    const [ano, mes, dia ] = texto.split('-').map(Number);
    return new Date(ano, mes -1, dia);
}

function somarDias(texto, quantidade){
    const data = textoParaData(texto);
    data.setDate(data.getDate() + quantidade);
    const mes = String(data.getMonth() + 1).padStart(2, '0');
    const dia = String(data.getDate()).padStart(2, '0');
    return `${data.getFullYear()}-${mes}-${dia}`;

}

function tituloData(texto) {
    const titulo = textoParaData(texto).toLocaleDateString('pt-Br', {
        weekday: 'long', day: 'numeric', month: 'long'
    });
    return titulo.charAt(0).toUpperCase() + titulo.slice(1);
}


export function iniciarAgenda() {
    const lista = document.getElementById('agenda-lista');
    const titulo = document.getElementById('agenda-data-titulo');

    let dataSelecionada = dataHoje();

    function escaparHtml(valor) {
        return String(valor).replace(/[&<>"']/g, caractere => ({
            '&': '&amp', '<': '&lt;', ">": '&gt;', '"': '&quot;', "'": '&#39;'
        })[caractere]);
    }

    function atualizarResumo(doDia) {
        const ativos = doDia.filter(item => item.status !== 'cancelado');
        const confirmados = doDia.filter(item => item.status === 'confirmado').length;
        const aguardando = doDia.filter(item => item.status === 'aguardando').length;
        const vagasOcupadas = ativos.reduce((soma, item) => soma + Math.ceil(item.duracao / MINUTOS_POR_VAGA), 0);

        document.getElementById('agenda-total').textContent = ativos.length;
        document.getElementById('agenda-confirmados').textContent = confirmados;
        document.getElementById('agenda-aguardando').textContent = aguardando;
        document.getElementById('agenda-vagas').textContent = Math.max(VAGAS_POR_DIA - vagasOcupadas, 0);
    }

    function desenharAgenda () {
        titulo.textContent = tituloData(dataSelecionada);
        const pacientes = obterPacientes()
        const doDia = carregarAgenda()
        .filter(item => item.data === dataSelecionada)
        .sort((a, b) => a.hora.localeCompare(b.hora))
        atualizarResumo(doDia)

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

    document.getElementById('agenda-dia-anterior').addEventListener('click', () => {
        dataSelecionada = somarDias(dataSelecionada, -1);
        desenharAgenda();
      });
    
      document.getElementById('agenda-dia-proximo').addEventListener('click', () => {
        dataSelecionada = somarDias(dataSelecionada, 1);
        desenharAgenda();
      });
    
      document.getElementById('agenda-hoje').addEventListener('click', () => {
        dataSelecionada = dataHoje();
        desenharAgenda();
      });

    desenharAgenda();
}