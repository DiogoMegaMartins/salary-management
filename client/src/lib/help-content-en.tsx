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
        <H3>Reports</H3>
        <P>
          Create them in <KBD>Settings</KBD> › <KBD>Reports</KBD>, in three steps: the report and the period (month, year, range or
          all), the parts to include and the format (<strong>PDF</strong>, <strong>Excel</strong> or <strong>CSV</strong>). The file is
          created on your device, nothing is changed, and <em>Hide amounts in euros</em> replaces the amounts with markers.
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
];
