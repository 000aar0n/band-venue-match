import { name, link, title, input, submit, choices, area, icon } from './ui.js'
import { scoringRules } from './domain.js'
const content = {
  terms: [
    'Terms of use',
    [
      'Using the service',
      `${name} helps bands and venues find each other and record gig terms. By opening an account you agree to these terms and the Privacy page. Use the service only where lawful. You need permission to represent the band or venue and authority to agree to a gig. If you cannot contract on your own, have an authorized adult handle the booking.`,
    ],
    [
      'Your account',
      'Use your own email and keep your password private. One login represents one band or one venue. Keep your profile, availability, expected draw and budget accurate. Do not impersonate someone, inflate attendance or create misleading listings.',
    ],
    [
      'Your content',
      'Keep ownership of your content. Give us permission to host and display it to operate this service until you remove it, subject to backup and dispute records. Only upload material you have rights to share. No home addresses, harassment, scams, scraping, spam or illegal material.',
    ],
    [
      'Agreements',
      'A pitch or a match is an introduction. A gig is confirmed when the recipient accepts a booking request or counter. Read all terms first. The band and venue are responsible for their agreement, payment, permissions, insurance, safety, taxes and compliance with local law. We do not take payment, act as an agent or guarantee attendance.',
    ],
    [
      'Changes and cancellations',
      'Use the gig page to cancel with a reason. Both sides can see the cancellation. It does not settle expenses or release you from other obligations. Agree on any additional terms in writing.',
    ],
    [
      'Availability and disputes',
      'Scores are estimates. Verify the other party yourself. We may restrict accounts for abuse, safety or legal reasons. The service is provided as available. To the extent allowed by law, we are not liable for lost bookings or disputes between users. This does not limit mandatory legal rights.',
    ],
    [
      'Updates and help',
      'We will post changes here before they apply. Contact us to raise a concern, appeal a restriction or ask to close your account.',
    ],
  ],
  privacy: [
    'Privacy',
    [
      'Data we collect',
      'Supabase Auth stores your login email and handles password security. We store your profile, availability, photos, actions, chat, gig records, blocks, reports and contact submissions. Hosting and database providers process technical logs, including network addresses. We use a temporary address hash to limit signup and password reset attempts. We keep a hash of your current recovery code.',
    ],
    [
      'What people can see',
      'Your profile stays private during setup. Publishing lists your name, city, genres, fee or budget, draw or capacity, performance length, age policy and dates or nights in the public directory. Signed-in members can see your neighborhood, equipment, photos and music links. We use approximate city centers for distance. Do not include street addresses in any field.',
    ],
    [
      'Private records',
      'Only you can see which profiles and dates you save. Blocking removes your saves of each other. Only participants can read their pitches, offers and confirmed gigs through the app. Only active matches can read chat. Reports go to the operator. Authorized administrators can review records for support, safety or legal needs. Messages are stored on the server and are not end-to-end encrypted.',
    ],
    [
      'Service providers',
      'Our static host serves the site. Supabase processes accounts, records, uploads and live updates in the United States. Playing an embedded video connects you to YouTube. External links follow the destination’s privacy rules. We do not sell data or use ad trackers.',
    ],
    [
      'Your device',
      'We save your session in local storage so you stay signed in. The installed app caches static files only. Log out on shared devices.',
    ],
    [
      'Retention and choices',
      'Update your profile in Account. We keep account data while you use the service. Contact us to request access, correction or deletion. We may need proof of control before processing a request. Dispute, fraud, safety and legal records may be retained as needed. Backups expire on the provider’s schedule. You can also contact your local data protection authority.',
    ],
  ],
  safety: [
    'Safety',
    [
      'Verify the booking',
      'Compare a profile with the band’s or venue’s official pages. Check the room, organizer and public event listing independently. A match score measures fit only. Email ownership and identity are not verified.',
    ],
    [
      'Protect your details',
      'Share a city and neighborhood only. Never share a home address, password, access code, ID photo or financial account details in chat. Avoid unexpected downloads and links.',
    ],
    [
      'Plan for the show',
      'Confirm age rules, access, load-in, equipment, exits and a safe way home. Respect the room’s age rules for performers and guests. If you are under 18, involve a parent or trusted adult and choose all-ages spaces. Meet in public with someone you trust.',
    ],
    [
      'Watch for pressure',
      'We never collect deposits or pay out fees. Walk away from surprise charges, gift card requests, overpayment schemes or pressure to act quickly. Put the split, costs and settlement details in writing.',
    ],
    [
      'Report a concern',
      'Select Report on a profile or in chat and describe what happened. Block ends chat, hides both profiles from each other and withdraws pending offers. A confirmed gig stays on your Gigs page until cancelled separately. To report after blocking, use Contact. In immediate danger, call local emergency services.',
    ],
  ],
  faq: [
    'Frequently asked questions',
    [
      'How does a match happen?',
      'A band sends a pitch. A venue can accept the pitch or send terms back. A venue can also start with a booking request. Accepting that request or a counter confirms the gig and opens chat. A counter alone keeps the offer open.',
    ],
    [
      'How do I compare bands or venues?',
      'Log in and tap the heart on a listing. If you picked a date, it stays with the saved profile. Open Saved, then Compare to see fees, dates and equipment side by side. Saving is private and does not send a request.',
    ],
    [
      'What needs my reply?',
      'Open Matches to see incoming pitches and offers first. Accept a pitch to start a chat. Accept a booking request only when you agree to the date, time and pay. You can also suggest a change or decline.',
    ],
    [
      'How do scores work?',
      'Shared genres count for 30 points, travel radius and fee overlap for 20 each, and room fit and a shared date for 15 each. A typical draw between a quarter and the full capacity earns the room points. Distances are approximate straight-line miles between city centers. Scores need a published profile of the opposite type.',
    ],
    [
      'How do I show my availability?',
      'Both sides choose individual dates on their calendars. Venues can also show preferred weekdays. A weekday preference never marks a date as open. Compare the proposed date and local time before accepting. Overlapping confirmed sets are blocked.',
    ],
    [
      'How do I get paid?',
      'Arrange payment directly. Flat fee is a fixed amount in US dollars. Door split is the band’s percentage of ticket revenue. Guarantee versus door pays the higher of the guarantee or the percentage. Agree on expenses and timing separately.',
    ],
    [
      'Can I change an offer?',
      'Recipients can counter with another date or pay. Only one offer per pair can be pending. To change a confirmed gig, agree in chat, cancel it with a reason and send a new request. Times are local to the venue.',
    ],
    [
      'Where is my listing?',
      'Each time you choose Next, your progress is saved privately. Log back in to continue. Review your details and choose Publish profile to appear in the directory. Open My listing in the directory, or select your account type to see your own card. The directory starts on the opposite type so you can find a gig.',
    ],
    [
      'Why is the directory empty?',
      'Only published profiles appear. Clear filters or check back as people join. We never invent listings. Smaller towns can use a nearby city and their neighborhood.',
    ],
    [
      'How do I install the app?',
      'Open your browser menu and choose Install app or Add to Home Screen. On iPhone, open Safari and use Share, then Add to Home Screen. You need an internet connection for live data.',
    ],
    [
      'How do I manage my account?',
      'Use Account to edit your profile, change your password or unblock someone. Save the one-time recovery code shown when you join. To reset your password, choose Forgot password on the login page and enter your email and code. You can replace the code in Account while logged in. We cannot email a reset or recover a lost code.',
    ],
  ],
}
export function info(page, user) {
  if (page === 'contact')
    return `<section class="narrow">${title('Contact')}<p>Need help with a booking, safety or your account? Send a note to the site operator. Leave out passwords, street addresses and bank details.</p>
 <form id="contact" class="panel">${input('email', 'Reply email', 'email', user?.email, 'required maxlength="254"')}${choices('subject', 'Topic', ['Booking', 'Account', 'Report a concern', 'Privacy or deletion', 'Feedback', 'Other'])}${area('body', 'Message', 2000)}${submit('Send message', 'Mail')}</form></section>`
  if (page === 'how')
    return `<section class="narrow prose">
  ${title('How matching works')}
  <p>Publish a band or venue profile to see scores for the other side. A high score is a suggestion. Both sides still have to say yes.</p>
  <article><h2>What goes into the score?</h2>
  <p>Each check earns all its points or zero. Add them up for a percentage out of 100. Open “How this score works” on a card to see the calculation for that pair.</p>
  <div class="breakdown">${scoringRules.map(([label, points, rule]) => `<div><strong>${label}<span>${points} points</span></strong><p>${rule}</p></div>`).join('')}</div>
  <p>For example, if every check passes except dates, the score is 85%. Preferred weekdays do not count as open dates.</p></article>
  <article><h2>When does chat open?</h2>
  <p><strong>Band starts.</strong> Open a venue and send a pitch. If the venue accepts the pitch or sends you booking terms in response, you match. You can now chat.</p>
  <p><strong>Venue starts.</strong> Open a band and send a booking request. Accepting the request or a counteroffer creates a match and confirms the gig. A counteroffer alone keeps the negotiation open and chat locked.</p>
  <p>There's no minimum score. Declining a first offer leaves chat closed. Blocking closes chat and withdraws pending offers.</p></article>
  <article><h2>What confirms a gig?</h2><p>Only the recipient of the latest offer can accept it. Both sides then see the same date, venue time, set length, pay and equipment under Gigs. Either side can cancel with a reason. Agree on payment directly.</p></article>
  <div class="row">${link(user ? 'home' : 'signup', user ? 'Open directory' : 'Get started', 'primary')}${link('faq', 'Read FAQ', 'secondary')}</div></section>`
  const [heading, ...entries] = content[page]
  return `<section class="narrow prose">${title(heading)}${entries.map(([q, a]) => `<article><h2>${q}</h2><p>${a}</p></article>`).join('')}${link('contact', 'Contact us', 'secondary', 'Mail')}</section>`
}
