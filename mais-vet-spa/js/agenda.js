import {
    carregarAgenda,
    carregarClientes,
    obterPacientes,
    salvarAgenda,
    dataHoje
} from "./dados.js";

const MINUTOS_POR_VAGA = 30;
const TOLERANCIA_ATRASO_MINUTOS = 15;
const HORARIO_ABERTURA = 8 * 60;
const HORARIO_FECHAMENTO = 18 * 60;
const PROFISSIONAIS = ['Dra. Marina Costa', 'Dr. Rafael Alves', 'Dra. Beatriz Souza'];
const ESTILOS_STATUS = {
    'aguardando': { rotulo: 'Aguardando', classeCard: '', classeSelo: '' },
    'confirmado': { rotulo: 'Confirmado', classeCard: 'confirmada', classeSelo: 'confirmado' },
    'em-atendimento': { rotulo: 'Em atendimento', classeCard: '', classeSelo: '' },
    'concluido': { rotulo: 'Concluído', classeCard: 'concluida', classeSelo: 'concluido' },
    'cancelado': { rotulo: 'Cancelado', classeCard: '', classeSelo: '' }
};

function textoParaData(texto) {
    const [ano, mes, dia] = texto.split('-').map(Number);
    return new Date(ano, mes - 1, dia);
}

function somarDias(texto, quantidade) {
    const data = textoParaData(texto);
    data.setDate(data.getDate() + quantidade);
    const mes = String(data.getMonth() + 1).padStart(2, '0');
    const dia = String(data.getDate()).padStart(2, '0');
    return `${data.getFullYear()}-${mes}-${dia}`;
}

function tituloData(texto) {
    const titulo = textoParaData(texto).toLocaleDateString('pt-BR', {
        weekday: 'long', day: 'numeric', month: 'long'
    });
    return titulo.charAt(0).toUpperCase() + titulo.slice(1);
}

function minutosDoDia(hora) {
    const [horas, minutos] = hora.split(':').map(Number);
    return horas * 60 + minutos;
}

function dentroDaTolerancia(data, hora, agora = new Date()) {
    if (data !== dataHoje()) return true;
    const minutosAgora = agora.getHours() * 60 + agora.getMinutes();
    return minutosAgora <= minutosDoDia(hora) + TOLERANCIA_ATRASO_MINUTOS;
}

function horarioDisponivel(agenda, data, hora, ignorarId) {
    const inicio = minutosDoDia(hora);
    const fim = inicio + MINUTOS_POR_VAGA;
    const horarioAtual = agenda.find(item =>
        item.id === ignorarId && item.data === data && item.hora === hora
    );
    if (!dentroDaTolerancia(data, hora) && !horarioAtual) return false;

    return !agenda.some(item => {
        if (item.id === ignorarId || item.data !== data || item.status === 'cancelado') return false;
        const inicioExistente = minutosDoDia(item.hora);
        const fimExistente = inicioExistente + item.duracao;
        return inicio < fimExistente && fim > inicioExistente;
    });
}

