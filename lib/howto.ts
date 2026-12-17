/**
 * Fixed answers to "how do I…", "where is…" and "what is this for?". Claude or the rules only pick one, so an agent
 * can never give made-up instructions. Each answer says where to go, and `next` is a request the agent can do for you.
 */
export interface How { key: string; q: string; words: RegExp; text: string; next?: string }
const how = (key: string, q: string, words: RegExp, text: string, next?: string): How => ({ key, q, words, text, next });

export const CLIENT_HOW: How[] = [
  how('contact', 'How do I contact Layla?', /\b(contact|message|talk to|speak to|reach|email|call|write to)\b.*\b(layla|adviser|advisor|someone|knight frank)\b|\bmy (adviser|advisor)\b/,
    'Open My dashboard and press Contact beside Layla’s photo. Or tell me what you want to ask, and I will prepare the message for you to check.', 'Contact Layla'),
  how('access', 'How do I see a confidential property?', /\b(confidential|private sales?|locked|hidden|request access|access)\b/,
    'Some properties are confidential. Open one and press Accept NDA and request access. When Layla approves it, you can see the details.'),
  how('enquiries', 'Where are my enquiries?', /\b(enquir(y|ies)|my questions|repl(y|ies)|answers? from|messages? from)\b/,
    'Your questions to Layla, and her replies, are on My dashboard under Enquiries. The bell at the top shows anything new.', 'Show my enquiries'),
  how('documents', 'Where are my documents?', /\b(documents?|memorand(um|a)|nda|pdf|download)\b/,
    'Memorandums and NDAs shared with you are on My dashboard under Documents. On a property page, press Download memorandum to get a PDF.', 'Show my documents'),
  how('criteria', 'How do I change my criteria?', /\b(criteria|preferences?|requirements?)\b/,
    'Your criteria are the 5 things every property is checked against. On My dashboard, press My criteria to see or change them. Or tell me what to change.', 'Edit my criteria'),
  how('portfolio', 'Where is my portfolio?', /\b(portfolio|holdings|what i own|properties i own|lease expir\w*)\b/,
    'Press My portfolio at the top. It shows the properties you own, what they are worth and earn, and when their leases end.', 'Open my portfolio'),
  how('compare', 'How do I compare properties?', /\bcompar\w*\b/,
    'In the Investment portal, tick Compare on two or three properties, then press Compare properties. Or ask me, for example “Compare my shortlist”.', 'Compare my shortlist'),
  how('save', 'How do I save a property?', /\b(save|saved|shortlist|heart|favou?rites?)\b/,
    'Press the heart on a property to save it to your shortlist. To see it, open the Investment portal and press My shortlist above the results.', 'Show my shortlist'),
  how('map', 'Can I see properties on a map?', /\bmaps?\b/,
    'Yes. In the Investment portal, press Map above the results.', 'Show them on a map'),
  how('recommended', 'Where are my recommendations?', /\b(recommend\w*|suggest\w*|picks?|full match)\b/,
    'Recommended for you is on My dashboard. “Full match” means a property meets all 5 of your criteria. Layla’s picks are in the Investment portal under Broker matches.', 'What do you recommend for me?'),
  how('currency', 'How do I change the currency?', /\b(currenc(y|ies)|dollars?|euros?|pounds?|dirhams?|aed|usd|eur|gbp)\b/,
    'Use the currency menu at the top to show every price in dollars, euros, pounds or dirhams. Or ask me to change it.', 'Show prices in dirhams'),
  how('updates', 'What does the bell do?', /\b(bell|notifications?|alerts?|unread)\b/,
    'The bell at the top shows your messages. The number is how many you have not read yet.', 'What’s new?'),
  how('search', 'How do I find a property?', /\b(search|find|filters?|investment portal|browse|all (the )?properties|look(ing)? for)\b/,
    'The Investment portal shows every property. Choose regions and asset classes, or press Filters for price, yield and more. Or just ask me, for example “Offices in Europe”.', 'Open the investment portal'),
  how('dashboard', 'What is My dashboard for?', /\b(dashboard|home ?page|main page|start page)\b/,
    'My dashboard is about you: Layla, your recommendations, your portfolio, your enquiries, documents and criteria. Press My dashboard at the top.', 'Open my dashboard'),
  how('agent', 'How do I use Atlas?', /\b(atlas|microphone|mic|voice|speak|you work|use you)\b/,
    'I am Atlas, an AI agent. Type, or press the microphone and speak. Press it again when you have finished, check the words, then send. I can find, compare and explain properties, and you can undo what I do.'),
  how('guide', 'Is there a guide to this page?', /\b(guide|tour|sections?|question mark|this page)\b/,
    'Press ? at the top. It shows what each section of the page does and points to it.'),
  how('signout', 'How do I sign out?', /\b(sign|log) ?(out|off)\b/, 'Press Sign out at the top of the page.'),
];

