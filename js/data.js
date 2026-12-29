/* ============================================================================
   DATA.JS — FONTE ÚNICA DE DADOS DO PROTOCOLO
   Unifica Suplementos (Auditoria + Lista + Dicionário), Dieta + Compras,
   Logística por Horário, Mapa Semanal e Fichas de Treino (com bi-sets).
   ============================================================================ */
(function (global) {
  'use strict';

  const VALID_VIEWS = [
    'dashboard',
    'suplementacao',
    'plano-alimentar',
    'mecanica-treino',
    'ficha-treino',
    'bio-calculadora',
    'lista-suplementos',
    'dicionario'
  ];

  const WEEKLY_MAP = [
    { dayIdx: 1, name: 'Segunda', morning: 'Descanso extra (+30 min sono)', lunch: 'Treino A (Quadríceps + Panturrilha em Pé)', goal: 'Máxima carga e glicogênio nas pernas', workoutKey: 'A', runDay: false },
    { dayIdx: 2, name: 'Terça', morning: 'Abs Infra + Prancha (3x) + Corrida 3,5 km (Z2)', lunch: 'Treino B1 (Superiores Push + Dorsal Base)', goal: 'Base aeróbica + empurrar', workoutKey: 'B1', runDay: true },
    { dayIdx: 3, name: 'Quarta', morning: 'Descanso extra ou mobilidade (15 min)', lunch: 'Treino C (Posterior, Glúteo + Panturrilha Sentado)', goal: 'Cadeia posterior descansada', workoutKey: 'C', runDay: false },
    { dayIdx: 4, name: 'Quinta', morning: 'Prancha Lateral (3x45s) + Corrida 3,5 km (Z2)', lunch: 'Treino B2 (Superiores Pull + Peito Base)', goal: 'Base aeróbica + largura dorsal', workoutKey: 'B2', runDay: true },
    { dayIdx: 5, name: 'Sexta', morning: 'Descanso extra (+30 min sono)', lunch: 'Treino A2 (Reforço Inferiores + Panturrilhas)', goal: 'Dobrar estímulo semanal de pernas', workoutKey: 'A2', runDay: false },
    { dayIdx: 6, name: 'Sábado', morning: 'Abs Bicicleta (3x) + Corrida 3,5–5 km (Moderada)', lunch: 'Descanso de musculação', goal: 'Condicionamento cardiovascular e core', workoutKey: null, runDay: true },
    { dayIdx: 0, name: 'Domingo', morning: 'Descanso total', lunch: 'Descanso total', goal: 'Supercompensação muscular e articular', workoutKey: null, runDay: false }
  ];

  const LOGISTICS_MODES = {
    morning: {
      title: 'Logística da Manhã (04h35–06h40)',
      subtitle: 'Pré-treino rápido, sessão intensa e café pós-treino',
      badge: '55m Treino',
      totalMin: 125,
      segments: [
        { label: '04h35 – 05h00', title: 'Despertar & Pré-Treino', desc: 'Água + Cafeína / Hórus (opcional) e troca', minutes: 25, cls: 'seg-slate', boxCls: '' },
        { label: '05h00 – 05h55', title: 'Musculação Intensa', desc: 'Sessão cronometrada com descanso exato', minutes: 55, cls: 'seg-emerald', boxCls: 'emerald' },
        { label: '05h55 – 06h15', title: 'Retorno & Banho', desc: 'Desaceleração e banho rápido', minutes: 20, cls: 'seg-cyan', boxCls: 'cyan' },
        { label: '06h15 – 06h40', title: 'Café + Creatina', desc: 'Refeição pós-treino + 5g Creatina + Whey', minutes: 25, cls: 'seg-violet', boxCls: 'violet' }
      ]
    },
    lunch: {
      title: 'Logística do Almoço (12h00–13h36)',
      subtitle: 'Janela exata de 96 minutos sem atrasos',
      badge: '55m Treino',
      totalMin: 96,
      segments: [
        { label: '12h00 – 12h08', title: 'Deslocamento e troca rápida', desc: 'Saída imediata e aquecimento mental', minutes: 8, cls: 'seg-slate', boxCls: '' },
        { label: '12h08 – 13h03', title: 'Musculação intensa cronometrada', desc: '55 minutos exatos (use o timer integrado)', minutes: 55, cls: 'seg-emerald', boxCls: 'emerald' },
        { label: '13h03 – 13h12', title: 'Banho rápido e retorno', desc: 'Retorno organizado ao trabalho', minutes: 9, cls: 'seg-cyan', boxCls: 'cyan' },
        { label: '13h12 – 13h36', title: 'Almoço compacto + 5g Creatina', desc: 'Marmita pronta de baixa saciedade', minutes: 24, cls: 'seg-violet', boxCls: 'violet' }
      ]
    },
    night: {
      title: 'Logística da Noite (19h30–21h45)',
      subtitle: 'Treino sem estimulantes para preservar o sono das 22h',
      badge: '55m Treino',
      totalMin: 135,
      segments: [
        { label: '19h30 – 20h00', title: 'Pré-Treino sem Cafeína', desc: 'Papa de arroz/banana + beterraba/citrulina', minutes: 30, cls: 'seg-slate', boxCls: '' },
        { label: '20h00 – 20h55', title: 'Musculação Intensa', desc: '55 min focados em execução e controle', minutes: 55, cls: 'seg-emerald', boxCls: 'emerald' },
        { label: '20h55 – 21h15', title: 'Banho & Retorno', desc: 'Baixar luzes e adrenalina pós-treino', minutes: 20, cls: 'seg-cyan', boxCls: 'cyan' },
        { label: '21h15 – 21h45', title: 'Jantar + Creatina', desc: 'Refeição leve + higiene do sono até 22h', minutes: 30, cls: 'seg-violet', boxCls: 'violet' }
      ]
    }
  };

  const SUPP_MODES = {
    morning: [
      {
        slot: '04h35 — Pré-Treino (Manhã)',
        badge: 'AIS Grupo A',
        items: [
          'Cafeína / Hórus Elite: 200mg a 400mg (meia a 1 dose). Excelente janela pois tem o dia inteiro para depurar sem afetar o sono.',
          'Nota Beta-Alanina: eficaz para tamponamento em esforços de 1–4 min apenas com uso diário contínuo (3,2–6,4g/dia).'
        ]
      },
      {
        slot: '06h40 — Pós-Treino / Café da Manhã',
        badge: 'Núcleo Comprovado',
        items: [
          'Creatina Monoidratada: 4g a 5g/dia contínuo (satura 100% dos estoques em 80kg; 6–15g é excesso desnecessário).',
          'Whey Protein 100% Concentrado: 30g para atingir a meta proteica diária com digestão rápida.',
          'Opcionais no Almoço (13h12): Ômega-3 concentrado (1.000–2.000mg EPA+DHA para triglicerídeos/coração) e Vitamina D3 (2.000 UI apenas se exame 25(OH)D baixo).'
        ]
      },
      {
        slot: '21h30 – 22h00 — Noite & Sono',
        badge: 'Recuperação',
        items: [
          'Higiene do sono rigorosa: desligar telas/luz azul para garantir 7h30–8h de sono contínuo.',
          'Ashwagandha (opcional): único fitoterápico com evidência moderada de curto prazo para estresse/sono (cautela hepática e tireoidiana).',
          'Melatonina: serve para atraso de fase/jet lag, não como indutor anabólico de pico de GH.'
        ]
      }
    ],
    lunch: [
      {
        slot: '11h40 — Pré-Treino (Almoço)',
        badge: 'Atenção ao Sono',
        alert: 'Alerta Científico: 1 scoop cheio pode conter até ~400mg de cafeína (confira o rótulo). Às 11h40, a cafeína residual pode prejudicar o sono das 22h. Avalie meia dose (~200mg) e corte café preto à tarde.',
        items: [
          'Cafeína / Hórus Elite: 200mg (meia dose) a 400mg conforme tolerância individual.',
          'Beta-Alanina: exige uso diário crônico (3,2–6,4g/dia) para saturar carnosina.'
        ]
      },
      {
        slot: '13h12 — Pós-Treino / Almoço',
        badge: 'Núcleo Comprovado',
        items: [
          'Creatina Monoidratada: 4g a 5g/dia contínuo junto à refeição (doses de 6–15g são excesso para 80kg).',
          'Whey Protein 100% Concentrado: 30g às 09h45 (na Papa de Farinha de Arroz) + 20g às 16h30.',
          'Opcionais condicionais no almoço: Ômega-3 concentrado (1.000–2.000mg EPA+DHA) e Vitamina D3 (2.000 UI apenas se 25(OH)D insuficiente).'
        ]
      },
      {
        slot: '21h30 – 22h00 — Noite & Sono',
        badge: 'Recuperação',
        items: [
          'Higiene do sono rigorosa (sem luz azul, quarto escuro, 7h30–8h de sono contínuo).',
          'Ashwagandha (opcional): evidência moderada de curto prazo para estresse/sono leve (cautela hepática/tireoide).',
          'Melatonina: indicada para ritmo circadiano/jet lag, não para estimular pico de GH.'
        ]
      }
    ],
    night: [
      {
        slot: '19h30 — Pré-Treino (Noite)',
        badge: 'Zero Cafeína',
        alert: 'Recomendação Clínica: NÃO utilize cafeína/pré-treino estimulante às 19h30–20h00 para não destruir a arquitetura do sono.',
        items: [
          'Carboidrato rápido (ex.: Papa de Farinha de Arroz Urbano ou banana com mel).',
          'Vasodilatação sem estimulante (opcional): Nitrato Dietético (Pó/Suco de Beterraba — AIS Grupo A) ou L-Citrulina 6g.'
        ]
      },
      {
        slot: '21h15 — Pós-Treino / Jantar (no modo noturno, jantar deslocado do horário padrão 20h15)',
        badge: 'Núcleo Comprovado',
        items: [
          'Creatina Monoidratada: 4g a 5g/dia contínuo (pode ser tomada no almoço ou jantar).',
          'Whey Protein 100% Concentrado: 30g para fechar a meta proteica sem pesar no estômago antes de dormir.',
          'Opcionais no almoço: Ômega-3 concentrado (1.000–2.000mg EPA+DHA) e Vitamina D3 (se deficiência em exame).'
        ]
      },
      {
        slot: '22h00 — Desaceleração & Sono',
        badge: 'Recuperação',
        items: [
          'Higiene do sono rigorosa para baixar adrenalina pós-treino.',
          'Ashwagandha (opcional de curto prazo para estresse/sono, observando cautela hepática/tireoidiana).',
          'Melatonina apenas se houver atraso de fase do sono, sem expectativa de efeito anabólico via GH.'
        ]
      }
    ]
  };

  // BASE ÚNICA DE SUPLEMENTOS (alimenta Auditoria, Lista e Dicionário sem duplicação)
  const SUPPLEMENTS_DB = [
    // --- APROVADOS / EVIDÊNCIA FORTE ---
    {
      id: 'creatina',
      name: 'Creatina Monoidratada',
      origin: 'Composto nitrogenado (síntese endógena / carnes)',
      level: 'forte',
      listStatus: 'aprovado',
      inDictionary: true,
      badge: 'Grupo A (AIS / ISSN)',
      dose: '4g a 5g / dia contínuo',
      verdict: 'Maior consenso científico para força, potência e hipertrofia. Satura 100% dos estoques sem necessidade de megadoses.',
      science: 'Eleva estoques de fosfocreatina em 20–40%, melhorando força, volume de treino e hipertrofia (ISSN/AIS).',
      hype: 'Doses de 10–15g/dia não geram mais músculo; ganhos cognitivos em adultos descansados são inconclusivos.',
      safety: 'Segura em adultos saudáveis; manter boa hidratação.',
      usage: '4g a 5g/dia todos os dias, junto ao almoço ou shake.'
    },
    {
      id: 'whey',
      name: 'Whey Protein 100% Concentrado',
      origin: 'Proteína do soro do leite',
      level: 'forte',
      listStatus: 'aprovado',
      inDictionary: true,
      badge: 'Grupo A (AIS / ISSN)',
      dose: '30g a 50g / dia (conforme dieta)',
      verdict: 'Forma prática e de rápida digestão para bater 1,8–2,2 g/kg de proteína diária.',
      science: 'Alto valor biológico e leucina; facilita atingir 1,8–2,2 g/kg/dia de proteína para síntese muscular.',
      hype: 'Não é "obrigatório" se a dieta sólida já bate a meta; janela anabólica de 30 min é exagerada.',
      safety: 'Seguro (atenção apenas em intolerância severa à lactose).',
      usage: '30g às 09h45 (Papa de Arroz) e 20g às 16h30.'
    },
    {
      id: 'cafeina',
      name: 'Cafeína / Hórus Elite',
      origin: 'Alcaloide (café, chá, pré-treinos)',
      level: 'forte',
      listStatus: 'aprovado',
      inDictionary: true,
      badge: 'Grupo A (AIS)',
      dose: '200mg a 400mg pré-treino',
      verdict: 'Melhora aguda de força, foco e desempenho. Controlar horário para não prejudicar o sono das 22h.',
      science: 'Melhora aguda de força, resistência e percepção de esforço (AIS Grupo A).',
      hype: 'Doses acima de 6 mg/kg elevam ansiedade e taquicardia sem ganho proporcional.',
      safety: 'Evitar no fim da tarde/noite para não destruir o sono.',
      usage: '200mg a 400mg, 20–30 min antes do treino (manhã ou almoço).'
    },
    {
      id: 'beterraba',
      name: 'Nitrato Dietético (Pó de Beterraba)',
      origin: 'Raiz (Beta vulgaris)',
      level: 'forte',
      listStatus: 'aprovado',
      inDictionary: true,
      badge: 'Grupo A (AIS)',
      dose: '300–600mg nitrato (2–3h antes)',
      verdict: 'Aumenta óxido nítrico, eficiência vascular e vasodilatação sem estimulantes.',
      science: 'Converte-se em óxido nítrico (NO), melhorando vasodilatação e eficiência muscular (AIS Grupo A).',
      hype: 'Não substitui treino pesado para hipertrofia.',
      safety: 'Seguro; pode avermelhar urina/fezes de forma inofensiva. Evitar enxaguante bucal antisséptico antes.',
      usage: 'Consumir 2h a 3h antes do treino (especialmente em treinos noturnos sem cafeína).'
    },
    {
      id: 'beta-alanina',
      name: 'Beta-Alanina',
      origin: 'Aminoácido não essencial',
      level: 'forte',
      listStatus: 'aprovado',
      inDictionary: true,
      badge: 'Grupo A (AIS)',
      dose: '3,2g a 6,4g / dia contínuo',
      verdict: 'Aumenta carnosina muscular e tamponamento em esforços intensos de 1 a 4 min (efeito crônico, não agudo).',
      science: 'Eleva carnosina muscular, reduzindo acidose em esforços de 1 a 4 minutos (AIS Grupo A).',
      hype: 'O formigamento (parestesia) não indica efeito agudo de força máxima (1RM).',
      safety: 'Segura; parestesia é benigna.',
      usage: '3,2g a 6,4g/dia de forma contínua (mínimo 4 semanas).'
    },
    {
      id: 'mel',
      name: 'Mel',
      origin: 'Produto natural (abelhas)',
      level: 'forte',
      listStatus: null,
      inDictionary: true,
      badge: 'Carboidrato Rápido',
      dose: '15g pré-treino',
      verdict: 'Carboidrato de rápida absorção (glicose + frutose).',
      science: 'Combinação de glicose e frutose oferece energia rápida e reposição eficiente de glicogênio.',
      hype: 'Não possui efeito hormonal ou anabólico mágico.',
      safety: 'Calórico; contabilizar nos carboidratos diários.',
      usage: '15g (1 col. sopa) na Papa de Farinha de Arroz pré-treino.'
    },
    {
      id: 'omega3',
      name: 'Ômega-3 Concentrado (TG / EPA+DHA)',
      origin: 'Óleo de peixes marinhos / algas',
      level: 'forte',
      listStatus: 'condicional',
      inDictionary: true,
      badge: 'Saúde Cardiovascular',
      dose: '1.000–2.000mg EPA+DHA',
      verdict: 'Comprovado para redução de triglicerídeos e suporte cardiovascular (não diretamente para hipertrofia).',
      science: 'Redução comprovada de triglicerídeos e suporte cardiovascular.',
      hype: 'Não promove hipertrofia direta.',
      safety: 'Preferir versões concentradas (TG) e livres de metais pesados.',
      usage: '1.000–2.000mg de EPA+DHA junto ao almoço (opcional).'
    },
    {
      id: 'psyllium',
      name: 'Psyllium',
      origin: 'Casca da semente (Plantago ovata)',
      level: 'forte',
      listStatus: 'condicional',
      inDictionary: true,
      badge: 'Fibra / Saúde Intestinal',
      dose: '5g–10g longe das refeições',
      verdict: 'Excelente para colesterol e intestino; usar longe das refeições principais no bulking para não gerar saciedade.',
      science: 'Fibra solúvel com forte evidência para saúde intestinal e redução de LDL.',
      hype: 'Pode atrapalhar o bulking se tomado junto às refeições por aumentar saciedade.',
      safety: 'Sempre ingerir com bastante água.',
      usage: 'Opcional; usar longe das refeições principais.'
    },
    // --- MODERADA / CONDICIONAL ---
    {
      id: 'citrulina',
      name: 'L-Citrulina',
      origin: 'Aminoácido (melancia / síntese)',
      level: 'moderada',
      listStatus: 'condicional',
      inDictionary: true,
      badge: 'Opcional / Vasodilatação',
      dose: '6g / dia',
      verdict: 'Superior à L-arginina na biodisponibilidade de óxido nítrico; melhora modesta em resistência e pressão arterial.',
      science: 'Eleva arginina plasmática e óxido nítrico melhor que a L-arginina oral; modesta redução de PA.',
      hype: 'Faltam protocolos padronizados para ganho de força máxima.',
      safety: 'Bem tolerada; atenção se usar anti-hipertensivos.',
      usage: 'Opcional: 6g cerca de 45–60 min antes do treino.'
    },
    {
      id: 'vit-d3',
      name: 'Vitamina D3 (+ K2)',
      origin: 'Síntese solar / lanolina / fermentação',
      level: 'moderada',
      listStatus: 'condicional',
      inDictionary: true,
      badge: 'Condicional a Exame',
      dose: '2.000 UI / dia',
      verdict: 'Indicado apenas se exame 25(OH)D confirmar insuficiência (frequente em rotina interna).',
      science: 'Essencial para saúde óssea e imunidade quando há deficiência de 25(OH)D.',
      hype: 'Não eleva testosterona acima do normal em quem já tem níveis adequados.',
      safety: 'Evitar megadoses sem exame de sangue.',
      usage: '2.000 UI/dia no almoço apenas se exame confirmar insuficiência.'
    },
    {
      id: 'ashwagandha',
      name: 'Ashwagandha (Ginseng Indiano)',
      origin: 'Raiz (Withania somnifera — Índia)',
      level: 'moderada',
      listStatus: 'condicional',
      inDictionary: true,
      badge: 'Estresse / Sono Curto Prazo',
      dose: '300–600mg extrato padronizado',
      verdict: 'Evidência moderada de curto prazo para estresse e insônia leve. Requer cautela hepática e tireoidiana.',
      science: 'Evidência moderada de curto prazo para redução de estresse e melhora de sono leve (NCCIH).',
      hype: 'Evidência insuficiente para desempenho atlético consistente.',
      safety: 'Relatos raros de lesão hepática e tireotoxicose; contraindicada em doenças autoimunes/tireoide.',
      usage: 'Opcional de curto prazo (300–600mg/dia); monitorar tolerância.'
    },
    {
      id: 'mg-zn',
      name: 'Magnésio e Zinco',
      origin: 'Minerais essenciais',
      level: 'moderada',
      listStatus: null,
      inDictionary: true,
      badge: 'Micronutrientes',
      dose: 'Via dieta',
      verdict: 'Essenciais em caso de deficiência; sem efeito hormonal em adultos bem nutridos.',
      science: 'Fundamentais para função neuromuscular e imunidade quando há carência dietética.',
      hype: 'Como ZMA, não elevam testosterona nem força em quem já supre pela alimentação.',
      safety: 'Excesso de zinco (>40mg/dia) reduz cobre; excesso de magnésio causa diarreia.',
      usage: 'Priorizar via alimentação (carnes, ovos, feijão, aveia).'
    },
    {
      id: 'melatonina',
      name: 'Melatonina ("para pico de GH")',
      origin: 'Hormônio pineal sintético',
      level: 'moderada',
      listStatus: 'cortado',
      inDictionary: true,
      badge: 'Uso Inadequado',
      dose: '—',
      verdict: 'Uso real é ritmo circadiano (jet lag / atraso de fase), não indutor anabólico de GH.',
      science: 'Eficaz para jet lag e transtorno de fase atrasada do sono (NCCIH).',
      hype: 'Não é indutor de pico de GH para hipertrofia nem primeira linha para insônia crônica.',
      safety: 'Suplementos comerciais frequentemente divergem da dose do rótulo.',
      usage: 'Evitar uso rotineiro sem necessidade circadiana; priorizar higiene do sono.'
    },
    // --- FRACA / INEFICAZ / RISCO ---
    {
      id: 'arginina',
      name: 'L-Arginina Isolada',
      origin: 'Aminoácido condicionalmente essencial',
      level: 'fraca',
      listStatus: 'cortado',
      inDictionary: true,
      badge: 'Descartado',
      dose: '—',
      verdict: 'Sofre alto metabolismo intestinal de primeira passagem; não demonstra ganho consistente de força ou hipertrofia.',
      science: 'Modesta ação vascular em PA e disfunção erétil leve.',
      hype: 'Alto metabolismo intestinal impede ganho consistente de força ou "pump" na musculação.',
      safety: 'Pode agravar crises de herpes; contraindicada pós-infarto.',
      usage: 'Evitar comprar isolada; preferir nitrato (beterraba) ou L-citrulina.'
    },
    {
      id: 'complexo-b',
      name: 'Complexo B Megadose (98mg B6)',
      origin: 'Vitaminas hidrossolúveis',
      level: 'fraca',
      listStatus: 'cortado',
      inDictionary: true,
      badge: 'Risco Neurológico',
      dose: '—',
      verdict: 'Excesso crônico de B6 traz risco de neuropatia periférica (acima do limite da EFSA).',
      science: 'Cofatores metabólicos essenciais apenas na correção de deficiências.',
      hype: 'Megadoses não "metabolizam mais proteína" em pessoas saudáveis.',
      safety: 'Doses altas de B6 (98mg/dia) trazem risco real de neuropatia periférica.',
      usage: 'Evitar megadoses; alimentação supre facilmente.',
      audit: { label: 'Complexo B Megadose (98mg B6)', tag: 'Risco Clínico', tagCls: 'badge-rose', reason: 'Sem ganho extra de metabolização proteica sem deficiência; excesso crônico de B6 traz risco de neuropatia periférica (acima do limite da EFSA).' }
    },
    {
      id: 'vit-c',
      name: 'Vitamina C (1g–3g pós-treino)',
      origin: 'Ácido ascórbico',
      level: 'fraca',
      listStatus: 'cortado',
      inDictionary: true,
      badge: 'Risco / Contraproducente',
      dose: '—',
      verdict: 'Risco GI/renal em 3g e possível atenuação das adaptações musculares pós-treino.',
      science: 'Antioxidante essencial (~90mg/dia suprem necessidade).',
      hype: 'Megadoses pós-treino não geram mais músculo e podem atenuar adaptações.',
      safety: 'Doses de 3g elevam risco de diarreia osmótica e cálculo renal.',
      usage: 'Evitar suplementação em megadose; consumir frutas/vegetais.',
      audit: { label: 'Vitamina C (1g–3g pós-treino)', tag: 'Risco / Contraproducente', tagCls: 'badge-rose', reason: 'Doses de 3g elevam risco GI e de cálculo renal; megadoses antioxidantes pós-treino podem atenuar sinalizações adaptativas musculares.' }
    },
    {
      id: 'feno-grego',
      name: 'Feno-Grego + Boro',
      origin: 'Semente (Trigonella foenum-graecum) + Mineral',
      level: 'fraca',
      listStatus: 'cortado',
      inDictionary: true,
      badge: 'Sem Evidência',
      dose: '—',
      verdict: 'Sem comprovação clínica robusta de aumento de testosterona livre ou hipertrofia em homens saudáveis.',
      science: 'Resultados inconsistentes em libido/composição corporal.',
      hype: 'Não há comprovação clínica robusta de aumento de testosterona livre ou hipertrofia.',
      safety: 'Feno-grego pode causar desconforto GI e reduzir glicemia.',
      usage: 'Evitar para ganho de massa muscular.',
      audit: { label: 'Feno-Grego + Boro + ZMA', tag: 'Sem Evidência', tagCls: 'badge-slate', reason: 'Sem ganho comprovado de testosterona livre, força ou hipertrofia em homens saudáveis sem deficiência dietética.' }
    },
    {
      id: 'zma',
      name: 'ZMA (Zinco + Magnésio + B6)',
      origin: 'Fórmula comercial mineral + vitamina',
      level: 'fraca',
      listStatus: 'cortado',
      inDictionary: false,
      badge: 'Sem Evidência',
      dose: '—',
      verdict: 'Sem efeito ergogênico ou hormonal em indivíduos sem deficiência dietética.',
      science: 'Repositor apenas em deficiência comprovada.',
      hype: 'Não aumenta testosterona em homens saudáveis.',
      safety: 'Cautela com excesso de zinco e B6.',
      usage: 'Evitar.'
    },
    {
      id: 'coq10',
      name: 'Coenzima Q10',
      origin: 'Composto mitocondrial',
      level: 'fraca',
      listStatus: 'cortado',
      inDictionary: true,
      badge: 'Sem Evidência Atlética',
      dose: '—',
      verdict: 'Sem ganho consistente de força ou hipertrofia em jovens adultos saudáveis.',
      science: 'Utilidade em contextos clínicos específicos (ex.: miopatia por estatinas).',
      hype: 'Sem comprovação de ganho de força ou hipertrofia em jovens saudáveis.',
      safety: 'Bem tolerada, mas custo-benefício baixo no esporte.',
      usage: 'Evitar no protocolo esportivo básico.'
    },
    {
      id: 'glutamina',
      name: 'L-Glutamina',
      origin: 'Aminoácido não essencial',
      level: 'fraca',
      listStatus: null,
      inDictionary: true,
      badge: 'Ineficaz p/ Hipertrofia',
      dose: '—',
      verdict: 'Sem benefício ergogênico comprovado em adultos saudáveis.',
      science: 'Investigada em pacientes críticos/hospitalares.',
      hype: 'Meta-análises mostram ausência de efeito em hipertrofia ou imunidade de atletas.',
      safety: 'Segura, porém financeiramente ineficiente.',
      usage: 'Evitar.'
    },
    {
      id: 'tongkat',
      name: 'Long Jack / Tongkat Ali',
      origin: 'Raiz (Eurycoma longifolia — Sudeste Asiático)',
      level: 'fraca',
      listStatus: 'cortado',
      inDictionary: true,
      badge: 'Alerta EFSA 2021',
      dose: '—',
      verdict: 'Alerta da EFSA por potenciais sinais de dano ao DNA; evidência clínica insuficiente.',
      science: 'Pequenos estudos sugerem elevação de testosterona apenas em hipogonadismo.',
      hype: 'Vendido como anabólico natural sem ensaios robustos em saudáveis.',
      safety: 'Alerta da EFSA (2021) por potencial dano ao DNA.',
      usage: 'Evitar.',
      audit: { label: 'Long Jack / Tongkat Ali', tag: 'Alerta EFSA', tagCls: 'badge-rose', reason: 'Alerta da EFSA (2021) por potenciais sinais de dano ao DNA; falta de ensaios independentes robustos para hipertrofia.' }
    },
    {
      id: 'tribulus',
      name: 'Tribulus Terrestris',
      origin: 'Planta (Ásia/Europa)',
      level: 'fraca',
      listStatus: null,
      inDictionary: true,
      badge: 'Ineficaz',
      dose: '—',
      verdict: 'Não eleva testosterona nem força.',
      science: 'Não eleva testosterona nem força em ensaios clínicos controlados.',
      hype: 'Marketing clássico de "testo booster" refutado pela literatura.',
      safety: 'Geralmente tolerado, mas ineficaz.',
      usage: 'Evitar.'
    },
    {
      id: 'fadogia',
      name: 'Fadogia Agrestis',
      origin: 'Arbusto (Nigéria / África Ocidental)',
      level: 'fraca',
      listStatus: null,
      inDictionary: true,
      badge: 'Risco / Sem Ensaios',
      dose: '—',
      verdict: 'Sinais de toxicidade em animais e zero ensaios robustos em humanos.',
      science: 'Zero ensaios clínicos robustos em humanos para testosterona ou hipertrofia.',
      hype: 'Popularizado em podcasts com base apenas em estudos em roedores.',
      safety: 'Sinais de toxicidade testicular/hepática em animais.',
      usage: 'Evitar completamente.'
    },
    {
      id: 'safed-musli',
      name: 'Safed Musli',
      origin: 'Raiz (Chlorophytum borivilianum — Índia)',
      level: 'fraca',
      listStatus: null,
      inDictionary: true,
      badge: 'Sem Evidência',
      dose: '—',
      verdict: 'Sem ensaios humanos robustos.',
      science: 'Uso tradicional ayurvédico sem ensaios humanos robustos.',
      hype: 'Sem prova de ganho de massa muscular ou força.',
      safety: 'Dados de segurança de longo prazo ausentes.',
      usage: 'Evitar.'
    },
    {
      id: 'ginseng-coreano',
      name: 'Ginseng Coreano',
      origin: 'Raiz (Panax ginseng — Ásia)',
      level: 'fraca',
      listStatus: null,
      inDictionary: true,
      badge: 'Sem Evidência',
      dose: '—',
      verdict: 'Não melhora performance esportiva.',
      science: 'Revisão Cochrane aponta efeito trivial em função erétil; não melhora performance esportiva.',
      hype: 'Prometido como ergogênico sem respaldo consistente.',
      safety: 'Pode causar insônia e interagir com anticoagulantes.',
      usage: 'Evitar para hipertrofia.'
    },
    {
      id: 'maca',
      name: 'Maca Peruana Preta',
      origin: 'Raiz andina (Lepidium meyenii — Peru)',
      level: 'fraca',
      listStatus: null,
      inDictionary: true,
      badge: 'Sem Evidência Anabólica',
      dose: '—',
      verdict: 'Não altera testosterona nem gera hipertrofia.',
      science: 'Evidência limitada de melhora na libido após 6 semanas.',
      hype: 'Não altera níveis de testosterona nem gera hipertrofia.',
      safety: 'Alimento seguro, mas extratos concentrados carecem de dados longos.',
      usage: 'Evitar como suplemento anabólico.'
    },
    {
      id: 'ginkgo',
      name: 'Ginkgo Biloba',
      origin: 'Folha (China)',
      level: 'fraca',
      listStatus: null,
      inDictionary: true,
      badge: 'Sem Evidência',
      dose: '—',
      verdict: 'Sem benefício comprovado em jovens saudáveis.',
      science: 'Sem benefício comprovado em cognição de adultos jovens saudáveis ou performance.',
      hype: 'Vendido como nootrópico universal.',
      safety: 'Pode aumentar risco de sangramento com anticoagulantes.',
      usage: 'Evitar.'
    },
    {
      id: 'catuaba',
      name: 'Catuaba',
      origin: 'Casca (Trichilia catigua — Brasil)',
      level: 'fraca',
      listStatus: null,
      inDictionary: true,
      badge: 'Sem Evidência',
      dose: '—',
      verdict: 'Zero evidência para força ou massa muscular.',
      science: 'Uso popular como estimulante/afrodisíaco sem ensaios clínicos humanos.',
      hype: 'Zero evidência para força ou massa muscular.',
      safety: 'Falta padronização de extratos.',
      usage: 'Evitar.'
    },
    {
      id: 'saw-palmetto',
      name: 'Saw Palmetto',
      origin: 'Fruto (Serenoa repens — EUA)',
      level: 'fraca',
      listStatus: null,
      inDictionary: true,
      badge: 'Sem Evidência Atlética',
      dose: '—',
      verdict: 'Não atua como modulador relevante de testosterona em saudáveis.',
      science: 'Revisão Cochrane (2023/2024) mostra pouca ou nenhuma eficácia em HPB; sinal modesto em alopecia.',
      hype: 'Não atua como modulador sistêmico relevante de testosterona/DHT em saudáveis.',
      safety: 'Interação com anticoagulantes e risco de sangramento cirúrgico.',
      usage: 'Evitar no protocolo de treino.'
    },
    {
      id: 'cogumelos',
      name: 'Cogumelos Shiitake / Maitake',
      origin: 'Fungos culinários (Ásia)',
      level: 'fraca',
      listStatus: null,
      inDictionary: true,
      badge: 'Alimento',
      dose: 'Uso culinário',
      verdict: 'Sem evidência de ganho de força ou hipertrofia.',
      science: 'Alimentos nutritivos com betaglucanas estudadas em imunidade geral.',
      hype: 'Sem evidência de ganho de força ou hipertrofia.',
      safety: 'Seguros na alimentação normal.',
      usage: 'Consumir apenas como alimento, não como suplemento ergogênico.'
    },
    {
      id: 'moringa',
      name: 'Moringa Oleífera',
      origin: 'Folha (Índia)',
      level: 'fraca',
      listStatus: null,
      inDictionary: true,
      badge: 'Desnecessária',
      dose: '—',
      verdict: 'Não gera ganho muscular superior à dieta.',
      science: 'Rica em micronutrientes como alimento vegetal.',
      hype: 'Não gera ganho muscular nem energia esportiva superior à dieta.',
      safety: 'Evitar extratos não regulamentados.',
      usage: 'Desnecessária em dieta balanceada.'
    },
    {
      id: 'ervas-digestivas',
      name: 'Funcho, Malva e Damiana',
      origin: 'Ervas tradicionais (Mediterrâneo / Américas)',
      level: 'fraca',
      listStatus: null,
      inDictionary: true,
      badge: 'Chá Eventual',
      dose: '—',
      verdict: 'Sem papel na hipertrofia.',
      science: 'Uso tradicional digestivo/calmante leve (funcho/malva) sem ensaios esportivos.',
      hype: 'Damiana não tem comprovação clínica para libido ou testosterona.',
      safety: 'Baixo risco em chás pontuais, mas sem papel na hipertrofia.',
      usage: 'Apenas como chá digestivo eventual, fora do stack esportivo.'
    },
    {
      id: 'grupo-ineficazes',
      name: 'Tribulus, Fadogia, Safed Musli, Catuaba, Maca, Ginseng Coreano, Glutamina, Saw Palmetto, A-Z',
      origin: 'Grupo agrupado de ervas/compostos',
      level: 'fraca',
      listStatus: 'cortado',
      inDictionary: false,
      badge: 'Ineficaz p/ Hipertrofia',
      dose: '—',
      verdict: 'Ineficazes para ganho de massa muscular ou sem segurança estabelecida.',
      audit: { label: 'Fadogia, Tribulus, Catuaba, Safed Musli, Glutamina, CoQ10, Saw Palmetto', tag: 'Ineficaz p/ Hipertrofia', tagCls: 'badge-slate', reason: 'Sem respaldo clínico consistente para ganho de massa muscular ou força em adultos saudáveis.' }
    },
    {
      id: 'farmacos',
      name: 'Enantato & Cobavital',
      origin: 'Fármacos fora de protocolo esportivo',
      level: 'fraca',
      listStatus: 'cortado',
      inDictionary: false,
      badge: 'Fármacos Fora de Protocolo',
      dose: '—',
      verdict: 'Fora de protocolo clínico esportivo seguro; Enantato traz riscos cardiovasculares/hormonais e Cobavital causa sedação incompatível.',
      audit: { label: 'Enantato, Cobavital e TPC', tag: 'Fora de Protocolo', tagCls: 'badge-rose', reason: 'Fármacos fora de protocolo clínico esportivo seguro; Enantato traz supressão hormonal e risco cardiovascular; Cobavital gera sedação incompatível com a rotina.' }
    }
  ];

  // Planos alimentares com macros numéricos => totais somados automaticamente (zero divergência!)
  const DIET_SCENARIOS = {
    c1: {
      name: 'Bulking Limpo Baixo Volume (Papa de Farinha de Arroz Urbano)',
      meals: [
        { id: 'c1_m1', time: '06h40', title: 'Café da Manhã', kcal: 555, p: 33, c: 70, g: 15.5, desc: '1 pão francês (50g) + 2 ovos mexidos + vitamina rápida (250ml leite semidesnatado + 1 porção Palate Protein + 1 banana prata).' },
        { id: 'c1_m2', time: '09h45', title: 'Pré-Treino Leve (Papa de Arroz)', kcal: 470, p: 30, c: 84, g: 2, desc: 'Papa de Farinha de Arroz Urbano (60g cozida em água) + 30g Whey Concentrado (misturado morno) + 1 banana nanica + 15g mel.' },
        { id: 'c1_m3', time: '13h12', title: 'Almoço Pós-Treino (Marmita Compacta)', kcal: 775, p: 47, c: 109, g: 16, desc: '120g frango ou carne magra + 250g arroz branco cozido + 80g feijão + salada verde pequena (comer por último) + 10ml azeite + 200ml suco de uva integral.' },
        { id: 'c1_m4', time: '16h30', title: 'Lanche Tarde (Vitamina Hipercalórica)', kcal: 590, p: 35, c: 79, g: 15, desc: '250ml leite semidesnatado + 20g Whey Concentrado + 50g Neston + 1 banana nanica + 20g pasta de amendoim integral. (Troca: 2ª Papa com 70g Farinha de Arroz + 20g Whey + 20g pasta de amendoim + 1 banana).' },
        { id: 'c1_m5', time: '20h15', title: 'Jantar Leve (treino noturno: 21h15)', kcal: 560, p: 35, c: 65, g: 17, desc: '230g macarrão cozido (ou 220g cuscuz de arroz pronto) + 1 lata de sardinha drenada (~84g) + 1 ovo cozido (ou 100g frango desfiado + 10ml azeite).' }
      ],
      shopping: [
        'Farinha de Arroz Urbano — 500g (1 pacote)',
        'Whey Protein Concentrado — 350g (50g/dia)',
        'Palate Protein — 7 porções',
        'Ovos — 21 unidades (3/dia)',
        'Peito de frango / carne magra — 850g',
        'Sardinha em lata — 7 latas (ou 700g frango)',
        'Leite semidesnatado — 3,5 L',
        'Bananas (prata/nanica) — 21 unidades',
        'Pão francês — 7 unidades',
        'Arroz branco cru — 650g (rende ~1,75 kg cozido)',
        'Feijão cru — 200g (rende ~560g cozido)',
        'Macarrão ou cuscuz de arroz — 650g seco',
        'Neston / Aveia — 350g',
        'Pasta de amendoim integral — 140g',
        'Mel — 105g',
        'Suco de uva integral — 1,4 L',
        'Azeite extravirgem — 70ml + salada verde'
      ]
    },
    c2: {
      name: 'Alta Demanda (Corrida + Musculação / Supercompensação)',
      meals: [
        { id: 'c2_m1', time: '06h40', title: 'Café da Manhã Pós-Corrida', kcal: 555, p: 33, c: 70, g: 15.5, desc: '1 pão francês (50g) + 2 ovos mexidos + vitamina (250ml leite semidesnatado + 1 porção Palate Protein + 1 banana prata).' },
        { id: 'c2_m2', time: '09h45', title: 'Pré-Treino Reforçado (+30g Arroz)', kcal: 578, p: 32, c: 108, g: 2.5, desc: 'Papa de Farinha de Arroz Urbano (90g cozida em água) + 30g Whey Concentrado + 1 banana nanica + 15g mel.' },
        { id: 'c2_m3', time: '13h12', title: 'Almoço Pós-Treino', kcal: 775, p: 47, c: 109, g: 16, desc: '120g frango ou carne magra + 250g arroz branco cozido + 80g feijão + salada verde (por último) + 10ml azeite + 200ml suco de uva integral.' },
        { id: 'c2_m4', time: '16h30', title: '2ª Papa de Farinha de Arroz', kcal: 600, p: 32, c: 80, g: 15, desc: '70g Farinha de Arroz Urbano cozida + 20g Whey Concentrado + 20g pasta de amendoim integral + 1 banana picada.' },
        { id: 'c2_m5', time: '20h15', title: 'Jantar + Alavanca Líquida (treino noturno: 21h15)', kcal: 645, p: 38, c: 78, g: 18, desc: '230g macarrão ou cuscuz de arroz + 1 lata de sardinha + 1 ovo cozido + 200ml suco de uva integral (ou +1 col. pasta de amendoim).' }
      ],
      shopping: [
        'Farinha de Arroz Urbano — 1,15 kg (160g/dia)',
        'Whey Protein Concentrado — 350g (50g/dia)',
        'Palate Protein — 7 porções',
        'Ovos — 21 unidades (3/dia)',
        'Peito de frango / carne magra — 850g',
        'Sardinha em lata — 7 latas',
        'Leite semidesnatado — 1,75 L',
        'Bananas (prata/nanica) — 21 unidades',
        'Pão francês — 7 unidades',
        'Arroz branco cru — 650g',
        'Feijão cru — 200g',
        'Macarrão ou cuscuz de arroz — 650g seco',
        'Pasta de amendoim integral — 140g a 210g',
        'Mel — 105g',
        'Suco de uva integral — 2,8 L (400ml/dia)',
        'Azeite extravirgem — 70ml + salada verde'
      ]
    },
    c3: {
      name: 'Rotina Sólida Tradicional & Flexível (Cuscuz, Tapioca, Pão e Arroz)',
      meals: [
        { id: 'c3_m1', time: '06h40', title: 'Café da Manhã Sólido', kcal: 660, p: 32, c: 85, g: 20, desc: '2 pães franceses (100g) + 3 ovos mexidos + café com 200ml leite semidesnatado + 1 fruta.' },
        { id: 'c3_m2', time: '09h45', title: 'Lanche Manhã', kcal: 490, p: 34, c: 58, g: 11, desc: 'Tapioca (85g) ou Cuscuz (160g) com 80g frango desfiado ou 2 ovos + 1 banana.' },
        { id: 'c3_m3', time: '13h12', title: 'Almoço Completo', kcal: 720, p: 50, c: 95, g: 14, desc: '140g frango ou carne magra + 280g arroz branco cozido + 100g feijão + salada verde + 10ml azeite.' },
        { id: 'c3_m4', time: '16h30', title: 'Vitamina da Tarde', kcal: 580, p: 28, c: 94, g: 11, desc: '250ml leite semidesnatado + 20g Whey Concentrado + 40g aveia ou Neston + banana ou mamão.' },
        { id: 'c3_m5', time: '20h15', title: 'Jantar Tradicional (treino noturno: 21h15)', kcal: 570, p: 32, c: 70, g: 18, desc: '220g cuscuz ou macarrão cozido + 1 lata de sardinha (ou 120g carne magra) + 1 ovo cozido.' }
      ],
      shopping: [
        'Pão francês — 14 unidades (2/dia)',
        'Ovos — 28 unidades (4/dia)',
        'Peito de frango / carne magra — 1,55 kg',
        'Sardinha em lata — 7 latas',
        'Leite semidesnatado — 3,15 L',
        'Whey Protein Concentrado — 140g (20g/dia)',
        'Goma de tapioca — 600g (ou flocão de milho)',
        'Arroz branco cru — 720g',
        'Feijão cru — 250g',
        'Macarrão ou flocão de cuscuz — 650g',
        'Aveia em flocos / Neston — 280g',
        'Bananas / mamão / frutas — 21 porções',
        'Azeite extravirgem — 70ml + salada verde'
      ]
    }
  };

  // Fichas completas com disparo de timer (restSec) e inputs separados para bi-sets (loadFields)
  const WORKOUTS_DATA = {
    A: {
      subtitle: 'Segunda — Quadríceps + Panturrilha em Pé (~55 min)',
      banner: '',
      rows: [
        { id: 'A1', name: 'Panturrilha em Pé (Máquina, Smith ou Leg Press)', obs: 'Pausa 2s embaixo + 1s topo; REST/PAUSE na 4ª série.', sets: '4 x 10–15', rest: '60–90s', restSec: 75, rp: true, loadFields: [{ key: 'A1', label: 'kg' }] },
        { id: 'A2', name: 'Agachamento Livre, Hack ou Smith', obs: '2 séries leves aquecimento prévio; foco carga e amplitude total.', sets: '4 x 6–10', rest: '2m–2m30', restSec: 120, rp: false, loadFields: [{ key: 'A2', label: 'kg' }] },
        { id: 'A3', name: 'Leg Press 45°', obs: 'Amplitude máxima sem tirar lombar do banco; excêntrica controlada.', sets: '3 x 8–12', rest: '2m', restSec: 120, rp: false, loadFields: [{ key: 'A3', label: 'kg' }] },
        { id: 'A4', name: 'Cadeira Extensora', obs: '1s isometria no topo; REST/PAUSE (10–15s) na 3ª série.', sets: '3 x 10–12', rest: '60–90s', restSec: 75, rp: true, loadFields: [{ key: 'A4', label: 'kg' }] },
        { id: 'A5', name: 'Agachamento Búlgaro', obs: 'Controle total e profundidade.', sets: '3 x 8–10 / perna', rest: '90s', restSec: 90, rp: false, loadFields: [{ key: 'A5', label: 'kg/lado' }] }
      ]
    },
    B1: {
      subtitle: 'Terça — Superiores: Empurrar + Dorsal Base (~55 min)',
      banner: '',
      rows: [
        { id: 'B1_1', name: 'Supino Reto (Barra ou Halteres)', obs: 'Exercício base; escápulas retraídas.', sets: '3 x 6–10', rest: '2m–2m30', restSec: 120, rp: false, loadFields: [{ key: 'B1_1', label: 'kg' }] },
        { id: 'B1_2', name: 'Supino Inclinado com Halteres (30°)', obs: 'Foco feixe clavicular.', sets: '3 x 8–12', rest: '90s–2m', restSec: 90, rp: false, loadFields: [{ key: 'B1_2', label: 'kg/lado' }] },
        { id: 'B1_3', name: 'Crucifixo (Peck Deck ou Polia)', obs: 'Tensão constante; REST/PAUSE na 3ª série.', sets: '3 x 10–12', rest: '60–90s', restSec: 75, rp: true, loadFields: [{ key: 'B1_3', label: 'kg' }] },
        { id: 'B1_4', name: 'Remada Curvada ou Máquina', obs: 'Mãos como ganchos; foco dorsais.', sets: '3 x 8–12', rest: '2m', restSec: 120, rp: false, loadFields: [{ key: 'B1_4', label: 'kg' }] },
        { id: 'B1_5', name: 'Elevação Lateral (Halteres ou Unilateral Inclinado)', obs: 'Foco porção lateral; REST/PAUSE na 3ª série.', sets: '3 x 12–15', rest: '60s', restSec: 60, rp: true, loadFields: [{ key: 'B1_5', label: 'kg/lado' }] },
        { id: 'B1_6', name: 'Tríceps Pulley Corda + Tríceps Testa/Francês', obs: 'Bi-set direto; REST/PAUSE 10–15s apenas na última série do Pulley (corda).', sets: '3 x 10–12 cada', rest: '60–90s', restSec: 75, rp: true, loadFields: [{ key: 'B1_6a', label: 'Pulley (kg)' }, { key: 'B1_6b', label: 'Testa (kg)' }] }
      ]
    },
    C: {
      subtitle: 'Quarta — Posterior, Glúteos + Panturrilha Sentado (~55 min)',
      banner: '',
      rows: [
        { id: 'C1', name: 'Panturrilha Sentado (Sóleo)', obs: 'Pausa 2s no alongamento; REST/PAUSE na 4ª série + 20s alongamento final.', sets: '4 x 12–20', rest: '60s', restSec: 60, rp: true, loadFields: [{ key: 'C1', label: 'kg' }] },
        { id: 'C2', name: 'Stiff com Barra ou Halteres', obs: 'Descida em 2–3s até alongamento máximo; coluna neutra.', sets: '4 x 8–10', rest: '2m–2m30', restSec: 120, rp: false, loadFields: [{ key: 'C2', label: 'kg' }] },
        { id: 'C3', name: 'Cadeira Flexora (preferencial) ou Mesa Flexora', obs: 'Maior comprimento muscular; REST/PAUSE na 3ª série.', sets: '3 x 10–12', rest: '60–90s', restSec: 75, rp: true, loadFields: [{ key: 'C3', label: 'kg' }] },
        { id: 'C4', name: 'Elevação Pélvica', obs: 'Pausa 1–2s esmagando glúteos no topo.', sets: '3 x 8–12', rest: '2m', restSec: 120, rp: false, loadFields: [{ key: 'C4', label: 'kg' }] },
        { id: 'C5', name: 'Cadeira Abdutora + Cadeira Adutora', obs: 'Bi-set para estabilidade e volume interno/lateral.', sets: '3 x 12–15 cada', rest: '60s', restSec: 60, rp: false, loadFields: [{ key: 'C5a', label: 'Abdutora' }, { key: 'C5b', label: 'Adutora' }] }
      ]
    },
    B2: {
      subtitle: 'Quinta — Superiores: Puxar + Peito Base (~55 min)',
      banner: '',
      rows: [
        { id: 'B2_1', name: 'Puxada Frontal (Polia Alta) ou Barra Fixa', obs: 'Largura dorsal; pegada em gancho.', sets: '3 x 8–12', rest: '2m', restSec: 120, rp: false, loadFields: [{ key: 'B2_1', label: 'kg' }] },
        { id: 'B2_2', name: 'Remada Cavalinho ou Curvada (Pegada Neutra/Pronada)', obs: 'Espessura dorsal; cotovelos para trás.', sets: '3 x 8–10', rest: '2m', restSec: 120, rp: false, loadFields: [{ key: 'B2_2', label: 'kg' }] },
        { id: 'B2_3', name: 'Remada Unilateral (Serrote)', obs: 'Tronco firme; foco em amplitude e controle (sem Rest/Pause por ser peso livre).', sets: '3 x 10–12 / lado', rest: '90s', restSec: 90, rp: false, loadFields: [{ key: 'B2_3', label: 'kg/lado' }] },
        { id: 'B2_4', name: 'Supino Inclinado Máquina ou Halteres', obs: '2º estímulo semanal de peito.', sets: '3 x 8–12', rest: '90s–2m', restSec: 90, rp: false, loadFields: [{ key: 'B2_4', label: 'kg' }] },
        { id: 'B2_5', name: 'Face Pull (Polia Alta) ou Crucifixo Invertido 30°', obs: 'Saúde escapular e deltoide posterior.', sets: '3 x 12–15', rest: '60s', restSec: 60, rp: false, loadFields: [{ key: 'B2_5', label: 'kg' }] },
        { id: 'B2_6', name: 'Rosca Direta (Barra W) + Rosca Inclinada ou Martelo', obs: 'Bi-set; execução estrita. Sem Rest/Pause na barra W (peso livre).', sets: '3 x 8–12 cada', rest: '60–90s', restSec: 75, rp: false, loadFields: [{ key: 'B2_6a', label: 'Direta (kg)' }, { key: 'B2_6b', label: 'Incl/Mart.' }] }
      ]
    },
    A2: {
      subtitle: 'Sexta — Reforço Inferiores & Panturrilhas (~55 min)',
      banner: 'Nota de Recuperação: se as pernas estiverem muito fadigadas na sexta-feira, substitua esta sessão por um bloco de Braços Completos + 4 séries de Panturrilha.',
      rows: [
        { id: 'A2_1', name: 'Panturrilha em Pé', obs: 'Pausa 2s embaixo.', sets: '3 x 10–15', rest: '60s', restSec: 60, rp: false, loadFields: [{ key: 'A2_1', label: 'kg' }] },
        { id: 'A2_2', name: 'Panturrilha Sentado', obs: 'Pausa 2s embaixo.', sets: '3 x 12–15', rest: '60s', restSec: 60, rp: false, loadFields: [{ key: 'A2_2', label: 'kg' }] },
        { id: 'A2_3', name: 'Hack Machine ou Leg Press 45°', obs: 'Carga sólida e controle excêntrico.', sets: '3 x 8–12', rest: '2m', restSec: 120, rp: false, loadFields: [{ key: 'A2_3', label: 'kg' }] },
        { id: 'A2_4', name: 'Cadeira Extensora', obs: 'REST/PAUSE na 3ª série.', sets: '3 x 10–12', rest: '60–90s', restSec: 75, rp: true, loadFields: [{ key: 'A2_4', label: 'kg' }] },
        { id: 'A2_5', name: 'Cadeira ou Mesa Flexora', obs: 'REST/PAUSE na 3ª série.', sets: '3 x 10–12', rest: '60–90s', restSec: 75, rp: true, loadFields: [{ key: 'A2_5', label: 'kg' }] },
        { id: 'A2_6', name: 'Passada / Afundo com Halteres', obs: 'Passos firmes e controle de tronco.', sets: '2–3 x 10 / perna', rest: '90s', restSec: 90, rp: false, loadFields: [{ key: 'A2_6', label: 'kg/lado' }] }
      ]
    },
    MCKENYU: {
      subtitle: 'Módulo Mckenyu OP (Adaptado — Referência Técnica Rest/Pause 20s)',
      banner: 'Nota Científica: o programa original de 6–7 exercícios por sessão possui volume excessivo para 55 minutos. Abaixo estão condensados os 3 blocos de maior valor técnico (Rest/Pause 20s: 15 reps + 20s pausa + 5–8 reps) para ciclos de superiores.',
      rows: [
        { id: 'MK1', name: 'Bloco 1 — Peito: Supino Inclinado 30° + Crucifixo 15° + Mergulho (Dips)', obs: 'Tensão constante sem travar cotovelos; REST/PAUSE 20s apenas no Crucifixo 15° (isolador) — Supino e Dips sem falha extrema.', sets: '3–4 x 15 + 5–8', rest: '2m', restSec: 120, rp: true, rpSec: 20, loadFields: [{ key: 'MK1', label: 'Supino (kg)' }] },
        { id: 'MK2', name: 'Bloco 1 — Panturrilha Leg Horizontal (3 Ângulos)', obs: 'Foco interno (dedão), externo (dedinho) e total segurando 5s no topo; REST/PAUSE 20s.', sets: '3 x 10+10', rest: '60–90s', restSec: 75, rp: true, rpSec: 20, loadFields: [{ key: 'MK2', label: 'kg' }] },
        { id: 'MK3', name: 'Bloco 2 — Costas: Puxada Articulada + Remada Hammer + Remada Baixa V', obs: 'Mãos como ganchos (hook grip); puxar acima do umbigo; REST/PAUSE 20s.', sets: '3–4 x 15 + 5–8', rest: '2m', restSec: 120, rp: true, rpSec: 20, loadFields: [{ key: 'MK3', label: 'Puxada (kg)' }] },
        { id: 'MK4', name: 'Bloco 2 — Antebraços: Rosca Punho + Rosca Punho Inversa', obs: '10 reps dedos + 12 completas + parciais até falha.', sets: '3 x 12–15', rest: '60s', restSec: 60, rp: false, loadFields: [{ key: 'MK4a', label: 'Punho' }, { key: 'MK4b', label: 'Inversa' }] },
        { id: 'MK5', name: 'Bloco 3 — Ombros 3D: Crucifixo Invertido 30°/Hammer + Elev. Lateral Banco 30° + Remada Alta Smith', obs: 'Sem elevação frontal isolada (previne impacto). 5 parciais finais na lateral; REST/PAUSE 20s.', sets: '3–4 x 15 + 5–8', rest: '90s–2m', restSec: 90, rp: true, rpSec: 20, loadFields: [{ key: 'MK5', label: 'Lateral (kg)' }] },
        { id: 'MK6', name: 'Bloco 3 — Posterior: Mesa Flexora + Stiff (RDL)', obs: 'Sem relaxar no final da extensão na flexora; REST/PAUSE 20s apenas na Mesa Flexora (máquina) — Stiff sem falha técnica/RP.', sets: '3 x 12–15', rest: '90s–2m', restSec: 90, rp: true, rpSec: 20, loadFields: [{ key: 'MK6a', label: 'Flexora' }, { key: 'MK6b', label: 'Stiff' }] }
      ]
    }
  };

  function getDietTotals(scenarioKey) {
    const sc = DIET_SCENARIOS[scenarioKey];
    if (!sc) return { kcal: 0, p: 0, c: 0, g: 0, macroKcal: 0 };
    const totals = sc.meals.reduce((acc, m) => {
      acc.kcal += m.kcal;
      acc.p += m.p;
      acc.c += m.c;
      acc.g += m.g;
      return acc;
    }, { kcal: 0, p: 0, c: 0, g: 0 });
    totals.macroKcal = Math.round(totals.p * 4 + totals.c * 4 + totals.g * 9);
    return totals;
  }

  global.PROTOCOLO_DATA = {
    VALID_VIEWS,
    WEEKLY_MAP,
    LOGISTICS_MODES,
    SUPP_MODES,
    SUPPLEMENTS_DB,
    DIET_SCENARIOS,
    WORKOUTS_DATA,
    getDietTotals
  };
})(window);
