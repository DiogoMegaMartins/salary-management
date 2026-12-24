import { ArchitectureDiagram, CODE, H3, KBD, OL, P, ScreenBtn, ScreenChip, ScreenFrame, ScreenPin, ScreenField, ScreenBar, ScreenRow, ScreenSwitch, ScreenTabs, StepsEach, StepsWithScreen, UL, type HelpSection } from "@/lib/help-parts";

export const HELP_SECTIONS: HelpSection[] = [
  {
    slug: "comecar-rapidamente",
    title: "Começar rapidamente",
    group: "Introdução",
    keywords: ["primeiro mês", "criar mês", "guia rápido", "setup"],
    body: (
      <>
        <P>Sequência recomendada para configurar o primeiro mês na aplicação.</P>
        <H3>Registar o mês</H3>
        <OL>
          <li>Abre <KBD>Meses</KBD> e cria ou seleciona o mês a tratar.</li>
          <li>Introduz os rendimentos e descontos; confirma o valor de líquido disponível apresentado.</li>
        </OL>
        <H3>Distribuir e registar despesas</H3>
        <OL start={3}>
          <li>Abre <KBD>Plano do mês</KBD>, passo <KBD>Distribuição</KBD>, e define o valor (€) ou a percentagem (%) de cada parcela (poupança, investimento, etc.).</li>
          <li>Confirma que o <em>Por distribuir</em> chega a 0 €, ou usa <KBD>Distribuir o que sobra</KBD>.</li>
          <li>Regista as despesas por categoria em <KBD>Despesas</KBD> (ou no botão <KBD>Registar despesa</KBD>).</li>
        </OL>
        <H3>Acompanhar e guardar</H3>
        <OL start={6}>
          <li>Consulta o <KBD>Início</KBD> e revê alertas, taxa de poupança e progresso das metas.</li>
          <li>Exporta um backup JSON regularmente em <KBD>Definições, separador Backups e importação</KBD>.</li>
        </OL>
        <P>Todo o conteúdo desta página é genérico — não reflete dados pessoais introduzidos na aplicação.</P>
      </>
    ),
  },
  {
    slug: "visao-geral",
    title: "Visão geral",
    group: "Introdução",
    keywords: ["propósito", "fluxo mensal", "parcelas", "património"],
    body: (
      <>
        <P>
          O Partição do Salário ajuda a planear e acompanhar a distribuição do rendimento líquido mensal
          entre despesas, poupança e investimento, mês a mês.
        </P>
        <H3>Três conceitos distintos</H3>
        <UL>
          <li><strong>Fluxo mensal</strong> — o vencimento e os descontos de um mês específico, e o valor líquido disponível resultante.</li>
          <li><strong>Parcelas</strong> — categorias de destino do dinheiro disponível (ex.: Fundos de Emergência, ETFs, Gastos Mensais), com uma regra de alocação (fixo ou percentagem) e, opcionalmente, uma meta.</li>
          <li><strong>Património</strong> — a página <KBD>Carteira</KBD> mostra a evolução acumulada do que foi alocado a cada parcela ao longo do tempo, não apenas o mês corrente.</li>
        </UL>
        <H3>Dois modelos de registo</H3>
        <P>
          Desde a versão com movimentos individuais, cada mês pode continuar a usar apenas alocações
          agregadas (o modelo histórico) ou registar despesas e aportes como lançamentos individuais
          com categoria, data e nota — os dois modelos coexistem e são somados na reconciliação do mês.
        </P>
      </>
    ),
  },
  {
    slug: "como-funciona",
    title: "Como a aplicação funciona",
    group: "Introdução",
    keywords: ["arquitetura", "diagrama", "servidor", "base de dados", "sqlite", "offline", "backup", "segurança"],
    body: (
      <>
        <P>
          A aplicação é uma só peça: o servidor entrega o ecrã que vês e guarda os dados numa base de dados SQLite.
          Não usa serviços externos para os teus dados.
        </P>
        <ArchitectureDiagram />
        <H3>O caminho de uma alteração</H3>
        <OL>
          <li>Ao abrir, a interface pede ao servidor o estado completo e calcula no ecrã os totais, gráficos e metas.</li>
          <li>Quando guardas algo (uma despesa, um mês, um saldo), a interface envia um pedido ao servidor.</li>
          <li>O servidor confirma o código de acesso, valida o pedido e só depois grava. Se algo estiver errado, devolve uma mensagem em português e não grava nada.</li>
          <li>Com a gravação feita, a interface volta a pedir o estado e atualiza o ecrã.</li>
        </OL>
        <H3>Sem ligação</H3>
        <P>
          Com a cópia offline ativa (<KBD>Definições</KBD>), as alterações feitas sem ligação ficam numa fila cifrada com o teu código de acesso.
          Ao voltar a ligação seguem em lote; se houver conflitos, a aplicação pede-te que os reveja antes de aplicar.
        </P>
        <H3>Proteção e cópias</H3>
        <UL>
          <li>O código de acesso fica guardado só como impressão digital e há limite de tentativas erradas.</li>
          <li>Os pedidos que alteram dados são validados no servidor, que recusa campos que não conhece.</li>
          <li>O servidor faz cópias automáticas da base de dados (por omissão, uma por dia, guardando as últimas sete). Só protegem se a pasta das cópias sobreviver às republicações.</li>
          <li>Exporta um backup JSON regularmente em <KBD>Definições, separador Backups e importação</KBD>. É a cópia que guardas fora da aplicação.</li>
        </UL>
      </>
    ),
  },
  {
    slug: "painel",
    title: "Início",
    group: "Áreas da aplicação",
    keywords: ["início", "painel", "kpi", "dashboard", "gráficos", "alertas", "período", "comparação"],
    body: (
      <>
        <P>O Início resume o período selecionado no filtro (mês, ano, intervalo personalizado ou preset).</P>
        <H3>KPIs</H3>
        <UL>
          <li><strong>Líquido total</strong> — soma do vencimento líquido de todos os meses no período filtrado.</li>
          <li><strong>Média mensal</strong> — líquido total dividido pelo número de meses do período.</li>
          <li><strong>Taxa de poupança</strong> — ver <a href="#formulas-e-calculos" className="underline underline-offset-2">Fórmulas e cálculos</a>.</li>
          <li><strong>Gastos</strong> — soma dos valores alocados/lançados à parcela do tipo "gastos" no período. É clicável: abre uma página com os movimentos individuais que compõem o valor.</li>
          <li><strong>Carga fiscal efetiva</strong> — descontos totais (IRS + Segurança Social) a dividir pelo rendimento bruto total.</li>
          <li><strong>Por alocar</strong> — ver fórmula em <a href="#formulas-e-calculos" className="underline underline-offset-2">Fórmulas e cálculos</a>. É clicável para investigar os movimentos do período.</li>
        </UL>
        <H3>Comparação com o período anterior</H3>
        <P>
          Sempre que o período filtrado tem um equivalente imediatamente anterior com o mesmo número de
          meses (ex.: "últimos 3 meses" compara com os 3 meses antes desses), os KPIs de líquido, taxa
          de poupança e gastos mostram a variação percentual, com seta a indicar subida ou queda.
        </P>
        <H3>Alertas</H3>
        <P>
          Um alerta aparece sempre que o valor "por alocar" de um mês é negativo — ou seja, foi alocado
          ou gasto mais do que o disponível nesse mês.
        </P>
        <H3>Gráfico "Parcelas no período"</H3>
        <P>Cada linha da tabela é clicável e abre os movimentos individuais dessa parcela no período filtrado.</P>
        <H3>Metas e submetas</H3>
        <P>No cartão Metas, cada meta tem um botão independente para mostrar ou esconder todas as suas submetas. Ficam escondidas por omissão e voltam a esse estado ao recarregar. Abrir uma meta não abre as restantes.</P>
        <P>As submetas mostram o acumulado, o objetivo, o valor em falta e o progresso, na moeda respetiva. Um aviso identifica conversões incompletas; expandir ou recolher não altera dados nem duplica os totais.</P>
        <H3>Ritmo das metas</H3>
        <P>
          Quando uma meta tem objetivo e <KBD>Data alvo</KBD>, o cartão Metas compara o ritmo dos últimos 3 meses com o prazo.
          Se, a esse ritmo, o objetivo só chega depois do prazo, aparece um aviso a dizer em que mês chega e quanto seria preciso
          poupar por mês para chegar a tempo. Também avisa quando não há contribuições recentes ou o prazo já passou. As metas fora do
          ritmo ficam resumidas numa faixa no topo do Início. Sem data alvo, a meta mostra só o tempo estimado.
        </P>
        <H3>Comparação mensal e anual</H3>
        <P>
          Compara o líquido, o rendimento bruto, os descontos, a carga fiscal, os gastos, a poupança, a taxa de poupança e o total por
          parcela. O primeiro botão, <em>Tipo de comparação</em>, tem duas opções: <em>Comparar com ano</em> e <em>Comparar com mês</em>.
        </P>
        <UL>
          <li><strong>Comparar com ano:</strong> o segundo botão tem primeiro os anos e, por baixo, os meses do ano escolhido (com <em>Selecionar todos</em> ou <em>Limpar seleção</em>). O terceiro botão lista só os outros anos. A tabela só aparece depois de escolheres o ano de comparação: não há ano por omissão.</li>
          <li><strong>Comparar com mês:</strong> escolhes um ano, depois os meses de <em>Base (inicial)</em> e a seguir os de <em>Comparação (final)</em>. A variação vai da base para a comparação; com tamanhos diferentes, compara médias mensais.</li>
          <li><strong>Memória:</strong> a escolha fica guardada neste dispositivo e vale também no Orçamento. <em>Repor</em> volta aos meses do filtro e limpa o ano de comparação.</li>
        </UL>
        <P>Se nenhum dos meses escolhidos tiver par no ano de comparação, o cartão explica porquê.</P>
        <H3>Despesas fora do padrão</H3>
        <P>
          Está na página Despesas, no quadro «Despesas fora do padrão» (vês em Gráfico, Tabela ou Ambos), e olha para o mês escolhido ali. No modo Detalhado, aparece também um aviso no topo quando uma categoria foge ao habitual. Assinala as categorias que ficaram bem acima do habitual: mais de duas
          vezes o desvio dos até 12 meses anteriores, pelo menos 1,5 vezes a média e acima de 20 €. Uma categoria sem gasto nos meses
          anteriores aparece como <em>Novo</em> a partir de 40 €. São precisos pelo menos 3 meses anteriores com dados.
        </P>
        <H3>Relatórios</H3>
        <P>
          Criam-se em <KBD>Definições</KBD> › <KBD>Relatórios</KBD>, em três passos: o relatório e de quando (mês, ano, intervalo ou
          tudo), as partes que entram e o formato (<strong>PDF</strong>, <strong>Excel</strong> ou <strong>CSV</strong>). O ficheiro é
          criado no teu dispositivo, nada é alterado, e <em>Ocultar os valores em euros</em> troca os montantes por marcadores.
        </P>
      </>
    ),
  },
  {
    slug: "meses",
    title: "Meses",
    group: "Áreas da aplicação",
    keywords: ["criar mês", "duplicar", "concluir", "editar"],
    body: (
      <>
        <P>A página <KBD>Meses</KBD> lista todos os meses registados, agrupados por ano. O cabeçalho de cada ano mostra os totais.</P>
        <H3>Encontrar um mês</H3>
        <UL>
          <li><strong>Pesquisa</strong> — escreve para filtrar; as etiquetas (mês, ano, situação) ajudam a afinar.</li>
          <li><strong>Período</strong> — escolhe os anos e os meses a mostrar.</li>
          <li><strong>Ordenar</strong> — muda a ordem da lista.</li>
        </UL>
        <H3>Criar e editar</H3>
        <UL>
          <li><strong>Criar</strong> — botão "Novo mês" no topo da página.</li>
          <li><strong>Estado</strong> — cada mês está <em>Aberto</em> ou <em>Fechado</em>. O botão <KBD>Distribuir</KBD> abre o Plano do mês desse mês (num mês fechado chama-se <KBD>Rever</KBD>).</li>
          <li><strong>Editar</strong> — no menu <KBD>⋯</KBD> do mês, «Editar» (ou «Ver vencimento», se estiver fechado). O formulário mostra o líquido em destaque e quatro separadores: Vencimento, Outros rendimentos, Descontos e Notas. O lápis ao lado do título muda a etiqueta, o mês e o ano; o botão <KBD>Modelo</KBD> guarda ou remove o modelo dos meses novos. Por baixo, uma faixa diz «Falta distribuir…» e tem o botão <KBD>Distribuir</KBD>. Num mês fechado o formulário é só de leitura, com <KBD>Reabrir mês</KBD>.</li>
        </UL>
        <H3>Distribuir um mês</H3>
        <StepsWithScreen
          caption="Os meses aparecem em linhas; o botão «Distribuir» fica à direita do mês."
          steps={[
            <>Abre <KBD>Meses</KBD> e procura o mês (pelo nome, ano ou estado).</>,
            <>Carrega em <KBD>Distribuir</KBD>, à direita da linha do mês.</>,
            <>No Plano do mês, vai ao passo <KBD>Distribuição</KBD> e põe a zero o «Por distribuir».</>,
          ]}
        >
          <ScreenFrame>
            <ScreenRow><b>Agosto</b><ScreenChip ok>✓ Aberto</ScreenChip><ScreenBtn hot>Distribuir</ScreenBtn></ScreenRow>
            <ScreenRow soft><b>Julho</b><ScreenChip ok>✓ Aberto</ScreenChip><ScreenBtn>Distribuir</ScreenBtn></ScreenRow>
            <ScreenPin n={2} className="-top-2 right-3" />
          </ScreenFrame>
        </StepsWithScreen>
        <H3>Duplicar, fechar e eliminar</H3>
        <P>No menu <KBD>⋯</KBD> de cada mês: <strong>Duplicar</strong> copia rendimentos e distribuição como ponto de partida para o mês seguinte; <strong>Fecho do mês</strong> abre o passo de fecho no Plano do mês; <strong>Eliminar</strong> remove o mês.</P>
        <H3>Rever a reconciliação</H3>
        <P>A reconciliação do mês mostra o estado (zero, excedente ou défice) e, quando há excedente relevante, sugere uma distribuição editável antes de aplicar.</P>
      </>
    ),
  },
  {
    slug: "rendimentos-e-descontos",
    title: "Rendimentos e descontos",
    group: "Áreas da aplicação",
    keywords: ["salário bruto", "irs", "segurança social", "subsídio de refeição", "líquido"],
    body: (
      <>
        <H3>Campos de rendimento</H3>
        <P>Cada mês guarda os seguintes campos de rendimento:</P>
        <UL>
          <li><strong>Vencimento base</strong> (<code>base</code>)</li>
          <li><strong>Retribuição extraordinária</strong> (<code>extraordinaria</code>)</li>
          <li><strong>Outros rendimentos sujeitos a IRS e SS</strong> (<code>outrosIrsSs</code>)</li>
          <li><strong>Outros rendimentos sujeitos apenas a IRS</strong> (<code>outrosIrs</code>)</li>
          <li><strong>Rendimentos isentos</strong> (<code>isentos</code>)</li>
        </UL>
        <H3>Descontos</H3>
        <P>
          Os descontos (Segurança Social e IRS) podem ser calculados automaticamente a partir de taxas
          configuráveis, ou introduzidos manualmente quando o modo do mês é "manual".
        </P>
        <H3>Subsídio de refeição</H3>
        <P>
          O subsídio de refeição é diário e pode, opcionalmente, contar para o valor disponível a distribuir (configurável
          em Definições › Cálculo).
        </P>
      </>
    ),
  },
  {
    slug: "despesas-e-categorias",
    title: "Despesas e categorias",
    group: "Áreas da aplicação",
    keywords: ["categoria", "orçamento mensal", "essencial", "movimentos", "transação"],
    body: (
      <>
        <H3>Criar categorias</H3>
        <P>
          As categorias criam-se em <KBD>Organizar › Categorias</KBD> ou diretamente na página <KBD>Orçamento</KBD>,
          com nome, orçamento mensal e uma marcação de essencial/não essencial.
        </P>
        <H3>Registar uma despesa</H3>
        <P>
          Em <KBD>Despesas</KBD> carrega em «Nova despesa» (ou, no modo Básico, em «Registar despesa» no Início). Escreve o valor, escolhe a
          categoria (as mais usadas e as favoritas estão à mão) e, se quiseres, uma sugestão recente preenche a descrição e a categoria.
          Se a categoria tem orçamento, vês quanto estava gasto e quanto fica depois. <KBD>Enter</KBD> guarda; <KBD>Ctrl+Enter</KBD> guarda e adiciona outra;
          logo a seguir aparece «Desfazer». Para corrigir, carrega no lápis da despesa: vês o que muda e podes eliminá-la ali mesmo. Se uma compra mistura categorias, carrega em «Dividir» e reparte o valor por categorias.
        </P>
        <H3>Filtrar por categoria</H3>
        <StepsWithScreen
          caption="O painel «Por categoria»: cada linha mostra quanto gastaste; as que fogem ao habitual têm um aviso."
          steps={[
            <>Abre <KBD>Despesas</KBD> e escolhe o mês.</>,
            <>No painel <KBD>Por categoria</KBD>, carrega numa categoria para ver só essas despesas.</>,
            <>Volta a carregar nela (ou em «Ver todas», no aviso) para tirar o filtro.</>,
          ]}
        >
          <ScreenFrame>
            <ScreenRow><span>Supermercado</span><b className="tnum">310,00 €</b></ScreenRow>
            <ScreenRow><span className="font-semibold text-primary">Restaurantes ⚠</span><b className="tnum">132,00 €</b></ScreenRow>
            <ScreenRow soft><span>Transportes</span><b className="tnum">95,00 €</b></ScreenRow>
            <ScreenPin n={2} className="top-9 -right-2" />
          </ScreenFrame>
        </StepsWithScreen>
        <H3>Ver para onde vai o dinheiro</H3>
        <P>
          Na página <KBD>Despesas</KBD>, o painel <KBD>Por categoria</KBD> mostra o peso de cada categoria; toca numa para filtrar a lista.
          No modo Detalhado, um aviso no topo diz quando uma categoria foge ao habitual.
        </P>
        <H3>Despesas essenciais</H3>
        <P>
          Categorias marcadas como essenciais entram no cálculo
          de despesa essencial média, usado no runway da reserva de emergência.
        </P>
      </>
    ),
  },
  {
    slug: "parcelas-e-metas",
    title: "Parcelas e metas",
    group: "Áreas da aplicação",
    keywords: ["alocação", "meta", "progresso", "previsão"],
    body: (
      <>
        <H3>O que é uma parcela</H3>
        <P>
          Cada parcela tem um tipo (gastos, poupança ou investimento), uma regra de alocação por defeito
          (valor fixo ou percentagem do disponível) e, opcionalmente, um valor-meta e uma data-alvo.
          Distribuis o dinheiro pelas parcelas em <KBD>Plano do mês</KBD>, passo <KBD>Distribuição</KBD>; geres as parcelas e metas
          em <KBD>Plano do mês › Mais ferramentas › Parcelas e metas</KBD> ou em <KBD>Organizar › Parcelas e metas</KBD>.
        </P>
        <H3>Como se calcula o acumulado</H3>
        <P>
          O acumulado de uma parcela é a soma de tudo o que lhe foi alocado ao longo dos meses (histórico).
          Se definires um saldo inicial, passa a ser: saldo inicial + contribuições a partir do mês da data de
          referência (inclusive) + aportes e retiradas registados desde essa data + ajustes. Sem saldo inicial, o
          valor continua a ser exatamente o histórico.
        </P>
        <H3>Progresso da meta</H3>
        <P>
          O progresso mostra a percentagem do acumulado em relação à
          meta definida. Os detalhes estão em &quot;Plataformas, distribuição e metas avançadas&quot;.
        </P>
      </>
    ),
  },
  {
    slug: "plataformas-e-metas-avancadas",
    title: "Plataformas, distribuição e metas avançadas",
    group: "Áreas da aplicação",
    keywords: ["plataforma", "distribuir", "ativos", "saldo inicial", "ajuste", "submeta", "moeda", "taxa", "despesas"],
    body: (
      <>
        <H3>Catálogo de plataformas e tipos</H3>
        <P>
          Em Organizar crias, renomeias, arquivas e eliminas as plataformas (Plataformas) e os tipos personalizados de parcela e de movimento (Tipos). Os nomes são
          únicos sem distinguir maiúsculas, acentos ou espaços a mais. Uma plataforma em uso só pode ser arquivada: continua
          no histórico mas deixa de aparecer em novas seleções. Os tipos personalizados herdam o comportamento base
          (gastos, poupança, investimento; despesa, entrada, transferência, ajuste), por isso os indicadores não mudam.
        </P>
        <H3>Assistente</H3>
        <P>
          O botão redondo no canto do ecrã abre o assistente. Escolhe uma tarefa e responde às perguntas: escreve valores como 1450 ou 12,99, e datas como 22/11 ou
          22/11/2026 (ou usa &quot;Hoje&quot; e &quot;Ontem&quot;). Antes de gravar mostra um cartão &quot;Vou registar…&quot; com o que vai acontecer; só grava quando carregas em
          Confirmar. Esc fecha o assistente. Se não o queres, desliga-o em Definições › Funcionalidades.
        </P>
        <H3>Assistente com IA (opcional)</H3>
        <P>
          Se o servidor tiver uma chave de API da Anthropic e ligares &quot;Assistente com IA&quot; em Definições › Funcionalidades, o assistente passa a ter uma caixa para escreveres frases
          como &quot;gastei 40 no supermercado ontem&quot;. A frase, a data de hoje e os nomes das categorias saem da app para a Anthropic; os teus valores e saldos nunca saem. A IA só preenche os
          campos: o cartão de confirmação é o mesmo e só grava quem confirma. Há um limite de 50 pedidos por dia. Como ativar: <KBD>docs/ASSISTENTE-IA.md</KBD>.
        </P>
        <H3>Distribuir o salário pelas parcelas</H3>
        <P>
          No <KBD>Plano do mês</KBD>, passo <KBD>Distribuição</KBD>, o resumo mostra o disponível, uma barra com o peso de cada parcela e o que falta distribuir (a verde, &quot;Tudo distribuído&quot;).
          Cada parcela tem um interruptor &quot;entra neste mês&quot;: se ficar de fora, não conta, mas o valor fica guardado para quando voltar.
          Ajusta com − e + ou escrevendo, em € ou em %. &quot;Distribuir o que sobra&quot; mostra o resultado antes de aplicar (tudo para uma parcela ou proporcional).
        </P>
        <H3>Modelo para os meses novos</H3>
        <P>
          &quot;Guardar como modelo&quot; guarda, por parcela, se entra, o valor, as plataformas e os ativos do mês aberto. Um mês novo já nasce com o modelo aplicado;
          &quot;Aplicar modelo&quot; também o repõe num mês existente (pede confirmação se já tiver distribuição). Um mês duplicado copia o mês de origem, não o modelo.
        </P>
        <H3>Detalhar por plataforma (mês)</H3>
        <P>
          Em cada parcela, &quot;Detalhar por plataforma&quot; (opcional) distribui o valor de uma parcela por
          plataformas, por valor (€) ou por percentagem, nunca os dois ao mesmo tempo. Sem linhas, o valor fica todo na
          parcela; uma distribuição parcial mostra o restante; exceder o total bloqueia a gravação. Em percentagem, os
          valores recalculam quando a parcela muda; em valor, reduzir a parcela abaixo da soma exige corrigir primeiro.
          Arredondamento em cêntimos por soma acumulada: distribuído + restante = total.
        </P>
        <H3>Distribuição por ativos</H3>
        <P>
          Dentro de cada plataforma distribuída podes listar ativos ou classes com nome, percentagem e nota. O valor é
          calculado sobre o montante da plataforma e não é editável. A soma não pode exceder 100%; o que falta fica por
          distribuir. Não há preço, quantidade nem cotação.
        </P>
        <H3>Meta, submetas, histórico e definições</H3>
        <P>Em Parcelas e metas (em <KBD>Plano do mês › Mais ferramentas</KBD> ou em <KBD>Organizar</KBD>), escolhe uma parcela na lista. O detalhe tem estes separadores:</P>
        <UL>
          <li><strong>Meta:</strong> acumulado (o que puseste), meta e data alvo, progresso e de onde vem o total. Botões &quot;Registar entrada/saída&quot; e &quot;Registar valor de mercado&quot;.</li>
          <li><strong>Entrada/saída:</strong> dinheiro que entrou ou saiu fora da distribuição dos meses; muda o acumulado. &quot;Corrigir total&quot; regista a diferença para o total que escreveres. &quot;Transferir&quot; passa dinheiro entre a meta principal e uma submeta (na mesma moeda) sem mudar o total.</li>
          <li><strong>Valor de mercado:</strong> quanto vale a parcela numa data (ex.: o saldo da corretora). Não muda o acumulado; mostra o ganho ou a perda face ao que puseste até essa data. Também aparece na Carteira.</li>
          <li><strong>Submetas:</strong> partes da parcela com saldo próprio, marcadas como Objetivo (ex.: Casa) ou Plataforma (ex.: XTB), com moeda, objetivo e prazo. As alocações dos meses ficam em &quot;não distribuído&quot; até as transferires. Aportes e retiradas das Despesas podem ser distribuídos pelas submetas.</li>
          <li><strong>Moedas:</strong> numa submeta noutra moeda, a taxa (1 moeda = taxa × euros) aparece junto dela, com &quot;atualizar&quot;. Sem taxa, a submeta fica fora do total, que é marcado como incompleto.</li>
          <li><strong>Histórico:</strong> saldo inicial, entradas, saídas e valores de mercado da parcela, do mais recente para o mais antigo. O lápis edita valor, data e nota; o caixote remove.</li>
          <li><strong>Definições:</strong> nome, cor, tipo, regra de distribuição, plataformas e saldo inicial (o que já lá tinhas antes de uma data: o mês dessa data e os seguintes contam como novos). Arquivar e Eliminar ficam aqui.</li>
        </UL>
        <P>Estas distribuições e saldos são planeamento: não criam movimentos nem posições na Carteira.</P>
        <H3>Criar uma submeta, passo a passo</H3>
        <StepsEach
          caption="Parcelas e metas › parcela › Submetas."
          steps={[
            { text: <>Escolhe a parcela e abre o separador <KBD>Submetas</KBD>. Carrega em <KBD>Nova submeta</KBD>.</>, screen: <><ScreenTabs tabs={["Meta", "Submetas", "Histórico", "Definições"]} on={1} /><ScreenRow><span>Casa</span><ScreenBtn hot>Nova submeta</ScreenBtn></ScreenRow></> },
            { text: <>Escreve o nome e o objetivo. Se a submeta for para outra meta, carrega em <KBD>Mudar</KBD> no cartão «Meta».</>, screen: <><ScreenRow><span>Meta</span><span className="flex items-center gap-1.5">Poupança<ScreenBtn>Mudar</ScreenBtn></span></ScreenRow><ScreenField label="Nome" value="Casa" /><ScreenField label="Objetivo" value="20 000 €" /></> },
            { text: <>Carrega em <KBD>Guardar</KBD>. A submeta aparece na lista, com a barra de progresso.</>, screen: <><ScreenRow><span>Casa</span><ScreenChip>0 de 20 000 €</ScreenChip></ScreenRow><ScreenBar pct={6} /><div className="flex justify-end"><ScreenBtn hot>Guardar</ScreenBtn></div></> },
          ]}
        />
        <H3>Registar uma entrada ou uma saída, passo a passo</H3>
        <P>Serve para dinheiro que entrou ou saiu fora da distribuição dos meses.</P>
        <StepsEach
          caption="Separador Meta da parcela."
          steps={[
            { text: <>No separador <KBD>Meta</KBD>, carrega em <KBD>Registar entrada/saída</KBD>.</>, screen: <><ScreenTabs tabs={["Meta", "Submetas", "Histórico", "Definições"]} on={0} /><ScreenRow><span>Acumulado</span><b>1 250 €</b></ScreenRow><div className="flex gap-1.5"><ScreenBtn hot>Registar entrada/saída</ScreenBtn></div></> },
            { text: <>Escolhe <KBD>Entrada</KBD> ou <KBD>Saída</KBD>, o valor e a data.</>, screen: <><ScreenTabs tabs={["Entrada", "Saída"]} on={0} /><ScreenField label="Valor" value="200 €" /><ScreenField label="Data" value="10/12" /></> },
            { text: <>Guarda. O acumulado muda e o registo fica no <KBD>Histórico</KBD>.</>, screen: <><ScreenRow><span>Acumulado</span><b>1 450 €</b></ScreenRow><ScreenRow><span>Entrada · 10/12</span><span>+200 €</span></ScreenRow><div className="flex justify-end"><ScreenBtn hot>Guardar</ScreenBtn></div></> },
          ]}
        />
        <H3>Transferir para uma submeta, passo a passo</H3>
        <P>Passa dinheiro de um sítio para outro dentro da parcela. O total não muda.</P>
        <StepsEach
          caption="Separador Submetas, na mesma moeda."
          steps={[
            { text: <>No separador <KBD>Submetas</KBD>, vê quanto está «não distribuído».</>, screen: <><ScreenRow><span>Não distribuído</span><b>400 €</b></ScreenRow><ScreenRow><span>Casa</span><b>0 €</b></ScreenRow></> },
            { text: <>Carrega em <KBD>Transferir</KBD> e escolhe a origem, o destino e o valor.</>, screen: <><ScreenField label="De" value="Não distribuído" /><ScreenField label="Para" value="Casa" /><ScreenField label="Valor" value="400 €" /></> },
            { text: <>Confirma. O total da parcela fica igual; só mudou a divisão.</>, screen: <><ScreenRow><span>Não distribuído</span><b>0 €</b></ScreenRow><ScreenRow><span>Casa</span><b>400 €</b></ScreenRow></> },
          ]}
        />
        <H3>Arquivar uma parcela, passo a passo</H3>
        <P>Arquivar mantém o histórico e tira a parcela dos meses novos.</P>
        <StepsEach
          caption="Separador Definições da parcela."
          steps={[
            { text: <>Abre o separador <KBD>Definições</KBD> da parcela.</>, screen: <><ScreenTabs tabs={["Meta", "Submetas", "Histórico", "Definições"]} on={3} /><ScreenField label="Nome" value="Viagens" /></> },
            { text: <>Carrega em <KBD>Arquivar</KBD>. <KBD>Eliminar</KBD> apaga também as alocações, por isso usa-o só se tiveres a certeza.</>, screen: <div className="flex gap-1.5"><ScreenBtn hot>Arquivar</ScreenBtn><ScreenBtn>Eliminar</ScreenBtn></div> },
            { text: <>A parcela deixa de aparecer nos meses novos; o histórico fica guardado.</>, screen: <ScreenRow soft><span>Viagens</span><ScreenChip>Arquivada</ScreenChip></ScreenRow> },
          ]}
        />
        <H3>Despesas por mês e dia</H3>
        <P>
          O menu Despesas mostra os movimentos do mês agrupados por dia, com totais diários e do mês. É a mesma lista dos
          Meses: editar numa vista atualiza a outra. Mudar a data move o registo para o mês correto (o mês tem de existir).
          O total inclui despesas e retiradas e exclui transferências e aportes. Reembolsos não são compensados automaticamente.
        </P>
      </>
    ),
  },
  {
    slug: "orcamento-e-alertas",
    title: "Orçamento e alertas",
    group: "Áreas da aplicação",
    keywords: ["real", "desvio", "limite de alerta"],
    body: (
      <>
        <H3>Orçamento contra o real</H3>
        <P>
          A tabela "Orçamento vs. real por categoria" compara o orçamento mensal definido em cada
          categoria com a soma real das despesas dessa categoria no período filtrado.
        </P>
        <UL>
          <li><strong>Orçamento</strong> — valor mensal definido na categoria.</li>
          <li><strong>Real</strong> — soma das despesas com essa categoria no período.</li>
          <li><strong>Desvio</strong> — real menos orçamento, em euros e em percentagem.</li>
          <li><strong>Alerta</strong> — assinalado quando o desvio percentual atinge ou excede o limite configurado (10% por defeito).</li>
        </UL>
        <H3>Investigar um desvio</H3>
        <P>Para investigar um desvio, use a página de movimentos do período, que abre ao carregar no cartão de Gastos ou de Por alocar do Início, ou numa parcela.</P>
        <H3>Comparação mensal e anual</H3>
        <P>
          Em baixo, o Orçamento mostra a despesa por categoria contra os mesmos meses do ano que escolheres (com a variação em euros e em
          percentagem), com a escolha do Início. As categorias que fugiram ao habitual ficam na página Despesas.
        </P>
      </>
    ),
  },
  {
    slug: "fecho-e-planeamento",
    title: "Plano do mês e fecho",
    group: "Áreas da aplicação",
    keywords: ["plano do mês", "distribuir", "rendimento", "distribuição", "fecho", "transporte", "recorrências", "reservas", "simulador", "csv", "verificar dados"],
    body: (
      <>
        <P>O <KBD>Plano do mês</KBD> é onde distribuis o salário de um mês e o fecho. No topo escolhes o mês: o nome do mês abre um calendário de 12 meses, com setas para mudar de ano e uma bolinha de estado (verde: distribuído; amarelo: falta distribuir; cinzento: fechado).</P>
        <H3>Os 3 passos</H3>
        <UL>
          <li><strong>Rendimento</strong> — o total do mês, a diferença face ao mês anterior, o bruto, os descontos, o salário líquido e o valor transportado. Os botões <KBD>Alterar salário</KBD> e <KBD>Distribuir</KBD> levam-te ao vencimento e ao passo seguinte.</li>
          <li><strong>Distribuição</strong> — defines o valor (€) ou a percentagem (%) de cada parcela e vês o <em>Por distribuir</em>. <KBD>Distribuir o que sobra</KBD> mostra o resultado antes de aplicar, <KBD>Aplicar modelo</KBD> repõe o modelo e cada parcela pode ser detalhada por plataforma.</li>
          <li><strong>Fecho</strong> — ver abaixo.</li>
        </UL>
        <H3>Fechar o mês</H3>
        <OL>
          <li>Na tabela por parcela, revê rendimentos, despesas e distribuições, e o que acontece ao fechar.</li>
          <li>Se sobrar dinheiro, escolhe o destino do restante num de três botões: <KBD>Transportar para o mês seguinte</KBD> (já vem escolhido; se o mês seguinte ainda não existir, o valor fica guardado e entra quando o criares), <KBD>Reforçar parcela ou meta</KBD> ou <KBD>Manter como não atribuído</KBD>. Sem restante, ou com o mês em défice, fecha-se sem escolher nada.</li>
          <li>Se quiseres, escreve uma nota, carrega em <KBD>Confirmo</KBD> e carrega em <KBD>Fechar mês</KBD>.</li>
        </OL>
        <P>Um mês fechado recusa alterações financeiras. Para o alterar, abre o passo Fecho, escreve o motivo e carrega em <KBD>Reabrir mês</KBD>. O transporte aparece no mês seguinte como "Transporte" e nunca conta como rendimento, mas entra no que há por distribuir: o Plano do mês mostra-o e inclui-o no disponível e no "Por distribuir". Também podes fechar o mês com o assistente ("Fechar o mês").</P>
        <H3>Fechar um mês, passo a passo</H3>
        <StepsWithScreen
          caption="No fim do passo Fecho: o destino do restante, a confirmação e o botão «Fechar mês»."
          steps={[
            <>Escolhe o destino do restante: <KBD>Transportar</KBD>, <KBD>Reforçar</KBD> ou <KBD>Manter</KBD>.</>,
            <>Carrega em <KBD>Confirmo</KBD>.</>,
            <>Carrega em <KBD>Fechar mês</KBD>. O botão só fica ativo depois de confirmares.</>,
          ]}
        >
          <ScreenFrame>
            <div className="grid grid-cols-3 gap-1 rounded-lg border border-border bg-muted/40 p-1"><ScreenBtn hot>Transportar</ScreenBtn><ScreenBtn>Reforçar</ScreenBtn><ScreenBtn>Manter</ScreenBtn></div>
            <ScreenRow><span>✓ Confirmo</span></ScreenRow>
            <div className="flex justify-end border-t border-border/60 pt-1.5"><ScreenBtn hot>Fechar mês</ScreenBtn></div>
            <ScreenPin n={1} className="-top-2 -left-2" /><ScreenPin n={3} className="-bottom-2 right-3" />
          </ScreenFrame>
        </StepsWithScreen>
        <H3>Mais ferramentas</H3>
        <P>Em <KBD>Mais ferramentas</KBD> encontras <KBD>Gastos do mês</KBD> e <KBD>Parcelas e metas</KBD> e, no modo Detalhado, <KBD>Recorrências e reservas</KBD>, <KBD>Simulador de metas</KBD> e <KBD>Composição dos totais</KBD>.</P>
        <H3>Recorrências e reservas</H3>
        <UL>
          <li>As recorrências criam ocorrências pendentes: confirmar cria a despesa uma única vez; ignorar retira-a.</li>
          <li>Uma reserva não é uma despesa paga. A sugestão mensal considera o já reservado e os meses até ao prazo.</li>
        </UL>
        <H3>Simulador e composição</H3>
        <P>O simulador usa contribuição mensal, reforço, pausa e prazo, sem rentabilidade, e não altera dados. A composição mostra de onde vem cada acumulado, com os registos de origem.</P>
        <H3>Verificar dados e importar CSV</H3>
        <P>Em Definições, separador Backups e importação, "Verificar dados" aponta erros e avisos sem corrigir nada sozinho. "Importar CSV" faz pré-visualização com erros por linha e duplicados antes de confirmar.</P>
        <H3>Ocultar montantes</H3>
        <P>O ícone do olho desfoca os montantes no ecrã. Não é controlo de acesso.</P>
      </>
    ),
  },
  {
    slug: "usar-no-telemovel",
    title: "Usar no telemóvel",
    group: "Telemóvel e offline",
    keywords: ["iphone", "android", "barra inferior", "distribuir", "toque", "ecrã pequeno"],
    body: (
      <>
        <P>No telemóvel, a navegação principal fica numa barra no fundo do ecrã, ao alcance do polegar.</P>
        <H3>Barra inferior</H3>
        <UL>
          <li><KBD>Início</KBD>, <KBD>Plano do mês</KBD> e <KBD>Meses</KBD> abrem diretamente a área correspondente; o separador ativo fica destacado.</li>
          <li><KBD>Mais</KBD> abre as restantes áreas: Organizar, Despesas, Carteira, Orçamento, Definições e esta ajuda.</li>
          <li>Um ponto de aviso aparece em <KBD>Mais</KBD> quando existem alterações guardadas só neste dispositivo, ou um conflito para rever.</li>
          <li>A barra esconde-se enquanto o teclado está aberto, para não tapar o campo que estás a editar.</li>
        </UL>
        <H3>Distribuir valores por mês</H3>
        <OL>
          <li>Em <KBD>Meses</KBD>, toca em <KBD>Distribuir</KBD> no cartão do mês (num mês fechado, o botão chama-se <KBD>Rever</KBD>).</li>
          <li>Abre-se o <KBD>Plano do mês</KBD> desse mês. No passo <KBD>Distribuição</KBD> vês o disponível e o <em>Por distribuir</em>.</li>
          <li>Cada parcela tem o seu valor (€) ou percentagem (%) e o montante calculado. O detalhe por plataformas e ativos fica na própria parcela.</li>
          <li>Os valores são guardados ao sair de cada campo. Para acabar, passa ao passo <KBD>Fecho</KBD>.</li>
          <li>Um mês fechado não aceita alterações até ser reaberto com <KBD>Reabrir mês</KBD>.</li>
        </OL>
        <H3>Gráficos</H3>
        <P>Toca num ponto do gráfico para ver os valores desse mês. No computador, basta passar o rato.</P>
        <H3>Tablet, campos e layouts</H3>
        <P>Os formulários adaptam as colunas ao espaço disponível no próprio cartão. Janelas e painéis respeitam a largura e a altura do ecrã; tabelas financeiras largas podem ter deslocação horizontal dentro da tabela, sem alargar a página.</P>
        <P>A navegação lateral persistente aparece a partir de 1024 px de largura do ecrã. Os cartões personalizados empilham abaixo de 900 px de largura útil, sem alterar automaticamente as posições guardadas para computador. Guardar um layout no modo compacto continua a aplicar esse layout globalmente, conforme o aviso no editor.</P>
        <P>Para mudar a disposição, usa o botão Editar layout (ícone de grelha) no cabeçalho, junto de mostrar valores e do tema. Existe no Início, na Carteira e no Orçamento; cada cartão, incluindo os indicadores de topo, move-se e redimensiona-se sozinho.</P>
      </>
    ),
  },
  {
    slug: "modo-offline",
    title: "Modo offline e instalação",
    group: "Telemóvel e offline",
    keywords: ["sem internet", "pwa", "ecrã principal", "instalar", "preparar dispositivo", "cifrado", "código"],
    body: (
      <>
        <P>Depois de preparado, o dispositivo permite consultar e editar os dados mesmo sem ligação.</P>
        <H3>Preparar o dispositivo</H3>
        <OL>
          <li>Abre a aplicação no teu endereço HTTPS próprio (a pré-visualização incorporada pode bloquear o armazenamento offline).</li>
          <li>Em <KBD>Definições</KBD>, define um código de acesso com pelo menos 8 caracteres e volta a entrar.</li>
          <li>Em <KBD>Definições</KBD>, separador <KBD>Segurança</KBD>, na secção <KBD>Aplicação no telemóvel e offline</KBD>, toca em <KBD>Preparar este dispositivo</KBD>.</li>
          <li>No menu do navegador, escolhe <KBD>Adicionar ao ecrã principal</KBD> para a abrir como uma aplicação.</li>
        </OL>
        <P>Não prepares dispositivos partilhados. A cópia local fica cifrada e o código é pedido ao abrir uma nova sessão.</P>
        <H3>O que funciona sem internet</H3>
        <UL>
          <li>Consultar os dados já descarregados e as vistas calculadas a partir deles.</li>
          <li>Editar vencimentos e distribuições de meses abertos, incluindo plataformas e ativos.</li>
          <li>Registar despesas.</li>
        </UL>
        <H3>O que exige ligação</H3>
        <UL>
          <li>Criar, duplicar ou eliminar meses; fechar ou reabrir meses.</li>
          <li>Aplicar regras em massa, alterar catálogos, importar ficheiros e verificar dados no servidor.</li>
          <li>Outros tipos de movimento e a edição de movimentos existentes.</li>
        </UL>
        <P>O navegador pode apagar o armazenamento local. Continua a exportar backups JSON regularmente.</P>
      </>
    ),
  },
  {
    slug: "sincronizacao-e-conflitos",
    title: "Sincronização e conflitos",
    group: "Telemóvel e offline",
    keywords: ["sincronizar", "conflito", "rever conflito", "fila", "duplicado", "alterações por sincronizar"],
    body: (
      <>
        <P>As alterações feitas neste dispositivo ficam primeiro numa fila local cifrada e são enviadas ao servidor quando a ligação regressa.</P>
        <UL>
          <li>A sincronização corre sozinha ao voltar a ter internet ou ao regressar à aplicação. Também podes tocar em <KBD>Sincronizar agora</KBD>.</li>
          <li>Cada lote é aplicado por inteiro ou não é aplicado. Repetir o envio não duplica despesas.</li>
          <li>Se os dados do servidor mudaram entretanto, a sincronização pára e nada é perdido: as tuas alterações continuam guardadas no dispositivo.</li>
        </UL>
        <H3>Rever um conflito</H3>
        <OL>
          <li>Toca em <KBD>Rever conflito</KBD> para comparar o valor do servidor com a tua alteração local.</li>
          <li>Se quiseres, usa <KBD>Exportar cópia</KBD> antes de decidir.</li>
          <li>Toca em <KBD>Aplicar valores locais listados</KBD> para reaplicar só os campos mostrados; as restantes alterações do servidor mantêm-se.</li>
          <li>Com <KBD>Cancelar</KBD>, nada é alterado. Meses entretanto fechados continuam protegidos.</li>
        </OL>
      </>
    ),
  },
  {
    slug: "formulas-e-calculos",
    title: "Fórmulas e cálculos",
    group: "Referência",
    keywords: ["fórmula", "cálculo", "runway", "taxa de poupança", "carga fiscal"],
    body: (
      <>
        <P>Estas são as fórmulas efetivamente usadas pela aplicação (correspondem a <code>shared/calc.ts</code>).</P>
        <H3>Rendimento bruto</H3>
        <CODE>{`brutoMes = base + extraordinaria + outrosIrsSs + outrosIrs + isentos`}</CODE>
        <H3>Descontos (modo automático)</H3>
        <CODE>{`ss = (base + outrosIrsSs) × taxaSs
irs = (base + outrosIrs) × taxaIrsBase + outrosIrsSs × taxaIrsExtra
descontos = ss + irs`}</CODE>
        <P>No modo "manual", o valor de descontos é introduzido diretamente e substitui este cálculo.</P>
        <H3>Vencimento líquido</H3>
        <CODE>{`liquido = bruto - descontos - (outrosIrs, se "excluir outros IRS do líquido" estiver ativo)`}</CODE>
        <H3>Valor disponível para distribuir</H3>
        <CODE>{`disponivel = liquido + subsidioRefeicao  (só se "incluir subsídio" estiver ativo)`}</CODE>
        <H3>Por alocar (reconciliação do mês)</H3>
        <CODE>{`despesasTotais = soma(movimentos do tipo "despesa" e "retirada")
alocacoesTotais = soma(alocações fixo/percentagem) + soma(movimentos do tipo "aporte")
porAlocar = disponivel - despesasTotais - alocacoesTotais`}</CODE>
        <P>Transferências entre parcelas não contam para despesas nem para alocações — apenas movem saldo entre parcelas.</P>
        <H3>Taxa de poupança</H3>
        <CODE>{`taxaPoupanca = (alocado a poupança + alocado a investimento) / disponivel`}</CODE>
        <H3>Carga fiscal efetiva</H3>
        <CODE>{`cargaFiscalEfetiva = descontosTotais / brutoTotal`}</CODE>
        <H3>Despesa essencial média e runway</H3>
        <CODE>{`mediaDespesasEssenciais = soma(despesas essenciais nos últimos N meses) / N
runwayMeses = saldoReservaElegivel / mediaDespesasEssenciais`}</CODE>
        <P>N é a janela configurável (3, 6 ou 12 meses) e o saldo elegível é a soma das parcelas marcadas como reserva de emergência.</P>
        <H3>Meses incompletos</H3>
        <P>
          Um mês sem nenhum valor de rendimento preenchido entra nos totais com zero, mas continua a
          contar para a média a menos que seja excluído do filtro de período.
        </P>
      </>
    ),
  },
  {
    slug: "dados-e-backups",
    title: "Definições (dados e backups)",
    group: "Referência",
    keywords: ["exportar", "importar", "restaurar", "validar", "json", "excel"],
    body: (
      <>
        <H3>Exportar</H3>
        <P>Na página <KBD>Definições</KBD>:</P>
        <UL>
          <li><strong>Exportar JSON</strong> — cópia completa e fiel de todos os dados, usada para restauro integral.</li>
          <li><strong>Exportar Excel</strong> — mesma informação em formato de folha de cálculo, organizada por ano, mais uma folha de parcelas.</li>
        </UL>
        <H3>Restaurar e validar</H3>
        <UL>
          <li><strong>Importar/Restaurar</strong> — carrega um ficheiro JSON exportado anteriormente e substitui os dados atuais após confirmação.</li>
          <li><strong>Validar</strong> — verifica a estrutura de um ficheiro antes de restaurar, sem alterar dados.</li>
        </UL>
        <H3>Exportar um backup, passo a passo</H3>
        <StepsEach
          caption="Definições › Backups e importação."
          steps={[
            { text: <>Abre <KBD>Definições</KBD> e o separador <KBD>Backups e importação</KBD>.</>, screen: <ScreenTabs tabs={["Funcionalidades", "Aparência", "Backups e importação", "Segurança"]} on={2} /> },
            { text: <>Carrega em <KBD>Backup JSON</KBD>. <KBD>Exportar Excel</KBD> faz o mesmo numa folha de cálculo.</>, screen: <><ScreenRow><span>Cópia completa</span><ScreenBtn hot>Backup JSON</ScreenBtn></ScreenRow><ScreenRow><span>Folha de cálculo</span><ScreenBtn>Exportar Excel</ScreenBtn></ScreenRow></> },
            { text: <>Guarda o ficheiro num local privado. Contém todos os teus dados em texto simples.</>, screen: <ScreenRow><span>backup-2026-12-10.json</span><ScreenChip ok>✓ Guardado</ScreenChip></ScreenRow> },
          ]}
        />
        <H3>Restaurar a partir de um backup, passo a passo</H3>
        <StepsEach
          caption="Definições › Backups e importação."
          steps={[
            { text: <>Em <KBD>Backups e importação</KBD>, carrega em <KBD>Restaurar backup</KBD> e escolhe o ficheiro JSON.</>, screen: <ScreenRow><span>Ficheiro JSON</span><ScreenBtn hot>Restaurar backup</ScreenBtn></ScreenRow> },
            { text: <>A app pergunta «Substituir tudo por este backup?». Antes de substituir, faz uma cópia de segurança automática do estado atual.</>, screen: <><ScreenRow><span>Substituir tudo por este backup?</span></ScreenRow><div className="flex justify-end gap-1.5"><ScreenBtn>Cancelar</ScreenBtn><ScreenBtn hot>Substituir tudo</ScreenBtn></div></> },
            { text: <>Carrega em <KBD>Substituir tudo</KBD>. Os dados atuais passam a ser os do ficheiro.</>, screen: <ScreenRow><span>Backup restaurado</span><ScreenChip ok>✓ Feito</ScreenChip></ScreenRow> },
          ]}
        />
        <H3>Escolher cor, modo e idioma, passo a passo</H3>
        <StepsEach
          caption="Definições › Aparência. A escolha fica guardada na tua conta."
          steps={[
            { text: <>Abre o separador <KBD>Aparência</KBD>.</>, screen: <ScreenTabs tabs={["Funcionalidades", "Aparência", "Backups e importação", "Segurança"]} on={1} /> },
            { text: <>Escolhe a cor da app e o modo <KBD>Claro</KBD>, <KBD>Escuro</KBD> ou <KBD>Automático</KBD>.</>, screen: <><div className="flex gap-2"><i className="h-5 w-5 rounded-full bg-cyan-600" /><i className="h-5 w-5 rounded-full bg-emerald-600 ring-2 ring-primary" /><i className="h-5 w-5 rounded-full bg-orange-300" /><i className="h-5 w-5 rounded-full bg-violet-400" /></div><ScreenTabs tabs={["Claro", "Escuro", "Automático"]} on={1} /></> },
            { text: <>Escolhe o idioma: <KBD>Português (Portugal)</KBD> ou <KBD>English</KBD>.</>, screen: <ScreenTabs tabs={["Português", "English"]} on={0} /> },
          ]}
        />
        <H3>Ligar ou desligar funcionalidades, passo a passo</H3>
        <P>O que desligas some do menu; os dados ficam guardados.</P>
        <StepsEach
          caption="Definições › Funcionalidades."
          steps={[
            { text: <>Abre o separador <KBD>Funcionalidades</KBD>.</>, screen: <ScreenTabs tabs={["Funcionalidades", "Aparência", "Backups e importação", "Segurança"]} on={0} /> },
            { text: <>Liga ou desliga cada área com o interruptor.</>, screen: <><ScreenRow><span>Parcelas e metas</span><ScreenSwitch on /></ScreenRow><ScreenRow><span>Carteira</span><ScreenSwitch /></ScreenRow></> },
            { text: <>A mudança vale logo. Para voltar, liga outra vez: nada se perde.</>, screen: <ScreenRow><span>Carteira</span><ScreenChip ok>✓ Ligada</ScreenChip></ScreenRow> },
          ]}
        />
        <H3>Boas práticas</H3>
        <P>
          Recomenda-se exportar um backup JSON após alterações relevantes e sempre antes de importar
          dados novos. Guarde as exportações num local privado e protegido — o ficheiro contém todos os
          seus dados financeiros em texto simples.
        </P>
      </>
    ),
  },
  {
    slug: "privacidade-e-seguranca",
    title: "Privacidade e segurança",
    group: "Referência",
    keywords: ["código de acesso", "sessão", "segurança"],
    body: (
      <>
        <H3>Os teus dados</H3>
        <P>
          A aplicação é um espaço privado: os dados residem apenas nesta instância e não são partilhados
          com terceiros pela aplicação. O ficheiro de backup contém todos os teus dados financeiros em texto simples, por isso guarda-o só em locais privados e protegidos (não em partilhas públicas nem em email sem cifra).
        </P>
        <H3>Entrar com uma conta</H3>
        <UL>
          <li>Entras com o <strong>email e a palavra-passe</strong> da tua conta. A palavra-passe tem 12 ou mais caracteres e nunca fica guardada: guarda-se só uma impressão digital dela.</li>
          <li>A sessão dura <strong>24 horas</strong> e fecha-se ao sair. Podes mudar a palavra-passe em <KBD>Definições, separador Segurança</KBD> (pede a atual e fecha as outras sessões).</li>
          <li>Há limite de tentativas falhadas, por endereço e no total, para dificultar quem tenta adivinhar.</li>
          <li>Enquanto não existir nenhuma conta, a app usa um código de acesso. Quando crias a conta, o código deixa de entrar.</li>
        </UL>
        <H3>Esqueci-me da palavra-passe</H3>
        <UL>
          <li>Em «Esqueci-me», escreve o <strong>código de emergência</strong>, o teu email e uma palavra-passe nova. O código fica guardado como segredo no Cloudflare, e não nos dados da app.</li>
          <li>Sem esse código, uma palavra-passe esquecida não se recupera. Guarda-o num sítio seguro e nunca o partilhes.</li>
        </UL>
        <H3>Pessoas e dados separados</H3>
        <UL>
          <li>Só o dono da conta cria e desativa pessoas, em <KBD>Definições, separador Segurança</KBD>.</li>
          <li>Cada pessoa tem a sua própria base de dados: ninguém vê os dados de outra.</li>
        </UL>
        <H3>Cópias e documentação</H3>
        <UL>
          <li>As contas e as sessões não entram nos backups JSON que exportas.</li>
          <li>A cópia para usar sem internet fica cifrada neste dispositivo. Não prepares dispositivos partilhados.</li>
          <li>Esta documentação nunca inclui códigos, valores pessoais, exemplos reais ou dados importados.</li>
        </UL>
      </>
    ),
  },
  {
    slug: "perguntas-frequentes",
    title: "Perguntas frequentes",
    group: "Referência",
    keywords: ["faq", "dúvidas", "erro"],
    body: (
      <>
        <H3>O valor "por alocar" está negativo. O que significa?</H3>
        <P>Foi gasto ou alocado mais do que o valor disponível nesse mês. Reveja as despesas e alocações do mês em causa, ou ajuste a distribuição.</P>
        <H3>Porque é que a taxa de poupança pode passar de 100%?</H3>
        <P>Acontece quando o valor alocado a poupança/investimento no período excede o disponível desse período — normalmente por transferências de saldo acumulado de meses anteriores.</P>
        <H3>Os meses antigos não têm movimentos individuais no drill-down. É um erro?</H3>
        <P>Não. Meses criados antes da funcionalidade de movimentos individuais continuam representados apenas por alocações agregadas por parcela, sem detalhe de transação — por desenho, para não alterar dados históricos retroativamente.</P>
        <H3>Como corrijo um valor de um mês passado?</H3>
        <P>Abra o mês em <KBD>Meses</KBD> e edite os campos de vencimento, distribuição ou movimentos diretamente. Não há bloqueio de edição de meses passados.</P>
      </>
    ),
  },
  {
    slug: "glossario",
    title: "Glossário",
    group: "Referência",
    keywords: ["definições", "termos"],
    body: (
      <>
        <UL>
          <li><strong>Líquido disponível</strong> — vencimento líquido, mais subsídio de refeição se configurado para contar.</li>
          <li><strong>Por alocar</strong> — parte do disponível que ainda não foi gasta nem alocada a nenhuma parcela nesse mês; pode ser negativo.</li>
          <li><strong>Alocação</strong> — regra que define quanto de cada mês vai para uma parcela (a distribuição no Plano do mês), em valor fixo ou percentagem do disponível.</li>
          <li><strong>Parcela</strong> — destino do dinheiro (ex.: Fundos de Emergência, ETFs); tem um tipo (gastos/poupança/investimento) e pode ter uma meta.</li>
          <li><strong>Despesa essencial</strong> — despesa cuja categoria está marcada como essencial (em Organizar › Categorias ou no Orçamento); usada no cálculo de runway.</li>
          <li><strong>Taxa de poupança</strong> — percentagem do disponível que foi alocada a poupança ou investimento.</li>
          <li><strong>Runway</strong> — número de meses que o saldo da reserva de emergência cobriria, ao ritmo médio de despesas essenciais.</li>
        </UL>
      </>
    ),
  },
];
