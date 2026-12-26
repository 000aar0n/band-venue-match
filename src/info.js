import { BUSINESS_NAME, TERMS_VERSION } from '../config.js'
import { e, link, title, input, submit, choices, area, icon } from './ui.js'
import { scoringRules } from './domain.js'
const content = {
  terms: [
    'Terms of Service',
    [
      'What we do',
      `${BUSINESS_NAME} helps bands and venues find each other, message after matching and record bookings. These Terms are between you and the operator of ${BUSINESS_NAME}. Each show is arranged directly between the band and the venue. We do not organize the event, employ performers, represent either side, handle money or insure the gig.`,
    ],
    [
      'Who can agree',
      'Only accept these Terms if you have authority to represent your band or venue and can legally make agreements where you live. If you need an adult to contract for you, have a parent or legal guardian manage the account and handle bookings. Observe local rules on age, work, supervision and access to venues. Never use the service to get around age restrictions.',
    ],
    [
      'Your account and profile',
      'Use your own login and protect your password and recovery code. Each account represents one band or one venue. Keep your dates, typical draw, capacity, pay and technical details accurate. Let us know through Contact if someone else may have accessed your account. Never share a home address.',
    ],
    [
      'Before agreeing to a show',
      'A score estimates fit from user information. We do not check identity, authority, insurance, safety, financial standing, availability or the accuracy of a listing. Verify these directly. Check access, supervision, stage safety, sound, load-in, permits, music licenses and insurance. Each party must meet its own legal duties and take reasonable care at the event.',
    ],
    [
      'When a gig is confirmed',
      'Saving a profile, sending a pitch or matching does not confirm a show. A request or counteroffer proposes terms. Accepting the latest offer confirms a gig in the app and may create a binding agreement between the parties. Check the date, venue time zone, set length, pay model, amount, equipment and age policy before accepting. Keep a copy of what you agree.',
    ],
    [
      'Money, changes and cancellations',
      'Agree directly on when and how payment is due, expenses, door calculations, taxes, refunds and what happens if the show cannot go ahead. Put any extra conditions or changes in writing. To cancel, use Cancel gig and give a reason. Tell the other party promptly. Cancelling or blocking in the app does not erase your obligations, settle fees or decide a dispute. A calendar download does not update automatically.',
    ],
    [
      'Photos, music and other content',
      'Keep your rights to your content. Only upload or link to material you have permission to share, including permission from people shown where required. You give us a nonexclusive, royalty-free license to store, resize, transmit and display it as needed to operate the service. This ends when you remove it, except for limited backups, legal retention and records needed to resolve disputes. Use Contact to identify content you believe infringes your rights and explain your claim.',
    ],
    [
      'Conduct and enforcement',
      'No impersonation, deceptive listings, harassment, threats, exploitation, unlawful discrimination, spam, malicious links, scraping of personal data or attempts to bypass access controls. Use Report or Block for unsafe behavior. We may remove content or restrict access for misuse, safety, legal requirements or violations of these Terms. You can ask for a review through Contact.',
    ],
    [
      'Availability and liability',
      'We cannot promise that the service will always be available, that you will find a match or that anyone will perform or pay. To the extent the law allows, we exclude implied warranties and liability for indirect or consequential losses, such as lost profits from a missed show. Each party remains responsible for its own conduct. Nothing here excludes liability for fraud, gross negligence, intentional misconduct, death or injury caused by negligence, or any responsibility or consumer right the law does not let us limit.',
    ],
    [
      'Disputes, updates and leaving',
      'Try to resolve booking disagreements directly when it is safe. Use Contact to report a problem with the service or request account closure. These Terms do not prevent you from seeking legal help or using the courts or regulators available to you. We will post revised Terms here and ask for agreement to material changes. Changes do not rewrite past bookings. If you disagree, stop using the service and contact us about your account. If one provision cannot be enforced, the rest still apply where lawful.',
    ],
  ],
  privacy: [
    'Privacy',
    [
      'Data we collect',
      'Supabase Auth stores your login email and handles password security. We record the Terms version you accepted and the time of acceptance for account administration and disputes. We store your profile, availability, photos, actions, chat, gig records, blocks, reports and contact submissions. Hosting and database providers process technical logs, including network addresses. We use a temporary address hash to limit signup and password reset attempts. We keep a hash of your current recovery code.',
    ],
    [
      'Open calls and press kits',
      'Anyone can read open calls, including the venue, city, date, time, pay and room details. Only the band and the venue can see an application. When you enable a press kit, anyone with the link can see its music, video, city, upcoming dates, fees and show details. They can forward the link or save a copy. Disable the link in My press kit to stop future access. Blocking hides your content from that account. Public pages can still be seen when signed out.',
    ],
    [
      'Signing in with Google',
      'When available, Google sign-in sends you to Google to authenticate. Google shares an account identifier, your email and basic profile information such as your name and picture with Supabase Auth. We use these to sign you in. We do not request access to your Gmail, contacts or calendar. Your Google profile is not published as a listing. You can revoke access in your Google account. Contact us separately to delete your account here.',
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
      'GitHub Pages serves the site. Supabase processes accounts, records, uploads and live updates in the United States. Playing an embedded video connects you to YouTube. External links follow the destination’s privacy rules. We do not sell data or use ad trackers.',
    ],
    [
      'Your device',
      'We save your session in local storage so you stay signed in. We temporarily store your account type and sign-in details in your browser during a Google redirect. The installed app caches static files only. Log out on shared devices.',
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
      'Compare a profile with the band’s or venue’s official pages. Check the room, organizer and public event listing independently. A match score measures fit only. A login does not prove authority to represent a band or venue. Password signup does not verify email ownership.',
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
      'How do open calls work?',
      'Venues post an opening for one set on a date from their calendar. Bands can apply with their profile and withdraw before review. Venues can pass or send a booking request. Applying does not confirm a show or open chat. Check My calls or My applications for updates. Confirming an overlapping gig closes the listing.',
    ],
    [
      'How do I share my band’s press kit?',
      'Publish your band profile, then open My press kit in My account. Preview your details and turn on the link. Copy it to share or choose Print to save a PDF. Profile edits update the page. Turning off the link stops new visits. You can create a new link later.',
    ],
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
      'Use Account to edit your profile or unblock someone. If you joined with Google, use Google for sign-in and recovery. If you joined with a password, keep using it. We do not merge unverified email accounts with Google accounts. Save the one-time recovery code shown when you join. To reset your password, choose Forgot password on the login page and enter your email and code. You can replace the code in Account while logged in. We cannot email a reset or recover a lost code.',
    ],
  ],
}
export const termsDownload = 'terms-' + TERMS_VERSION + '.txt'
export function termsText() {
  const [heading, ...sections] = content.terms
  return (
    [BUSINESS_NAME, heading, 'Effective ' + TERMS_VERSION, ...sections.map(([q, a]) => q + '\n' + a)].join(
      '\n\n',
    ) + '\n'
  )
}
export function termsPage(standalone = false) {
  const [heading, ...sections] = content.terms
  const base = standalone ? './' : ''
  const date = new Date(TERMS_VERSION + 'T12:00:00Z').toLocaleDateString('en-US', {
    dateStyle: 'long',
    timeZone: 'UTC',
  })
  return `<section class="narrow prose terms">
 ${title(heading)}
 <p class="policy-date">Effective <time datetime="${TERMS_VERSION}">${date}</time></p>
 <div class="row terms-tools"><a class="secondary" href="${termsDownload}" download>Download a copy (.txt)</a><a class="quiet" href="${base}#privacy">Privacy Policy</a></div>
 ${sections.map(([q, a]) => `<article><h2>${e(q)}</h2><p>${e(a)}</p></article>`).join('')}
 <a class="secondary terms-contact" href="${base}#contact">${icon('Mail')}Contact us</a></section>`
}
export function info(page, user) {
  if (page === 'terms') return termsPage()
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
