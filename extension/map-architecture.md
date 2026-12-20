# Map this project's architecture for Doppelgeist

You are mapping the architecture of the project in this folder **as it is today**. A person
reviews your map in Doppelgeist and approves it. Your job is the map only: **do not edit any
code file and do not add comments or markers to the code.**

## What to write

Write **one file, once, complete**: `proposals.md` in the project root (if `doppel/proposals.md`
already exists, write that one instead). Doppelgeist opens the review as soon as the file
changes, so do not save half-finished versions of it.

If `architecture/` already has a diagram, read it first. Start from it, keep its `#` title and
every element's key, and change only what the code shows differently. Mark a block you add
`proposed`, a block you change `modified`, and a block that is gone `removed` (keep its row).

## How to map

1. Read the README, `docs/`, any specs, the build files and the code.
2. Draw **as few blocks as tell how the system works: 8 or fewer is best, 10 at most.** One block
   per part of the system, by what it is for (Orders, Billing, Dock terminals), not one per file
   or per layer. Code organised by layer (`api/`, `services/`, `repos/`) still gets one block per
   feature, with its files from every layer.
3. Add the people, stores and outside systems the code really talks to.
4. Draw an arrow for every real dependency and label it with what flows, short: `orders · HTTPS`,
   `reads and writes`, `order.placed`. No type or function names in labels.
5. A part that only declares modules (`index.ts` that re-exports, `__init__.py` with imports,
   `mod.rs`) is not a block: put it in the Code of the block it belongs to.
6. Parts that talk through events: draw an arrow from the publisher to each subscriber, labelled
   with the topic. The bus itself is not a hub every arrow passes through.
7. A block nearly every other block uses (the domain model, configuration, logging): draw none
   of its arrows, and put a `%% shared: <who reads it, who writes it, what for>` line above it.
8. Requirements: take them from the README, docs or specs. Where none are written down, state
   what the code does today, one capability per line.

## The file format

~~~markdown
# bike-share

```mermaid
flowchart TD
  Rider[/Rider app/]
  Api[HTTP API]
  Reservations[Reservations]
  Billing[Billing]
  Db[(Database)]
  Payments[[Payment gateway]]
  Rider -->|reserve, ride · HTTPS| Api
  Api -->|reservations| Reservations
  Api -->|ride ended| Billing
  Reservations -->|reads and writes| Db
  Billing -->|charges| Payments
```

| Element | Responsibility | Requirements | Status | Code |
|---|---|---|---|---|
| Rider | The screen riders reserve and ride from. | R1 | proposed | app/ |
| Api | Takes the rider's requests and hands them to the part that handles them. | R1 R2 | proposed | src/api/** |
| Reservations | Holds a bike for a rider for a few minutes. | R1 | proposed | src/reservations/, test/reservations/ |
| Billing | Charges a ride when it ends. | R2 | proposed | src/billing/** |
| Db | Reservations and rides. | R1 R2 | proposed | - |
| Payments | The card payment service. Not built here. | R2 | proposed | - |

| Requirement | Statement |
|---|---|
| R1 | A rider can reserve a bike for a few minutes. |
| R2 | A ride is charged once, when it ends. |
~~~

## Rules

- **The `#` title is the diagram's name**: the project's folder name, lower case, with hyphens
  (`bike-share`). It decides where the approved diagram is saved. Never `proposals`.
- **Shapes say the kind**: `Key[Name]` a part that runs, `Key[(Name)]` a store (database, cache,
  files), `Key[/Name/]` a screen or a person, `Key[[Name]]` an outside system you do not control,
  `Key>Name]` a queue or topic.
- **Keys are word characters only** (`DockTerminals`), and **the Element column is the key,
  exactly**: not the name, not a file path. Every node has one row and every row one node.
- **Status** is `proposed` for every row of a new map.
- **Requirements** lists the ids each block serves, separated by spaces (`R1 R3`), and every id
  is in the requirements table.
- **Code** lists where each block lives, as paths from the project root, comma-separated: a
  folder (`src/orders/`), a glob (`app/billing/**`) or a file. Put every code file in exactly one
  block, and tests with the block they test. A block with no code of its own has `-`.
- Use only what the project shows. Do not invent parts, files or requirements.

## When you are done

Say in one or two lines what you mapped, and that the map is waiting for review in Doppelgeist.
