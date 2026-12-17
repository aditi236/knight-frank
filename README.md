# Global Investment Portal: prototype

A working prototype for the Knight Frank AI Intern Technical Challenge. All properties, people, clients and figures are fictional sample data.

## Run it

```
npm install
npm run dev
```

Open http://localhost:3100. Choose a demo account on the sign-in page and it fills in the form for you. "Reset demo" at the bottom of every page returns everything to the starting point and clears the chats.

| Check | Command |
|---|---|
| Tests for search, the assistant, the help guide, client fit and spreadsheet upload | `npm test` |
| Types | `npm run typecheck` |
| Production build | `npm run build` |

## The dashboard

On laptops and larger screens the client dashboard fits one screen. The client's own portfolio and the recommended properties take most of it. Three cards underneath show the latest enquiries and replies, the newest documents (each opens directly) and the main criteria, with an Edit button. Contact, beside the adviser's photo, starts a new question. A client who owns nothing yet sees recommendations across the full width. "What's new" is in the bell at the top of every client page: pointing at it shows the messages, pressing it keeps them open, and pressing a message opens it in full. While anything is unread, the bell says how many new messages there are (phones show only the number). Pointing at a photo, the portfolio ring or a dotted term shows more detail. Keyboard focus does the same, and the pop-ups hold the same facts for touch screens. Every part opens a pop-up with the detail. Clients are not shown how many properties they viewed or saved. Pressing "Sample data" at the top explains the demo and resets it (on phones, use "Reset demo" in the footer). Icons and the adviser's photo are in `components/Icon.tsx`. The photo is a stock portrait, because Layla is made up. The open pop-up is kept in the address, such as `/dashboard?open=documents`, so the assistant can open it and Back closes it. Phones stack the sections.

## My portfolio

`/portfolio` shows everything the client owns: key figures, a breakdown by asset class and region, lease expiries, and each property with an "Ask Layla" button. The dashboard's portfolio heading and photos open it. Old `/dashboard?open=portfolio` addresses still lead there, and `?open=recommended` leads to the recommendations in the portal.

### Investment portal

- **Portal page:** region photos, then a button for each asset class with its count, then search and filters. Income, size and choosing by name sit under More. The four lists show how many properties they hold.
- **Three views:** cards with the key figures, a list with photos, and a map with the chosen city's properties beside it.
- **Property page:** price, yield, income, fit and the three actions sit beside the photos, so they show on the first screen of a laptop. Building figures and the client's criteria follow below.
- **Investment memorandum:** one press downloads a PDF with the property's photos, summary, highlights and key facts. The browser builds it (`lib/memorandum.ts`, `lib/pdf.ts`), so no file leaves the computer. Private sales need Layla's approval first.
- **Compare:** four tiles say which property comes first on yield, price, leases and fit. The table marks the highest figure in a row and draws bars. It prints for a committee.

Rule used: things people read or compare get a page. Quick looks and short tasks stay as pop-ups.

## Back links

The adviser's side (`/admin`) has five tabs in the top bar, each with its own address and a red count where something is waiting. The inbox starts with what needs doing today, then shows one queue with the chosen message and its drafted reply beside it. Each client has a page with what to know before calling, what they want, what to offer and what they looked at. Matches are sent from a pop-up that opens over the client or the property list.

Every page below the two main tabs starts with "Back to ...", which names and returns to the page the client really came from, including its filters or open pop-up. `components/Back.tsx` keeps the trail in the browser tab. My dashboard and the main tabs start a new trail.

## The help guide

The ? icon at the top opens a short guide to the sections on the current page, for clients and for the adviser. Pressing an entry, or Next, points to that section. It opens by itself once for each person. The words are in `lib/guide.ts`.

## Atlas Agent, the assistant

On a wide dashboard it is a search bar beside the adviser. Pressing the bar shows a ready first reply, counted from the client's own matches and messages, and questions to try. Everywhere else a button at the bottom right opens it. Answers appear in a chat. The bar, the button and the chat all say it is AI. There is no other question box.

It answers questions in plain words by setting the portal's real filters, and it can compare, explain and prepare an enquiry. The client always checks and sends the enquiry.

It also does small tasks inside the portal:

| Done at once, with Undo | Shown first, then the client confirms |
|---|---|
| Open any page, document list or memorandum | Change saved criteria (shows before, after and the new number of matches) |
| Save to or remove from the shortlist | Request access to a private sale (the client must press the NDA button) |
| Change currency | Send an enquiry |

It works only inside this portal. It does not browse the web.

1. **Understand.** Built-in rules turn the question into filters. If an AI key is set, Claude does this step and the rules are the backup.
2. **Answer.** The portal's own search runs, and code writes the reply from property records. Claude never sees prices and never writes a figure, so it cannot invent one.

The app works without a key. To turn Claude on, do one of these, then restart the app:

