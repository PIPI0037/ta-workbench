# TA Workbench

A teaching assistant is waiting for a lecturer to approve a field trip brief. The brief is due this Friday. Should it be listed under **Waiting** or **Due This Week**?

TA Workbench keeps two facts separate. The task record says whose turn it is to act. The weekly view shows what needs attention first. A change in deadline can move a task without changing its status.

**[Download the offline demo](./TA-Workbench.html)** using GitHub’s **Download raw file** button, then open it in a browser. All records are fictional. No sign-in, external requests or installation are needed.

![A task due on Friday is listed under Due This Week while its status remains Waiting.](./weekly-view.jpg)

## Try the rule

The example fixes today at Wednesday, 19 August 2026 in Hong Kong. Select a deadline for **Confirm field trip brief**.

| Choice | Saved status | Weekly group |
| --- | --- | --- |
| Yesterday | Waiting | Overdue |
| This Friday | Waiting | Due This Week |
| Next Monday | Waiting | Waiting |
| No deadline | Waiting | Waiting |
| Mark complete | Completed | Removed from the active view |

Select **Reopen task** to bring it back. The example uses three visible groups and four sample tasks. Its controls change in-memory state. Refreshing the page restores the starting example.

## How the full workbench works

I designed TA Workbench for my own teaching coordination and built it with AI coding assistance. I chose to compute the weekly groups from existing records so that a new week cannot leave a stale copy of a task in yesterday’s list.

```mermaid
flowchart LR
    A[React task editor] --> B[Validate status change]
    B --> C[IndexedDB transaction via Dexie]
    C --> D[Current task]
    C --> E[Append progress update]
    D --> F[Weekly grouping]
    G[Hong Kong calendar] --> F
    F --> H[Dashboard]
    E --> I[Task history]
```

A change to **Waiting** requires a record of who or what is holding up the task. The application saves the current task and its progress entry in one transaction. The dashboard reads the current state. The history view keeps the sequence of changes available for review.

The original application uses React, TypeScript, Dexie and IndexedDB. Vitest covers date boundaries and task transitions. Playwright exercises a workflow from the inbox to a saved progress entry. Course materials, institutional links, real schedules, identities and the private database are excluded from this repository.

## What this repository contains

This is a reduced, AI-assisted reconstruction of the weekly grouping rule. It uses date-only deadlines and a fixed example clock. The full editor, persistent storage, time-specific deadlines and ordering within groups are outside the demo.

- [weekly.ts](./weekly.ts) derives one group per active record. Earlier conditions win. A date-only deadline stays open throughout its calendar day.
- [weekly.test.ts](./weekly.test.ts) tests Monday rollover, closed tasks, non-mutation, unique placement and invalid dates.
- [main.tsx](./main.tsx) renders the example and its controls. The saved status and the computed group are visible side by side.
- [TA-Workbench.html](./TA-Workbench.html) bundles the example for offline viewing, including the React runtime and licence notices.

## Run from source

Use Node.js 22.12 or later in the 22.x series with npm.

```sh
npm install
npm test
npm run dev
```

Run `npm run build` to type-check and generate the browser build in `dist/`. Run `node offline.mjs` after the build to regenerate the self-contained HTML file.

## Design trade-off

A deadline-first display makes an urgent dependency visible. It can also make the **Waiting** count look smaller than the number of outstanding replies. In the full application, a separate view groups records by their saved status. A coordinator checking every outstanding reply should use that view.
