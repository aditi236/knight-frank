/** The words in the help guide. Each key matches a data-guide="key" mark on the page, and only marks that are showing are listed. */
export interface Step { key: string; title: string; text: string }
export interface Group { title: string; steps: Step[] }
const group = (title: string, rows: [string, string, string][]): Group => ({ title, steps: rows.map(([key, t, text]) => ({ key, title: t, text })) });

export const CLIENT: Group[] = [
  group('On this page', [
    // My dashboard
    ['adviser', 'Your adviser', 'Layla is your dedicated adviser. Press Contact to send a message.'],
    ['recommended', 'Recommended for you', 'Properties chosen for you. “Full match” means it meets all 5 of your criteria.'],
    ['portfolio', 'My portfolio', 'The properties you own, with their current value and income. Point at a photo for more, or press it to open your full portfolio.'],
    ['enquiries', 'Enquiries', 'What you asked Layla, and the replies. To send a new one, press Contact beside Layla’s photo.'],
    ['documents', 'Documents', 'Memorandums and confidentiality agreements (NDAs) shared with you. Press a memorandum to download it as a PDF.'],
    ['criteria', 'My criteria', 'What you want to buy. Press to see it all or change it.'],
    // My portfolio
    ['worth', 'Key figures', 'What your properties are worth, what they earn and how their value has changed.'],
    ['split', 'Portfolio breakdown', 'Your properties by asset class and by region. Point at a part to see its amount.'],
    ['leases', 'Lease expiries', 'The soonest is at the top. Red means this year or next.'],
    ['owned', 'Your properties', 'The figures for each one. Press Ask Layla if you have a question.'],
    // Investment portal
    ['regions', 'Regions', 'Choose one or more parts of the world.'],
    ['classes', 'Asset classes', 'Choose one or more, such as offices or hotels.'],
    ['filters', 'Filters', 'Search by name or place, or narrow the list by price, yield and more.'],
    ['sets', 'Your lists', 'Switch between all properties, your recommendations, Layla’s picks and your shortlist.'],
    ['view', 'Sort and view', 'Change the order, or see the results as cards, a list or a map.'],
    ['results', 'Results', 'Open a property for details, press the heart to save it, or tick Compare.'],
    // One property
    ['figures', 'Key figures', 'Price, income and size. Net yield is yearly income divided by the price.'],
    ['summary', 'Investment summary', 'What the property is, its main strengths and one point to check.'],
    ['next', 'Take the next step', 'Send an enquiry, download the memorandum or compare it with your shortlist.'],
    ['fit', 'How well it fits', 'Which of your 5 criteria this property meets, and which it misses.'],
    ['similar', 'Similar properties', 'Other properties you may like.'],
    // Compare
    ['short', 'In short', 'Which property comes first on yield, leases, price and fit.'],
    ['table', 'Side by side', 'Every figure for each property, row by row. Longer bars mean higher figures.'],
    ['print', 'Print or save', 'Make a copy to share with your committee.'],
  ]),
  group('On every page', [
    ['tabs', 'Main pages', 'My dashboard is about you. Investment portal shows every property.'],
    ['assistant', 'Atlas Agent', 'Our AI agent. It finds properties, opens pages and answers questions. Type, or press the microphone and speak. You can undo what it does.'],
    ['bell', 'What’s new', 'Point at the bell or press it to see your messages. The number shows how many you have not read.'],
    ['currency', 'Currency', 'Show all prices in dollars, euros, pounds or dirhams.'],
  ]),
];

export const STAFF: Group[] = [
  group('Your tabs', [
    ['tab-Inbox', 'Inbox', 'Enquiries and access requests waiting for your answer.'],
    ['tab-Clients', 'Clients', 'What each client wants, what they have looked at and what to offer them.'],
    ['tab-Properties', 'Properties', 'Add, edit, publish or archive properties, and see which clients to call.'],
    ['tab-WhatsApp', 'WhatsApp', 'Shows how your messages to the WhatsApp agent become details in client records. A simulation.'],
    ['tab-Agent activity', 'Agent activity', 'A record of what the agents did, and who approved it.'],
  ]),
  group('In this tab', [
    ['today', 'What needs doing', 'The numbers show what is waiting. Press one to go there.'],
    ['inbox', 'Inbox', 'Client questions and access requests. Press one to open it.'],
    ['reply', 'Your answer', 'A reply is drafted for you. Edit it, then approve. Nothing is sent before that.'],
    ['people', 'Client list', 'Choose a client. A red number means something is waiting.'],
    ['brief', 'Before you call', 'What is waiting, what this client cares about and who is on their team.'],
    ['match', 'Send a match', 'Choose a property, check the drafted note and send it to the client.'],
    ['wants', 'What they want', 'The criteria every property is checked against.'],
    ['offer', 'What to offer', 'Full matches first, then near misses and the reason. Press Offer to send one.'],
    ['interest', 'What they looked at', 'What they saved and opened, and what you already sent.'],
    ['demand', 'Demand', 'Compares what clients want with what is live, to show the gaps. Press one to filter the list.'],
    ['add', 'Add properties', 'Add one by hand, or upload many from a spreadsheet.'],
    ['find', 'Find a property', 'Search by name or place, or filter by status.'],
    ['list', 'Property list', 'Publish, edit or archive. Press a client to send them that property.'],
    ['notes', 'Added from WhatsApp', 'Details the agent took from your messages. Only your team sees them. You decide if one changes the criteria.'],
    ['funnel', 'From message to record', 'How many messages the agent read, and how many had something worth keeping.'],
    ['pipeline', 'Each message', 'Your words, the details the agent found, and the client record it added them to.'],
    ['log', 'Activity record', 'The newest actions are at the top.'],
  ]),
  group('On every page', [
    ['main-agent', 'Beacon Agent', 'Your main agent. Type or speak, and it passes the work to the right agent.'],
    ['currency', 'Currency', 'Show all prices in dollars, euros, pounds or dirhams.'],
  ]),
];