- Sign in with `ant auth login` (Anthropic's command-line tool) and put `KF_ASSISTANT_AI=on` in `.env.local`.
- Copy `.env.example` to `.env.local` and add your `ANTHROPIC_API_KEY`.

Claude receives the client's question, the current filters, and the names and cities of properties that client can see. It does not receive the client's name, criteria or any prices. If the main model declines a question, Anthropic's fallback model is tried. If that fails too, the rules answer.

Limits: the portal cannot filter by occupancy, lease length or number of rooms, and the assistant says so when asked.

## How it is organised

| Folder | What it holds |
|---|---|
| `app/` | Pages: sign in, `dashboard`, `portal`, `property`, `compare`, `admin` |
| `components/` | Shared parts: filter bar, map, property card, admin screens (`components/admin/`, one file for each tab) |
| `lib/search.ts` | Filters, sorting, currency and client fit, with no screen code |
| `lib/criteria.ts` | Works out a criteria change before the client confirms it |
| `lib/brief.ts` | Client briefs, near misses, drafted replies and drafted match notes for the adviser |
| `lib/assistant.ts` | Understands questions and writes answers from the records |
| `app/api/understand/` | Optional Claude step, on the server so the key stays private |
| `lib/describe.ts` | Summaries, highlights and reasons for recommendations |
| `components/Voice.tsx`, `lib/speech.ts` | Speaking to Atlas and Beacon: the microphone, and reading names that were misheard |
| `lib/howto.ts` | Fixed help answers for both agents: what each page or tab is for, and where to find things |
| `lib/desk.ts` | Beacon Agent: reads an adviser's request and passes it to the right agent |
| `app/api/desk/` | Optional Claude step for Beacon, on the server |
| `app/api/limits.ts` | One spending limit shared by both Claude steps |
| `lib/whatsapp.ts` | What the WhatsApp agent took from each message, and what reaches a client's record |
| `lib/store.tsx` | Everything people change, and the Deal Scout alerts |
| `data/` | Sample properties and clients. `scripts/build_data.py` rebuilds the properties |

Filters are kept in the page address, so Back, bookmarks and links from the assistant open the right results. The assistant uses the same `lib/search.ts` functions as the filters.

## Beacon Agent, the adviser's main agent

On the adviser's side, a button at the bottom right opens Beacon Agent. It reads a request and passes it to Deal Scout (matches), Adviser Assistant (drafts) or the WhatsApp agent (details from messages). The answer shows which agent did each part. If an AI key is set, Claude reads the request first: it names the job, the client, the property or the tab, and understands everyday wording, spelling mistakes and words such as "her" or "that hotel". Fixed rules then do the work from the portal's records, and they also read the request if Claude is off or unsure. Notes open as drafts, and publishing needs a yes, so a client receives nothing until the adviser presses the button.

## What is simulated

- **Sign-in** is a demo, not security. All data is in the browser, including confidential names that the screens hide. A real build would check access on the server.
- **Changes** are saved in this browser only. Open the client and adviser in the same browser to see both sides.
- **Agents** follow fixed rules. Atlas and Beacon can use Claude to read what people ask, and only with a key. Claude never does the work or writes a figure. Atlas's Claude step was checked live with seven questions, including the four in the brief, and Beacon's with four requests on 17 December 2026.
- **Beacon sends client names to Claude.** It sends client names, organisations, property names and the last few lines of the chat, but no prices, criteria or WhatsApp messages. This assumes secure sign-in and Knight Frank's own agreement with Anthropic. Atlas sends no client names.
- **NDA acceptance and portfolio** show the journey only.
- **Help questions** such as "how do I upload a spreadsheet?" get a fixed answer written in `lib/howto.ts`. Claude, or the rules, only choose which one, so an agent cannot give made-up instructions.
- **The microphone** listens through pauses until the person presses it again. The words appear in the box as they are heard and stay there to check and send.
- **Speech** is turned into text by the browser's own service (Chrome, Edge and Safari), which may work online. The portal receives only the words and stores no sound. The agents answer in text, and ask in text when something is missing. Browsers without this service show no microphone.
- **Chats with Atlas** are not shown to the adviser. Agent activity lists only criteria changes and access requests made through it.
- **The WhatsApp agent** is a simulation with prepared messages. Brokers would talk to it only in WhatsApp. The portal shows what it extracts and adds to each client's record. Clients are never alerted about it. A broker decides if a detail changes a client's criteria, which then shows in the client's portal without an alert.
- **Memorandum uploads** record the file name, not the file.
- **Exchange rates** are fixed and illustrative, set on 15 December 2026.
- **Size type** (GLA or NLA) is assumed from the asset class. Real data should state it.
- **Client logos** are made-up marks.

Photos load from Unsplash and do not show the fictional properties. The logo belongs to Knight Frank. Fonts are free substitutes for Tiempos Headline and Suisse Intl.
