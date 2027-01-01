import { CODE, H3, KBD, OL, P, UL, type HelpSection } from "@/lib/help-parts";

/** Um artigo por cada ponto do menu da Ajuda, pela mesma ordem. */
export const HELP_SECTIONS_EN: HelpSection[] = [
  {
    slug: "rendimentos-e-descontos",
    title: "Income",
    group: "O mês",
    keywords: ["salary", "gross", "tax", "social security", "meal allowance", "net", "new month"],
    body: (
      <>
        <P>Step one of the month: what comes in and what is left to distribute.</P>
        <H3>Create the month</H3>
        <OL>
          <li>In <KBD>Months</KBD>, choose <KBD>New month</KBD>.</li>
          <li>Fill in your salary and other income. Deductions (social security and income tax) are worked out for you, or you type them in manual mode.</li>
          <li>In <KBD>Monthly plan</KBD>, the <KBD>Income</KBD> step shows net pay and the amount available.</li>
        </OL>
        <H3>Change a month</H3>
        <UL>
          <li>In the <KBD>Income</KBD> step, choose <KBD>Edit salary</KBD>.</li>
          <li>In <KBD>Months</KBD>, the <KBD>⋯</KBD> menu lets you edit, duplicate or delete the month.</li>
          <li>The <KBD>Template</KBD> button saves the month as the starting point for new months.</li>
        </UL>
        <H3>Meal allowance</H3>
        <P>It is a daily amount. In <KBD>Settings</KBD> › <KBD>Calculation</KBD> you choose whether it counts towards the amount to distribute.</P>
      </>
    ),
  },
  {
    slug: "parcelas-e-metas",
    title: "Allocation",
    group: "O mês",
    keywords: ["distribute", "parcels", "percentage", "template", "platforms", "left to distribute"],
    body: (
      <>
        <P>Step two: give every euro a destination, by parcel (spending, savings, investment).</P>
        <H3>Distribute your salary</H3>
        <OL>
          <li>In <KBD>Monthly plan</KBD>, open the <KBD>Distribution</KBD> step.</li>
          <li>Type each parcel's value, in € or %.</li>
          <li>Check that “Left to distribute” reaches €0, or use <KBD>Distribute what is left</KBD>, which shows the result before applying.</li>
        </OL>
        <H3>Template and new months</H3>
        <P><KBD>Save as template</KBD> keeps the distribution for new months. <KBD>Apply template</KBD> puts it back on an existing month.</P>
        <H3>Parcels and platforms</H3>
        <P>Each parcel's switch says whether it takes part that month. You can also break a parcel down by platforms and assets.</P>
      </>
    ),
  },
  {
    slug: "fecho-e-planeamento",
    title: "Closing",
    group: "O mês",
    keywords: ["close month", "reopen", "carry over", "recurring", "reserves", "simulator"],
    body: (
      <>
        <P>The last step: confirm the month and decide what happens to what is left.</P>
        <H3>Close the month</H3>
        <OL>
          <li>In <KBD>Monthly plan</KBD>, open the <KBD>Closing</KBD> step and review the table by parcel.</li>
          <li>If money is left, choose <KBD>Carry over to the next month</KBD>, <KBD>Top up parcel/goal</KBD> or <KBD>Keep as unassigned</KBD>.</li>
          <li>Press <KBD>Close month</KBD> and confirm in the window that appears. If money is left from spending, that is where you choose whether to take it to the next month, and how much.</li>
        </OL>
        <H3>Reopen a month</H3>
        <P>A closed month takes no changes. In the <KBD>Closing</KBD> step, write the reason and choose <KBD>Reopen month</KBD>.</P>
        <H3>Recurring and reserves</H3>
        <P>In Detailed mode, under <KBD>More tools</KBD>. A recurring item creates the expense when you confirm it. A reserve suggests how much to set aside each month until the deadline. When creating one, you pick the category from a searchable list, where you can also create a new one.</P>
        <H3>Other tools</H3>
        <P>Also under <KBD>More tools</KBD>: this month's spending, parcels and goals, calendar, goal simulator and totals breakdown.</P>
      </>
    ),
  },
  {
    slug: "despesas-e-categorias",
    title: "Expenses",
    group: "Dinheiro",
    keywords: ["expense", "category", "budget", "essential", "entry", "assistant", "split"],
    body: (
      <>
        <P>Record what you spend and see where the money goes.</P>
        <H3>Record an expense</H3>
        <UL>
          <li>In <KBD>Expenses</KBD>, choose <KBD>New expense</KBD>. In Basic mode, use <KBD>Record expense</KBD> on Home.</li>
          <li>If a purchase mixes categories, use <KBD>Split</KBD>.</li>
          <li>To fix or delete it, use the pencil on the expense.</li>
        </UL>
        <H3>Month entries</H3>
        <P>In <KBD>Spending for the month</KBD>, <KBD>New entry</KBD> records expenses, money in, money out and transfers. Type and category are picked from a searchable list; if one is missing, create it there.</P>
        <H3>Categories and budget</H3>
        <P>Create them in <KBD>Organise</KBD> or <KBD>Budget</KBD>, with a monthly amount and an essential flag. <KBD>Budget</KBD> compares plan and actual.</P>
        <H3>See where it goes</H3>
        <P>In <KBD>Expenses</KBD>, tap a category to filter. The unusual spending panel flags categories well above normal.</P>
        <H3>Assistant</H3>
        <P>The round button in the corner records things by asking questions and only saves when you confirm. Turn it off in <KBD>Settings</KBD> › <KBD>Features</KBD>.</P>
      </>
    ),
  },
  {
    slug: "plataformas-e-metas-avancadas",
    title: "Goals",
    group: "Dinheiro",
    keywords: ["goal", "sub-goal", "portfolio", "starting balance", "market value", "emergency fund", "currency"],
    body: (
      <>
        <P>How much you have in each parcel and how much is missing.</P>
        <H3>Create a goal</H3>
        <OL>
          <li>Open <KBD>Organise</KBD> › <KBD>Parcels and goals</KBD> and pick the parcel.</li>
          <li>Set the goal amount and, if you like, a target date.</li>
          <li><KBD>Home</KBD> shows progress and warns when your pace will miss the date.</li>
        </OL>
        <H3>Sub-goals</H3>
        <P>Parts of a parcel with their own balance (for example, House or a broker). Move money into them with “Transfer”; the total does not change.</P>
        <H3>Entries and market value</H3>
        <P>“Record inflow/outflow” changes the total saved. “Record market value” only shows what it is worth on a date, and the gain or loss.</P>
        <H3>Emergency fund</H3>
        <P>In <KBD>Settings</KBD> › <KBD>Calculation</KBD>, open the chosen parcels button and tick the ones that count. <KBD>Budget</KBD> shows how many months they cover.</P>
        <H3>Portfolio</H3>
        <P><KBD>Portfolio</KBD> shows how what you put in each parcel grew over time.</P>
      </>
    ),
  },
  {
    slug: "dados-e-backups",
    title: "Your data",
    group: "A app",
    keywords: ["backup", "export", "restore", "report", "pdf", "excel", "csv", "password", "people", "privacy"],
    body: (
      <>
        <P>Reports, backups and who can sign in.</P>
        <H3>Create a report</H3>
        <OL>
          <li>Open <KBD>Settings</KBD> › <KBD>Reports</KBD>.</li>
          <li>Pick the report and the period.</li>
          <li>Pick the parts and the format: PDF, Excel or CSV. You can hide the euro amounts.</li>
        </OL>
        <H3>Save a backup</H3>
        <OL>
          <li>Open <KBD>Settings</KBD> › <KBD>Backups and import</KBD>.</li>
          <li>Choose <KBD>JSON backup</KBD>.</li>
          <li>Keep the file somewhere private: it holds all your data in plain text.</li>
        </OL>
        <H3>Restore or import</H3>
        <P><KBD>Restore backup</KBD> replaces everything with the file, after you confirm and after copying what you had. “Import CSV” shows errors and duplicates before saving. “Check data” only reports problems.</P>
        <H3>Account and password</H3>
        <P>A session lasts 24 hours. Change the password in <KBD>Settings</KBD> › <KBD>Security</KBD>. If you forget it, use the forgot option with the emergency code; without it there is no recovery.</P>
        <H3>People</H3>
        <P>Only the account owner adds and disables people. Each has their own data and cannot see anyone else's.</P>
      </>
    ),
  },
  {
    slug: "usar-no-telemovel",
    title: "On your phone",
    group: "A app",
    keywords: ["iphone", "android", "install", "no internet", "offline", "sync", "conflict"],
    body: (
      <>
        <P>The app in your pocket, even offline.</P>
        <H3>Getting around</H3>
        <P>The bottom bar has <KBD>Home</KBD>, <KBD>Monthly plan</KBD>, <KBD>Months</KBD> and <KBD>More</KBD>, where the other areas are.</P>
        <H3>Install and use offline</H3>
        <OL>
          <li>In <KBD>Settings</KBD> › <KBD>Security</KBD>, choose <KBD>Prepare this device</KBD>. Do not do it on a shared device.</li>
          <li>In the browser menu, choose <KBD>Add to home screen</KBD>.</li>
        </OL>
        <H3>What works offline</H3>
        <P>Reading, editing salary and distribution of open months, and recording expenses. Creating or closing months, importing and changing categories need a connection.</P>
        <H3>Sync and conflicts</H3>
        <P>Changes are sent when the connection returns. If the server data changed, nothing is lost: <KBD>Review conflict</KBD> lets you compare and choose.</P>
      </>
    ),
  },
  {
    slug: "formulas-e-calculos",
    title: "Reference",
    group: "A app",
    keywords: ["formula", "calculation", "glossary", "savings rate", "tax burden", "runway"],
    body: (
      <>
        <P>How the numbers are worked out and what each word means.</P>
        <H3>Income and deductions</H3>
        <CODE>{`gross = base + extraordinary + otherTaxAndSs + otherTaxOnly + exempt
ss = (base + otherTaxAndSs) × ssRate
tax = (base + otherTaxOnly) × baseTaxRate + otherTaxAndSs × extraTaxRate
net = gross - ss - tax (- otherTaxOnly, if excluded from net)`}</CODE>
        <H3>Available and left to distribute</H3>
        <CODE>{`available = net + mealAllowance (if included)
left = available - expenses and withdrawals - distribution and contributions`}</CODE>
        <H3>Indicators</H3>
        <CODE>{`savingsRate = (savings + investment) / available
taxBurden = deductions / gross
reserveMonths = reserve balance / average essential spending (3, 6 or 12 months)`}</CODE>
        <H3>Words</H3>
        <UL>
          <li><strong>Parcel</strong>: where money goes (spending, savings or investment).</li>
          <li><strong>Goal</strong>: the amount you want to reach in a parcel.</li>
          <li><strong>Carry-over</strong>: what was left and moved to the next month; it is not income.</li>
          <li><strong>Essential expense</strong>: from a category marked essential.</li>
        </UL>
      </>
    ),
  },
];
