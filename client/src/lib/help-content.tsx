import { CODE, H3, KBD, OL, P, UL, type HelpSection } from "@/lib/help-parts";

/** Um artigo por cada ponto do menu da Ajuda, pela mesma ordem. */
export const HELP_SECTIONS: HelpSection[] = [
  {
    slug: "rendimentos-e-descontos",
    title: "Rendimento",
    group: "O mês",
    keywords: ["salário", "bruto", "irs", "segurança social", "subsídio de refeição", "líquido", "criar mês"],
    body: (
      <>
        <P>O primeiro passo do mês: quanto entra e quanto sobra para distribuir.</P>
        <H3>Criar o mês</H3>
        <OL>
          <li>Em <KBD>Meses</KBD>, carrega em <KBD>Novo mês</KBD>.</li>
          <li>Preenche o vencimento e os outros rendimentos. Os descontos (Segurança Social e IRS) calculam-se sozinhos, ou escreves tu no modo manual.</li>
          <li>No <KBD>Plano do mês</KBD>, o passo <KBD>Rendimento</KBD> mostra o salário líquido e o valor disponível.</li>
        </OL>
        <H3>Alterar um mês</H3>
        <UL>
          <li>No passo <KBD>Rendimento</KBD>, carrega em <KBD>Alterar salário</KBD>.</li>
          <li>Em <KBD>Meses</KBD>, o menu <KBD>⋯</KBD> deixa editar, duplicar ou eliminar o mês.</li>
          <li>O botão <KBD>Modelo</KBD> guarda o mês como ponto de partida dos meses novos.</li>
        </UL>
        <H3>Subsídio de refeição</H3>
        <P>É um valor por dia. Em <KBD>Definições</KBD> › <KBD>Cálculo</KBD> escolhes se conta para o valor a distribuir.</P>
      </>
    ),
  },
  {
    slug: "parcelas-e-metas",
    title: "Distribuição",
    group: "O mês",
    keywords: ["distribuir", "parcelas", "percentagem", "modelo", "plataformas", "por distribuir"],
    body: (
      <>
        <P>O segundo passo do mês: dar um destino a cada euro, por parcelas (gastos, poupança, investimento).</P>
        <H3>Distribuir o salário</H3>
        <OL>
          <li>No <KBD>Plano do mês</KBD>, abre o passo <KBD>Distribuição</KBD>.</li>
          <li>Escreve o valor de cada parcela, em € ou em %.</li>
          <li>Confirma que o «Por distribuir» chega a 0 €, ou usa <KBD>Distribuir o que sobra</KBD>, que mostra o resultado antes de aplicar.</li>
        </OL>
        <H3>Modelo e meses novos</H3>
        <P><KBD>Guardar como modelo</KBD> guarda a distribuição para os meses novos. <KBD>Aplicar modelo</KBD> repõe-no num mês que já existe.</P>
        <H3>Parcelas e plataformas</H3>
        <P>O interruptor de cada parcela diz se entra nesse mês. Se quiseres, detalhas uma parcela por plataformas e ativos.</P>
      </>
    ),
  },
  {
    slug: "fecho-e-planeamento",
    title: "Fecho",
    group: "O mês",
    keywords: ["fechar mês", "reabrir", "transportar", "recorrências", "reservas", "simulador"],
    body: (
      <>
        <P>O último passo: confirmar o mês e decidir o que acontece ao que sobrou.</P>
        <H3>Fechar o mês</H3>
        <OL>
          <li>No <KBD>Plano do mês</KBD>, abre o passo <KBD>Fecho</KBD> e revê a tabela por parcela.</li>
          <li>Se sobrar dinheiro, escolhe <KBD>Transportar para o mês seguinte</KBD>, <KBD>Reforçar parcela/meta</KBD> ou <KBD>Manter como não atribuído</KBD>.</li>
          <li>Carrega em <KBD>Fechar mês</KBD> e confirma na janela que aparece. Se sobrou dinheiro dos gastos, é aí que escolhes se o levas para o mês seguinte, e quanto.</li>
        </OL>
        <H3>Reabrir um mês</H3>
        <P>Um mês fechado não aceita alterações. No passo <KBD>Fecho</KBD>, escreve o motivo e carrega em <KBD>Reabrir mês</KBD>.</P>
        <H3>Recorrências e reservas</H3>
        <P>No modo Detalhado, em <KBD>Mais ferramentas</KBD>. Uma recorrência cria a despesa quando a confirmas. Uma reserva sugere quanto pôr de lado por mês até ao prazo. Na janela de criar, escolhes a categoria numa lista com pesquisa, onde também crias uma nova.</P>
        <H3>Outras ferramentas</H3>
        <P>Também em <KBD>Mais ferramentas</KBD>: gastos do mês, parcelas e metas, calendário, simulador de metas e composição dos totais.</P>
      </>
    ),
  },
  {
    slug: "despesas-e-categorias",
    title: "Despesas",
    group: "Dinheiro",
    keywords: ["despesa", "categoria", "orçamento", "essencial", "lançamento", "assistente", "dividir"],
    body: (
      <>
        <P>Registar o que gastas e ver para onde vai o dinheiro.</P>
        <H3>Registar uma despesa</H3>
        <UL>
          <li>Em <KBD>Despesas</KBD>, carrega em <KBD>Nova despesa</KBD>. No modo Básico, usa <KBD>Registar despesa</KBD> no Início.</li>
          <li>Se a compra mistura categorias, usa <KBD>Dividir</KBD>.</li>
          <li>Para corrigir ou eliminar, carrega no lápis da despesa.</li>
        </UL>
        <H3>Lançamentos do mês</H3>
        <P>Em <KBD>Gastos do mês</KBD>, <KBD>Novo lançamento</KBD> regista despesas, entradas, saídas e transferências. O tipo e a categoria escolhem-se numa lista com pesquisa; se não existir, crias ali.</P>
        <H3>Categorias e orçamento</H3>
        <P>Cria-as em <KBD>Organizar</KBD> ou no <KBD>Orçamento</KBD>, com um valor por mês e a marca de essencial. No <KBD>Orçamento</KBD> comparas o previsto com o gasto.</P>
        <H3>Ver para onde vai</H3>
        <P>Em <KBD>Despesas</KBD>, toca numa categoria para filtrar. O quadro «Despesas fora do padrão» assinala as que ficaram muito acima do habitual.</P>
        <H3>Assistente</H3>
        <P>O botão redondo no canto do ecrã regista por perguntas e só grava quando confirmas. Desliga-se em <KBD>Definições</KBD> › <KBD>Funcionalidades</KBD>.</P>
      </>
    ),
  },
  {
    slug: "plataformas-e-metas-avancadas",
    title: "Metas",
    group: "Dinheiro",
    keywords: ["meta", "submeta", "carteira", "saldo inicial", "valor de mercado", "reserva de emergência", "moeda"],
    body: (
      <>
        <P>Quanto já juntaste em cada parcela e quanto falta.</P>
        <H3>Criar uma meta</H3>
        <OL>
          <li>Abre <KBD>Organizar</KBD> › <KBD>Parcelas e metas</KBD> e escolhe a parcela.</li>
          <li>Define o valor da meta e, se quiseres, a data alvo.</li>
          <li>O <KBD>Início</KBD> mostra o progresso e avisa quando o ritmo não chega para o prazo.</li>
        </OL>
        <H3>Submetas</H3>
        <P>São partes de uma parcela com saldo próprio (por exemplo, Casa ou uma corretora). Passas dinheiro para elas com «Transferir»; o total não muda.</P>
        <H3>Entradas e valor de mercado</H3>
        <P>«Registar entrada/saída» muda o acumulado. «Registar valor de mercado» só mostra quanto vale numa data e o ganho ou a perda.</P>
        <H3>Reserva de emergência</H3>
        <P>Em <KBD>Definições</KBD> › <KBD>Cálculo</KBD>, carrega no botão das parcelas escolhidas e marca as que contam. O <KBD>Orçamento</KBD> mostra quantos meses cobrem.</P>
        <H3>Carteira</H3>
        <P>A <KBD>Carteira</KBD> mostra a evolução do que foi posto em cada parcela ao longo do tempo.</P>
      </>
    ),
  },
  {
    slug: "dados-e-backups",
    title: "Os teus dados",
    group: "A app",
    keywords: ["backup", "exportar", "restaurar", "relatório", "pdf", "excel", "csv", "palavra-passe", "pessoas", "privacidade"],
    body: (
      <>
        <P>Relatórios, cópias de segurança e quem pode entrar.</P>
        <H3>Criar um relatório</H3>
        <OL>
          <li>Abre <KBD>Definições</KBD> › <KBD>Relatórios</KBD>.</li>
          <li>Escolhe o relatório e de quando.</li>
          <li>Escolhe as partes e o formato: PDF, Excel ou CSV. Podes esconder os valores em euros.</li>
        </OL>
        <H3>Guardar uma cópia</H3>
        <OL>
          <li>Abre <KBD>Definições</KBD> › <KBD>Backups e importação</KBD>.</li>
          <li>Carrega em <KBD>Backup JSON</KBD>.</li>
          <li>Guarda o ficheiro num sítio privado: tem todos os teus dados em texto simples.</li>
        </OL>
        <H3>Restaurar ou importar</H3>
        <P><KBD>Restaurar backup</KBD> substitui tudo pelo ficheiro, depois de confirmares e de fazer uma cópia do que tinhas. «Importar CSV» mostra os erros e duplicados antes de gravar. «Verificar dados» só aponta problemas.</P>
        <H3>Conta e palavra-passe</H3>
        <P>A sessão dura 24 horas. A palavra-passe muda-se em <KBD>Definições</KBD> › <KBD>Segurança</KBD>. Se a esqueceres, usa «Esqueci-me» com o código de emergência; sem ele não se recupera.</P>
        <H3>Pessoas</H3>
        <P>Só o dono da conta cria e desativa pessoas. Cada uma tem os seus dados e não vê os das outras.</P>
      </>
    ),
  },
  {
    slug: "usar-no-telemovel",
    title: "No telemóvel",
    group: "A app",
    keywords: ["iphone", "android", "instalar", "sem internet", "offline", "sincronizar", "conflito"],
    body: (
      <>
        <P>A app no bolso, também sem internet.</P>
        <H3>Navegar</H3>
        <P>A barra em baixo tem <KBD>Início</KBD>, <KBD>Plano do mês</KBD>, <KBD>Meses</KBD> e <KBD>Mais</KBD>, onde estão as outras áreas.</P>
        <H3>Instalar e usar sem internet</H3>
        <OL>
          <li>Em <KBD>Definições</KBD> › <KBD>Segurança</KBD>, toca em <KBD>Preparar este dispositivo</KBD>. Não o faças num aparelho partilhado.</li>
          <li>No menu do navegador, escolhe <KBD>Adicionar ao ecrã principal</KBD>.</li>
        </OL>
        <H3>O que funciona sem internet</H3>
        <P>Consultar, editar o vencimento e a distribuição de meses abertos e registar despesas. Criar ou fechar meses, importar e mudar categorias pede ligação.</P>
        <H3>Sincronizar e conflitos</H3>
        <P>As alterações seguem sozinhas quando a ligação volta. Se os dados do servidor mudaram, nada se perde: <KBD>Rever conflito</KBD> deixa comparar e escolher.</P>
      </>
    ),
  },
  {
    slug: "formulas-e-calculos",
    title: "Referência",
    group: "A app",
    keywords: ["fórmula", "cálculo", "glossário", "taxa de poupança", "carga fiscal", "runway"],
    body: (
      <>
        <P>Como se fazem as contas e o que quer dizer cada palavra.</P>
        <H3>Rendimento e descontos</H3>
        <CODE>{`bruto = base + extraordinaria + outrosIrsSs + outrosIrs + isentos
ss = (base + outrosIrsSs) × taxaSs
irs = (base + outrosIrs) × taxaIrsBase + outrosIrsSs × taxaIrsExtra
liquido = bruto - ss - irs (- outrosIrs, se excluídos do líquido)`}</CODE>
        <H3>Disponível e por distribuir</H3>
        <CODE>{`disponivel = liquido + subsidioRefeicao (se incluído)
porDistribuir = disponivel - despesas e retiradas - distribuição e aportes`}</CODE>
        <H3>Indicadores</H3>
        <CODE>{`taxaPoupanca = (poupança + investimento) / disponivel
cargaFiscal = descontos / bruto
mesesDeReserva = saldo da reserva / média das despesas essenciais (3, 6 ou 12 meses)`}</CODE>
        <H3>Palavras</H3>
        <UL>
          <li><strong>Parcela</strong>: destino do dinheiro (gastos, poupança ou investimento).</li>
          <li><strong>Meta</strong>: valor que queres juntar numa parcela.</li>
          <li><strong>Transporte</strong>: o que sobrou e passou para o mês seguinte; não conta como rendimento.</li>
          <li><strong>Despesa essencial</strong>: de uma categoria marcada como essencial.</li>
        </UL>
      </>
    ),
  },
];