export const STAFF_HOW: How[] = [
  how('upload', 'How do I upload a spreadsheet?', /\b(csv|spreadsheets?|upload|excel|import|template|bulk|many properties)\b/,
    'Open Properties and press Upload a spreadsheet. Press Download the template first to see the columns. It takes CSV files.', 'Open Properties'),
  how('add', 'How do I add a property?', /\b(add|new|create|list)\b.*\bpropert(y|ies)\b|\badd a property\b/,
    'Open Properties and press Add a property. To add many at once, press Upload a spreadsheet.', 'Open Properties'),
  how('publish', 'How do I publish a draft?', /\b(publish\w*|drafts?|go live|make .{0,20}live)\b/,
    'Drafts are in Properties. Press Publish beside one, and Deal Scout alerts the clients it fully matches. Or ask me, for example “Publish a draft”.', 'Publish a draft'),
  how('edit', 'How do I edit or archive a property?', /\b(edit|archive\w*|remove|delete|change|update)\b.*\bpropert(y|ies)\b|\barchive\w*\b/,
    'Open Properties, find the property and press Edit or Archive. Archived properties are hidden from clients.', 'Open Properties'),
  how('access', 'How do I approve an access request?', /\b(access|nda|confidential)\b/,
    'Access requests are in the Inbox. Open one and press Approve access. The client can then see the confidential details.', 'Open Inbox'),
  how('reply', 'How do I reply to a client?', /\b(repl(y|ies)|respond|answer|approve and send)\b/,
    'Open the enquiry in the Inbox. A reply is already drafted: edit it, then press Approve and send. Nothing is sent before that.', 'Open Inbox'),
  how('match', 'How do I send a client a match?', /\b(send|offer|pitch|share)\b.*\b(match(es)?|propert(y|ies)|client)\b|\bmatch(es)?\b/,
    'Open Clients, choose a client and press Offer beside a property. Check the drafted note, then send it. Or ask me, for example “What can I offer Sara?”.', 'Which clients have matches?'),
  how('demand', 'What is the demand panel?', /\b(demand|gaps?)\b/,
    'Demand is in Properties. It compares what clients want with what is live, to show the gaps. Press one to filter the list.', 'Open Properties'),
  how('review', 'How do I review WhatsApp details?', /\b(review|whats ?app details?|criteria to review)\b/,
    'Details the WhatsApp agent took from your messages appear in Clients. Only your team sees them, and you decide if one changes the client’s criteria.', 'Open Clients'),
  how('inbox', 'What is the Inbox for?', /\b(inbox|enquir(y|ies)|requests?)\b/,
    'The Inbox shows client enquiries and access requests waiting for your answer. Press one to open it.', 'Open Inbox'),
  how('clients', 'What is the Clients tab for?', /\b(clients?|crm|client records?|criteria|brief)\b/,
    'Clients shows what each client wants, what they looked at and what to offer them. Choose a client to see their record.', 'Open Clients'),
  how('whatsapp', 'What is the WhatsApp tab for?', /\bwhats ?app\b/,
    'WhatsApp shows how your messages to the WhatsApp agent become details in client records. It is a simulation in this prototype.', 'Open WhatsApp'),
  how('activity', 'What is Agent activity for?', /\b(agent activity|activity|log|audit|history|record of|agents? did|agents? have done)\b/,
    'Agent activity is a record of what the agents did, and who approved it. The newest actions are at the top.', 'Open Agent activity'),
  how('properties', 'What is the Properties tab for?', /\bpropert(y|ies)\b/,
    'Properties is where you add, edit, publish or archive properties, and see which clients to call about each one.', 'Open Properties'),
  how('currency', 'How do I change the currency?', /\b(currenc(y|ies)|dollars?|euros?|pounds?|dirhams?)\b/,
    'Use the currency menu at the top to show every price in dollars, euros, pounds or dirhams.'),
  how('reset', 'How do I reset the demo?', /\breset\b/, 'Press Reset demo at the top to put the sample data back as it started.'),
  how('agent', 'How do I use Beacon?', /\b(beacon|microphone|mic|voice|speak|you work|use you|agents?)\b/,
    'I am Beacon. Type, or press the microphone and speak. Press it again when you have finished, check the words, then send. I pass the work to Deal Scout, Adviser Assistant or the WhatsApp agent.'),
  how('guide', 'Is there a guide to this page?', /\b(guide|tour|sections?|question mark|this page|this tab)\b/,
    'Press ? at the top. It shows what each section does and points to it.'),
  how('signout', 'How do I sign out?', /\b(sign|log) ?(out|off)\b/, 'Press Sign out at the top of the page.'),
];

/** "How do I…", "where is…", "what is X for". Not "what can I offer…", which is a task. */
export const asksHow = (t: string) => /\b(how (do|can|does|to|should)|where('s| is| are| do| can)?|explain|purpose|what('s| is| are| does) (the|a|an|my|this)\b.*\b(for|do|does|mean|tab|page|section|panel|button)|what (is|are) .{0,30} for\b|which (page|tab|button|menu)|is there (a|an)\b|can i (see|change|add|upload|find|use|save)|show me how|help (me )?(with|to))\b/i.test(t);

/** The answer a question is about, or nothing. The list is in order, most specific first. */
export const howFor = (t: string, list: How[]) => (asksHow(t) ? list.find((h) => h.words.test(t.toLowerCase())) : undefined);
