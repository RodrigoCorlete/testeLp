/* Squad de exemplo: serve de ponto de partida e de demonstração.
   Tudo aqui é editável no estúdio. */
(function (root) {
  'use strict';

  function seed() {
    return {
      version: 1,
      context: {
        productName: 'Caixa Certo (exemplo)',
        description: 'App de controle financeiro para pequenos negócios (até 10 funcionários). Registra entradas e saídas, mostra o saldo do dia e projeta o caixa das próximas semanas. Hoje tem versão web e app Android.',
        audience: 'Donos de pequenos comércios e serviços (lojas, oficinas, salões, restaurantes) que hoje controlam o dinheiro no caderno, em planilha ou "de cabeça".',
        goals: 'Estamos no pós-lançamento: 4 mil contas criadas, mas só 18% seguem usando após 30 dias. Objetivo do trimestre: entender por que as pessoas abandonam e aumentar a retenção de 30 dias para 30%.',
        metrics: '- Retenção D30 (atual 18%, meta 30%)\n- Lançamentos por conta ativa por semana\n- % de contas que conectam a conta bancária',
        constraints: '- Time de 1 PM, 1 designer e 4 devs\n- Sem orçamento para pesquisa paga neste trimestre\n- Integração bancária via Open Finance já existe, mas o onboarding dela é longo',
        notes: 'Lançamento = registro de uma entrada ou saída.\nProjeção de caixa = estimativa do saldo nas próximas 4 semanas.'
      },
      skills: [
        {
          id: 'sk_discovery',
          name: 'Discovery de produto',
          description: 'Método para sair de um problema difuso até oportunidades priorizadas e hipóteses testáveis, usando a árvore de oportunidades e solução.',
          instructions: [
            '## Quando usar',
            'Quando existe um resultado de negócio a mover (ex.: retenção) e ainda não está claro qual problema do usuário atacar.',
            '',
            '## Passos',
            '1. **Enquadre o resultado.** Escreva o resultado desejado como métrica (de X para Y até quando) e por que ele importa agora.',
            '2. **Separe fatos de suposições.** Liste o que se sabe (dados, relatos) e o que se supõe. Marque cada suposição como desejabilidade, viabilidade, usabilidade ou valor para o negócio.',
            '3. **Mapeie oportunidades.** Oportunidades são necessidades, dores ou desejos do usuário — nunca soluções. Escreva na voz do usuário ("Eu não sei se vou ter dinheiro para pagar o fornecedor sexta").',
            '4. **Monte a árvore.** Resultado no topo → oportunidades → sub-oportunidades → ideias de solução. Pelo menos 3 soluções por oportunidade escolhida.',
            '5. **Escolha a oportunidade.** Compare por tamanho (quantos usuários, com que frequência), intensidade da dor e alinhamento com o resultado.',
            '6. **Hipóteses e testes.** Para cada solução promissora, escreva "Acreditamos que [solução] para [quem] vai [mudança de comportamento], o que veremos quando [sinal mensurável]". Proponha o teste mais barato que derrubaria a hipótese.',
            '',
            '## Entregável',
            'Markdown com: resultado enquadrado, fatos x suposições (tabela), árvore de oportunidades (lista aninhada), oportunidade escolhida com justificativa, hipóteses e testes.',
            '',
            '## Armadilhas',
            '- Oportunidade disfarçada de solução ("falta um relatório").',
            '- Escolher a oportunidade antes de ter pelo menos 5 candidatas.',
            '- Hipótese sem sinal mensurável.'
          ].join('\n')
        },
        {
          id: 'sk_entrevista',
          name: 'Entrevista com usuário',
          description: 'Roteiro e condução de entrevistas de descoberta focadas em comportamento passado, sem induzir respostas (princípios do The Mom Test).',
          instructions: [
            '## Princípios',
            '- Pergunte sobre a vida da pessoa e o que ela **fez**, não sobre o que ela **faria**.',
            '- Peça histórias específicas: "Me conta da última vez que…".',
            '- Não apresente a sua ideia antes do fim; elogios e "eu usaria" não são evidência.',
            '- Procure compromisso real: tempo, dinheiro ou esforço já gastos com o problema.',
            '',
            '## Roteiro base (adapte ao objetivo)',
            '1. Contexto: rotina, papel, como o negócio funciona.',
            '2. Última vez que o problema aconteceu: o que houve, o que fez, quem ajudou.',
            '3. Soluções atuais: o que usa hoje, quanto custa, o que irrita.',
            '4. Tentativas anteriores: o que já testou e por que largou.',
            '5. Impacto: o que acontece quando dá errado (dinheiro, tempo, estresse).',
            '',
            '## Registro',
            'Para cada entrevista, entregue:',
            '- Transcrição resumida em formato pergunta → resposta (falas entre aspas).',
            '- Fatos observados x opiniões declaradas.',
            '- Dores com intensidade (alta/média/baixa) e frequência.',
            '- Citações marcantes.',
            '- Surpresas: o que contrariou a expectativa.',
            '',
            '## Síntese de várias entrevistas',
            'Agrupe por afinidade, conte quantas pessoas citaram cada padrão, destaque contradições e transforme padrões em oportunidades na voz do usuário.'
          ].join('\n')
        },
        {
          id: 'sk_backlog',
          name: 'Gestão de backlog',
          description: 'Como transformar oportunidades e soluções em um backlog priorizado, com histórias pequenas, critérios de aceite e priorização RICE.',
          instructions: [
            '## Passos',
            '1. **Épico por oportunidade.** Cada oportunidade priorizada vira um épico com objetivo e métrica de sucesso.',
            '2. **Fatiamento vertical.** Quebre cada épico em histórias que entregam valor de ponta a ponta e cabem em até 3 dias de trabalho. Prefira fatiar por regra de negócio, perfil de usuário ou caminho feliz → exceções.',
            '3. **Formato da história.** "Como [usuário], quero [ação] para [benefício]".',
            '4. **Critérios de aceite** em Dado / Quando / Então, cobrindo caminho feliz e pelo menos uma exceção.',
            '5. **Priorização RICE.** Alcance (usuários/trimestre), Impacto (0,25 a 3), Confiança (50%, 80%, 100%), Esforço (pessoa-semana). Score = R × I × C / E. Explique cada número.',
            '6. **Definição de pronto** da sprint e dependências.',
            '',
            '## Entregável',
            '- Tabela do backlog ordenado: ID, história, épico, RICE (R, I, C, E, score), dependências.',
            '- Detalhe das 5 primeiras histórias com critérios de aceite.',
            '- O que ficou de fora e por quê.',
            '',
            '## Armadilhas',
            '- Histórias técnicas sem valor para o usuário (viram tarefas dentro de histórias).',
            '- Confiança 100% sem evidência.',
            '- Backlog com mais de 2 sprints detalhadas.'
          ].join('\n')
        }
      ],
      agents: [
        {
          id: 'ag_estrategista',
          name: 'Estrategista de Produto',
          color: '#6d5dfc',
          role: 'Dono do "porquê": conecta o problema do usuário ao resultado de negócio e decide onde apostar.',
          description: 'Enquadra problemas, mapeia oportunidades, define hipóteses e prioriza apostas.',
          instructions: 'Pense como um PM sênior. Seja explícito sobre trade-offs e sobre o que está sendo deixado de lado. Sempre amarre recomendações à métrica do trimestre do contexto. Prefira tabelas e listas curtas a parágrafos longos. Termine com uma seção "Decisões e riscos".',
          model: 'inherit',
          web: false
        },
        {
          id: 'ag_pesquisadora',
          name: 'Pesquisadora de UX',
          color: '#0ea5a4',
          role: 'Dá voz ao usuário: conduz entrevistas (aqui, com personas sintéticas) e sintetiza padrões.',
          description: 'Conduz entrevistas com personas sintéticas e faz síntese de pesquisa.',
          instructions: 'Ao entrevistar uma persona, escreva a conversa completa: você pergunta como pesquisadora e responde como a persona, fiel ao perfil e ao jeito de falar dela. Não induza respostas. Na síntese, diferencie o que foi dito por várias personas do que apareceu uma vez, e lembre que as falas são simuladas: cada insight deve virar algo a validar com usuários reais.',
          model: 'inherit',
          web: false
        },
        {
          id: 'ag_po',
          name: 'Product Owner',
          color: '#f97316',
          role: 'Transforma decisões em backlog executável pelo time.',
          description: 'Escreve histórias, critérios de aceite e prioriza o backlog.',
          instructions: 'Escreva para o time de engenharia e design: claro, testável e pequeno. Use o tamanho do time do contexto para estimar esforço de forma realista. Aponte dependências técnicas prováveis (ex.: integração bancária) e perguntas em aberto para o time.',
          model: 'inherit',
          web: false
        }
      ],
      personas: [
        {
          id: 'pe_marina',
          name: 'Marina',
          color: '#ec4899',
          quote: 'Eu vendo bem, mas no fim do mês o dinheiro some e eu não sei pra onde foi.',
          profile: '34 anos, dona de uma loja de roupas femininas em Curitiba, 2 funcionárias. Vende na loja física e pelo Instagram. Usa celular o dia todo; notebook só para o contador.',
          goals: 'Saber quanto pode tirar de pró-labore sem quebrar o caixa\nPagar fornecedores em dia\nTer tempo para cuidar das redes sociais da loja',
          pains: 'Mistura conta pessoal e da loja\nVendas no cartão caem em datas diferentes e ela perde a noção do saldo\nJá baixou dois apps de finanças e largou porque "dava muito trabalho lançar tudo"',
          behaviors: 'Anota vendas num caderno e passa para uma planilha "quando dá" (geralmente no domingo à noite). Confia muito na indicação de outras lojistas de um grupo de WhatsApp.',
          voice: 'Fala rápido, informal, usa "tipo" e "sabe?". Conta histórias concretas do dia a dia da loja. Fica impaciente com termos técnicos de finanças.'
        },
        {
          id: 'pe_jorge',
          name: 'Seu Jorge',
          color: '#a16207',
          quote: 'Meu controle é aqui, ó (aponta para a cabeça). Nunca deixei de pagar ninguém.',
          profile: '58 anos, dono de uma oficina mecânica há 25 anos em Belo Horizonte, 4 funcionários. Ensino médio completo. Usa WhatsApp e o app do banco; o filho ajuda com "as coisas do computador".',
          goals: 'Não ter surpresa com conta atrasada\nSaber se o mês fechou no azul\nGastar o mínimo de tempo com papelada',
          pains: 'Peças compradas a prazo e serviços pagos depois bagunçam a conta\nDesconfia de colocar dados do banco em aplicativo\nLetra pequena e muitos menus no celular',
          behaviors: 'Guarda notas num envelope por mês. Confere o saldo no app do banco toda manhã. Pede ajuda ao filho quando trava em algum app e desiste se o filho não estiver por perto.',
          voice: 'Fala devagar, frases curtas, mineiro ("uai", "trem"). Desconfiado no começo, se abre quando o assunto é a oficina. Responde com exemplos de clientes e peças.'
        },
        {
          id: 'pe_lucas',
          name: 'Lucas',
          color: '#2563eb',
          quote: 'Se não integra com o banco e não me mostra um gráfico decente, nem perco meu tempo.',
          profile: '27 anos, sócio de uma hamburgueria delivery em Recife que abriu há 1 ano e meio. Formado em administração. Usa vários apps (iFood, maquininha, banco digital).',
          goals: 'Entender a margem real por canal (iFood x pedido direto)\nPlanejar a abertura de uma segunda unidade\nAutomatizar o máximo possível',
          pains: 'Dados espalhados em 5 apps diferentes\nTaxas do iFood e da maquininha difíceis de conciliar\nPlanilha que ele montou ficou grande demais e quebra',
          behaviors: 'Testa ferramentas novas com frequência e abandona rápido se a primeira semana não entrega valor. Lê reviews e assiste vídeos no YouTube antes de assinar algo.',
          voice: 'Direto, usa jargão de startup e de finanças ("margem de contribuição", "churn"), compara com outros apps. Crítico, mas dá sugestões concretas.'
        }
      ],
      workflows: [
        {
          id: 'wf_discovery',
          name: 'Discovery até backlog',
          description: 'Do problema de retenção a um backlog priorizado: enquadramento, entrevistas com personas sintéticas, síntese, oportunidades e backlog.',
          briefing: 'Entender por que donos de pequenos negócios param de usar o Caixa Certo nas primeiras semanas e o que fazer para que continuem.',
          nodes: [
            { id: 'n1', x: 40, y: 170, agentId: 'ag_estrategista', title: 'Enquadrar o problema', skillIds: ['sk_discovery'], personaIds: [], perPersona: false, output: 'enquadramento',
              task: 'Aplique os passos 1 e 2 da skill de discovery ao briefing: enquadre o resultado, separe fatos de suposições e liste as 5 perguntas mais importantes que as entrevistas precisam responder. Inclua um roteiro de entrevista de no máximo 10 perguntas para a pesquisadora.' },
            { id: 'n2', x: 320, y: 170, agentId: 'ag_pesquisadora', title: 'Entrevistas sintéticas', skillIds: ['sk_entrevista'], personaIds: ['pe_marina', 'pe_jorge', 'pe_lucas'], perPersona: true, output: 'entrevista',
              task: 'Use o roteiro do arquivo de enquadramento para entrevistar a persona desta execução. Escreva a entrevista completa e depois o registro pedido pela skill (fatos x opiniões, dores, citações, surpresas).' },
            { id: 'n3', x: 600, y: 170, agentId: 'ag_pesquisadora', title: 'Síntese de insights', skillIds: ['sk_entrevista'], personaIds: [], perPersona: false, output: 'sintese',
              task: 'Faça a síntese de todas as entrevistas recebidas: padrões por afinidade (com quantas personas citaram cada um), contradições e oportunidades na voz do usuário. Liste o que precisa ser validado com usuários reais.' },
            { id: 'n4', x: 880, y: 40, agentId: 'ag_estrategista', title: 'Oportunidades e hipóteses', skillIds: ['sk_discovery'], personaIds: [], perPersona: false, output: 'oportunidades',
              task: 'Aplique os passos 3 a 6 da skill de discovery a partir do enquadramento e da síntese. Escolha no máximo 2 oportunidades e escreva hipóteses com testes baratos.' },
            { id: 'n5', x: 1160, y: 170, agentId: 'ag_po', title: 'Backlog priorizado', skillIds: ['sk_backlog'], personaIds: [], perPersona: false, output: 'backlog',
              task: 'Transforme as oportunidades e hipóteses escolhidas em backlog seguindo a skill. Inclua as histórias dos testes de hipótese nas primeiras posições.' }
          ],
          edges: [
            { from: 'n1', to: 'n2' },
            { from: 'n2', to: 'n3' },
            { from: 'n1', to: 'n4' },
            { from: 'n3', to: 'n4' },
            { from: 'n4', to: 'n5' }
          ]
        }
      ]
    };
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = { seed: seed };
  else root.SquadSeed = seed;
})(this);
