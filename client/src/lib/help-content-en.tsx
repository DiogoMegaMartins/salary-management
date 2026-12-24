import { ArchitectureDiagram, CODE, H3, KBD, OL, P, ScreenBtn, ScreenChip, ScreenFrame, ScreenPin, ScreenField, ScreenBar, ScreenRow, ScreenSwitch, ScreenTabs, StepsEach, StepsWithScreen, UL, type HelpSection } from "@/lib/help-parts";

/**
 * English version of the help articles. Same slugs, same order and same groups as `HELP_SECTIONS` (the groups keep the
 * Portuguese identifier; the page translates them). Keep both in step when an article changes.
 */
export const HELP_SECTIONS_EN: HelpSection[] = [
  {
    slug: "comecar-rapidamente",
    title: "Getting started",
    group: "Introdução",
    keywords: ["first month", "create month", "quick guide", "setup"],
    body: (
      <>
        <P>The recommended sequence to set up your first month in the app.</P>
        <H3>Record the month</H3>
        <OL>
          <li>Open <KBD>Months</KBD> and create or choose the month to work on.</li>
          <li>Enter the income and deductions; check the available net amount shown.</li>
        </OL>
        <H3>Distribute and record expenses</H3>
        <OL start={3}>
          <li>Open <KBD>Monthly plan</KBD>, step <KBD>Distribution</KBD>, and set the amount (€) or percentage (%) of each parcel (savings, investment, etc.).</li>
          <li>Check that <em>Left to split</em> reaches €0, or use <KBD>Distribute what is left</KBD>.</li>
          <li>Record expenses by category in <KBD>Expenses</KBD> (or with the <KBD>Record expense</KBD> button).</li>
        </OL>
        <H3>Follow up and keep a copy</H3>
        <OL start={6}>
          <li>Look at <KBD>Home</KBD> and review the alerts, the savings rate and the progress of your goals.</li>
          <li>Export a JSON backup regularly in <KBD>Settings, Backups and import tab</KBD>.</li>
        </OL>
        <P>All the content of this page is generic — it does not reflect personal data entered in the app.</P>
      </>
    ),
  },
  {
    slug: "visao-geral",
    title: "Overview",
    group: "Introdução",
    keywords: ["purpose", "monthly flow", "parcels", "net worth"],
    body: (
      <>
        <P>
          Personal Salary Management helps you plan and follow how your monthly net income is distributed between
          spending, savings and investment, month by month.
        </P>
        <H3>Three separate ideas</H3>
        <UL>
          <li><strong>Monthly flow</strong> — the salary and deductions of a specific month, and the net amount available as a result.</li>
          <li><strong>Parcels</strong> — destinations for the available money (e.g. Emergency Funds, ETFs, Monthly Spending), each with an allocation rule (fixed or percentage) and, optionally, a goal.</li>
          <li><strong>Net worth</strong> — the <KBD>Portfolio</KBD> page shows how what was allocated to each parcel has grown over time, not just in the current month.</li>
        </UL>
        <H3>Two ways to record</H3>
        <P>
          Since the version with individual transactions, each month can keep using only aggregated allocations
          (the historical model) or record expenses and contributions as individual entries with a category,
          date and note — both models coexist and are added together in the month's reconciliation.
        </P>
      </>
    ),
  },
  {
    slug: "como-funciona",
    title: "How the app works",
    group: "Introdução",
    keywords: ["architecture", "diagram", "server", "database", "sqlite", "offline", "backup", "security"],
    body: (
      <>
        <P>
          The app is a single piece: the server delivers the screen you see and keeps the data in a SQLite database.
          It does not use external services for your data.
        </P>
        <ArchitectureDiagram />
        <H3>The path of a change</H3>
        <OL>
          <li>When it opens, the interface asks the server for the whole state and works out the totals, charts and goals on screen.</li>
          <li>When you save something (an expense, a month, a balance), the interface sends a request to the server.</li>
          <li>The server checks the access code, validates the request and only then saves it. If something is wrong, it returns a message and saves nothing.</li>
          <li>Once saved, the interface asks for the state again and updates the screen.</li>
        </OL>
        <H3>Without a connection</H3>
        <P>
          With the offline copy on (<KBD>Settings</KBD>), changes made without a connection wait in a queue encrypted with your access code.
          When the connection returns they are sent in a batch; if there are conflicts, the app asks you to review them before applying.
        </P>
        <H3>Protection and copies</H3>
        <UL>
          <li>The access code is stored only as a fingerprint and the number of wrong attempts is limited.</li>
          <li>Requests that change data are validated on the server, which refuses fields it does not know.</li>
          <li>The server makes automatic copies of the database (by default one a day, keeping the last seven). They only protect you if the copies folder survives republishing.</li>
          <li>Export a JSON backup regularly in <KBD>Settings, Backups and import tab</KBD>. It is the copy you keep outside the app.</li>
        </UL>
      </>
    ),
  },
  {
    slug: "painel",
    title: "Home",
    group: "Áreas da aplicação",
    keywords: ["home", "dashboard", "kpi", "charts", "alerts", "period", "comparison"],
    body: (
      <>
        <P>Home summarises the period selected in the filter (month, year, custom range or preset).</P>
        <H3>KPIs</H3>
        <UL>
          <li><strong>Total net</strong> — the sum of the net salary of all the months in the filtered period.</li>
          <li><strong>Monthly average</strong> — total net divided by the number of months in the period.</li>
          <li><strong>Savings rate</strong> — see <a href="#formulas-e-calculos" className="underline underline-offset-2">Formulas and calculations</a>.</li>
          <li><strong>Spending</strong> — the sum of the amounts allocated/entered to the "spending" type parcel in the period. You can click it: it opens a page with the individual transactions that make up the amount.</li>
          <li><strong>Effective tax burden</strong> — total deductions (IRS + Social Security) divided by total gross income.</li>
          <li><strong>Unallocated</strong> — see the formula in <a href="#formulas-e-calculos" className="underline underline-offset-2">Formulas and calculations</a>. You can click it to look into the transactions of the period.</li>
        </UL>
        <H3>Comparison with the previous period</H3>
        <P>
          Whenever the filtered period has an equivalent period immediately before it with the same number of
          months (e.g. "last 3 months" is compared with the 3 months before those), the net, savings rate
          and spending KPIs show the percentage change, with an arrow for up or down.
        </P>
        <H3>Alerts</H3>
        <P>
          An alert appears whenever the "unallocated" amount of a month is negative — that is, more was allocated
          or spent than was available in that month.
        </P>
        <H3>"Parcels in the period" chart</H3>
        <P>Each row of the table can be clicked and opens the individual transactions of that parcel in the filtered period.</P>
        <H3>Goals and sub-goals</H3>
        <P>In the Goals card, nothing is selected at first: choose a goal to see its pace and sub-goals; click it again to close the detail. Opening a goal does not open the others.</P>
        <P>Sub-goals show the amount saved, the target, the amount still missing and the progress, in their own currency. A warning identifies incomplete conversions; expanding or collapsing changes no data and does not duplicate the totals.</P>
        <H3>Goal pace</H3>
        <P>
          When a goal has a target and a <KBD>Target date</KBD>, the Goals card compares the pace of the last 3 months with the deadline.
          If, at that pace, the target only arrives after the deadline, a notice says in which month it arrives and how much you would need to
          save per month to arrive on time. It also warns when there are no recent contributions or the deadline has passed. Goals off
          pace are summarised in a strip at the top of Home. Without a target date, the goal shows only the estimated time.
        </P>
        <H3>Monthly and yearly comparison</H3>
        <P>
          It compares net pay, gross income, deductions, tax burden, spending, savings, the savings rate and the total per
          parcel. The first button, <em>Comparison type</em>, has two options: <em>Compare with year</em> and <em>Compare with month</em>.
        </P>
        <UL>
          <li><strong>Compare with year:</strong> the second button lists the years first and, below them, the months of the chosen year (with <em>Select all</em> or <em>Clear selection</em>). The third button lists only the other years. The table only appears once you choose the comparison year: there is no default year.</li>
          <li><strong>Compare with month:</strong> you choose a year, then the <em>Base (earlier)</em> months and then the <em>Comparison (later)</em> ones. The change goes from the base to the comparison; with different sizes, it compares monthly averages.</li>
          <li><strong>Memory:</strong> your choice is kept on this device and also applies in the Budget. <em>Reset</em> goes back to the months of the filter and clears the comparison year.</li>
        </UL>
        <P>If none of the chosen months has a match in the comparison year, the card explains why.</P>
        <H3>Unusual expenses</H3>
        <P>
          It is on the Expenses page, in the «Unusual expenses» card (shown as Chart, Table or Both), and looks at the month chosen there. In Detailed mode, a notice at the top also appears when a category goes beyond the usual. It flags categories that went well above the usual: more than twice
          the spread of the previous 12 months, at least 1.5 times the average and above €20. A category with no spending in the previous
          months shows as <em>New</em> from €40. At least 3 previous months with data are needed.
        </P>
        <H3>PDF report</H3>
        <P>
          The <KBD>Report</KBD> button (on Home and in the Budget) creates a PDF snapshot. Under <em>What to include</em> you choose the
          filtered period (indicators, budget against actual, parcels and the months included) or a <strong>whole year</strong>
          (summary against the previous year, month by month, parcels, spending by category and portfolio value). The file is created on your
          device and the <em>Hide net worth values</em> option replaces the amounts with markers.
        </P>
      </>
    ),
  },
  {
    slug: "meses",
    title: "Months",
    group: "Áreas da aplicação",
    keywords: ["create month", "duplicate", "finish", "edit"],
    body: (
      <>
        <P>The <KBD>Months</KBD> page lists all the months recorded, grouped by year. Each year's header shows the totals.</P>
        <H3>Find a month</H3>
        <UL>
          <li><strong>Search</strong> — type to filter; the tags (month, year, status) help narrow it down.</li>
          <li><strong>Period</strong> — choose the years and months to show.</li>
          <li><strong>Sort</strong> — changes the order of the list.</li>
        </UL>
        <H3>Create and edit</H3>
        <UL>
          <li><strong>Create</strong> — the "New month" button at the top of the page.</li>
          <li><strong>Status</strong> — each month is <em>Open</em> or <em>Closed</em>. The <KBD>Distribute</KBD> button opens that month's Monthly plan (on a closed month it is called <KBD>Review</KBD>).</li>
          <li><strong>Edit</strong> — in the month's <KBD>⋯</KBD> menu, «Edit salary» (or «View salary» if it is closed). The form shows the net amount prominently and four tabs: Salary, Other income, Deductions and Notes. The pencil next to the title changes the label, month and year; the <KBD>Template</KBD> button saves or removes the template for new months. Below, a strip says what is left to distribute and has the <KBD>Distribute</KBD> button. A closed month is read-only, with <KBD>Reopen month</KBD>.</li>
        </UL>
        <H3>Distribute a month</H3>
        <StepsWithScreen
          caption="Months appear as rows; the «Distribute» button sits at the right of the month."
          steps={[
            <>Open <KBD>Months</KBD> and find the month (by name, year or status).</>,
            <>Press <KBD>Distribute</KBD>, at the right of the month's row.</>,
            <>In the Monthly plan, go to the <KBD>Distribution</KBD> step and bring «Left to distribute» to zero.</>,
          ]}
        >
          <ScreenFrame>
            <ScreenRow><b>August</b><ScreenChip ok>✓ Open</ScreenChip><ScreenBtn hot>Distribute</ScreenBtn></ScreenRow>
            <ScreenRow soft><b>July</b><ScreenChip ok>✓ Open</ScreenChip><ScreenBtn>Distribute</ScreenBtn></ScreenRow>
            <ScreenPin n={2} className="-top-2 right-3" />
          </ScreenFrame>
        </StepsWithScreen>
        <H3>Duplicate, close and delete</H3>
        <P>In each month's <KBD>⋯</KBD> menu: <strong>Duplicate</strong> copies income and distribution as a starting point for the next month; <strong>Month closing</strong> opens the Closing step in the Monthly plan; <strong>Delete</strong> removes the month.</P>
        <H3>Review the reconciliation</H3>
        <P>The month's reconciliation shows the status (zero, surplus or deficit) and, when there is a relevant surplus, suggests an editable distribution before applying.</P>
      </>
    ),
  },
  {
    slug: "rendimentos-e-descontos",
    title: "Income and deductions",
    group: "Áreas da aplicação",
    keywords: ["gross salary", "irs", "social security", "meal allowance", "net"],
    body: (
      <>
        <H3>Income fields</H3>
        <P>Each month stores the following income fields:</P>
        <UL>
          <li><strong>Base salary</strong> (<code>base</code>)</li>
          <li><strong>Extra pay</strong> (<code>extraordinaria</code>)</li>
          <li><strong>Other income subject to IRS and SS</strong> (<code>outrosIrsSs</code>)</li>
          <li><strong>Other income subject to IRS only</strong> (<code>outrosIrs</code>)</li>
          <li><strong>Exempt income</strong> (<code>isentos</code>)</li>
        </UL>
        <H3>Deductions</H3>
        <P>
          Deductions (Social Security and IRS) can be worked out automatically from configurable rates,
          or entered by hand when the month's mode is "manual".
        </P>
        <H3>Meal allowance</H3>
        <P>
          The meal allowance is daily and can, optionally, count towards the available amount to distribute (configurable in Settings › Calculation).
        </P>
      </>
    ),
  },
  {
    slug: "despesas-e-categorias",
    title: "Expenses and categories",
    group: "Áreas da aplicação",
    keywords: ["category", "monthly budget", "essential", "transactions", "transaction"],
    body: (
      <>
        <H3>Create categories</H3>
        <P>
          Categories are created in <KBD>Organise › Categories</KBD> or directly on the <KBD>Budget</KBD> page,
          with a name, a monthly budget and an essential/non-essential mark.
        </P>
        <H3>Record an expense</H3>
        <P>
          In <KBD>Expenses</KBD> press «New expense» (or, in Basic mode, «Record expense» on Home). Type the amount, choose the category (the most used
          and your favourites are at hand) and, if you like, a recent suggestion fills in the description and category. If the category has a budget, you see
          how much was spent and how much is left afterwards. <KBD>Enter</KBD> saves; <KBD>Ctrl+Enter</KBD> saves and adds another; right after, «Undo»
          appears. To fix one, press the pencil on the expense: you see what changes and can delete it right there. If a purchase mixes categories, press «Split» and divide the amount across categories.
        </P>
        <H3>Filter by category</H3>
        <StepsWithScreen
          caption="The «By category» panel: each row shows how much you spent; the ones above the usual have a warning."
          steps={[
            <>Open <KBD>Expenses</KBD> and choose the month.</>,
            <>In the <KBD>By category</KBD> panel, press a category to see only those expenses.</>,
            <>Press it again (or «Show all», in the notice) to clear the filter.</>,
          ]}
        >
          <ScreenFrame>
            <ScreenRow><span>Groceries</span><b className="tnum">€310.00</b></ScreenRow>
            <ScreenRow><span className="font-semibold text-primary">Restaurants ⚠</span><b className="tnum">€132.00</b></ScreenRow>
            <ScreenRow soft><span>Transport</span><b className="tnum">€95.00</b></ScreenRow>
            <ScreenPin n={2} className="top-9 -right-2" />
          </ScreenFrame>
        </StepsWithScreen>
        <H3>See where the money goes</H3>
        <P>
          On the <KBD>Expenses</KBD> page, the <KBD>By category</KBD> panel shows the weight of each category; tap one to filter the list.
          In Detailed mode, a notice at the top says when a category goes beyond the usual.
        </P>
        <H3>Essential expenses</H3>
        <P>
          Categories marked as essential count towards the average essential spending
          used in the emergency reserve runway.
        </P>
      </>
    ),
  },
  {
    slug: "parcelas-e-metas",
    title: "Parcels and goals",
    group: "Áreas da aplicação",
    keywords: ["allocation", "goal", "progress", "forecast"],
    body: (
      <>
        <H3>What a parcel is</H3>
        <P>
          Each parcel has a type (spending, savings or investment), a default allocation rule
          (fixed amount or percentage of the available amount) and, optionally, a target amount and a target date.
          You distribute the money across the parcels in <KBD>Monthly plan</KBD>, step <KBD>Distribution</KBD>; you manage parcels and goals
          in <KBD>Monthly plan › More tools › Parcels and goals</KBD> or in <KBD>Organise › Parcels and goals</KBD>.
        </P>
        <H3>How the accumulated amount is worked out</H3>
        <P>
          A parcel's accumulated amount is the sum of everything allocated to it over the months (the history).
          If you set a starting balance, it becomes: starting balance + contributions from the reference date's month
          (inclusive) + contributions and withdrawals recorded since that date + adjustments. Without a starting balance, the
          value is still exactly the history.
        </P>
        <H3>Goal progress</H3>
        <P>
          Progress shows the accumulated amount as a percentage of the
          goal set. The details are in &quot;Platforms, distribution and advanced goals&quot;.
        </P>
      </>
    ),
  },
  {
    slug: "plataformas-e-metas-avancadas",
    title: "Platforms, distribution and advanced goals",
    group: "Áreas da aplicação",
    keywords: ["platform", "distribute", "assets", "starting balance", "adjustment", "sub-goal", "currency", "rate", "expenses"],
    body: (
      <>
        <H3>Catalogue of platforms and types</H3>
        <P>
          In Organise you create, rename, archive and delete platforms (Platforms) and custom parcel and transaction types (Types). Names are
          unique regardless of capital letters, accents or extra spaces. A platform in use can only be archived: it stays
          in the history but stops appearing in new selections. Custom types inherit the base behaviour
          (spending, savings, investment; expense, money in, transfer, adjustment), so the indicators do not change.
        </P>
        <H3>Assistant</H3>
        <P>
          The round button in the corner of the screen opens the assistant. Choose a task and answer the questions: type amounts like 1450 or 12.99, and dates like 22/11 or
          22/11/2026 (or use &quot;Today&quot; and &quot;Yesterday&quot;). Before saving it shows an &quot;I am going to record…&quot; card with what will happen; it only saves when you press
          Confirm. Esc closes the assistant. If you do not want it, turn it off in Settings › Features.
        </P>
        <H3>AI assistant (optional)</H3>
        <P>
          If the server has an Anthropic API key and you turn on &quot;AI assistant&quot; in Settings › Features, the assistant gets a box where you can write sentences
          like &quot;I spent 40 on groceries yesterday&quot;. The sentence, today's date and the names of the categories leave the app for Anthropic; your amounts and balances never do. The AI only fills in the
          fields: the confirmation card is the same and nothing is saved unless you confirm. There is a limit of 50 requests a day. How to turn it on: <KBD>docs/ASSISTENTE-IA.md</KBD>.
        </P>
        <H3>Distributing the salary across parcels</H3>
        <P>
          In the <KBD>Monthly plan</KBD>, step <KBD>Distribution</KBD>, the summary shows the available amount, a bar with the weight of each parcel and what is left to distribute (in green, &quot;All distributed&quot;).
          Each parcel has an &quot;takes part this month&quot; switch: if it is left out, it does not count, but the amount is kept for when it comes back.
          Adjust with − and + or by typing, in € or in %. &quot;Distribute what is left&quot; shows the result before applying (all to one parcel, or in proportion).
        </P>
        <H3>Template for new months</H3>
        <P>
          &quot;Save as template&quot; keeps, per parcel, whether it takes part, the amount, the platforms and the assets of the open month. A new month is born with the template applied;
          &quot;Apply template&quot; also restores it in an existing month (it asks for confirmation if the month already has a distribution). A duplicated month copies the source month, not the template.
        </P>
        <H3>Detail by platform (month)</H3>
        <P>
          In each parcel, &quot;Detail by platform&quot; (optional) distributes a parcel's amount across
          platforms, by amount (€) or by percentage, never both at the same time. Without rows, the whole amount stays in the
          parcel; a partial distribution shows the remainder; exceeding the total blocks saving. In percentage, the
          amounts are recalculated when the parcel changes; in amount, reducing the parcel below the sum requires fixing it first.
          Rounding in cents by running total: distributed + remaining = total.
        </P>
        <H3>Distribution by assets</H3>
        <P>
          Inside each distributed platform you can list assets or classes with a name, percentage and note. The amount is
          calculated on the platform's amount and cannot be edited. The sum cannot exceed 100%; what is missing stays
          undistributed. There is no price, quantity or quote.
        </P>
        <H3>Goal, sub-goals, history and settings</H3>
        <P>In Parcels and goals (in <KBD>Monthly plan › More tools</KBD> or in <KBD>Organise</KBD>), choose a parcel from the list. The detail has these tabs:</P>
        <UL>
          <li><strong>Goal:</strong> accumulated amount (what you put in), goal and target date, progress and where the total comes from. &quot;Record money in/out&quot; and &quot;Record market value&quot; buttons.</li>
          <li><strong>Money in/out:</strong> money that came in or went out outside the monthly distribution; it changes the accumulated amount. &quot;Correct total&quot; records the difference to the total you type. &quot;Transfer&quot; moves money between the main goal and a sub-goal (in the same currency) without changing the total.</li>
          <li><strong>Market value:</strong> what the parcel is worth on a date (e.g. the broker balance). It does not change the accumulated amount; it shows the gain or loss against what you put in up to that date. It also appears in the Portfolio.</li>
          <li><strong>Sub-goals:</strong> parts of the parcel with their own balance, marked as Target (e.g. House) or Platform (e.g. XTB), with a currency, target and deadline. Monthly allocations stay in &quot;undistributed&quot; until you transfer them. Contributions and withdrawals from Expenses can be split across sub-goals.</li>
          <li><strong>Currencies:</strong> for a sub-goal in another currency, the rate (1 currency = rate × euros) appears next to it, with &quot;update&quot;. Without a rate, the sub-goal is left out of the total, which is marked as incomplete.</li>
          <li><strong>History:</strong> starting balance, money in, money out and market values of the parcel, from newest to oldest. The pencil edits amount, date and note; the bin removes.</li>
          <li><strong>Settings:</strong> name, colour, type, distribution rule, platforms and starting balance (what was already there before a date: the month of that date and the following ones count as new). Archive and Delete are here.</li>
        </UL>
        <P>These distributions and balances are planning: they do not create transactions or positions in the Portfolio.</P>
        <H3>Create a sub-goal, step by step</H3>
        <StepsEach
          caption="Parcels and goals › parcel › Sub-goals."
          steps={[
            { text: <>Choose the parcel and open the <KBD>Sub-goals</KBD> tab. Press <KBD>New sub-goal</KBD>.</>, screen: <><ScreenTabs tabs={["Goal", "Sub-goals", "History", "Settings"]} on={1} /><ScreenRow><span>House</span><ScreenBtn hot>New sub-goal</ScreenBtn></ScreenRow></> },
            { text: <>Type the name and the target. If the sub-goal belongs in another goal, press <KBD>Change</KBD> on the «Goal» card.</>, screen: <><ScreenRow><span>Goal</span><span className="flex items-center gap-1.5">Savings<ScreenBtn>Change</ScreenBtn></span></ScreenRow><ScreenField label="Name" value="House" /><ScreenField label="Target" value="€20,000" /></> },
            { text: <>Press <KBD>Save</KBD>. The sub-goal shows up in the list, with its progress bar.</>, screen: <><ScreenRow><span>House</span><ScreenChip>0 of €20,000</ScreenChip></ScreenRow><ScreenBar pct={6} /><div className="flex justify-end"><ScreenBtn hot>Save</ScreenBtn></div></> },
          ]}
        />
        <H3>Record money in or out, step by step</H3>
        <P>For money that came in or went out outside the monthly distribution.</P>
        <StepsEach
          caption="The parcel’s Goal tab."
          steps={[
            { text: <>On the <KBD>Goal</KBD> tab, press <KBD>Record inflow/outflow</KBD>.</>, screen: <><ScreenTabs tabs={["Goal", "Sub-goals", "History", "Settings"]} on={0} /><ScreenRow><span>Saved so far</span><b>€1,250</b></ScreenRow><div className="flex gap-1.5"><ScreenBtn hot>Record inflow/outflow</ScreenBtn></div></> },
            { text: <>Choose <KBD>Inflow</KBD> or <KBD>Outflow</KBD>, the amount and the date.</>, screen: <><ScreenTabs tabs={["Inflow", "Outflow"]} on={0} /><ScreenField label="Amount" value="€200" /><ScreenField label="Date" value="10/12" /></> },
            { text: <>Save. The total changes and the entry is kept in <KBD>History</KBD>.</>, screen: <><ScreenRow><span>Saved so far</span><b>€1,450</b></ScreenRow><ScreenRow><span>Inflow · 10/12</span><span>+€200</span></ScreenRow><div className="flex justify-end"><ScreenBtn hot>Save</ScreenBtn></div></> },
          ]}
        />
        <H3>Transfer to a sub-goal, step by step</H3>
        <P>Moves money from one place to another inside the parcel. The total does not change.</P>
        <StepsEach
          caption="Sub-goals tab, in the same currency."
          steps={[
            { text: <>On the <KBD>Sub-goals</KBD> tab, see how much is «unallocated».</>, screen: <><ScreenRow><span>Unallocated</span><b>€400</b></ScreenRow><ScreenRow><span>House</span><b>€0</b></ScreenRow></> },
            { text: <>Press <KBD>Transfer</KBD> and choose the source, the destination and the amount.</>, screen: <><ScreenField label="From" value="Unallocated" /><ScreenField label="To" value="House" /><ScreenField label="Amount" value="€400" /></> },
            { text: <>Confirm. The parcel total stays the same; only the split changed.</>, screen: <><ScreenRow><span>Unallocated</span><b>€0</b></ScreenRow><ScreenRow><span>House</span><b>€400</b></ScreenRow></> },
          ]}
        />
        <H3>Archive a parcel, step by step</H3>
        <P>Archiving keeps the history and takes the parcel out of new months.</P>
        <StepsEach
          caption="The parcel’s Settings tab."
          steps={[
            { text: <>Open the parcel’s <KBD>Settings</KBD> tab.</>, screen: <><ScreenTabs tabs={["Goal", "Sub-goals", "History", "Settings"]} on={3} /><ScreenField label="Name" value="Trips" /></> },
            { text: <>Press <KBD>Archive</KBD>. <KBD>Delete</KBD> also removes the allocations, so use it only if you are sure.</>, screen: <div className="flex gap-1.5"><ScreenBtn hot>Archive</ScreenBtn><ScreenBtn>Delete</ScreenBtn></div> },
            { text: <>The parcel no longer appears in new months; its history stays saved.</>, screen: <ScreenRow soft><span>Trips</span><ScreenChip>Archived</ScreenChip></ScreenRow> },
          ]}
        />
        <H3>Expenses by month and day</H3>
        <P>
          The Expenses menu shows the month's transactions grouped by day, with daily and monthly totals. It is the same list as in
          Months: editing in one view updates the other. Changing the date moves the record to the right month (the month must exist).
          The total includes expenses and withdrawals and leaves out transfers and contributions. Refunds are not offset automatically.
        </P>
      </>
    ),
  },
  {
    slug: "orcamento-e-alertas",
    title: "Budget and alerts",
    group: "Áreas da aplicação",
    keywords: ["actual", "deviation", "alert threshold"],
    body: (
      <>
        <H3>Budget against actual</H3>
        <P>
          The "Budget vs. actual by category" table compares the monthly budget set in each
          category with the actual sum of the expenses of that category in the filtered period.
        </P>
        <UL>
          <li><strong>Budget</strong> — the monthly amount set on the category.</li>
          <li><strong>Actual</strong> — the sum of the expenses with that category in the period.</li>
          <li><strong>Deviation</strong> — actual minus budget, in euros and as a percentage.</li>
          <li><strong>Alert</strong> — flagged when the percentage deviation reaches or exceeds the configured threshold (10% by default).</li>
        </UL>
        <H3>Look into a deviation</H3>
        <P>To look into a deviation, use the transactions page for the period, which opens when you click the Spending or Unallocated card on Home, or a parcel.</P>
        <H3>Monthly and yearly comparison</H3>
        <P>
          At the bottom, the Budget shows spending by category against the same months of the year you choose (with the change in euros and as a
          percentage), using the choice made on Home. Categories that went beyond the usual are on the Expenses page.
        </P>
      </>
    ),
  },
  {
    slug: "fecho-e-planeamento",
    title: "Monthly plan and closing",
    group: "Áreas da aplicação",
    keywords: ["monthly plan", "distribute", "income", "distribution", "closing", "carry-over", "recurring", "reserves", "simulator", "csv", "check data"],
    body: (
      <>
        <P>The <KBD>Monthly plan</KBD> is where you distribute a month's salary and close it. At the top you choose the month: the month name opens a 12-month calendar, with arrows to change year and a status dot (green: distributed; yellow: left to distribute; grey: closed).</P>
        <H3>The 3 steps</H3>
        <UL>
          <li><strong>Income</strong> — the month's total, the change from the previous month, gross, deductions, net salary and the carried-over amount. The <KBD>Edit salary</KBD> and <KBD>Distribute</KBD> buttons take you to the salary and to the next step.</li>
          <li><strong>Distribution</strong> — you set the amount (€) or percentage (%) of each parcel and see what is <em>Left to split</em>. <KBD>Distribute what is left</KBD> shows the result before applying, <KBD>Apply template</KBD> restores the template and each parcel can be detailed by platform.</li>
          <li><strong>Closing</strong> — see below.</li>
        </UL>
        <H3>Close the month</H3>
        <OL>
          <li>In the table by parcel, review income, expenses and distributions, and what happens when you close.</li>
          <li>If money is left over, choose where the remainder goes with one of three buttons: <KBD>Carry over to the next month</KBD> (already chosen; if the next month does not exist yet, the amount is kept and goes in when you create it), <KBD>Top up parcel/goal</KBD> or <KBD>Keep as unassigned</KBD>. With no remainder, or with the month in deficit, it closes without choosing anything.</li>
          <li>If you like, write a note, press <KBD>I confirm</KBD> and press <KBD>Close month</KBD>.</li>
        </OL>
        <P>A closed month refuses financial changes. To change it, open the Closing step, write the reason and press <KBD>Reopen month</KBD>. The carry-over shows up in the next month as "Carry-over" and never counts as income, but it is part of what is left to distribute: the Monthly plan shows it and includes it in the available amount and in "Left to split". You can also close the month with the assistant ("Close the month").</P>
        <H3>Close a month, step by step</H3>
        <StepsWithScreen
          caption="At the end of the Closing step: where the remainder goes, the confirmation and the «Close month» button."
          steps={[
            <>Choose where the remainder goes: <KBD>Carry over</KBD>, <KBD>Top up</KBD> or <KBD>Keep</KBD>.</>,
            <>Press <KBD>I confirm</KBD>.</>,
            <>Press <KBD>Close month</KBD>. The button only becomes active once you confirm.</>,
          ]}
        >
          <ScreenFrame>
            <div className="grid grid-cols-3 gap-1 rounded-lg border border-border bg-muted/40 p-1"><ScreenBtn hot>Carry over</ScreenBtn><ScreenBtn>Top up</ScreenBtn><ScreenBtn>Keep</ScreenBtn></div>
            <ScreenRow><span>✓ I confirm</span></ScreenRow>
            <div className="flex justify-end border-t border-border/60 pt-1.5"><ScreenBtn hot>Close month</ScreenBtn></div>
            <ScreenPin n={1} className="-top-2 -left-2" /><ScreenPin n={3} className="-bottom-2 right-3" />
          </ScreenFrame>
        </StepsWithScreen>
        <H3>More tools</H3>
        <P>Under <KBD>More tools</KBD> you find <KBD>Spending for the month</KBD> and <KBD>Parcels and goals</KBD> and, in Detailed mode, <KBD>Recurring items and reserves</KBD>, <KBD>Goal simulator</KBD> and <KBD>Breakdown of totals</KBD>.</P>
        <H3>Recurring items and reserves</H3>
        <UL>
          <li>Recurring items create pending occurrences: confirming creates the expense once; ignoring removes it.</li>
          <li>A reserve is not a paid expense. The monthly suggestion takes into account what is already reserved and the months until the deadline.</li>
        </UL>
        <H3>Simulator and breakdown</H3>
        <P>The simulator uses monthly contribution, top-up, pause and deadline, with no returns, and changes no data. The breakdown shows where each accumulated amount comes from, with the source records.</P>
        <H3>Check data and import CSV</H3>
        <P>In Settings, Backups and import tab, "Check data" points out errors and warnings without fixing anything by itself. "Import CSV" shows a preview with errors per row and duplicates before you confirm.</P>
        <H3>Hide amounts</H3>
        <P>The eye icon blurs the amounts on screen. It is not access control.</P>
      </>
    ),
  },
  {
    slug: "usar-no-telemovel",
    title: "Using it on your phone",
    group: "Telemóvel e offline",
    keywords: ["iphone", "android", "bottom bar", "distribute", "touch", "small screen"],
    body: (
      <>
        <P>On a phone, the main navigation sits in a bar at the bottom of the screen, within reach of your thumb.</P>
        <H3>Bottom bar</H3>
        <UL>
          <li><KBD>Home</KBD>, <KBD>Monthly plan</KBD> and <KBD>Months</KBD> open the matching area directly; the active tab is highlighted.</li>
          <li><KBD>More</KBD> opens the other areas: Organise, Expenses, Portfolio, Budget, Settings and this help.</li>
          <li>A warning dot appears on <KBD>More</KBD> when there are changes saved only on this device, or a conflict to review.</li>
          <li>The bar hides while the keyboard is open, so it does not cover the field you are editing.</li>
        </UL>
        <H3>Distributing amounts by month</H3>
        <OL>
          <li>In <KBD>Months</KBD>, tap <KBD>Distribute</KBD> on the month's card (on a closed month the button is called <KBD>Review</KBD>).</li>
          <li>That month's <KBD>Monthly plan</KBD> opens. In the <KBD>Distribution</KBD> step you see the available amount and what is <em>Left to split</em>.</li>
          <li>Each parcel has its amount (€) or percentage (%) and the calculated sum. The detail by platforms and assets is on the parcel itself.</li>
          <li>The values are saved when you leave each field. To finish, go to the <KBD>Closing</KBD> step.</li>
          <li>A closed month does not accept changes until it is reopened with <KBD>Reopen month</KBD>.</li>
        </OL>
        <H3>Charts</H3>
        <P>Tap a point on the chart to see that month's values. On a computer, just hover.</P>
        <H3>Tablet, fields and layouts</H3>
        <P>Forms adapt their columns to the space available in the card itself. Windows and panels respect the width and height of the screen; wide financial tables may scroll sideways inside the table, without widening the page.</P>
        <P>The persistent side navigation appears from a screen width of 1024 px. Custom cards stack below a usable width of 900 px, without automatically changing the positions saved for the computer. Saving a layout in compact mode still applies that layout everywhere, as the notice in the editor says.</P>
        <P>To change the arrangement, use the Edit layout button (grid icon) in the header, next to the show-amounts and theme buttons. It exists on Home, in the Portfolio and in the Budget; each card, including the top indicators, moves and resizes on its own.</P>
      </>
    ),
  },
  {
    slug: "modo-offline",
    title: "Offline mode and installation",
    group: "Telemóvel e offline",
    keywords: ["no internet", "pwa", "home screen", "install", "prepare device", "encrypted", "code"],
    body: (
      <>
        <P>Once prepared, the device lets you view and edit data even without a connection.</P>
        <H3>Preparing the device</H3>
        <OL>
          <li>Open the app at your own HTTPS address (the embedded preview may block offline storage).</li>
          <li>In <KBD>Settings</KBD>, set an access code of at least 8 characters and sign in again.</li>
          <li>In <KBD>Settings</KBD>, <KBD>Security</KBD> tab, in the <KBD>App on your phone and offline</KBD> section, tap <KBD>Prepare this device</KBD>.</li>
          <li>In the browser menu, choose <KBD>Add to home screen</KBD> to open it like an app.</li>
        </OL>
        <P>Do not prepare shared devices. The local copy is encrypted and the code is asked when a new session opens.</P>
        <H3>What works without internet</H3>
        <UL>
          <li>Viewing the data already downloaded and the views calculated from it.</li>
          <li>Editing salaries and distributions of open months, including platforms and assets.</li>
          <li>Recording expenses.</li>
        </UL>
        <H3>What needs a connection</H3>
        <UL>
          <li>Creating, duplicating or deleting months; closing or reopening months.</li>
          <li>Applying rules in bulk, changing catalogues, importing files and checking data on the server.</li>
          <li>Other transaction types and editing existing transactions.</li>
        </UL>
        <P>The browser may delete local storage. Keep exporting JSON backups regularly.</P>
      </>
    ),
  },
  {
    slug: "sincronizacao-e-conflitos",
    title: "Sync and conflicts",
    group: "Telemóvel e offline",
    keywords: ["sync", "conflict", "review conflict", "queue", "duplicate", "changes to sync"],
    body: (
      <>
        <P>Changes made on this device first go into an encrypted local queue and are sent to the server when the connection returns.</P>
        <UL>
          <li>Syncing runs by itself when the internet is back or when you return to the app. You can also tap <KBD>Sync now</KBD>.</li>
          <li>Each batch is applied entirely or not at all. Sending it again does not duplicate expenses.</li>
          <li>If the server data changed in the meantime, syncing stops and nothing is lost: your changes stay saved on the device.</li>
        </UL>
        <H3>Reviewing a conflict</H3>
        <OL>
          <li>Tap <KBD>Review conflict</KBD> to compare the server value with your local change.</li>
          <li>If you like, use <KBD>Export copy</KBD> before deciding.</li>
          <li>Tap <KBD>Apply the listed local values</KBD> to reapply only the fields shown; the other server changes are kept.</li>
          <li>With <KBD>Cancel</KBD>, nothing is changed. Months closed in the meantime stay protected.</li>
        </OL>
      </>
    ),
  },
  {
    slug: "formulas-e-calculos",
    title: "Formulas and calculations",
    group: "Referência",
    keywords: ["formula", "calculation", "runway", "savings rate", "tax burden"],
    body: (
      <>
        <P>These are the formulas the app actually uses (they match <code>shared/calc.ts</code>).</P>
        <H3>Gross income</H3>
        <CODE>{`monthGross = base + extraordinaria + outrosIrsSs + outrosIrs + isentos`}</CODE>
        <H3>Deductions (automatic mode)</H3>
        <CODE>{`ss = (base + outrosIrsSs) × taxaSs
irs = (base + outrosIrs) × taxaIrsBase + outrosIrsSs × taxaIrsExtra
deductions = ss + irs`}</CODE>
        <P>In "manual" mode, the deductions amount is entered directly and replaces this calculation.</P>
        <H3>Net salary</H3>
        <CODE>{`net = gross - deductions - (outrosIrs, if "exclude other IRS from net" is on)`}</CODE>
        <H3>Available amount to distribute</H3>
        <CODE>{`available = net + mealAllowance  (only if "include allowance" is on)`}</CODE>
        <H3>Unallocated (month reconciliation)</H3>
        <CODE>{`totalExpenses = sum(transactions of type "expense" and "withdrawal")
totalAllocations = sum(fixed/percentage allocations) + sum(transactions of type "contribution")
unallocated = available - totalExpenses - totalAllocations`}</CODE>
        <P>Transfers between parcels count neither as expenses nor as allocations — they only move balance between parcels.</P>
        <H3>Savings rate</H3>
        <CODE>{`savingsRate = (allocated to savings + allocated to investment) / available`}</CODE>
        <H3>Effective tax burden</H3>
        <CODE>{`effectiveTaxBurden = totalDeductions / totalGross`}</CODE>
        <H3>Average essential spending and runway</H3>
        <CODE>{`averageEssentialSpending = sum(essential expenses in the last N months) / N
runwayMonths = eligibleReserveBalance / averageEssentialSpending`}</CODE>
        <P>N is the configurable window (3, 6 or 12 months) and the eligible balance is the sum of the parcels marked as emergency reserve.</P>
        <H3>Incomplete months</H3>
        <P>
          A month with no income value filled in counts in the totals as zero, but still
          counts towards the average unless it is excluded from the period filter.
        </P>
      </>
    ),
  },
  {
    slug: "dados-e-backups",
    title: "Settings (data and backups)",
    group: "Referência",
    keywords: ["export", "import", "restore", "validate", "json", "excel"],
    body: (
      <>
        <H3>Export</H3>
        <P>On the <KBD>Settings</KBD> page:</P>
        <UL>
          <li><strong>Export JSON</strong> — a complete, faithful copy of all the data, used for a full restore.</li>
          <li><strong>Export Excel</strong> — the same information as a spreadsheet, organised by year, plus a parcels sheet.</li>
        </UL>
        <H3>Restore and validate</H3>
        <UL>
          <li><strong>Import/Restore</strong> — loads a JSON file exported earlier and replaces the current data after confirmation.</li>
          <li><strong>Validate</strong> — checks the structure of a file before restoring, without changing data.</li>
        </UL>
        <H3>Export a backup, step by step</H3>
        <StepsEach
          caption="Settings › Backups and import."
          steps={[
            { text: <>Open <KBD>Settings</KBD> and the <KBD>Backups and import</KBD> tab.</>, screen: <ScreenTabs tabs={["Features", "Appearance", "Backups and import", "Security"]} on={2} /> },
            { text: <>Press <KBD>JSON backup</KBD>. <KBD>Export Excel</KBD> does the same in a spreadsheet.</>, screen: <><ScreenRow><span>Full copy</span><ScreenBtn hot>JSON backup</ScreenBtn></ScreenRow><ScreenRow><span>Spreadsheet</span><ScreenBtn>Export Excel</ScreenBtn></ScreenRow></> },
            { text: <>Keep the file somewhere private. It holds all your data in plain text.</>, screen: <ScreenRow><span>backup-2026-12-10.json</span><ScreenChip ok>✓ Saved</ScreenChip></ScreenRow> },
          ]}
        />
        <H3>Restore from a backup, step by step</H3>
        <StepsEach
          caption="Settings › Backups and import."
          steps={[
            { text: <>On <KBD>Backups and import</KBD>, press <KBD>Restore backup</KBD> and choose the JSON file.</>, screen: <ScreenRow><span>JSON file</span><ScreenBtn hot>Restore backup</ScreenBtn></ScreenRow> },
            { text: <>The app asks «Replace everything with this backup?». Before replacing, it makes an automatic backup of the current state.</>, screen: <><ScreenRow><span>Replace everything with this backup?</span></ScreenRow><div className="flex justify-end gap-1.5"><ScreenBtn>Cancel</ScreenBtn><ScreenBtn hot>Replace everything</ScreenBtn></div></> },
            { text: <>Press <KBD>Replace everything</KBD>. Your current data becomes the file’s data.</>, screen: <ScreenRow><span>Backup restored</span><ScreenChip ok>✓ Done</ScreenChip></ScreenRow> },
          ]}
        />
        <H3>Choose colour, mode and language, step by step</H3>
        <StepsEach
          caption="Settings › Appearance. Your choice is saved to your account."
          steps={[
            { text: <>Open the <KBD>Appearance</KBD> tab.</>, screen: <ScreenTabs tabs={["Features", "Appearance", "Backups and import", "Security"]} on={1} /> },
            { text: <>Choose the app colour and the <KBD>Light</KBD>, <KBD>Dark</KBD> or <KBD>Automatic</KBD> mode.</>, screen: <><div className="flex gap-2"><i className="h-5 w-5 rounded-full bg-cyan-600" /><i className="h-5 w-5 rounded-full bg-emerald-600 ring-2 ring-primary" /><i className="h-5 w-5 rounded-full bg-orange-300" /><i className="h-5 w-5 rounded-full bg-violet-400" /></div><ScreenTabs tabs={["Light", "Dark", "Automatic"]} on={1} /></> },
            { text: <>Choose the language: <KBD>Português</KBD> or <KBD>English</KBD>.</>, screen: <ScreenTabs tabs={["Português", "English"]} on={0} /> },
          ]}
        />
        <H3>Turn features on or off, step by step</H3>
        <P>What you turn off disappears from the menu; your data stays saved.</P>
        <StepsEach
          caption="Settings › Features."
          steps={[
            { text: <>Open the <KBD>Features</KBD> tab.</>, screen: <ScreenTabs tabs={["Features", "Appearance", "Backups and import", "Security"]} on={0} /> },
            { text: <>Turn each area on or off with its switch.</>, screen: <><ScreenRow><span>Parcels and goals</span><ScreenSwitch on /></ScreenRow><ScreenRow><span>Portfolio</span><ScreenSwitch /></ScreenRow></> },
            { text: <>The change applies at once. To go back, turn it on again: nothing is lost.</>, screen: <ScreenRow><span>Portfolio</span><ScreenChip ok>✓ On</ScreenChip></ScreenRow> },
          ]}
        />
        <H3>Good practice</H3>
        <P>
          It is recommended to export a JSON backup after relevant changes and always before importing
          new data. Keep your exports in a private, protected place — the file contains all of your
          financial data as plain text.
        </P>
      </>
    ),
  },
  {
    slug: "privacidade-e-seguranca",
    title: "Privacy and security",
    group: "Referência",
    keywords: ["access code", "session", "security"],
    body: (
      <>
        <H3>Your data</H3>
        <P>
          The app is a private space: the data lives only on this instance and is not shared
          with third parties by the app. A backup file holds all of your financial data as plain text, so keep it only in private, protected places (not in public shares or unencrypted email).
        </P>
        <H3>Signing in with an account</H3>
        <UL>
          <li>You sign in with your account's <strong>email and password</strong>. The password has 12 or more characters and is never stored: only a fingerprint of it is kept.</li>
          <li>The session lasts <strong>24 hours</strong> and ends when you sign out. You can change the password in <KBD>Settings, Security tab</KBD> (it asks for the current one and closes the other sessions).</li>
          <li>There is a limit on failed attempts, per address and overall, to make guessing harder.</li>
          <li>Until an account exists, the app uses an access code. Once you create the account, the code no longer lets you in.</li>
        </UL>
        <H3>I forgot my password</H3>
        <UL>
          <li>Under «Forgot password», type the <strong>emergency code</strong>, your email and a new password. The code is kept as a secret in Cloudflare, not in the app's data.</li>
          <li>Without that code, a forgotten password cannot be recovered. Keep it somewhere safe and never share it.</li>
        </UL>
        <H3>People and separate data</H3>
        <UL>
          <li>Only the account owner creates and deactivates people, in <KBD>Settings, Security tab</KBD>.</li>
          <li>Each person has their own database: nobody sees another person's data.</li>
        </UL>
        <H3>Copies and documentation</H3>
        <UL>
          <li>Accounts and sessions are not part of the JSON backups you export.</li>
          <li>The copy for use without internet is encrypted on this device. Do not prepare shared devices.</li>
          <li>This documentation never includes codes, personal values, real examples or imported data.</li>
        </UL>
      </>
    ),
  },
  {
    slug: "perguntas-frequentes",
    title: "Frequently asked questions",
    group: "Referência",
    keywords: ["faq", "questions", "error"],
    body: (
      <>
        <H3>The "unallocated" amount is negative. What does it mean?</H3>
        <P>More was spent or allocated than the amount available in that month. Review the expenses and allocations of that month, or adjust the distribution.</P>
        <H3>Why can the savings rate go above 100%?</H3>
        <P>It happens when the amount allocated to savings/investment in the period exceeds the available amount of that period — usually through transfers of accumulated balance from earlier months.</P>
        <H3>Old months have no individual transactions in the drill-down. Is that an error?</H3>
        <P>No. Months created before the individual transactions feature are still represented only by aggregated allocations per parcel, with no transaction detail — by design, so as not to change historical data retroactively.</P>
        <H3>How do I fix a value of a past month?</H3>
        <P>Open the month in <KBD>Months</KBD> and edit the salary, distribution or transaction fields directly. There is no block on editing past months.</P>
      </>
    ),
  },
  {
    slug: "glossario",
    title: "Glossary",
    group: "Referência",
    keywords: ["definitions", "terms"],
    body: (
      <>
        <UL>
          <li><strong>Available net</strong> — net salary, plus meal allowance if configured to count.</li>
          <li><strong>Unallocated</strong> — the part of the available amount that has not been spent or allocated to any parcel that month; it can be negative.</li>
          <li><strong>Allocation</strong> — the rule that sets how much of each month goes to a parcel, as a fixed amount or a percentage of the available amount.</li>
          <li><strong>Parcel</strong> — a destination for the money (e.g. Emergency Funds, ETFs); it has a type (spending/savings/investment) and can have a goal.</li>
          <li><strong>Essential expense</strong> — an expense whose category is marked as essential (in Organise › Categories or in the Budget); used in the runway calculation.</li>
          <li><strong>Savings rate</strong> — the percentage of the available amount that was allocated to savings or investment.</li>
          <li><strong>Runway</strong> — the number of months the emergency reserve balance would cover, at the average pace of essential spending.</li>
        </UL>
      </>
    ),
  },
  {
    slug: "notas-de-versao",
    title: "Release notes",
    group: "Referência",
    keywords: ["changelog", "version", "news"],
    body: (
      <>
        <H3>1.154.0</H3>
        <UL>
          <li>“Open” now shows in solid green, like “Closed” in red, and in the monthly plan both are the same size.</li>
        </UL>
        <H3>1.153.0</H3>
        <UL>
          <li>New entry, recurring expense and reserve open in a window, with a large amount and one-tap choices.</li>
          <li>The payment calendar shows what is still to go out and the amount on each day; the goal simulator tells you the month you reach the goal.</li>
          <li>In Organise, filters and “New” open in a window, in Transactions too.</li>
          <li>Portions and goals show the list and the details at the same size; in Months, statuses and buttons match too.</li>
          <li>“Closed” now shows in red in the monthly plan, and the app colour is picked with the same buttons as the other settings.</li>
        </UL>
        <H3>1.152.0</H3>
        <UL>
          <li>In the monthly plan, “Open” or “Closed” is as tall as the month button, the Income buttons are smaller and the template buttons sit on the right.</li>
          <li>Unfinished steps show three dots, the assets window matches the platforms one, and the amount to carry over no longer opens selected.</li>
          <li>In Close, “I confirm” and “Close month” sit side by side and the box turns green once you confirm.</li>
        </UL>
        <H3>1.151.0</H3>
        <UL>
          <li>On computers, the “This year” button is a little wider.</li>
        </UL>
        <H3>1.150.0</H3>
        <UL>
          <li>The “This year” filter moved to the right of the header, next to the icons. Period movements now use the full width of the screen.</li>
        </UL>
        <H3>1.149.0</H3>
        <UL>
          <li>Organise › Templates shows one template at a time. The source month is picked from a calendar (month and year) and the buttons are smaller, at the bottom of each card.</li>
        </UL>
        <H3>1.148.0</H3>
        <UL>
          <li>Buttons for picking between a few options (for example € or %, or Chart or Table) now look the same across the app.</li>
        </UL>
        <H3>1.147.0</H3>
        <UL>
          <li>Page headers now have the same size everywhere, with the “This year” filter next to the title. In Help, the version and backup status appear at the top of the page.</li>
        </UL>
        <H3>1.146.0</H3>
        <UL>
          <li>The Youth IRS year and the fixed-expense warning days now change with − and + buttons, with no list to open. The usage mode, language and light or dark buttons have a new look.</li>
        </UL>
        <H3>1.145.0</H3>
        <UL>
          <li>Help now matches the chosen design: short menu by subject, six cards, frequent questions and what's new, at full width.</li>
        </UL>
        <H3>1.144.0</H3>
        <UL>
          <li>The Help home shows tasks as cards, with quick questions and what's new below.</li>
          <li>The assistant moved to the end of Help, as a single button.</li>
        </UL>
        <H3>1.143.0</H3>
        <UL>
          <li>The month window tabs no longer show a small scrollbar.</li>
        </UL>
        <H3>1.142.0</H3>
        <UL>
          <li>When closing the month with the assistant, if some spending money is left, it asks how much to move to next month.</li>
        </UL>
        <H3>1.141.0</H3>
        <UL>
          <li>The unallocated amount on Home now counts money carried from the previous month, so it no longer shows negative when everything is allocated.</li>
        </UL>
        <H3>1.140.0</H3>
        <UL>
          <li>Tapping a goal on Home now shows what is left, what you have saved, the current pace and the expected date, each in its own card.</li>
        </UL>
        <H3>1.139.0</H3>
        <UL>
          <li>Settings on desktop: the menu is aligned and stays put, and formulas sit next to the goals.</li>
        </UL>
        <H3>1.138.0</H3>
        <UL>
          <li>While editing the layout, the reset, cancel and save buttons stay in view as you scroll.</li>
        </UL>
        <H3>1.137.0</H3>
        <UL>
          <li>When closing a month you can type the amount that goes to the next month and see how much stays.</li>
        </UL>
        <H3>1.136.0</H3>
        <UL>
          <li>The goal window on Home is larger and the sub-goals are readable again.</li>
        </UL>
        <H3>1.135.0</H3>
        <UL>
          <li>At month close, expenses and contributions are no longer subtracted twice from the remainder, so a fully allocated month no longer shows a deficit.</li>
        </UL>
        <H3>1.134.0</H3>
        <UL>
          <li>When closing a month you can choose how much of what was left to spend goes to the next month, even if everything is allocated.</li>
        </UL>
        <H3>1.133.0</H3>
        <UL>
          <li>In the month editor, calculated values now line up with the fields.</li>
        </UL>
        <H3>1.132.0</H3>
        <UL>
          <li>IRS Jovem now reduces the calculated IRS, including months that already had a year selected. Enter the IRS rate before the discount.</li>
        </UL>
        <H3>1.131.0</H3>
        <UL>
          <li>The goal window on Home no longer stretches across the whole screen, and the “Pick a goal…” line is gone.</li>
        </UL>
        <H3>1.130.0</H3>
        <UL>
          <li>Distribution: the slider no longer jumps, no repeated names, equal-size cards, “Remaining” on assets and details sorted by value.</li>
        </UL>
        <H3>1.129.0</H3>
        <UL>
          <li>Distributing money carried over from another month no longer shows as exceeding.</li>
        </UL>
        <H3>1.128.0</H3>
        <UL>
          <li>In Portuguese, values across the app now show a comma as the decimal separator. English keeps the dot.</li>
        </UL>
        <H3>1.127.0</H3>
        <UL>
          <li>The month editor has a fixed size and four tabs. When closing a month you can carry the leftover even before the next month exists: it shows up when you create it.</li>
        </UL>
        <H3>1.126.0</H3>
        <UL>
          <li>You can include holiday and Christmas bonuses: turn them on in Settings › Calculation, in one month or spread monthly. New months include them in the available amount; for existing months, open the month and tap “Use planned”.</li>
        </UL>
        <H3>1.125.0</H3>
        <UL>
          <li>The Goal simulator has a new “What if…” view: try a raise or a new expense and see what is left each month and how long each goal takes. Nothing is saved.</li>
        </UL>
        <H3>1.124.0</H3>
        <UL>
          <li>There is a new tool in the Month plan, “Payment calendar” (Detailed mode): it shows which days fixed expenses go out, whether they are paid and how much is still to go. Home shows an “Upcoming payments” card.</li>
        </UL>
        <H3>1.123.0</H3>
        <UL>
          <li>Home now shows reminders: salary still to distribute, month still to close and fixed expenses coming up (these in Detailed mode). Turn each one on or off in Settings › Features, where you also choose how many days ahead to be warned about fixed expenses.</li>
        </UL>
        <H3>1.122.0</H3>
        <UL>
          <li>When importing a CSV statement (Settings › Backups and import), the preview lists each row with a category. When the file has none, the app suggests one from what you have already recorded and from well-known words; you can change it or leave it empty before importing.</li>
        </UL>
        <H3>1.121.0</H3>
        <UL>
          <li>In the Month plan, the tools (Month spending, Parcels and goals, Recurring items and reserves, Goal simulator and Totals breakdown) now sit in a “Tools” row under the steps. Tap the row, the list opens right there, pick one and the list closes. There is no header button or side panel any more.</li>
        </UL>
        <H3>1.120.0</H3>
        <UL>
          <li>Settings: instead of six cramped tabs, there is now a list of areas in three groups (General, Data and Security), each with a short line saying what it holds. On a computer the list is on the left and the chosen area opens beside it; on a phone you pick an area and go back to the list with “‹ Settings”.</li>
        </UL>
        <H3>1.119.0</H3>
        <UL>
          <li>In Organise, the cards gave way to a list of all the areas (Parcels and goals, Categories, Platforms, Types, Transactions and Templates). On a computer the list sits on the left and the chosen area opens beside it, without changing page. On a phone, tap an area and it opens with "‹ Organise" to go back.</li>
        </UL>
        <H3>1.118.0</H3>
        <UL>
          <li>On Expenses, the filters moved to a "Filters" button next to the search. It opens a window in the middle of the screen with "All months", Category, Parcel and Platform. Active filters show below as tags you can remove with ✕.</li>
        </UL>
        <H3>1.117.0</H3>
        <UL>
          <li>In the Month plan, "More tools" moved out of the list next to the steps. There is now a "Tools" button at the top that opens a side panel (full screen on a phone) with cards: an icon, a name and a short line for each tool. When you open one, the button shows its name.</li>
        </UL>
        <H3>1.116.0</H3>
        <UL>
          <li>The goal window on Home now always opens in the middle of the screen at the same size (small and compact). It no longer changes size when you switch from "Summary" to "Sub-goals": if there is a lot, the list scrolls inside it.</li>
        </UL>
        <H3>1.115.0</H3>
        <UL>
          <li>On Home, the month card no longer has the big title: it now has a single "December 2026 ▾" label that opens the month calendar, with the days left next to it. The amount you can still spend is the first thing you see.</li>
        </UL>
        <H3>1.114.0</H3>
        <UL>
          <li>On Home, the month name is now the button that picks the month (with a small arrow), instead of appearing written twice. The year and the days left are shown below it.</li>
        </UL>
        <H3>1.113.0</H3>
        <UL>
          <li>The logo inside the app (side menu, sign-in screen and lock screen) now matches the new icon: a ring with three rising bars. It still showed the old drawing before.</li>
        </UL>
        <H3>1.112.0</H3>
        <UL>
          <li>The app has a new icon: a thin-line ring with three rising bars on a dark background. It shows in the browser tab and, if you installed the app, on your phone's home screen. If you already installed it, the new icon may take a while to appear, or only show after you reinstall.</li>
        </UL>
        <H3>1.111.0</H3>
        <UL>
          <li>Tapping the installed web app icon on your phone now opens Home (it used to open Months). If you already installed it, you may need to reinstall it to see the change.</li>
        </UL>
        <H3>1.110.0</H3>
        <UL>
          <li>Tapping a goal on Home now opens a window with "Summary" (amount, what is missing and pace) and "Sub-goals" tabs.</li>
          <li>Close it with the ✕, by tapping outside or with Esc, and you stay where you were on Home. It no longer opens a new page.</li>
        </UL>
        <H3>1.109.0</H3>
        <UL>
          <li>On mobile, the PT/EN and light/dark mode buttons on the sign-in page now have the same height and line up.</li>
        </UL>
        <H3>1.108.0</H3>
        <UL>
          <li>The Home filters are now a single button with a line that sums up what is selected (for example "This year" or "Last 6 months · Leisure").</li>
          <li>Tap it to open a panel with Period, Type and Parcels; each row opens its list. Period has shortcuts for 3, 6 and 12 months and "This year", and below them you pick the year and the months.</li>
          <li>"Clear" appears in the panel when you change a filter.</li>
        </UL>
        <H3>1.107.0</H3>
        <UL>
          <li>Tapping a goal on Home now opens a page just for that goal: its pace, what is missing and its sub-goals.</li>
          <li>The "Back to Home" button takes you back to the goals.</li>
        </UL>
        <H3>1.106.0</H3>
        <UL>
          <li>Help has a fixed index on the left (on wide screens): the tasks, the articles by group and, in the open article, its topics. You always see where you are and can move between articles without going back.</li>
          <li>On phones Help stays as it was: the list of tasks and articles on the home page and the «Help» button to go back.</li>
        </UL>
        <H3>1.105.0</H3>
        <UL>
          <li>On mobile, the filters button shows the period, the months and how many filters are active.</li>
          <li>Active filters appear as tags; the × removes just that one and "Clear all" removes them all.</li>
        </UL>
        <H3>1.104.0</H3>
        <UL>
          <li>With code-only access, the app asks for the code again after 30 minutes of inactivity, even with the tab open.</li>
          <li>«Undo» after «Save and repeat» also deletes the repetition.</li>
          <li>«Left to distribute» is the same in the Month plan, the assistant and Closing, even with archived parcels.</li>
          <li>A parcel's default value in euros reads «1.450» as 1450.</li>
        </UL>
        <H3>1.103.0</H3>
        <UL>
          <li>Categories: «Supermercado» and «supermercado» count as the same category on every screen and in the annual report.</li>
          <li>The annual report counts only expenses in its categories (withdrawals no longer appear), like Budget and Insights.</li>
          <li>The gain or loss of a parcel uses what was put in up to the valuation date: later movements no longer change it.</li>
          <li>The composition of the accumulated total in Closing adds up exactly to the line it explains.</li>
          <li>Switching a platform split from € to % no longer blocks saving because of rounding.</li>
        </UL>
        <H3>1.102.0</H3>
        <UL>
          <li>Parcel history: editing an entry now has an Inflow/Outflow selector and the amount is typed without a sign. Before, retyping the amount of an outflow turned it into an inflow.</li>
        </UL>
        <H3>1.101.0</H3>
        <UL>
          <li>The code-attempt limit now counts per person (real IP) on Cloudflare, instead of treating everyone as one.</li>
        </UL>
        <H3>1.100.0</H3>
        <UL>
          <li>In PDF reports, names containing the </li>
          <li> symbol or a line break no longer break the tables.</li>
        </UL>
        <H3>1.99.0</H3>
        <UL>
          <li>New «Discard changes waiting to sync» option in the offline copy settings, with confirmation. The data copy stays.</li>
        </UL>
        <H3>1.98.0</H3>
        <UL>
          <li>The per-day amount on the Home page now counts today.</li>
        </UL>
        <H3>1.97.0</H3>
        <UL>
          <li>Data check no longer counts percentages of parcels that are outside the month.</li>
        </UL>
        <H3>1.96.0</H3>
        <UL>
          <li>The month's distributed total is the same on screen and at closing, with no 1-cent difference.</li>
        </UL>
        <H3>1.95.0</H3>
        <UL>
          <li>The over-distribution alert now fires from 1 cent, as in the rest of the app.</li>
          <li>A code session expires after 30 minutes without your activity; background requests no longer keep it open.</li>
        </UL>
        <H3>1.94.0</H3>
        <UL>
          <li>Undoing the removal of a repeated expense reconnects it to the repetition, without a duplicate pending entry.</li>
        </UL>
        <H3>1.93.0</H3>
        <UL>
          <li>The surplus suggestion uses each parcel's real balance.</li>
          <li>If signing out fails, the app warns you instead of pretending you left.</li>
        </UL>
        <H3>1.92.0</H3>
        <UL>
          <li>When importing a CSV, purchases with the same day, amount and category but different descriptions are no longer treated as duplicates.</li>
        </UL>
        <H3>1.91.0</H3>
        <UL>
          <li>The year projection now counts what you have already saved this month.</li>
          <li>Runway only uses closed months.</li>
          <li>The runway window chosen in settings now shows when you open Budget.</li>
        </UL>
        <H3>1.90.0</H3>
        <UL>
          <li>Amounts like 1.450 are now read as 1450 in every field.</li>
          <li>Editing an outflow in a parcel's history keeps it an outflow.</li>
          <li>Leaving a percentage field no longer rounds the stored value.</li>
        </UL>
        <H3>1.89.0</H3>
        <UL>
          <li>Offline mode: values the server would refuse (a percentage above 100 %, too many days in the month) are refused straight away, so the queue no longer gets stuck.</li>
          <li>If the connection drops during a sync, the phone resends the same batch and new expenses follow afterwards.</li>
          <li>The “Review conflict” button now also shows when the app is in English.</li>
          <li>Turning a parcel off for the month while offline now takes effect on screen.</li>
          <li>If the offline copy does not open with the current code, the app warns that it was saved with another code.</li>
        </UL>
        <H3>1.88.0</H3>
        <UL>
          <li>The Excel file and the monthly report PDF come out in the chosen language (columns, parcels sheet and page footer).</li>
        </UL>
        <H3>1.87.0</H3>
        <UL>
          <li>In English, the remaining notices and errors, the goal simulator, CSV import, the Organise › Transactions filters, month and weekday names and the offline copy messages are now translated.</li>
        </UL>
        <H3>1.86.0</H3>
        <UL>
          <li>In Help, «Platforms, distribution and advanced goals» (where sub-goals are) and «Settings (data and backups)» now have steps with a drawing for each step: create a sub-goal, record money in or out, transfer, archive, export and restore backups, appearance and features.</li>
        </UL>
        <H3>1.85.0</H3>
        <UL>
          <li>When you create a sub-goal, the goal card has a «Change» button to put it in another goal, showing the progress of each one.</li>
        </UL>
        <H3>1.84.0</H3>
        <UL>
          <li>When you record an expense, the «Repeat» switch makes it come back every day, week, month or year, or your own way («every 2 weeks», only on Monday and Thursday…), with an optional end. The next ones show up as pending in Closing, and there is a «Confirm all» button.</li>
          <li>In the form, your most used categories appear as tiles with an icon and a colour, and the date field no longer has «Today» and «Yesterday».</li>
        </UL>
        <H3>1.83.0</H3>
        <UL>
          <li>In Expenses, you pick the month on a calendar like the one in the Month plan, with ‹ › arrows for the previous or next month. The month, its status, the total and «New expense» now sit together in one card.</li>
        </UL>
        <H3>1.82.0</H3>
        <UL>
          <li>After splitting an expense, an «Undo» button appears and puts the parts back into the original expense.</li>
          <li>On a phone, the Month plan («More tools») no longer scrolls sideways and the Expenses filters take less space. When editing an expense, the delete button says «Delete».</li>
        </UL>
        <H3>1.81.1</H3>
        <UL>
          <li>On a phone, Budget no longer scrolls sideways when there are categories with a budget. In Expenses, the day headings are at the right level for screen readers, and the tables in Closing and «Expenses out of the pattern» can be scrolled with the keyboard. If the window is on an old version, a «There is a new version of the app» notice appears with an «Update» button.</li>
        </UL>
        <H3>1.81.0</H3>
        <UL>
          <li>You can split an expense across categories: when editing it, press «Split» and divide the amount (the sum must equal the total). The original expense keeps the first part and the others are created with the same date, parcel and description.</li>
        </UL>
        <H3>1.80.0</H3>
        <UL>
          <li>In the new parcel form, a card shows how it will look, and you can already set the default amount, the goal (target and deadline) and whether it is the emergency fund.</li>
          <li>In the new sub-goal form, you see the goal it belongs to, pick quick deadlines, and the app tells you how much to save per month to get there on time and whether the sub-goals' targets fit within the goal's.</li>
        </UL>
        <H3>1.79.0</H3>
        <UL>
          <li>The expense form was redesigned (in Expenses and in «Record expense»): big amount, recent suggestions, categories at hand, date shortcuts and the effect on the category budget. Enter saves and Ctrl+Enter saves and adds another.</li>
          <li>When editing an expense you see what changes, and you can delete it in the same window (with «Undo» afterwards).</li>
        </UL>
        <H3>1.78.0</H3>
        <UL>
          <li>The start of Help now has «Quick questions»: tap a question to see the answer, the path in the app and the button to the article.</li>
          <li>The «Months», «Monthly plan and closing» and «Expenses» articles have steps with a screen snippet, with the right button highlighted.</li>
        </UL>
        <H3>1.77.0</H3>
        <UL>
          <li>Help now matches the app: the articles and tasks talk about Income, Distribution, Closing, Home and Monthly plan. The «Months» article was rewritten and the Expenses one gained a «By category» section.</li>
        </UL>
        <H3>1.76.0</H3>
        <UL>
          <li>In Settings, the tabs no longer scroll sideways: they are all visible (on a phone, on two rows when there are more than four).</li>
          <li>The Change history has a filter by type and pages of 10, with «Previous» and «Next» on a phone.</li>
        </UL>
        <H3>1.75.0</H3>
        <UL>
          <li>In Expenses, the «By category» panel shows how much you spent in each one (beside the list on a computer, in a strip above it on a phone). Tap a category to filter the list; tap again to clear the filter.</li>
          <li>In Detailed mode, a notice at the top says which category is furthest above the usual, with a «Show expenses» button. The «Expenses out of the pattern» card now has Chart, Table or Both.</li>
        </UL>
        <H3>1.74.0</H3>
        <UL>
          <li>When you opened the Monthly plan with «Distribute» or «Review», Closing showed a different month. There is now a single month choice, at the top (the month name opens a calendar showing each month's status), and it drives the whole page.</li>
          <li>The steps are now Income, Distribution and Closing. Income shows the total, the change from the previous month and where it comes from; Closing shows the table by parcel, what happens when you close, and you press «Close month» after confirming.</li>
          <li>In the month form, the tabs use the full width, with no scrolling. Where it said «split», it now says «distribute».</li>
        </UL>
        <H3>1.73.0</H3>
        <UL>
          <li>In the month form, the button that opens the distribution moved to a strip at the bottom, next to Close and Save. It shows how much is left to distribute, a progress bar and the Distribute button (Start distributing for a new month, Review distribution for a closed month).</li>
        </UL>
        <H3>1.72.0</H3>
        <UL>
          <li>The month form is simpler: the net amount is shown large and updates as you type, and you only see the base salary, the daily meal allowance and the number of days. «Adjust everything» opens the other income, the deductions and the notes; the label, month and year are under «Label, month and year».</li>
          <li>On a closed month the form is read-only and has a button to reopen the month.</li>
        </UL>
        <H3>1.71.0</H3>
        <UL>
          <li>On phones, the icons that hide values and switch between light and dark mode are now always on the right of the header, with each page's buttons on the left.</li>
        </UL>
        <H3>1.70.0</H3>
        <UL>
          <li>Months: months are now grouped by year, newest first. With the year collapsed you see the totals under the title; expanded, you see the table with each month's status (open or closed) and the total row.</li>
          <li>New filters: search by month, year or status, a Period button (several years and months) and sorting.</li>
          <li>The «Split amounts» button is now «Distribute» (and «Review» on closed months). The other actions (edit, duplicate, closing, delete) are in the ⋯ menu.</li>
        </UL>
        <H3>1.69.0</H3>
        <UL>
          <li>In the Home donut chart, clicking a slice now filters the parcels, like the legend: the first shows only that one, the next ones join it and clicking a chosen one removes it.</li>
        </UL>
        <H3>1.68.0</H3>
        <UL>
          <li>On Home, Goals now have aligned cards: the name always sits on the same line and each goal shows a tag with its number of sub-goals.</li>
        </UL>
        <H3>1.67.0</H3>
        <UL>
          <li>On the sign-in screen, the language (PT | EN) moved to the top of the left panel, next to the app name, and there is now a button to switch between light and dark mode before you sign in.</li>
        </UL>
        <H3>1.66.0</H3>
        <UL>
          <li>Internal work: the code no longer has parts without type descriptions, which helps catch mistakes earlier. Nothing changes for you.</li>
        </UL>
        <H3>1.65.0</H3>
        <UL>
          <li>Internal work: more parts of the app now have their data described with types, to catch mistakes earlier. Nothing changes for you.</li>
        </UL>
        <H3>1.64.0</H3>
        <UL>
          <li>Internal work to make the app safer against mistakes: the data exchanged between the interface and the server is now described with types.</li>
        </UL>
        <H3>1.63.0</H3>
        <UL>
          <li>Help opens faster: it only downloads the articles in the language you are using.</li>
        </UL>
        <H3>1.62.0</H3>
        <UL>
          <li>The app opens faster in Portuguese: English is only downloaded when you choose it.</li>
        </UL>
        <H3>1.61.0</H3>
        <UL>
          <li>English wording review (consistent terms), and the code blocks in Help articles can now be scrolled with the keyboard alone.</li>
        </UL>
        <H3>1.60.0</H3>
        <UL>
          <li>The daily copy in Cloudflare now also keeps the list of accounts (without passwords), and offline sync no longer piles up old records.</li>
        </UL>
        <H3>1.59.0</H3>
        <UL>
          <li>The CSV export neutralises text that Excel would read as a formula (for example a note starting with «=»), and the split refuses percentages above 100.</li>
        </UL>
        <H3>1.58.0</H3>
        <UL>
          <li>The AI assistant (free sentences) is for the account owner only, because it uses the server's key. Other people keep using the regular step-by-step assistant.</li>
        </UL>
        <H3>1.57.0</H3>
        <UL>
          <li>Parcels and sub-goals (Goal, Sub-goals, History, Settings and recording transactions) now also appear in English.</li>
        </UL>
        <H3>1.56.0</H3>
        <UL>
          <li>The «Privacy and security» article was updated: it explains signing in with an account (email and password), recovery with the emergency code, people with separate data and what is in the backups.</li>
        </UL>
        <H3>1.55.0</H3>
        <UL>
          <li>More Help articles now open as topics (Getting started, Months, Expenses and categories, Parcels and goals, Data and backups and others). The text is the same, just reorganised.</li>
        </UL>
        <H3>1.54.0</H3>
        <UL>
          <li>In Settings, Features and Appearance are more compact (one card each). Help articles are now lists of topics that open and close, with «Open all» and «Close all».</li>
        </UL>
        <H3>1.53.0</H3>
        <UL>
          <li>The Help page now has just the «What do you want to do?» panel: tasks in tabs, with the steps, where to tap, a tip and related articles, plus the frequently asked questions. The full list of articles is under «See all articles».</li>
        </UL>
        <H3>1.52.0</H3>
        <UL>
          <li>In Settings, the title of the «Formulas used» and «Change history» cards is the button that shows and hides the content. The mode cards (Features and Appearance) adapt to the page width.</li>
        </UL>
        <H3>1.51.0</H3>
        <UL>
          <li>Charts react to the mouse and to your finger: in the Home ring the slice stands out and the centre shows the amount and percentage; in bar charts the column under your finger is highlighted. On a phone, drag a finger from one point to another in the «Income and savings» and Portfolio charts to see how much it rose or fell.</li>
        </UL>
        <H3>1.50.0</H3>
        <UL>
          <li>The assistant button can be dragged and snaps to the nearest side. Slide it off the screen and it becomes a thin tab on the edge; tap the tab to bring it back.</li>
        </UL>
        <H3>1.49.0</H3>
        <UL>
          <li>The assistant now asks, confirms and warns in the chosen language, and understands «today» and «yesterday» as dates.</li>
        </UL>
        <H3>1.48.0</H3>
        <UL>
          <li>The change history and the categories and notes the app itself records (for example «Surplus distribution») appear in the chosen language, old records too. What you wrote yourself stays as you wrote it.</li>
        </UL>
        <H3>1.47.0</H3>
        <UL>
          <li>The help articles and the server messages are now also available in English. Choose the language in Settings › Appearance or with the PT | EN buttons on the sign-in screen.</li>
        </UL>
        <H3>1.46.0</H3>
        <UL>
          <li>In English, amounts now appear as «€1,255.00», dates and month names follow English, and PDF reports and the CSV transaction list come out in English. The help home page is also translated.</li>
        </UL>
        <H3>1.45.0</H3>
        <UL>
          <li>In English, Expenses, Budget, Organise, Portfolio and Settings now appear too.</li>
        </UL>
        <H3>1.44.0</H3>
        <UL>
          <li>If you choose English, Home, the Monthly plan and Months now appear in English.</li>
        </UL>
        <H3>1.43.0</H3>
        <UL>
          <li>You can change the app language between Portuguese (Portugal) and English, in Settings › Appearance or with the PT | EN buttons on the sign-in screen.</li>
        </UL>
        <H3>1.42.0</H3>
        <UL>
          <li>Clicking «Spending» or «Unallocated» on Home opens a full page with the transactions of the period and a «Back to Home» button.</li>
          <li>In the Home goals, none is selected at first: choose one to see its pace and sub-goals. The card text is tidier.</li>
          <li>In Settings, the formulas and the change history open and close with a button. The usage-mode and light/dark-mode cards got smaller.</li>
          <li>Help now has a home page with search, «What do you want to do?» and the topics. Each article shows «On this page» and has Previous and Next.</li>
        </UL>
        <H3>1.41.1</H3>
        <UL>
          <li>Sign-in screen: the tour cards no longer cut off text and the example window is tidier. The «Example data» text is gone.</li>
        </UL>
        <H3>1.41.0</H3>
        <UL>
          <li>New sign-in screen: a small tour of the app with example data on the left, the form on the right. You can show or hide the password with the eye button, and the screen warns when Caps Lock is on and says what is missing.</li>
          <li>The Catalogues tab no longer exists in Settings: types are now managed in Organise › Types.</li>
          <li>In charts and filters, clicking a legend, a type or a parcel shows only that item. Click again to show everything.</li>
        </UL>
        <H3>1.40.0</H3>
        <UL>
          <li>You can give other people access, each with their own data. In Settings › Security › People you create the account (email and initial password), deactivate, activate or set a new password. Each person starts with an empty app and does not see your data, nor you theirs. Only the owner manages people.</li>
          <li>When you open a month to edit, the cursor no longer jumps straight to the Label.</li>
          <li>Template for new months: in the month editor, «Save as template» keeps the payslip values (salary, rates, allowance…). New months come pre-filled with it; «Remove template» deletes it.</li>
          <li>Organise › Templates gathers all the templates in one place: the payslip for new months, the split across parcels, recurring expenses and page layouts. There you view, edit, restore or remove each one.</li>
        </UL>
        <H3>1.39.0</H3>
        <UL>
          <li>You can sign in with email and password. In Settings › Security › Access account you create your account (first set the emergency secret in Cloudflare, as the guide explains). After that the code no longer signs you in, the session lasts 24 hours, and if you forget the password you reset it with the emergency code. The offline copy is not yet available with an account.</li>
        </UL>
        <H3>1.38.1</H3>
        <UL>
          <li>When signing out with account login, the app no longer shows your email.</li>
        </UL>
        <H3>1.38.0</H3>
        <UL>
          <li>Account login (Cloudflare Access) is ready: when it is turned on in Cloudflare, you sign in with your email instead of the code, with a 24-hour session. If the session ends, the app tells you and asks you to sign in again. With account login, the offline copy is not yet available.</li>
        </UL>
        <H3>1.37.0</H3>
        <UL>
          <li>Home: in the average split, hiding a parcel in the legend makes the others redo their percentages and the ring shows the total per month in the centre. The savings rate percentage is no longer blue, and the parcels table no longer scrolls sideways.</li>
          <li>Home: goals are cards with a ring. Click a goal to see its pace and sub-goals below, one per card.</li>
          <li>Monthly plan: the platform detail opens in a window with the ring, what is left to distribute and one row per platform, with amount, slider and «N assets». You can split by amount (€) or by percentage, divide equally and use «+ remaining». The assets of each platform open in another window, also by amount or percentage. The parcel card keeps only a summary.</li>
        </UL>
        <H3>1.36.0</H3>
        <UL>
          <li>The &quot;Record expense&quot; button now appears only in Basic mode and only on Home. In the other menus use that menu's record button or go back to Home.</li>
          <li>In Organise › Transactions you see all the transactions of all months, filter by month, category, parcel and type and search by note, category or amount.</li>
          <li>You can select several transactions (or all) and, in one go, change the category, change the parcel or delete them. It is all or nothing: if any is in a closed month, none changes. It only works with a connection.</li>
        </UL>
        <H3>1.35.1</H3>
        <UL>
          <li>Without a connection, an expense dated in a month that does not exist or is closed is refused straight away, with an explanation, instead of blocking the sync.</li>
          <li>With percentages, the month closing no longer shows a €0.01 deficit that did not exist, and amounts are always rounded the same way.</li>
          <li>When restoring a backup, the app checks the values (rates, limits, transactions) as on normal screens. A hand-edited file with impossible values is refused and nothing changes.</li>
          <li>A category that already has transactions cannot be deleted: it is archived.</li>
          <li>The change history of goals and sub-goals now shows what changed when editing and deleting.</li>
          <li>Server security fixes: after several failed attempts, access stays blocked for a few minutes even with the right code (before, you could still keep guessing). The daily copy to Cloudflare no longer fails when someone uses up the limit.</li>
        </UL>
        <H3>1.35.0</H3>
        <UL>
          <li>In Organise, parcels and goals now have the same list as categories and platforms: search, create, rename, archive and delete. You can only delete what has no transactions, recurring items or reserves; the rest is archived. To change amounts and goals there is a link to the full screen.</li>
        </UL>
        <H3>1.34.1</H3>
        <UL>
          <li>Restoring a backup no longer deletes the split template (platforms and assets of each parcel).</li>
          <li>Duplicating a month keeps out of the month the parcels that were out in the original.</li>
          <li>Changes made without a connection are now validated like online ones; the &quot;parcel outside this month&quot; option is also saved.</li>
        </UL>
        <H3>1.34.0</H3>
        <UL>
          <li>In charts, click a legend item to see only that one; click another to add it and one in the selection to remove it. Clicking the last one left shows everything again.</li>
          <li>New &quot;Organise&quot; menu (in More): it summarises parcels and goals, categories, platforms and transactions. In Categories and Platforms you can search, create, rename, archive and delete. You can only delete what is not in use; the rest is archived.</li>
        </UL>
        <H3>1.33.0</H3>
        <UL>
          <li>In Basic mode, Home also lets you edit the layout (the four-squares button, at the top). You can move and resize the cards and the layout is saved.</li>
          <li>The two top cards of Basic Home always have the same height, even with no expenses.</li>
        </UL>
        <H3>1.32.2</H3>
        <UL>
          <li>The cards of the various menus are now aligned and look the same: in the Monthly plan, in Parcels and goals, in Settings and in the Budget.</li>
          <li>In Recurring items and reserves, each field now has its name above it.</li>
        </UL>
        <H3>1.32.1</H3>
        <UL>
          <li>On Home (Detailed mode), the month summary card now ends on the same line as the small cards on the right, even with a saved layout.</li>
        </UL>
        <H3>1.32.0</H3>
        <UL>
          <li>In Basic mode, Home shows the available amount next to where the money goes (with a ring per category), three everyday numbers (how much you spent, how much you can spend per day and the last expense) and the latest expenses.</li>
          <li>The Goals card, in Detailed mode, highlights the goal that most needs attention, with its sub-goals, and shows the other goals in rings with the status of each.</li>
        </UL>
        <H3>1.31.0</H3>
        <UL>
          <li>The Monthly plan is clearer: the 3 steps (Money in, Where it goes, Close the month) are in a column on the left and what you choose opens on the right. The other tools (Spending for the month, Parcels and goals, Recurring items and reserves, Goal simulator, Breakdown of totals) are below.</li>
          <li>In &quot;Money in&quot; you see the total to split, the month's salary and how much was carried over from the previous month.</li>
          <li>In &quot;Close the month&quot; there is first a list of what is left before closing.</li>
        </UL>
        <H3>1.30.0</H3>
        <UL>
          <li>Split is now called Monthly plan. The screen is lighter, with the 3 steps in a single card and more space between blocks.</li>
          <li>On Home (Detailed mode), the month summary and the small cards sit side by side, aligned on the same grid.</li>
          <li>In the side bar, &quot;More&quot; is now a button that shows and hides the other options. It opens by itself when you are on one of them and remembers your choice.</li>
          <li>When recording an expense, if the category does not exist yet, you can create it right there with &quot;+ Create category…&quot;.</li>
        </UL>
        <H3>1.29.0</H3>
        <UL>
          <li>Accessibility: the app says better what each control does to people who use a screen reader, has a &quot;Skip to content&quot; button on the first Tab and respects the system's reduced-motion request.</li>
        </UL>
        <H3>1.28.0</H3>
        <UL>
          <li>New look on all pages: a soft header band and rounder cards. In Basic mode, Expenses, Budget, Portfolio and Settings show only the essentials; Detailed shows everything.</li>
        </UL>
        <H3>1.27.0</H3>
        <UL>
          <li>The Monthly plan (formerly Split) brought together the salary split, parcels and goals and the month closing, with a 3-step card (salary, split, close) that shows where you are. In Basic mode you see the current step; in Detailed, all the tabs. Old links still work.</li>
        </UL>
        <H3>1.26.0</H3>
        <UL>
          <li>The Dashboard became Home: it opens with the available amount this month (planned spending minus recorded expenses, and it changes to &quot;Spent above plan&quot; if you go over) and where the money goes. In Basic mode you see only this; in Detailed, the usual charts too. When recording an expense you choose the parcel (by default, the spending one).</li>
        </UL>
        <H3>1.25.0</H3>
        <UL>
          <li>Simpler menu: Home, Monthly plan and Months in view, and the rest under &quot;More&quot;. There is now a &quot;Record expense&quot; button always at hand, at the bottom of each page, in Basic mode. The mode (Basic or Detailed) is chosen in Settings › Features; people already using the app stay on Detailed.</li>
        </UL>
        <H3>1.24.0</H3>
        <UL>
          <li>New Settings › Appearance section: choose the app colour (Sky, Sage, Peach, Lavender or Tide) and light, dark or automatic mode. The choice is saved in your account. Values and percentages going up or down appear in green, amber or red. The app now has a new, rounder typeface.</li>
        </UL>
        <H3>1.23.2</H3>
        <UL>
          <li>A little hand when hovering over buttons, tabs and switches. Tab bars no longer overlap the content when scrolling down and, on a phone, scroll only sideways. The Split no longer has the summary covering the parcels on a phone.</li>
        </UL>
        <H3>1.23.1</H3>
        <UL>
          <li>AI assistant: it also understands &quot;close the month&quot; (it stays off until there is a key and you turn the option on).</li>
        </UL>
        <H3>1.23.0</H3>
        <UL>
          <li>Month closing: if money is left over, &quot;carry over to the next month&quot; comes already chosen (if the next month exists and is open). With no remainder, or in deficit, the month closes without choosing a destination.</li>
          <li>Split: the carry-over received from the previous month counts in the available amount and in &quot;Left to split&quot;, with a note saying how much it is.</li>
          <li>Assistant: new &quot;Close the month&quot; task.</li>
        </UL>
        <H3>1.22.0</H3>
        <UL>
          <li>AI assistant for free sentences (&quot;I spent 40 on groceries yesterday&quot;): ready but off. It only appears if the server has an API key and you turn the option on in Settings › Features. The AI only interprets the sentence (it never sees your amounts or saves); you always have to confirm. Limit of 50 requests a day.</li>
        </UL>
        <H3>1.21.0</H3>
        <UL>
          <li>Assistant: a floating button opens a step-by-step conversation with four tasks: record the month, record an expense, distribute what is left and see how you are doing this month. It always shows what it will save and only saves when you confirm; &quot;Go back&quot; corrects the previous answer. Turn it off in Settings › Features › Assistant.</li>
        </UL>
        <H3>1.20.0</H3>
        <UL>
          <li>First-use setup: one question (&quot;What do you want to track?&quot;) and the app turns on only what you need, or turns everything on. People who already used the app do not see it. In Settings › Features there is &quot;Repeat the setup&quot;.</li>
        </UL>
        <H3>1.19.0</H3>
        <UL>
          <li>Split renewed: summary with a bar and &quot;Left to split&quot;, a &quot;takes part this month&quot; switch per parcel, − and + buttons, and &quot;Distribute what is left&quot; with a preview.</li>
          <li>Template per parcel (amount, platforms and assets) for new months: &quot;Save as template&quot; and &quot;Apply template&quot; (they used to be called rules).</li>
          <li>Platform detail closed by default, with &quot;To detail&quot;.</li>
        </UL>
        <H3>1.18.0</H3>
        <UL>
          <li>New Split page: the salary split across parcels and the transactions of each month move to their own menu, with a month selector. The month editor keeps only the salary and shows a summary with a button to open the Split. On a phone, the Portfolio moves to &quot;More&quot;.</li>
        </UL>
        <H3>1.17.0</H3>
        <UL>
          <li>New Settings › Features tab: turn Salary split, Transactions, Parcels and goals, Platforms and portfolio, IRS Jovem and Reconciliation on or off. What you turn off disappears from the menu, the month and the Dashboard; the data stays saved and returns when you turn it on again. People who already used the app keep everything on.</li>
        </UL>
        <H3>1.16.0</H3>
        <UL>
          <li>Tabs with a green line in Settings, Closing and planning, the Month editor and parcels. On small screens they scroll sideways instead of wrapping onto two lines, and stay fixed at the top in Settings and Closing.</li>
        </UL>
        <H3>1.15.0</H3>
        <UL>
          <li>Main libraries updated (React 19, Vite 8, Tailwind 4, Recharts 3, TypeScript 7). No changes to the formulas or the data.</li>
        </UL>
        <H3>1.14.0</H3>
        <UL>
          <li>Parcels and goals: list on the left and the parcel detail on the right, with Goal, Sub-goals, History and Settings tabs.</li>
          <li>&quot;Record money in/out&quot; changes the accumulated amount (it also corrects the total or transfers to a sub-goal); &quot;Record market value&quot; only shows the gain or loss.</li>
          <li>Exchange rates next to each sub-goal in another currency. Month fields in Portuguese in all browsers.</li>
          <li>&quot;Sign out&quot; in the menu; version and last backup moved to the top of this page. The year of the yearly comparison is chosen by hand.</li>
          <li>Empty cards take up less space on the Dashboard and in the Budget.</li>
        </UL>
        <H3>1.13.0</H3>
        <UL>
          <li>Portfolio: "Current value and return". You enter what each savings or investment parcel is worth and see the gain or loss against what you put in.</li>
          <li>Annual PDF report (<KBD>Report</KBD> button, under "What to include").</li>
          <li>Expenses: search across all months and "Undo" after removing.</li>
          <li>Keyboard shortcuts (<KBD>?</KBD> shows the list) and the last backup status in the side menu.</li>
          <li>Layout: aligned indicators, amounts with a comma in Settings and less empty space. The offline offer moved to Settings, Security tab.</li>
        </UL>
        <H3>1.12.7</H3>
        <UL>
          <li>Monthly and yearly comparison: "Total allocated per parcel" is now a normal row, with totals and change, and the parcels sit below as sub-indicators.</li>
          <li>Parcel and month-editor fields named for screen readers. No changes to the formulas or the data schema.</li>
        </UL>
        <H3>1.12.6</H3>
        <UL>
          <li>Goals without a starting balance: assigning a contribution to a sub-goal no longer increases the goal's total.</li>
          <li>Editing a contribution or withdrawal cannot leave it below the amount assigned to sub-goals, nor change its type or parcel while there are assignments.</li>
          <li>"Apply rules" is all or nothing. The consistency check warns when the platform distribution goes over the parcel total.</li>
          <li>With two months of the same year and month (e.g. "December" and "December (allowance)"), dates and recurring items use the open month.</li>
        </UL>
        <H3>1.12.5</H3>
        <UL>
          <li>Lighter first load: the database and validation code no longer ships in the interface bundle.</li>
          <li>Internal clean-up (unused code and dependencies) and reorganised documentation. No changes to the interface, the formulas or the data schema.</li>
        </UL>
        <H3>1.12.4</H3>
        <UL>
          <li>The app now requires Node 24 (before it accepted Node 20): <code>engines</code>, types (<code>@types/node</code> 24) and install instructions updated. No changes to the interface, the formulas or the data schema.</li>
        </UL>
        <H3>1.12.3</H3>
        <UL>
          <li>An action that fails (delete, duplicate, apply suggestion) always shows a warning; if the data does not load, the error appears with "Try again" instead of staying on loading.</li>
          <li>Closing the month editor with unsaved changes asks for confirmation; so does deleting a transaction or a category.</li>
          <li>Settings: an emptied or unchanged rate field no longer saves 0%.</li>
          <li>Accessibility: Type and Parcels filters usable with the keyboard only, month fields tied to their labels, Dashboard parcel rows reachable by keyboard and better contrast in warnings.</li>
          <li>Expenses and Monthly closing explain what to do when there are no months yet.</li>
        </UL>
        <H3>1.12.2</H3>
        <UL>
          <li>Security: the access code is checked before reading the request body; limit on attempts per IP (IPv6 by /64) and global; the check no longer blocks the server.</li>
          <li>People who already entered the right code are not locked out by failed attempts from others on the same IP.</li>
          <li>The development server stops serving the database and the backups.</li>
        </UL>
        <H3>1.12.1</H3>
        <UL>
          <li>A transaction dated in a closed month is no longer moved to that month: the server refuses and asks you to reopen it.</li>
          <li>Reconciliation: "Apply as entries" uses a date inside the reconciled month, so the month closes at zero and the next month is not affected.</li>
          <li>A parcel with an allocation in closed months cannot be deleted (it is archived); the surplus split closes at zero to the cent.</li>
          <li>Categories are compared ignoring capitals; the yearly projection counts calendar months; "today" dates use local time; in the comparison with a fixed year, categories add up the same months as the totals.</li>
        </UL>
        <H3>1.12.0</H3>
        <UL>
          <li>Monthly and yearly comparison: in <em>Compare with year</em> you choose the year first and then the months; the comparison year only shows the other years.</li>
          <li>In <em>Compare with month</em> the base (earlier) months appear first and then the comparison (later) ones; the change reads from the base to the comparison.</li>
          <li>Removed the "previous year" option from the comparison year. No changes to the financial formulas or the data schema.</li>
        </UL>
        <H3>1.11.0</H3>
        <UL>
          <li>Monthly and yearly comparison: choice of comparison type, months to compare and comparison year, with the choice saved and shared between Home and the Budget.</li>
          <li>New metrics in the comparison: gross income, deductions, effective tax burden and total per parcel.</li>
          <li>Monthly report: the Markdown download was removed; only the PDF remains.</li>
          <li>No changes to the financial formulas or the data schema.</li>
        </UL>
        <H3>1.10.0</H3>
        <UL>
          <li>Goal pace: a warning when, at the current pace, a goal does not reach its target by the target date, with what would be needed to save per month.</li>
          <li>Comparison with the previous year on Home and in the Budget (by indicator and by category).</li>
          <li>Unusual expenses: categories of the chosen month well above the usual.</li>
          <li>Monthly PDF report (the Markdown download goes away).</li>
          <li>API routes validated with formal schemas: requests with unknown fields or invalid identifiers are refused.</li>
          <li>No changes to the financial formulas or the data schema.</li>
        </UL>
        <H3>1.9.1</H3>
        <UL>
          <li>Responsive review of fields, forms, cards, charts, windows and Help on computer, tablet and phone.</li>
          <li>Sub-goals on the Dashboard with accumulated amount, target, amount missing and progress; an independent button per goal, collapsed by default.</li>
          <li>Custom layouts stacked in compact spaces and invalid geometry normalised to the grid.</li>
          <li>No changes to the financial formulas or the data schema. The version does not certify all browsers or physical devices.</li>
        </UL>
        <H3>1.9.0</H3>
        <UL>
          <li>Interface adapted to phones, with a bottom navigation bar and the monthly split in cards.</li>
          <li>Optional offline mode with an encrypted local copy, a change queue and conflict review.</li>
          <li>Fixed the error when updating an open month.</li>
        </UL>
        <H3>P3</H3>
        <UL>
          <li>Catalogue of platforms and custom types; backup version 3 with an atomic restore.</li>
          <li>Distribution of monthly parcels by platforms and by assets.</li>
          <li>Starting balance, adjustments, sub-goals and manual currency conversion.</li>
          <li>Expenses by month and day menu.</li>
        </UL>
        <H3>P2</H3>
        <UL>
          <li>Consistent time filters between the Dashboard and the Budget, with presets and comparison with the previous period.</li>
          <li>Drill-down on KPIs and charts with editing and deleting of transactions.</li>
          <li>Monthly report that can be archived as Markdown, with an option to hide amounts.</li>
          <li>Help and documentation centre for the app.</li>
        </UL>
        <H3>P1</H3>
        <UL>
          <li>Budget by category, year-end projection, emergency reserve/runway and surplus distribution suggestion.</li>
        </UL>
        <H3>P0</H3>
        <UL>
          <li>App foundation: months, income, deductions, parcels, dashboard and portfolio.</li>
        </UL>
      </>
    ),
  },
];
