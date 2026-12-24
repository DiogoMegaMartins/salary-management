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
        <H3>Relatório em PDF</H3>
        <P>
          O botão <KBD>Relatório</KBD> (no Início e no Orçamento) gera uma fotografia em PDF. Em <em>O que incluir</em> escolhes o
          período filtrado (indicadores, orçamento contra o real, parcelas e meses incluídos) ou um <strong>ano completo</strong>
          (resumo contra o ano anterior, mês a mês, parcelas, despesas por categoria e valor da carteira). O ficheiro é criado no teu
          dispositivo e a opção <em>Ocultar valores de património</em> troca os montantes por marcadores.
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
  {
    slug: "notas-de-versao",
    title: "Notas de versão",
    group: "Referência",
    keywords: ["changelog", "versão", "novidades"],
    body: (
      <>
        <H3>1.154.0</H3>
        <UL>
          <li>O estado «Aberto» aparece a verde cheio, como o «Fechado» a vermelho, e no Plano do mês os dois têm o mesmo tamanho.</li>
        </UL>
        <H3>1.153.0</H3>
        <UL>
          <li>Novo lançamento, despesa recorrente e reserva abrem numa janela, com o valor em grande e escolhas em botões.</li>
          <li>O Calendário de pagamentos mostra o que falta sair e o valor em cada dia; o Simulador de metas diz logo o mês em que chegas à meta.</li>
          <li>No Organizar, os filtros e o «Nova» abrem numa janela, também nos Movimentos.</li>
          <li>Parcelas e metas têm a lista e o detalhe do mesmo tamanho; nos Meses, os estados e os botões também.</li>
          <li>O estado «Fechado» aparece a vermelho no Plano do mês e a cor da app escolhe-se em botões como os outros.</li>
        </UL>
        <H3>1.152.0</H3>
        <UL>
          <li>No Plano do mês, «Aberto» ou «Fechado» tem a altura do botão do mês, os botões do Rendimento são mais pequenos e os do modelo ficam à direita.</li>
          <li>Os passos por concluir mostram três pontos, a janela dos ativos ficou igual à das plataformas e o valor a transportar já não abre selecionado.</li>
          <li>No Fecho, «Confirmo» e «Fechar mês» ficam lado a lado e o bloco fica verde quando confirmas.</li>
        </UL>
        <H3>1.151.0</H3>
        <UL>
          <li>No computador, o botão «Este ano» ficou um pouco mais largo.</li>
        </UL>
        <H3>1.150.0</H3>
        <UL>
          <li>O filtro «Este ano» passou para a direita do cabeçalho, junto aos ícones. Os movimentos do período usam a largura toda do ecrã.</li>
        </UL>
        <H3>1.149.0</H3>
        <UL>
          <li>Organizar › Modelos mostra um modelo de cada vez. O mês de origem escolhe-se num calendário (mês e ano) e os botões ficaram mais pequenos, no fundo de cada cartão.</li>
        </UL>
        <H3>1.148.0</H3>
        <UL>
          <li>Os botões para escolher entre poucas opções (por exemplo € ou %, ou Gráfico ou Tabela) têm agora o mesmo estilo em toda a app.</li>
        </UL>
        <H3>1.147.0</H3>
        <UL>
          <li>Os cabeçalhos passam a ter o mesmo tamanho em todas as páginas, com o filtro «Este ano» ao lado do título. Na Ajuda, a versão e a cópia de segurança aparecem no topo da página.</li>
        </UL>
        <H3>1.146.0</H3>
        <UL>
          <li>O ano do IRS Jovem e os dias de aviso das despesas fixas mudam com − e +, sem abrir lista. Os botões de modo de utilização, idioma e modo claro ou escuro têm um visual novo.</li>
        </UL>
        <H3>1.145.0</H3>
        <UL>
          <li>A Ajuda fica como o desenho escolhido: menu curto por assunto, seis cartões, perguntas frequentes e novidades, a toda a largura.</li>
        </UL>
        <H3>1.144.0</H3>
        <UL>
          <li>A entrada da Ajuda mostra as tarefas em cartões, com as perguntas rápidas e as novidades por baixo.</li>
          <li>O assistente passou para o fim da Ajuda, num só botão.</li>
        </UL>
        <H3>1.143.0</H3>
        <UL>
          <li>Na janela do mês, os separadores já não mostram uma barrinha de deslocação.</li>
        </UL>
        <H3>1.142.0</H3>
        <UL>
          <li>Ao fechar o mês pelo assistente, se ficou dinheiro por gastar, ele pergunta quanto queres passar para o mês seguinte.</li>
        </UL>
        <H3>1.141.0</H3>
        <UL>
          <li>O «Por alocar» no Início já conta o dinheiro trazido do mês anterior: com tudo distribuído, deixa de aparecer negativo.</li>
        </UL>
        <H3>1.140.0</H3>
        <UL>
          <li>Ao tocar numa meta no Início, o separador «Resumo» mostra o que falta, o que já tens, o ritmo atual e a data prevista, cada um no seu cartão.</li>
        </UL>
        <H3>1.139.0</H3>
        <UL>
          <li>Definições no computador: menu alinhado e sempre no mesmo sítio, e fórmulas ao lado dos objetivos.</li>
        </UL>
        <H3>1.138.0</H3>
        <UL>
          <li>Ao editar o layout, os botões de repor, cancelar e guardar acompanham a página.</li>
        </UL>
        <H3>1.137.0</H3>
        <UL>
          <li>Ao fechar o mês podes escrever o valor que passa para o mês seguinte e vês quanto fica neste.</li>
        </UL>
        <H3>1.136.0</H3>
        <UL>
          <li>A janela da meta no Início é maior e as submetas já se leem bem.</li>
        </UL>
        <H3>1.135.0</H3>
        <UL>
          <li>No Fecho, o restante já não desconta duas vezes as despesas e os reforços: com o mês todo distribuído deixa de aparecer défice.</li>
        </UL>
        <H3>1.134.0</H3>
        <UL>
          <li>Ao fechar o mês podes escolher quanto do que ficou por gastar passa para o mês seguinte, mesmo com tudo distribuído.</li>
        </UL>
        <H3>1.133.0</H3>
        <UL>
          <li>No editor do mês, os valores calculados ficam alinhados com os campos.</li>
        </UL>
        <H3>1.132.0</H3>
        <UL>
          <li>O IRS Jovem passa a reduzir o IRS calculado, também nos meses que já tinham o ano escolhido. Escreve a taxa de IRS de antes do desconto.</li>
        </UL>
        <H3>1.131.0</H3>
        <UL>
          <li>A janela de uma meta no Início já não estica à largura do ecrã, e saiu a frase «Escolhe uma meta…».</li>
        </UL>
        <H3>1.130.0</H3>
        <UL>
          <li>Distribuição: o cursor já não salta, sem nomes repetidos, cartões do mesmo tamanho, «Restante» nos ativos e detalhes ordenados por valor.</li>
        </UL>
        <H3>1.129.0</H3>
        <UL>
          <li>Distribuir o dinheiro trazido de outro mês já não aparece como excesso.</li>
        </UL>
        <H3>1.128.0</H3>
        <UL>
          <li>Os valores mostram vírgula nas casas decimais em vez de ponto, em toda a app.</li>
        </UL>
        <H3>1.127.0</H3>
        <UL>
          <li>O editor do mês tem tamanho fixo e quatro separadores. Ao fechar um mês podes transportar o restante mesmo sem teres criado o mês seguinte: o valor aparece quando o criares.</li>
        </UL>
        <H3>1.126.0</H3>
        <UL>
          <li>Podes contar com os subsídios de férias e de Natal: liga-os em Definições › Cálculo, num só mês ou em duodécimos. Os meses novos já os trazem no disponível; nos meses já criados, abre o mês e toca em «Usar previsto».</li>
        </UL>
        <H3>1.125.0</H3>
        <UL>
          <li>O Simulador de metas tem uma vista nova, «E se…»: experimenta um aumento ou uma despesa nova e vê quanto sobra por mês e quanto demora cada meta. Nada é guardado.</li>
        </UL>
        <H3>1.124.0</H3>
        <UL>
          <li>Há uma ferramenta nova no Plano do mês, «Calendário de pagamentos» (modo Detalhado): mostra em que dias saem as despesas fixas, se já estão pagas e quanto ainda falta sair. No Início aparece o cartão «Próximos pagamentos».</li>
        </UL>
        <H3>1.123.0</H3>
        <UL>
          <li>O Início passa a mostrar lembretes: salário por distribuir, mês por fechar e despesas fixas a vencer (estas no modo Detalhado). Ligas e desligas cada um em Definições › Funcionalidades, onde também escolhes com quantos dias de antecedência queres o aviso das despesas fixas.</li>
        </UL>
        <H3>1.122.0</H3>
        <UL>
          <li>Ao importar um extrato CSV (Definições › Backups e importação), a pré-visualização mostra cada linha com uma categoria. Quando o ficheiro não a traz, a app sugere uma a partir do que já registaste e de palavras conhecidas; podes trocá-la ou deixar sem categoria antes de importar.</li>
        </UL>
        <H3>1.121.0</H3>
        <UL>
          <li>No Plano do mês, as ferramentas (Gastos do mês, Parcelas e metas, Recorrências e reservas, Simulador de metas e Composição dos totais) passam a estar numa linha «Ferramentas» por baixo dos passos. Tocas na linha, a lista abre ali mesmo, escolhes uma e a lista fecha-se. Já não há botão no cabeçalho nem painel lateral.</li>
        </UL>
        <H3>1.120.0</H3>
        <UL>
          <li>Definições: em vez de seis separadores apertados, há uma lista de áreas em três grupos (Geral, Dados e Segurança), cada uma com uma frase a explicar o que tem. No computador a lista fica à esquerda e a área escolhida abre ao lado; no telemóvel escolhes a área e voltas à lista com «‹ Definições».</li>
        </UL>
        <H3>1.119.0</H3>
        <UL>
          <li>Em Organizar, os cartões deram lugar a uma lista com todas as áreas (Parcelas e metas, Categorias, Plataformas, Tipos, Movimentos e Modelos). No computador a lista fica à esquerda e a área escolhida abre ao lado, sem mudar de página. No telemóvel, tocas numa área e ela abre com «‹ Organizar» para voltar.</li>
        </UL>
        <H3>1.118.0</H3>
        <UL>
          <li>Nas Despesas, os filtros passaram para um botão «Filtros» ao lado da pesquisa. Abre uma janela ao centro do ecrã com «Todos os meses», Categoria, Parcela e Plataforma. Os filtros ativos aparecem por baixo como etiquetas que se tiram com ✕.</li>
        </UL>
        <H3>1.117.0</H3>
        <UL>
          <li>No Plano do mês, as «Mais ferramentas» saíram da lista ao lado dos passos. Agora há um botão «Ferramentas» no topo que abre um painel lateral (no telemóvel, ocupa o ecrã todo) com cartões: ícone, nome e uma frase por ferramenta. Quando abres uma, o botão passa a mostrar o nome dela.</li>
        </UL>
        <H3>1.116.0</H3>
        <UL>
          <li>A janela de uma meta, no Início, abre sempre no meio do ecrã e com o mesmo tamanho (pequena e compacta). Já não muda de tamanho ao passar de «Resumo» para «Submetas»: se houver muita coisa, a lista desliza lá dentro.</li>
        </UL>
        <H3>1.115.0</H3>
        <UL>
          <li>No Início, o cartão do mês deixou de ter o título grande: fica só uma etiqueta «Dezembro 2026 ▾» que abre o calendário de meses, com os dias que faltam ao lado. O valor que ainda podes gastar passa a ser a primeira coisa que se vê.</li>
        </UL>
        <H3>1.114.0</H3>
        <UL>
          <li>No Início, o nome do mês passou a ser o próprio botão para escolher o mês (com uma setinha), em vez de aparecer escrito duas vezes. Por baixo ficam o ano e os dias que faltam.</li>
        </UL>
        <H3>1.113.0</H3>
        <UL>
          <li>O logótipo dentro da app (menu lateral, ecrã de entrada e ecrã de bloqueio) passou a ser o mesmo do ícone novo: um anel com três barras a subir. Antes ainda mostrava o desenho antigo.</li>
        </UL>
        <H3>1.112.0</H3>
        <UL>
          <li>A app tem um ícone novo: um anel com três barras a subir, a traço fino, sobre fundo escuro. Aparece no separador do browser e, se tiveres a app instalada, no ecrã inicial do telemóvel. Se já a tinhas instalada, o ícone novo pode demorar a aparecer, ou só aparecer depois de a reinstalares.</li>
        </UL>
        <H3>1.111.0</H3>
        <UL>
          <li>Ao tocar no ícone da web app instalada no telemóvel, ela abre no Início (antes abria nos Meses). Se já a tinhas instalada, pode ser preciso reinstalá-la para ver a mudança.</li>
        </UL>
        <H3>1.110.0</H3>
        <UL>
          <li>Ao tocar numa meta no Início, abre uma janela com os separadores «Resumo» (valor, o que falta e ritmo) e «Submetas».</li>
          <li>Fechas a janela com o ✕, tocando fora ou com Esc, e ficas no mesmo sítio do Início. Já não abre uma página nova.</li>
        </UL>
        <H3>1.109.0</H3>
        <UL>
          <li>No telemóvel, os botões PT/EN e de mudar o modo da página de entrada ficam com a mesma altura e alinhados.</li>
        </UL>
        <H3>1.108.0</H3>
        <UL>
          <li>Os filtros do Início são agora um só botão, com uma linha que resume o que está escolhido (por exemplo «Este ano» ou «Últimos 6 meses · Lazer»).</li>
          <li>Ao tocar, abre um painel com Período, Tipo e Parcelas; cada linha abre a sua lista. No Período há atalhos de 3, 6 e 12 meses e «Este ano», e por baixo escolhes o ano e os meses.</li>
          <li>«Limpar» aparece no painel quando mudas algum filtro.</li>
        </UL>
        <H3>1.107.0</H3>
        <UL>
          <li>Ao tocar numa meta no Início, abre uma página só com essa meta: o ritmo, o que falta e as submetas.</li>
          <li>O botão «Voltar ao Início» leva-te de volta às metas.</li>
        </UL>
        <H3>1.106.0</H3>
        <UL>
          <li>A Ajuda tem um índice fixo à esquerda (em ecrãs largos): as tarefas, os artigos por grupo e, no artigo aberto, os seus tópicos. Vê-se sempre onde estás e passa-se de um artigo para outro sem voltar atrás.</li>
          <li>No telemóvel a Ajuda fica como estava: a lista de tarefas e artigos na entrada e o botão «Ajuda» para voltar.</li>
        </UL>
        <H3>1.105.0</H3>
        <UL>
          <li>No telemóvel, o botão dos filtros mostra o período, os meses e quantos filtros estão ativos.</li>
          <li>Os filtros ativos aparecem como etiquetas; o × remove só esse filtro e «Limpar tudo» remove todos.</li>
        </UL>
        <H3>1.104.0</H3>
        <UL>
          <li>Com acesso só por código, a app pede o código outra vez ao fim de 30 minutos sem atividade, mesmo com o separador aberto.</li>
          <li>«Desfazer» depois de «Guardar e repetir» apaga também a repetição.</li>
          <li>O «por distribuir» é igual no Plano do mês, no assistente e no Fecho, mesmo com parcelas arquivadas.</li>
          <li>O valor por omissão de uma parcela em euros lê «1.450» como 1450.</li>
        </UL>
        <H3>1.103.0</H3>
        <UL>
          <li>Categorias: «Supermercado» e «supermercado» contam como a mesma categoria em todos os ecrãs e no relatório anual.</li>
          <li>O relatório anual conta nas categorias só as despesas (as retiradas já não entram), como o Orçamento e os Indicadores.</li>
          <li>O ganho ou perda de uma parcela usa o que lá foi posto até à data da avaliação: movimentos feitos depois já não o alteram.</li>
          <li>A «Composição do acumulado» no Fecho soma exatamente a linha que a introduz.</li>
          <li>Trocar a distribuição por plataformas de € para % já não impede de guardar por causa de arredondamentos.</li>
        </UL>
        <H3>1.102.0</H3>
        <UL>
          <li>Histórico da parcela: ao editar um registo há um seletor Entrada/Saída e o valor escreve-se sem sinal. Antes, ao apagar e escrever de novo o valor de uma saída, ela passava a entrada.</li>
        </UL>
        <H3>1.101.0</H3>
        <UL>
          <li>O limite de tentativas de código passa a contar por pessoa (IP real) no Cloudflare, em vez de contar todos como um só.</li>
        </UL>
        <H3>1.100.0</H3>
        <UL>
          <li>Nos relatórios em PDF, nomes com o símbolo </li>
          <li> ou com quebra de linha já não partem as tabelas.</li>
        </UL>
        <H3>1.99.0</H3>
        <UL>
          <li>Nova opção «Descartar alterações por enviar» nas definições da cópia offline, com confirmação. A cópia dos dados mantém-se.</li>
        </UL>
        <H3>1.98.0</H3>
        <UL>
          <li>O valor por dia na página Início conta o dia de hoje.</li>
        </UL>
        <H3>1.97.0</H3>
        <UL>
          <li>A verificação de dados já não conta as percentagens de parcelas fora do mês.</li>
        </UL>
        <H3>1.96.0</H3>
        <UL>
          <li>O total distribuído do mês é o mesmo no ecrã e no fecho, sem 1 cêntimo de diferença.</li>
        </UL>
        <H3>1.95.0</H3>
        <UL>
          <li>O alerta de excesso na distribuição dispara a partir de 1 cêntimo, como no resto da app.</li>
          <li>A sessão com código expira após 30 minutos sem atividade tua; pedidos em segundo plano já não a mantêm aberta.</li>
        </UL>
        <H3>1.94.0</H3>
        <UL>
          <li>Desfazer a remoção de uma despesa repetida volta a ligá-la à repetição, sem aparecer duplicada como pendente.</li>
        </UL>
        <H3>1.93.0</H3>
        <UL>
          <li>A sugestão de distribuição do excedente usa o saldo real de cada parcela.</li>
          <li>Se terminar a sessão falhar, a app avisa em vez de fingir que saiu.</li>
        </UL>
        <H3>1.92.0</H3>
        <UL>
          <li>No Importar CSV, compras com o mesmo dia, valor e categoria mas descrições diferentes já não são tratadas como duplicadas.</li>
        </UL>
        <H3>1.91.0</H3>
        <UL>
          <li>A projeção do ano conta o que já poupaste este mês.</li>
          <li>O runway só usa meses já fechados.</li>
          <li>A janela do runway escolhida nas definições aparece ao abrir o Orçamento.</li>
        </UL>
        <H3>1.90.0</H3>
        <UL>
          <li>Valores como 1.450 passam a ser lidos como 1450 em todos os campos.</li>
          <li>Editar uma saída no histórico de uma parcela mantém-na como saída.</li>
          <li>Sair de um campo de percentagem já não arredonda o valor guardado.</li>
        </UL>
        <H3>1.89.0</H3>
        <UL>
          <li>Em modo offline, valores que o servidor recusaria (percentagem acima de 100 %, dias do mês a mais) são recusados logo, e a fila já não fica presa.</li>
          <li>Se a ligação cai a meio de uma sincronização, o telemóvel reenvia o mesmo lote e as despesas novas seguem depois.</li>
          <li>O botão «Rever conflito» aparece também com a app em inglês.</li>
          <li>Desligar uma parcela do mês offline passa a ter efeito no ecrã.</li>
          <li>Se a cópia offline não abre com o código atual, a app avisa que foi guardada com outro código.</li>
        </UL>
        <H3>1.88.0</H3>
        <UL>
          <li>O Excel e o PDF do relatório mensal saem no idioma escolhido (colunas, folha das parcelas e rodapé das páginas).</li>
        </UL>
        <H3>1.87.0</H3>
        <UL>
          <li>Em inglês, passaram a aparecer traduzidos os avisos e erros que faltavam, o simulador de metas, a importação CSV, os filtros de Organizar › Movimentos, os nomes dos meses e dos dias da semana e as mensagens da cópia offline.</li>
        </UL>
        <H3>1.86.0</H3>
        <UL>
          <li>Na Ajuda, «Plataformas, distribuição e metas avançadas» (onde estão as submetas) e «Definições (dados e backups)» ganharam passos com um desenho em cada passo: criar submeta, registar entrada ou saída, transferir, arquivar, exportar e restaurar backups, aparência e funcionalidades.</li>
        </UL>
        <H3>1.85.0</H3>
        <UL>
          <li>Ao criar uma submeta, o cartão da meta tem o botão «Mudar» para a pôr noutra meta, vendo o progresso de cada uma.</li>
        </UL>
        <H3>1.84.0</H3>
        <UL>
          <li>Ao registar uma despesa, o interruptor «Repetir» faz com que ela volte todos os dias, todas as semanas, todos os meses ou todos os anos, ou à tua medida («a cada 2 semanas», só à segunda e quinta…), com fim opcional. As seguintes aparecem como pendentes no Fecho, e há «Confirmar todas».</li>
          <li>No formulário, as categorias mais usadas aparecem em mosaicos com ícone e cor, e o campo da data já não tem «Hoje» e «Ontem».</li>
        </UL>
        <H3>1.83.0</H3>
        <UL>
          <li>Nas Despesas, o mês escolhe-se num calendário igual ao do Plano do mês, com setas ‹ › para ir ao mês anterior ou seguinte. O mês, o estado, o total e «Nova despesa» ficam todos num só cartão.</li>
        </UL>
        <H3>1.82.0</H3>
        <UL>
          <li>Depois de dividir uma despesa aparece «Desfazer», que volta a juntar as partes na despesa original.</li>
          <li>No telemóvel, o Plano do mês («Mais ferramentas») já não desliza para o lado e os filtros das Despesas ocupam menos espaço. Ao editar uma despesa, o botão de apagar diz «Eliminar».</li>
        </UL>
        <H3>1.81.1</H3>
        <UL>
          <li>No telemóvel, o Orçamento já não desliza para o lado quando há categorias com orçamento. Nas Despesas, os títulos dos dias ficam no nível certo para leitores de ecrã, e as tabelas do Fecho e de «Despesas fora do padrão» podem ser percorridas com o teclado. Se a janela estiver numa versão antiga, aparece um aviso «Há uma versão nova da app» com o botão «Atualizar».</li>
        </UL>
        <H3>1.81.0</H3>
        <UL>
          <li>Podes dividir uma despesa por categorias: ao editá-la, carrega em «Dividir» e reparte o valor (a soma tem de dar o total). A despesa original fica com a primeira parte e nascem as outras, com a mesma data, parcela e descrição.</li>
        </UL>
        <H3>1.80.0</H3>
        <UL>
          <li>Na nova parcela, um cartão mostra como ela vai aparecer e já se define o valor por omissão, a meta (objetivo e prazo) e se é a reserva de emergência.</li>
          <li>Na nova submeta, vês a meta onde entra, escolhes prazos rápidos e a app diz quanto guardar por mês para chegar a tempo e se os objetivos das submetas cabem no da meta.</li>
        </UL>
        <H3>1.79.0</H3>
        <UL>
          <li>O formulário de despesa foi renovado (nas Despesas e no «Registar despesa»): valor em grande, sugestões recentes, categorias à mão, data em atalhos e o efeito no orçamento da categoria. Enter guarda e Ctrl+Enter guarda e adiciona outra.</li>
          <li>Ao editar uma despesa vês o que muda, e podes eliminá-la na própria janela (com «Desfazer» depois).</li>
        </UL>
        <H3>1.78.0</H3>
        <UL>
          <li>No início da Ajuda há «Perguntas rápidas»: toca numa pergunta para ver a resposta, o caminho na app e o botão para o artigo.</li>
          <li>Os artigos «Meses», «Plano do mês e fecho» e «Despesas» têm passos com um excerto do ecrã, com o botão certo realçado.</li>
        </UL>
        <H3>1.77.0</H3>
        <UL>
          <li>A Ajuda foi posta de acordo com a app: os artigos e as tarefas já falam de Rendimento, Distribuição, Fecho, Início e Plano do mês. O artigo «Meses» foi reescrito e o das Despesas ganhou a secção «Por categoria».</li>
        </UL>
        <H3>1.76.0</H3>
        <UL>
          <li>Nas Definições, os separadores já não deslizam para o lado: ficam todos à vista (no telemóvel, em duas linhas quando são mais de quatro).</li>
          <li>O Histórico de alterações tem filtro por tipo e páginas de 10 em 10, com «Anterior» e «Seguinte» no telemóvel.</li>
        </UL>
        <H3>1.75.0</H3>
        <UL>
          <li>Nas Despesas, o painel «Por categoria» mostra quanto gastaste em cada uma (ao lado da lista no computador, numa faixa por cima no telemóvel). Toca numa categoria para filtrar a lista; toca outra vez para tirar o filtro.</li>
          <li>No modo Detalhado, um aviso no topo diz qual a categoria que mais foge ao habitual, com um botão «Ver despesas». O quadro «Despesas fora do padrão» tem agora Gráfico, Tabela ou Ambos.</li>
        </UL>
        <H3>1.74.0</H3>
        <UL>
          <li>Ao abrir o Plano do mês com «Distribuir» ou «Rever», o Fecho mostrava outro mês. Agora a escolha do mês é só uma, no topo (o nome do mês abre um calendário com o estado de cada mês), e manda em toda a página.</li>
          <li>Os passos chamam-se Rendimento, Distribuição e Fecho. No Rendimento vês o total, a diferença face ao mês anterior e de onde vem; no Fecho vês a tabela por parcela, o que acontece ao fechar e carregas em «Fechar mês» depois de confirmar.</li>
          <li>No formulário do mês, os separadores ocupam a largura toda, sem deslocação. Onde se dizia «repartir» ou «dividir», diz-se «distribuir».</li>
        </UL>
        <H3>1.73.0</H3>
        <UL>
          <li>No formulário do mês, o botão para abrir a distribuição passou para uma faixa por baixo, junto de «Fechar» e «Guardar». Mostra quanto falta distribuir, uma barra de progresso e o botão «Distribuir» («Começar a distribuir» num mês novo, «Rever distribuição» num mês fechado).</li>
        </UL>
        <H3>1.72.0</H3>
        <UL>
          <li>O formulário do mês ficou mais simples: o líquido aparece em grande e muda enquanto escreves, e só vês o vencimento base, o valor diário e os dias do subsídio. «Ajustar tudo» abre os outros rendimentos, os descontos e as notas; a etiqueta, o mês e o ano estão em «Etiqueta, mês e ano».</li>
          <li>Num mês fechado, o formulário só se lê e tem um botão para reabrir o mês.</li>
        </UL>
        <H3>1.71.0</H3>
        <UL>
          <li>No telemóvel, os ícones de ocultar valores e de mudar entre modo claro e escuro ficam sempre à direita do cabeçalho, e os botões de cada página à esquerda.</li>
        </UL>
        <H3>1.70.0</H3>
        <UL>
          <li>Meses: os meses aparecem agrupados por ano, do mais recente para o mais antigo. Com o ano fechado vês os totais por baixo do título; aberto, vês a tabela com o estado de cada mês (aberto ou fechado) e a linha de total.</li>
          <li>Novos filtros: pesquisa por mês, ano ou situação, botão Período (vários anos e meses) e ordenação.</li>
          <li>O botão «Dividir valores» passou a «Distribuir» (e «Rever» nos meses fechados). As outras ações (editar, duplicar, fecho, eliminar) estão no menu ⋯.</li>
        </UL>
        <H3>1.69.0</H3>
        <UL>
          <li>No círculo do Início, carregar numa fatia filtra as parcelas, como a legenda: a primeira mostra só essa, as seguintes juntam-se e carregar numa escolhida tira-a.</li>
        </UL>
        <H3>1.68.0</H3>
        <UL>
          <li>No Início, as Metas passaram a ter cartões alinhados: o nome fica sempre na mesma linha e há uma etiqueta com o número de submetas de cada meta.</li>
        </UL>
        <H3>1.67.0</H3>
        <UL>
          <li>No ecrã de entrada, o idioma (PT | EN) passou para o topo do painel esquerdo, ao lado do nome da app, e há agora um botão para mudar entre modo claro e escuro antes de entrar.</li>
        </UL>
        <H3>1.66.0</H3>
        <UL>
          <li>Trabalho interno: o código deixou de ter partes sem descrição de tipos, o que ajuda a apanhar erros mais cedo. Para quem usa, nada muda.</li>
        </UL>
        <H3>1.65.0</H3>
        <UL>
          <li>Trabalho interno: mais partes da app passaram a ter os dados descritos com tipos, para apanhar erros mais cedo. Para quem usa, nada muda.</li>
        </UL>
        <H3>1.64.0</H3>
        <UL>
          <li>Trabalho interno para tornar a app mais segura contra erros: os dados trocados entre a interface e o servidor passam a estar descritos com tipos.</li>
        </UL>
        <H3>1.63.0</H3>
        <UL>
          <li>A Ajuda abre mais depressa: só descarrega os artigos do idioma que estás a usar.</li>
        </UL>
        <H3>1.62.0</H3>
        <UL>
          <li>A app abre mais depressa em português: o inglês só se descarrega quando o escolhes.</li>
        </UL>
        <H3>1.61.0</H3>
        <UL>
          <li>Revisão do inglês (termos uniformizados) e os blocos de código dos artigos da Ajuda passam a poder ser percorridos só com o teclado.</li>
        </UL>
        <H3>1.60.0</H3>
        <UL>
          <li>A cópia diária no Cloudflare passa a guardar também a lista das contas (sem palavras-passe), e a sincronização offline deixou de acumular registos antigos.</li>
        </UL>
        <H3>1.59.0</H3>
        <UL>
          <li>A exportação para CSV neutraliza texto que o Excel leria como fórmula (por exemplo uma nota que comece por «=»), e a divisão recusa percentagens acima de 100.</li>
        </UL>
        <H3>1.58.0</H3>
        <UL>
          <li>O assistente com IA (frases livres) é só do dono da conta, porque usa a chave do servidor. As outras pessoas continuam a usar o assistente normal, por passos.</li>
        </UL>
        <H3>1.57.0</H3>
        <UL>
          <li>As parcelas e as submetas (Meta, Submetas, Histórico, Definições e o registo de movimentos) aparecem agora também em inglês.</li>
        </UL>
        <H3>1.56.0</H3>
        <UL>
          <li>O artigo «Privacidade e segurança» foi atualizado: explica a entrada com conta (email e palavra-passe), a recuperação com o código de emergência, as pessoas com dados separados e o que fica nos backups.</li>
        </UL>
        <H3>1.55.0</H3>
        <UL>
          <li>Mais artigos da Ajuda passam a abrir em tópicos (Começar rapidamente, Meses, Despesas e categorias, Parcelas e metas, Dados e backups e outros). O texto é o mesmo, só reorganizado.</li>
        </UL>
        <H3>1.54.0</H3>
        <UL>
          <li>Em Definições, Funcionalidades e Aparência estão mais compactas (um cartão cada). Os artigos da Ajuda passam a ser listas de tópicos que se abrem e fecham, com «Abrir todos» e «Fechar todos».</li>
        </UL>
        <H3>1.53.0</H3>
        <UL>
          <li>A página da Ajuda ficou só com o painel «O que queres fazer»: tarefas por separadores, com os passos, onde carregar, uma dica e os artigos relacionados, mais as perguntas frequentes. A lista completa de artigos está em «Ver todos os artigos».</li>
        </UL>
        <H3>1.52.0</H3>
        <UL>
          <li>Em Definições, o título dos cartões «Fórmulas usadas» e «Histórico de alterações» é o botão que mostra e esconde o conteúdo. Os cartões dos modos (Funcionalidades e Aparência) ajustam-se à largura da página.</li>
        </UL>
        <H3>1.51.0</H3>
        <UL>
          <li>Os gráficos reagem ao rato e ao dedo: no anel do Início a fatia destaca-se e o centro mostra o valor e a percentagem; nas barras a coluna sob o dedo ganha cor. Em telemóvel, arrasta o dedo de um ponto a outro nos gráficos de «Rendimento e poupança» e da Carteira para ver quanto subiu ou desceu.</li>
        </UL>
        <H3>1.50.0</H3>
        <UL>
          <li>O botão do assistente pode ser arrastado e encosta ao lado mais perto. Se o deslizares para fora do ecrã, vira uma aba fina na borda; toca na aba para o trazer de volta.</li>
        </UL>
        <H3>1.49.0</H3>
        <UL>
          <li>O assistente pergunta, confirma e avisa no idioma escolhido, e percebe «today» e «yesterday» nas datas.</li>
        </UL>
        <H3>1.48.0</H3>
        <UL>
          <li>O histórico de alterações e as categorias e notas que a própria app grava (por exemplo «Distribuição de excedente») aparecem no idioma escolhido, também os registos antigos. O que escreveste tu continua como escreveste.</li>
        </UL>
        <H3>1.47.0</H3>
        <UL>
          <li>Os artigos da Ajuda e as mensagens do servidor (erros, avisos, verificação de dados) também existem em inglês. Escolhe o idioma em Definições › Aparência ou nos botões PT | EN do ecrã de entrada.</li>
        </UL>
        <H3>1.46.0</H3>
        <UL>
          <li>Em inglês, os valores passam a aparecer como «€1,255.00», as datas e os nomes dos meses seguem o inglês, e os relatórios em PDF e a lista de movimentos em CSV saem em inglês. A página inicial da Ajuda também está traduzida; o texto dos artigos ainda não.</li>
        </UL>
        <H3>1.45.0</H3>
        <UL>
          <li>Em inglês já aparecem também Despesas, Orçamento, Organizar, Carteira e Definições. Falta traduzir a Ajuda, as mensagens do servidor e os ficheiros exportados.</li>
        </UL>
        <H3>1.44.0</H3>
        <UL>
          <li>Se escolheres inglês, o Início, o Plano do mês e os Meses já aparecem em inglês. As restantes páginas e a Ajuda continuam em português por agora e vão sendo traduzidas.</li>
        </UL>
        <H3>1.43.0</H3>
        <UL>
          <li>Podes mudar o idioma da app entre português (Portugal) e inglês, em Definições › Aparência ou nos botões PT | EN do ecrã de entrada. Por agora estão traduzidos o ecrã de entrada, o menu e a Aparência; o resto aparece em português até ser traduzido.</li>
        </UL>
        <H3>1.42.0</H3>
        <UL>
          <li>Ao carregar em «Gastos» ou «Por alocar» no Início, abre uma página completa com os movimentos do período e o botão «Voltar ao Início».</li>
          <li>Nas metas do Início, nenhuma vem escolhida: escolhe uma para ver o ritmo e as submetas. O texto dos cartões está mais arrumado.</li>
          <li>Em Definições, as fórmulas e o histórico de alterações abrem e fecham com um botão. Os cartões do modo de utilização e do modo claro/escuro ficaram mais pequenos.</li>
          <li>A Ajuda tem agora uma página de entrada com pesquisa, «O que queres fazer?» e os temas. Cada artigo mostra «Nesta página» e tem Anterior e Seguinte.</li>
        </UL>
        <H3>1.41.1</H3>
        <UL>
          <li>Ecrã de entrada: os cartões da visita já não cortam o texto e a janela de exemplo ficou arrumada. Saiu o texto «Dados de exemplo».</li>
        </UL>
        <H3>1.41.0</H3>
        <UL>
          <li>Ecrã de entrada novo: à esquerda uma pequena visita à app com dados de exemplo, à direita o formulário. Podes mostrar ou esconder a palavra-passe com o botão do olho, e o ecrã avisa quando o Caps Lock está ligado e diz o que falta preencher.</li>
          <li>Nas Definições já não existe o separador Catálogos: os tipos passam a ser geridos em Organizar › Tipos.</li>
          <li>Nos gráficos e nos filtros, carregar numa legenda, num tipo ou numa parcela mostra só esse item. Carregar outra vez volta a mostrar tudo.</li>
        </UL>
        <H3>1.40.0</H3>
        <UL>
          <li>Podes dar acesso a outras pessoas, cada uma com os seus próprios dados. Em Definições › Segurança › Pessoas crias a conta (email e palavra-passe inicial), desativas, ativas ou defines uma palavra-passe nova. Cada pessoa começa com a app vazia e não vê os teus dados, nem tu os dela. Só o dono gere as pessoas.</li>
          <li>Ao abrir um mês para editar, o cursor já não vai logo para a Etiqueta.</li>
          <li>Modelo para os meses novos: no editor do mês, «Guardar como modelo» guarda os valores do recibo (vencimento, taxas, subsídio…). Os meses novos já vêm preenchidos com ele; «Remover modelo» apaga-o.</li>
          <li>Organizar › Modelos reúne todos os modelos num só sítio: o recibo dos meses novos, a divisão pelas parcelas, as despesas que se repetem e a disposição das páginas. Aí vês, editas, repões ou removes cada um.</li>
        </UL>
        <H3>1.39.0</H3>
        <UL>
          <li>Podes entrar com email e palavra-passe. Em Definições › Segurança › Conta de acesso crias a tua conta (primeiro define o segredo de emergência no Cloudflare, como o guia explica). Depois disso o código deixa de entrar, a sessão dura 24 horas, e se te esqueceres da palavra-passe repões com o código de emergência. A cópia offline ainda não está disponível com conta.</li>
        </UL>
        <H3>1.38.1</H3>
        <UL>
          <li>Ao terminar sessão com o login por conta, a app já não mostra o teu email.</li>
        </UL>
        <H3>1.38.0</H3>
        <UL>
          <li>Preparado o login por conta (Cloudflare Access): quando for ligado no Cloudflare, entras com o teu email em vez do código, com sessão de 24 horas. Se a sessão terminar, a app avisa e pede para entrares de novo. Com o login por conta, a cópia offline ainda não está disponível.</li>
        </UL>
        <H3>1.37.0</H3>
        <UL>
          <li>Início: na distribuição média, ao esconder uma parcela na legenda as outras refazem as percentagens e o anel mostra ao centro o total por mês. A percentagem da taxa de poupança deixa de ser azul, e a tabela das parcelas já não tem rolagem lateral.</li>
          <li>Início: as metas são cartões com anel. Carrega numa meta para ver por baixo o ritmo e as submetas, uma por cartão.</li>
          <li>Plano do mês: o detalhe por plataforma abre numa janela com o anel, o que falta distribuir e uma linha por plataforma, com valor, cursor e «N ativos». Podes repartir por valor (€) ou por percentagem, dividir igualmente e usar «+ restante». Os ativos de cada plataforma abrem noutra janela, também por valor ou por percentagem. No cartão da parcela fica só um resumo.</li>
        </UL>
        <H3>1.36.0</H3>
        <UL>
          <li>O botão &quot;Registar despesa&quot; passa a aparecer só no modo Básico e só no Início. Nos outros menus usa o botão de registar desse menu ou volta ao Início.</li>
          <li>Em Organizar › Movimentos vês todos os movimentos de todos os meses, filtras por mês, categoria, parcela e tipo e pesquisas por nota, categoria ou valor.</li>
          <li>Podes escolher vários movimentos (ou todos) e, de uma vez, mudar a categoria, mudar a parcela ou eliminá-los. É tudo ou nada: se algum estiver num mês fechado, nenhum muda. Só funciona com ligação.</li>
        </UL>
        <H3>1.35.1</H3>
        <UL>
          <li>Sem ligação, uma despesa com data num mês que não existe ou está fechado é recusada logo, com uma explicação, em vez de bloquear a sincronização.</li>
          <li>Com percentagens, o fecho do mês já não mostra um défice de 0,01 € que não existia, e os valores arredondam-se sempre da mesma maneira.</li>
          <li>Ao restaurar um backup, a app confirma os valores (taxas, limites, movimentos) como nos ecrãs normais. Um ficheiro editado à mão com valores impossíveis é recusado e nada muda.</li>
          <li>Não se elimina uma categoria que já tem movimentos: arquiva-se.</li>
          <li>O histórico de alterações das metas e submetas passa a mostrar o que mudou ao editar e eliminar.</li>
          <li>Correções de segurança no servidor: depois de várias tentativas falhadas, o acesso fica bloqueado alguns minutos mesmo com o código certo (antes ainda dava para ir adivinhando). A cópia diária para a Cloudflare deixa de falhar quando alguém esgota o limite.</li>
        </UL>
        <H3>1.35.0</H3>
        <UL>
          <li>Em Organizar, as parcelas e metas têm agora a mesma lista das categorias e plataformas: procurar, criar, renomear, arquivar e eliminar. Só se elimina o que não tem movimentos, recorrências nem reservas; o resto arquiva-se. Para mexer em valores e metas há uma ligação para o ecrã completo.</li>
        </UL>
        <H3>1.34.1</H3>
        <UL>
          <li>Restaurar um backup já não apaga o modelo de divisão (plataformas e ativos de cada parcela).</li>
          <li>Duplicar um mês mantém fora do mês as parcelas que estavam fora no original.</li>
          <li>Alterações feitas sem ligação passam a ser validadas como online; a opção &quot;parcela fora deste mês&quot; também é guardada.</li>
        </UL>
        <H3>1.34.0</H3>
        <UL>
          <li>Nos gráficos, carregas num item da legenda para ver só esse; carregas noutro para o juntar e num da escolha para o tirar. Carregar no último que sobra volta a mostrar tudo.</li>
          <li>Novo menu &quot;Organizar&quot; (em Mais): resume as parcelas e metas, as categorias, as plataformas e os movimentos. Em Categorias e Plataformas podes procurar, criar, renomear, arquivar e eliminar. Só se elimina o que não está em uso; o resto arquiva-se.</li>
        </UL>
        <H3>1.33.0</H3>
        <UL>
          <li>No modo Básico, o Início também deixa editar o layout (botão com os quatro quadrados, no topo). Podes mover e redimensionar os cartões e o layout fica guardado.</li>
          <li>Os dois cartões de cima do Início Básico têm sempre a mesma altura, mesmo sem despesas.</li>
        </UL>
        <H3>1.32.2</H3>
        <UL>
          <li>Os cartões dos vários menus ficaram alinhados e com o mesmo aspeto: no Plano do mês, em Parcelas e metas, em Definições e no Orçamento.</li>
          <li>Em Recorrências e reservas, cada campo tem agora o seu nome por cima.</li>
        </UL>
        <H3>1.32.1</H3>
        <UL>
          <li>No Início (modo Detalhado), o cartão do resumo do mês passa a acabar na mesma linha que os cartões pequenos da direita, mesmo com um layout guardado.</li>
        </UL>
        <H3>1.32.0</H3>
        <UL>
          <li>No modo Básico, o Início mostra o valor disponível ao lado de para onde vai o dinheiro (com um anel por categoria), três números do dia a dia (quanto gastaste, quanto podes gastar por dia e a última despesa) e as últimas despesas.</li>
          <li>O cartão de Metas, no modo Detalhado, põe em destaque a meta que mais precisa de atenção, com as submetas, e mostra as outras metas em anéis com o estado de cada uma.</li>
        </UL>
        <H3>1.31.0</H3>
        <UL>
          <li>O Plano do mês ficou mais claro: os 3 passos (Quanto entra, Para onde vai, Fechar o mês) estão numa coluna à esquerda e o que escolhes abre à direita. As outras ferramentas (Gastos do mês, Parcelas e metas, Recorrências e reservas, Simulador de metas, Composição dos totais) estão por baixo.</li>
          <li>Em &quot;Quanto entra&quot; vês o total para repartir, o salário do mês e quanto foi transportado do mês anterior.</li>
          <li>Em &quot;Fechar o mês&quot; há primeiro uma lista do que falta para fechar.</li>
        </UL>
        <H3>1.30.0</H3>
        <UL>
          <li>Dividir passou a chamar-se Plano do mês. O ecrã ficou mais leve, com os 3 passos num só cartão e mais espaço entre os blocos.</li>
          <li>No Início (modo Detalhado), o resumo do mês e os cartões pequenos ficam lado a lado, alinhados na mesma grelha.</li>
          <li>Na barra lateral, &quot;Mais&quot; é agora um botão que mostra e esconde as outras opções. Abre sozinho quando estás numa delas e lembra a tua escolha.</li>
          <li>Ao registar uma despesa, se a categoria ainda não existir, podes criá-la ali mesmo em &quot;+ Criar categoria…&quot;.</li>
        </UL>
        <H3>1.29.0</H3>
        <UL>
          <li>Acessibilidade: a app diz melhor o que cada controlo faz a quem usa leitor de ecrã, tem um botão &quot;Saltar para o conteúdo&quot; no primeiro Tab e respeita o pedido de movimento reduzido do sistema.</li>
        </UL>
        <H3>1.28.0</H3>
        <UL>
          <li>Visual novo em todas as páginas: cabeçalho em faixa suave e cartões mais redondos. No modo Básico, Despesas, Orçamento, Carteira e Definições mostram só o essencial; o Detalhado mostra tudo.</li>
        </UL>
        <H3>1.27.0</H3>
        <UL>
          <li>O Plano do mês (antes Dividir) juntou a divisão do salário, as parcelas e metas e o fecho do mês, com um cartão de 3 passos (salário, repartir, fechar) que mostra onde estás. No modo Básico vês o passo em curso; no Detalhado, todos os separadores. As ligações antigas continuam a funcionar.</li>
        </UL>
        <H3>1.26.0</H3>
        <UL>
          <li>O Painel passou a Início: abre com o valor disponível este mês (gastos planeados menos despesas registadas, e muda para &quot;Gasto acima do planeado&quot; se o ultrapassares) e para onde vai o dinheiro. No modo Básico vês só isto; no Detalhado, também os gráficos de sempre. Ao registar uma despesa escolhes a parcela (por defeito, a de gastos).</li>
        </UL>
        <H3>1.25.0</H3>
        <UL>
          <li>Menu mais simples: Início, Plano do mês e Meses à vista, e o resto em &quot;Mais&quot;. Há agora um botão &quot;Registar despesa&quot; sempre à mão, no fundo de cada página, no modo Básico. O modo (Básico ou Detalhado) escolhe-se em Definições › Funcionalidades; quem já usa a app fica no Detalhado.</li>
        </UL>
        <H3>1.24.0</H3>
        <UL>
          <li>Nova secção Definições › Aparência: escolhe a cor da app (Céu, Sálvia, Pêssego, Lavanda ou Maré) e o modo claro, escuro ou automático. A escolha fica guardada na tua conta. Valores e percentagens a subir ou a descer aparecem a verde, âmbar ou vermelho. A app tem agora uma letra nova, mais redonda.</li>
        </UL>
        <H3>1.23.2</H3>
        <UL>
          <li>Mãozinha ao passar o rato por botões, separadores e interruptores. As barras de separadores já não se sobrepõem ao conteúdo ao descer e, no telemóvel, deslocam só na horizontal. A Divisão deixou de ter o resumo a tapar as parcelas no telemóvel.</li>
        </UL>
        <H3>1.23.1</H3>
        <UL>
          <li>Assistente com IA: também percebe &quot;fechar o mês&quot; (continua desligado até haver chave e ligares a opção).</li>
        </UL>
        <H3>1.23.0</H3>
        <UL>
          <li>Fecho do mês: se sobrar dinheiro, &quot;transportar para o mês seguinte&quot; já vem escolhido (se o mês seguinte existir e estiver aberto). Sem restante, ou em défice, fecha-se o mês sem escolher destino.</li>
          <li>Divisão: o transporte recebido do mês anterior conta no disponível e no &quot;Por distribuir&quot;, com uma nota a dizer quanto é.</li>
          <li>Assistente: nova tarefa &quot;Fechar o mês&quot;.</li>
        </UL>
        <H3>1.22.0</H3>
        <UL>
          <li>Assistente com IA para frases livres (&quot;gastei 40 no supermercado ontem&quot;): pronto mas desligado. Só aparece se o servidor tiver uma chave de API e ligares a opção em Definições › Funcionalidades. A IA só interpreta a frase (nunca vê os teus valores nem grava); tens sempre de confirmar. Limite de 50 pedidos por dia.</li>
        </UL>
        <H3>1.21.0</H3>
        <UL>
          <li>Assistente: um botão flutuante abre uma conversa passo a passo com quatro tarefas: registar o mês, registar uma despesa, distribuir o que sobra e ver como estás este mês. Mostra sempre o que vai gravar e só grava quando confirmas; &quot;Voltar atrás&quot; corrige a resposta anterior. Desliga-se em Definições › Funcionalidades › Assistente.</li>
        </UL>
        <H3>1.20.0</H3>
        <UL>
          <li>Arranque no primeiro uso: uma pergunta (&quot;O que queres acompanhar?&quot;) e a app liga só o que precisas, ou liga tudo. Quem já usava a app não o vê. Em Definições › Funcionalidades há &quot;Repetir o arranque&quot;.</li>
        </UL>
        <H3>1.19.0</H3>
        <UL>
          <li>Divisão renovada: resumo com barra e &quot;Por distribuir&quot;, interruptor &quot;entra neste mês&quot; por parcela, botões − e +, e &quot;Distribuir o que sobra&quot; com pré-visualização.</li>
          <li>Modelo por parcela (valor, plataformas e ativos) para os meses novos: &quot;Guardar como modelo&quot; e &quot;Aplicar modelo&quot; (antes chamavam-se regras).</li>
          <li>Detalhe por plataforma fechado por defeito, com &quot;Por detalhar&quot;.</li>
        </UL>
        <H3>1.18.0</H3>
        <UL>
          <li>Nova página Divisão: a divisão do salário por parcelas e os movimentos de cada mês passam para um menu próprio, com seletor de mês. O editor do mês fica só com o vencimento e mostra um resumo com um botão para abrir a Divisão. No telemóvel, a Carteira passa para &quot;Mais&quot;.</li>
        </UL>
        <H3>1.17.0</H3>
        <UL>
          <li>Novo separador Definições › Funcionalidades: liga ou desliga Divisão do salário, Movimentos, Parcelas e metas, Plataformas e carteira, IRS Jovem e Reconciliação. O que desligas some do menu, do mês e do Painel; os dados ficam guardados e voltam quando ligas de novo. Quem já usava a app continua com tudo ligado.</li>
        </UL>
        <H3>1.16.0</H3>
        <UL>
          <li>Separadores com linha verde em Definições, Fecho e planeamento, editor de Mês e parcelas. Em ecrãs pequenos deslocam na horizontal em vez de quebrar em duas linhas, e ficam fixos no topo em Definições e Fecho.</li>
        </UL>
        <H3>1.15.0</H3>
        <UL>
          <li>Bibliotecas principais atualizadas (React 19, Vite 8, Tailwind 4, Recharts 3, TypeScript 7). Sem alterações às fórmulas nem aos dados.</li>
        </UL>
        <H3>1.14.0</H3>
        <UL>
          <li>Parcelas e metas: lista à esquerda e o detalhe da parcela à direita, com separadores Meta, Submetas, Histórico e Definições.</li>
          <li>&quot;Registar entrada/saída&quot; muda o acumulado (também corrige o total ou transfere para uma submeta); &quot;Registar valor de mercado&quot; só mostra o ganho ou a perda.</li>
          <li>Taxas de câmbio junto de cada submeta noutra moeda. Campos de mês em português em todos os navegadores.</li>
          <li>&quot;Terminar sessão&quot; no menu; versão e último backup passaram para o topo desta página. O ano da comparação anual escolhe-se à mão.</li>
          <li>Cartões vazios ocupam menos espaço no Painel e no Orçamento.</li>
        </UL>
        <H3>1.13.0</H3>
        <UL>
          <li>Carteira: "Valor atual e rentabilidade". Escreves quanto vale cada parcela de poupança ou investimento e vês o ganho ou a perda face ao que lá puseste.</li>
          <li>Relatório anual em PDF (botão <KBD>Relatório</KBD>, em "O que incluir").</li>
          <li>Despesas: pesquisa em todos os meses e "Desfazer" depois de remover.</li>
          <li>Atalhos de teclado (<KBD>?</KBD> mostra a lista) e o estado do último backup no menu lateral.</li>
          <li>Layout: indicadores alinhados, valores com vírgula em Definições e menos espaço vazio. A oferta offline passou para Definições, separador Segurança.</li>
        </UL>
        <H3>1.12.7</H3>
        <UL>
          <li>Comparação mensal e anual: "Total alocado por parcela" passa a ser uma linha normal, com totais e variação, e as parcelas ficam por baixo como subindicadores.</li>
          <li>Campos de parcelas e do editor de mês com nome para leitores de ecrã. Sem alterações às fórmulas nem ao esquema de dados.</li>
        </UL>
        <H3>1.12.6</H3>
        <UL>
          <li>Metas sem saldo inicial: atribuir um aporte a uma submeta já não aumenta o total da meta.</li>
          <li>Editar um aporte ou retirada não pode deixá-lo abaixo do valor atribuído a submetas, nem mudar o seu tipo ou parcela enquanto houver atribuições.</li>
          <li>"Aplicar regras" é tudo ou nada. A verificação de consistência avisa quando a distribuição por plataformas passa o total da parcela.</li>
          <li>Com dois meses do mesmo ano e mês (ex.: "Dezembro" e "Dezembro (subsídio)"), as datas e as recorrências usam o mês aberto.</li>
        </UL>
        <H3>1.12.5</H3>
        <UL>
          <li>Carregamento inicial mais leve: o código da base de dados e da validação deixou de ir no pacote da interface.</li>
          <li>Limpeza interna (código e dependências sem uso) e documentação reorganizada. Sem alterações à interface, às fórmulas nem ao esquema de dados.</li>
        </UL>
        <H3>1.12.4</H3>
        <UL>
          <li>A aplicação passa a exigir Node 24 (antes aceitava Node 20): <code>engines</code>, tipos (<code>@types/node</code> 24) e instruções de instalação atualizados. Sem alterações à interface, às fórmulas nem ao esquema de dados.</li>
        </UL>
        <H3>1.12.3</H3>
        <UL>
          <li>Uma ação que falha (apagar, duplicar, aplicar sugestão) mostra sempre um aviso; se os dados não carregarem, aparece o erro com "Tentar de novo" em vez de ficar a carregar.</li>
          <li>Fechar o editor de mês com alterações por guardar pede confirmação; eliminar um movimento ou uma categoria também.</li>
          <li>Definições: um campo de taxa esvaziado ou sem alteração já não grava 0%.</li>
          <li>Acessibilidade: filtros de Tipo e Parcelas utilizáveis só com o teclado, campos do mês ligados aos rótulos, linhas de parcela do Painel acessíveis por teclado e melhor contraste nos avisos.</li>
          <li>Despesas e Fecho mensal explicam o que fazer quando ainda não há meses.</li>
        </UL>
        <H3>1.12.2</H3>
        <UL>
          <li>Segurança: o código de acesso é verificado antes de ler o corpo dos pedidos; limite de tentativas por IP (IPv6 por /64) e global; a verificação já não bloqueia o servidor.</li>
          <li>Quem já introduziu o código certo não fica trancado por tentativas falhadas de outros no mesmo IP.</li>
          <li>O servidor de desenvolvimento deixa de servir a base de dados e as cópias de segurança.</li>
        </UL>
        <H3>1.12.1</H3>
        <UL>
          <li>Um movimento com data num mês fechado já não é movido para esse mês: o servidor recusa e pede para o reabrir.</li>
          <li>Reconciliação: "Aplicar como lançamentos" usa uma data dentro do mês reconciliado, por isso o mês fecha a zero e o mês seguinte não é afetado.</li>
          <li>Não é possível eliminar uma parcela com alocação em meses fechados (arquiva-se); a divisão do excedente fecha a zero ao cêntimo.</li>
          <li>Categorias comparam-se sem maiúsculas; a projeção anual conta os meses do calendário; as datas de "hoje" usam o fuso local; na comparação com ano fixo, as categorias somam os mesmos meses que os totais.</li>
        </UL>
        <H3>1.12.0</H3>
        <UL>
          <li>Comparação mensal e anual: em <em>Comparar com ano</em> escolhes primeiro o ano e depois os meses; o ano de comparação só mostra os outros anos.</li>
          <li>Em <em>Comparar com mês</em> aparecem primeiro os meses de base (iniciais) e depois os de comparação (finais); a variação lê-se da base para a comparação.</li>
          <li>Removida a opção "ano anterior" do ano de comparação. Sem alterações às fórmulas financeiras nem ao esquema de dados.</li>
        </UL>
        <H3>1.11.0</H3>
        <UL>
          <li>Comparação mensal e anual: escolha do tipo de comparação, dos meses a comparar e do ano de comparação, com a escolha guardada e partilhada entre o Painel e o Orçamento.</li>
          <li>Novas métricas na comparação: rendimento bruto, descontos, carga fiscal efetiva e total por parcela.</li>
          <li>Relatório mensal: a descarga em Markdown foi removida; fica só o PDF.</li>
          <li>Sem alterações às fórmulas financeiras nem ao esquema de dados.</li>
        </UL>
        <H3>1.10.0</H3>
        <UL>
          <li>Ritmo das metas: aviso quando, ao ritmo atual, uma meta não chega ao objetivo na data alvo, com o que seria preciso poupar por mês.</li>
          <li>Comparação com o ano anterior no Painel e no Orçamento (por indicador e por categoria).</li>
          <li>Despesas fora do padrão: categorias do mês escolhido bem acima do habitual.</li>
          <li>Relatório mensal em PDF (deixa de haver descarga em Markdown).</li>
          <li>Rotas da API validadas com esquemas formais: pedidos com campos desconhecidos ou identificadores inválidos são recusados.</li>
          <li>Sem alterações às fórmulas financeiras ou ao esquema de dados.</li>
        </UL>
        <H3>1.9.1</H3>
        <UL>
          <li>Revisão responsiva de campos, formulários, cartões, gráficos, janelas e Ajuda em computador, tablet e telemóvel.</li>
          <li>Submetas no Painel com acumulado, objetivo, valor em falta e progresso; botão independente por meta, recolhido por omissão.</li>
          <li>Layouts personalizados empilhados em espaços compactos e geometria inválida normalizada para a grelha.</li>
          <li>Sem alterações às fórmulas financeiras ou ao esquema de dados. A versão não certifica todos os navegadores ou dispositivos físicos.</li>
        </UL>
        <H3>1.9.0</H3>
        <UL>
          <li>Interface adaptada a telemóvel, com barra de navegação inferior e divisão mensal em cartões.</li>
          <li>Modo offline opcional com cópia local cifrada, fila de alterações e revisão de conflitos.</li>
          <li>Corrigido o erro ao atualizar um mês aberto.</li>
        </UL>
        <H3>P3</H3>
        <UL>
          <li>Catálogo de plataformas e tipos personalizados; backup versão 3 com restauro atómico.</li>
          <li>Distribuição das parcelas mensais por plataformas e por ativos.</li>
          <li>Saldo inicial, ajustes, submetas e conversão manual de moedas.</li>
          <li>Menu Despesas por mês e dia.</li>
        </UL>
        <H3>P2</H3>
        <UL>
          <li>Filtros temporais consistentes entre Painel e Orçamento, com presets e comparação com o período anterior.</li>
          <li>Drill-down de KPIs e gráficos com edição e eliminação de movimentos.</li>
          <li>Relatório mensal arquivável em Markdown, com opção de ocultar valores.</li>
          <li>Centro de ajuda e documentação da aplicação.</li>
        </UL>
        <H3>P1</H3>
        <UL>
          <li>Orçamento por categoria, projeção de final de ano, reserva de emergência/runway e sugestão de distribuição do excedente.</li>
        </UL>
        <H3>P0</H3>
        <UL>
          <li>Base da aplicação: meses, rendimentos, descontos, parcelas, painel e carteira.</li>
        </UL>
      </>
    ),
  },
];