export function iniciarAgenda() {
    const lista = document.getElementById('agenda-lista');
    const titulo = document.getElementById('agenda-data-titulo');
    const formulario = document.getElementById('form-agendamento');
    const painelFormulario = document.getElementById('agenda-formulario');
    const botaoNovo = document.getElementById('agenda-novo-agendamento');
    const botaoCancelar = document.getElementById('agenda-cancelar-agendamento');
    const mensagem = document.getElementById('agenda-mensagem');
    const mensagemFormulario = document.getElementById('agenda-form-mensagem');
    const tituloFormulario = document.getElementById('agenda-formulario-titulo');
    const botaoSalvar = formulario.querySelector('button[type="submit"]');
    const campoCliente = document.getElementById('agendamento-cliente');
    const campoPaciente = document.getElementById('agendamento-paciente');
    const campoData = document.getElementById('agendamento-data');
    const campoHora = document.getElementById('agendamento-hora');
    const campoProfissional = document.getElementById('agendamento-profissional');
    const campoTipos = formulario.querySelectorAll('input[name="agendamento-tipo"]');
    const campoBusca = document.getElementById('agenda-busca');
    const filtroProfissional = document.getElementById('agenda-filtro-profissional');
    const filtroStatus = document.getElementById('agenda-filtro-status');
    let dataSelecionada = dataHoje();
    let clientes;
    let pacientes;
    let agendamentoEmEdicaoId = null;

    function escaparHtml(valor) {
        return String(valor).replace(/[&<>"']/g, caractere => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;'
        })[caractere]);
    }

    function mostrarMensagem(elemento, texto, erro) {
        elemento.textContent = texto;
        elemento.classList.toggle('erro', Boolean(erro));
    }

    function atualizarResumo(doDia) {
        const ativos = doDia.filter(item => item.status !== 'cancelado');
        const confirmados = ativos.filter(item => item.status === 'confirmado').length;
        const aguardando = ativos.filter(item => item.status === 'aguardando').length;
        let vagasOcupadas = 0;

        for (let inicio = HORARIO_ABERTURA; inicio < HORARIO_FECHAMENTO; inicio += MINUTOS_POR_VAGA) {
            if (ativos.some(item => {
                const inicioAtendimento = minutosDoDia(item.hora);
                const fimAtendimento = inicioAtendimento + item.duracao;
                return inicio < fimAtendimento && inicio + MINUTOS_POR_VAGA > inicioAtendimento;
            })) {
                vagasOcupadas++;
            }
        }

        document.getElementById('agenda-total').textContent = ativos.length;
        document.getElementById('agenda-confirmados').textContent = confirmados;
        document.getElementById('agenda-aguardando').textContent = aguardando;
        document.getElementById('agenda-vagas').textContent = HORARIO_FECHAMENTO / MINUTOS_POR_VAGA
            - HORARIO_ABERTURA / MINUTOS_POR_VAGA - vagasOcupadas;
    }

    function desenharAgenda() {
        titulo.textContent = tituloData(dataSelecionada);
        let doDia;
        try {
            doDia = carregarAgenda().filter(item => item.data === dataSelecionada);
        } catch (erro) {
            mostrarMensagem(mensagem, `Não foi possível carregar a agenda: ${erro.message}`, true);
            lista.innerHTML = '<p class="texto-apoio">Não foi possível carregar os atendimentos.</p>';
            return;
        }

        doDia.sort((a, b) => a.hora.localeCompare(b.hora));
        atualizarResumo(doDia);

        const termo = campoBusca.value.trim().toLocaleLowerCase('pt-BR');
        const filtrados = doDia.filter(item => {
            const paciente = pacientes.find(pet => pet.id === item.pacienteId);
            const dadosBusca = [
                paciente ? paciente.nome : 'Paciente removido',
                paciente ? paciente.tutor : '',
                item.tipo,
                item.profissional
            ].join(' ').toLocaleLowerCase('pt-BR');
            return dadosBusca.includes(termo)
                && (!filtroProfissional.value || item.profissional === filtroProfissional.value)
                && (!filtroStatus.value || item.status === filtroStatus.value);
        });

        if (filtrados.length === 0) {
            lista.innerHTML = `<p class="texto-apoio">${doDia.length
                ? 'Nenhum atendimento corresponde aos filtros.'
                : 'Nenhum atendimento neste dia.'}</p>`;
            return;
        }

        lista.innerHTML = filtrados.map(item => {
            const pet = pacientes.find(paciente => paciente.id === item.pacienteId);
            const nomePet = pet ? pet.nome : 'Paciente removido';
            const tutor = pet ? pet.tutor : '-';
            const estilo = ESTILOS_STATUS[item.status];
            const tipos = Array.isArray(item.tipos) ? item.tipos.join(', ') : item.tipo;

            return `
            <div class="agenda-linha">
                <time class="agenda-horario">${escaparHtml(item.hora)}</time>
                <div class="agenda-slot">
                    <article class="agenda-consulta ${estilo.classeCard}">
                        <div class="agenda-paciente">
                            <span class="agenda-avatar" aria-hidden="true">${escaparHtml(nomePet.slice(0, 2).toUpperCase())}</span>
                            <div class="agenda-detalhes"><strong>${escaparHtml(nomePet)} · ${escaparHtml(tipos)}</strong><small>${escaparHtml(tutor)} · ${escaparHtml(item.profissional)}</small></div>
                        </div>
                        <div class="agenda-info">
                            <span class="selo agenda-status ${estilo.classeSelo}">${estilo.rotulo}</span>
                            <span class="agenda-duracao">${item.duracao} min</span>
                            <div class="agenda-acoes-atendimento">
                                <button class="btn-secundario agenda-editar" type="button" data-editar-agendamento="${escaparHtml(item.id)}" aria-label="Editar agendamento de ${escaparHtml(nomePet)}">Editar</button>
                                <button class="btn-secundario agenda-excluir" type="button" data-excluir-agendamento="${escaparHtml(item.id)}" aria-label="Excluir agendamento de ${escaparHtml(nomePet)}">Excluir</button>
                            </div>
                        </div>
                    </article>
                </div>
            </div>`;
        }).join('');
    }

    function desenharPacientes() {
        const cliente = campoCliente.value === '' ? null : clientes[Number(campoCliente.value)];
        const pets = cliente ? cliente.pets : [];
        campoPaciente.innerHTML = pets.map(pet =>
            `<option value="${escaparHtml(pet.id)}">${escaparHtml(pet.nome)} · ${escaparHtml(pet.especie || '')}</option>`
        ).join('');
        campoPaciente.disabled = pets.length === 0;
        if (pets.length === 0) {
            campoPaciente.innerHTML = '<option value="">Este cliente não possui pets cadastrados</option>';
        }
    }

    function atualizarHorarios() {
        const data = campoData.value;
        const horaAnterior = campoHora.value;
        let agenda;
        try {
            agenda = carregarAgenda();
        } catch (erro) {
            mostrarMensagem(mensagemFormulario, `Não foi possível consultar os horários: ${erro.message}`, true);
            campoHora.innerHTML = '<option value="">Horários indisponíveis</option>';
            return;
        }

        const horarios = [];
        for (let inicio = HORARIO_ABERTURA; inicio + MINUTOS_POR_VAGA <= HORARIO_FECHAMENTO; inicio += MINUTOS_POR_VAGA) {
            const hora = `${String(Math.floor(inicio / 60)).padStart(2, '0')}:${String(inicio % 60).padStart(2, '0')}`;
            if (horarioDisponivel(agenda, data, hora, agendamentoEmEdicaoId)) horarios.push(hora);
        }

        campoHora.innerHTML = horarios.length
            ? horarios.map(hora => `<option value="${hora}">${hora}</option>`).join('')
            : '<option value="">Nenhum horário disponível neste dia</option>';
        campoHora.disabled = horarios.length === 0;
        if (horarios.includes(horaAnterior)) campoHora.value = horaAnterior;
    }

    function abrirFormulario() {
        if (agendamentoEmEdicaoId) fecharFormulario();
        painelFormulario.hidden = false;
        painelFormulario.classList.remove('oculto');
        botaoNovo.setAttribute('aria-expanded', 'true');
        campoData.min = dataHoje();
        campoData.value = dataSelecionada < dataHoje() ? dataHoje() : dataSelecionada;
        atualizarHorarios();
        campoCliente.focus();
    }

    function fecharFormulario() {
        formulario.reset();
        agendamentoEmEdicaoId = null;
        tituloFormulario.textContent = 'Novo agendamento';
        botaoSalvar.textContent = 'Salvar agendamento';
        campoTipos[0].setCustomValidity('Selecione pelo menos um procedimento.');
        campoData.min = dataHoje();
        campoData.value = dataSelecionada < dataHoje() ? dataHoje() : dataSelecionada;
        desenharPacientes();
        atualizarHorarios();
        painelFormulario.hidden = true;
        botaoNovo.setAttribute('aria-expanded', 'false');
        mostrarMensagem(mensagemFormulario, '', false);
    }

    function iniciarEdicao(agendamento) {
        const indiceCliente = clientes.findIndex(cliente =>
            cliente.pets.some(pet => pet.id === agendamento.pacienteId)
        );
        if (indiceCliente < 0) {
            mostrarMensagem(mensagem, 'Não foi possível localizar o cliente deste agendamento.', true);
            return;
        }

        agendamentoEmEdicaoId = agendamento.id;
        tituloFormulario.textContent = 'Editar agendamento';
        botaoSalvar.textContent = 'Salvar alterações';
        campoCliente.value = String(indiceCliente);
        desenharPacientes();
        campoPaciente.value = agendamento.pacienteId;
        campoData.min = agendamento.data < dataHoje() ? agendamento.data : dataHoje();
        campoData.value = agendamento.data;
        atualizarHorarios();
        campoHora.value = agendamento.hora;
        campoProfissional.value = agendamento.profissional;

        const tipos = Array.isArray(agendamento.tipos)
            ? agendamento.tipos
            : [agendamento.tipo];
        campoTipos.forEach(campo => {
            campo.checked = tipos.includes(campo.value);
        });
        campoTipos[0].setCustomValidity(
            Array.from(campoTipos).some(campo => campo.checked)
                ? ''
                : 'Selecione pelo menos um procedimento.'
        );

        painelFormulario.hidden = false;
        painelFormulario.classList.remove('oculto');
        botaoNovo.setAttribute('aria-expanded', 'true');
        mostrarMensagem(mensagemFormulario, '', false);
        campoCliente.focus();
    }

    function excluirAgendamento(id) {
        let agenda;
        try {
            agenda = carregarAgenda();
        } catch (erro) {
            mostrarMensagem(mensagem, `Não foi possível carregar a agenda: ${erro.message}`, true);
            return;
        }

        const agendamento = agenda.find(item => item.id === id);
        if (!agendamento) {
            mostrarMensagem(mensagem, 'Este agendamento não foi encontrado.', true);
            desenharAgenda();
            return;
        }

        if (!window.confirm(`Deseja excluir o agendamento de ${agendamento.data.split('-').reverse().join('/')} às ${agendamento.hora}?`)) {
            return;
        }

        try {
            salvarAgenda(agenda.filter(item => item.id !== id));
        } catch (erro) {
            mostrarMensagem(mensagem, `Não foi possível excluir o agendamento: ${erro.message}`, true);
            return;
        }

        if (agendamentoEmEdicaoId === id) fecharFormulario();
        desenharAgenda();
        mostrarMensagem(mensagem, 'Agendamento excluído com sucesso.', false);
    }

    function gerarIdentificador(existentes) {
        let identificador;
        do {
            identificador = `AGENDA-${Date.now()}-${Math.floor(Math.random() * 1000000)}`;
        } while (existentes.includes(identificador));
        return identificador;
    }

    try {
        clientes = carregarClientes();
        pacientes = obterPacientes();
    } catch (erro) {
        mostrarMensagem(mensagem, `Não foi possível carregar os clientes e pacientes: ${erro.message}`, true);
        botaoNovo.disabled = true;
        lista.innerHTML = '<p class="texto-apoio">Não foi possível carregar os atendimentos.</p>';
        return;
    }

    if (clientes.length === 0 || !clientes.some(cliente => cliente.pets.length > 0)) {
        mostrarMensagem(mensagem, 'Cadastre um cliente e pelo menos um pet antes de agendar.', false);
        botaoNovo.disabled = true;
    } else {
        campoCliente.innerHTML = '<option value="" selected disabled>Selecione um cliente</option>'
            + clientes.map((cliente, indice) =>
                `<option value="${indice}">${escaparHtml(cliente.nome)}</option>`
            ).join('');
        desenharPacientes();
    }

    campoProfissional.innerHTML = PROFISSIONAIS.map(profissional =>
        `<option value="${escaparHtml(profissional)}">${escaparHtml(profissional)}</option>`
    ).join('');
    campoData.min = dataHoje();
    campoTipos.forEach(campo => {
        campo.addEventListener('change', () => {
            campoTipos[0].setCustomValidity(
                Array.from(campoTipos).some(tipo => tipo.checked)
                    ? ''
                    : 'Selecione pelo menos um procedimento.'
            );
        });
    });
    campoTipos[0].setCustomValidity('Selecione pelo menos um procedimento.');

    botaoNovo.addEventListener('click', abrirFormulario);
    botaoCancelar.addEventListener('click', fecharFormulario);
    campoCliente.addEventListener('change', desenharPacientes);
    campoData.addEventListener('change', atualizarHorarios);
    campoHora.addEventListener('focus', atualizarHorarios);
    campoHora.addEventListener('pointerdown', atualizarHorarios);
    campoBusca.addEventListener('input', desenharAgenda);
    filtroProfissional.addEventListener('change', desenharAgenda);
    filtroStatus.addEventListener('change', desenharAgenda);
    lista.addEventListener('click', evento => {
        const botaoEditar = evento.target.closest('[data-editar-agendamento]');
        if (botaoEditar) {
            let agenda;
            try {
                agenda = carregarAgenda();
            } catch (erro) {
                mostrarMensagem(mensagem, `Não foi possível carregar a agenda: ${erro.message}`, true);
                return;
            }
            const agendamento = agenda.find(item => item.id === botaoEditar.dataset.editarAgendamento);
            if (agendamento) iniciarEdicao(agendamento);
            return;
        }

        const botaoExcluir = evento.target.closest('[data-excluir-agendamento]');
        if (botaoExcluir) excluirAgendamento(botaoExcluir.dataset.excluirAgendamento);
    });

    formulario.addEventListener('submit', evento => {
        evento.preventDefault();
        if (!formulario.reportValidity()) return;

        const tipos = Array.from(campoTipos)
            .filter(campo => campo.checked)
            .map(campo => campo.value);
        if (!campoPaciente.value) {
            mostrarMensagem(mensagemFormulario, 'Selecione um cliente com pelo menos um pet cadastrado.', true);
            return;
        }

        let agenda;
        try {
            agenda = carregarAgenda();
        } catch (erro) {
            mostrarMensagem(mensagemFormulario, `Não foi possível consultar a agenda: ${erro.message}`, true);
            return;
        }
        if (agendamentoEmEdicaoId && !agenda.some(item => item.id === agendamentoEmEdicaoId)) {
            mostrarMensagem(mensagemFormulario, 'Este agendamento não existe mais. Atualize a agenda e tente novamente.', true);
            return;
        }
        if (!horarioDisponivel(agenda, campoData.value, campoHora.value, agendamentoEmEdicaoId)) {
            mostrarMensagem(mensagemFormulario, 'Este horário acabou de ser ocupado. Selecione outro horário.', true);
            atualizarHorarios();
            return;
        }

        const dadosAgendamento = {
            pacienteId: campoPaciente.value,
            data: campoData.value,
            hora: campoHora.value,
            duracao: MINUTOS_POR_VAGA,
            tipo: tipos.join(', '),
            tipos,
            profissional: campoProfissional.value,
        };
        const agendamentoAnterior = agenda.find(item => item.id === agendamentoEmEdicaoId);
        const agendamentoSalvo = agendamentoEmEdicaoId && agendamentoAnterior
            ? { ...agendamentoAnterior, ...dadosAgendamento }
            : {
                ...dadosAgendamento,
                id: gerarIdentificador(agenda.map(item => item.id)),
                status: 'aguardando'
            };
        const agendaAtualizada = agendamentoEmEdicaoId
            ? agenda.map(item => item.id === agendamentoEmEdicaoId ? agendamentoSalvo : item)
            : [...agenda, agendamentoSalvo];

        try {
            salvarAgenda(agendaAtualizada);
        } catch (erro) {
            mostrarMensagem(mensagemFormulario, `Não foi possível salvar o agendamento: ${erro.message}`, true);
            return;
        }

        const estavaEditando = Boolean(agendamentoEmEdicaoId);
        dataSelecionada = agendamentoSalvo.data;
        fecharFormulario();
        desenharAgenda();
        mostrarMensagem(mensagem, estavaEditando
            ? 'Agendamento atualizado com sucesso.'
            : 'Agendamento salvo com sucesso.', false);
    });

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
