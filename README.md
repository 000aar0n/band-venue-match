# Live gig marketplace

[Open the live app on GitHub Pages](https://000aar0n.github.io/band-venue-match/)

A static single-page app with Supabase Auth, Postgres, Realtime, private Storage and signup and recovery Edge Functions. There is no payment processor. Agreements, offers, counteroffers and cancellations are recorded in Postgres.

## Run and configure

Use Node 22 or later. Run `npm ci`, `npm run build`, `npm test`, then `npm start`. Open http://localhost:3000. The server serves the prebuilt Pages files. Run the build after editing anything in the source.

Edit `BUSINESS_NAME` and public Supabase settings in [config.js](config.js). The builder uses that one value in navigation, static HTML, the PWA manifest, and copy. It generates both `docs/` for GitHub Pages and `dist/` for static hosts. Never add a Supabase service role or secret key. The Edge Function reads its server credentials from Supabase at runtime.

## Published site

The source is on `main`. GitHub Pages serves the root of `gh-pages` over HTTPS. The published files are the contents of `docs/`, including `.nojekyll`. The app uses relative paths, so it works under `/band-venue-match/`.

To publish a change, build and test on `main`, then commit and push the source and rebuilt `docs/`. Update `gh-pages` with the committed output using a normal fast-forward push from a clone of this repository.

```bash
git fetch origin main gh-pages
tree=$(git rev-parse origin/main:docs)
parent=$(git rev-parse origin/gh-pages)
if [ "$tree" != "$(git rev-parse origin/gh-pages^{tree})" ]; then
  release=$(git commit-tree "$tree" -p "$parent" -m "Publish $(git rev-parse --short origin/main)")
  git push origin "$release:refs/heads/gh-pages"
fi
```

Check [Pages deployments](https://github.com/000aar0n/band-venue-match/actions) for the result. Both the original static host and GitHub Pages use the same Supabase project. Sessions are specific to each site, so existing members should log in with their usual credentials.

## Deploy a separate copy to a new GitHub repository

The included [publisher](publish-pages.sh) uses the current authenticated GitHub CLI account. It creates a new public repository named `band-venue-match`, pushes main and enables Pages from main, folder `/docs`. It exits if the repository already exists. Use a GitHub login with repository creation, contents and Pages administration rights. After extracting the source archive, run `bash publish-pages.sh`. No Node installation is needed for this first push. After that, commit and push rebuilt docs along with source changes.

For an existing empty repository, push main and set Settings > Pages > Deploy from a branch > main > /docs. Routing uses hash fragments and relative URLs so subpaths work. The separate Sites deployment uses the same static output.

## Supabase

The current instance is provisioned. To reproduce it on a new blank project, apply the SQL files once in this order.

1. [Core tables, grants, RLS, storage and Realtime](supabase/schema.sql)
2. [Signup rate limit](supabase/registration.sql)
3. [Test isolation](supabase/isolation.sql)
4. [Block labels and profile bounds](supabase/block_labels.sql)
5. [Single-use recovery codes](supabase/recovery.sql)
6. [Set times in the venue’s time zone](supabase/venue_times.sql)
7. [Individual venue dates, optional weekday preferences and profile updates](supabase/venue_dates.sql)
8. [Private saves, date selection and removal on block](supabase/saved_profiles.sql)
9. [Terms receipts, acceptance checks and Google account onboarding](supabase/terms_and_google.sql)
10. [Email signup receipt timing](supabase/email_receipt.sql)
11. [Private signup status for resuming interrupted setup](supabase/account_status.sql)
12. [Open calls, private applications and optional press kit links](supabase/migrations/20261226153403_open_calls_and_press_kits.sql)

Deploy [register](supabase/functions/register/index.ts) and [recover](supabase/functions/recover/index.ts) as `register` and `recover` with JWT verification enabled for both. Set the new URL, publishable key and legacy public anon JWT in config.js. Rebuild the static output. The anonymous JWT authenticates the public gateway call. It does not grant admin rights.

[Data access](src/data.js) contains Supabase calls. [Domain logic](src/domain.js) contains scoring, date and fee rules. Neither module depends on browser rendering. The UI lives in the other src modules.

A profile's role is fixed when the Auth account is created. An owner can edit listing fields only. Guests can see published summaries. Logged-in members can see published profiles subject to blocks. Test accounts are isolated. Only participants can read booking records. Private transaction functions check the signed-in account, both parties, the current state and who proposed a request. Direct writes to matches and booking records are denied to clients. Only active matches can read or insert chat messages. Declining a new request does not dissolve a previous match. Blocking stops chat and withdraws open offers, while existing gigs can still be cancelled.

## Google sign-in and Terms

The app checks Supabase Auth settings at login and signup. It offers Google only when the provider is enabled. Password signup uses a separate login method. A database trigger prevents an unverified password account from being silently joined to Google by email.

1. In [Google Auth Platform](https://console.cloud.google.com/auth/clients/create) choose a **Web application** OAuth client. Use the origin `https://000aar0n.github.io` and authorized redirect URI `https://kzuqqnxzkpsesymhviig.supabase.co/auth/v1/callback`.
2. Configure the audience and consent screen with real operator details and a monitored support address. Use only basic sign-in scopes (openid, email, profile). Link to [Terms](https://000aar0n.github.io/band-venue-match/terms.html) and [Privacy](https://000aar0n.github.io/band-venue-match/#privacy). Follow Google's verification and domain requirements before opening sign-in to the public. In testing mode add the Google test accounts you control.
3. In [Supabase URL Configuration](https://supabase.com/dashboard/project/kzuqqnxzkpsesymhviig/auth/url-configuration) allow the exact redirect URL `https://000aar0n.github.io/band-venue-match/` including its trailing slash. Use the same site URL for this deployment. Do not use broad wildcards. For another deployment replace the origin and URL accordingly.
4. In [Supabase Auth Providers](https://supabase.com/dashboard/project/kzuqqnxzkpsesymhviig/auth/providers) enter the client ID and client secret for Google and enable it. Keep secrets out of the website, GitHub, chat and browser code. Leave nonce checks enabled. No rebuild is needed.
5. Use a test Google account to verify consent, return to the correct site, selection of Band or Venue, terms review, logout, returning login and cancellation. Verify that the account retains one profile. Check that password registration and recovery still work.

The OAuth client uses PKCE. To test the redirect and consent screens with a simulated provider, set TEST_URL as below and run `node tests/google.mjs`. The test intercepts the authorization and API calls. A live Google sign-in still requires a configured provider. After the first sign-in a new account must pick a role and agree before a profile is created. Password signup collects agreement in the registration form. The private acceptance table records one server time per account and version. A member can read their own current acceptance through Account. User metadata cannot write receipts. Email recovery does not replace a receipt. The server restricts profile changes, new messages, saves, uploads and gig actions without acceptance. Safety operations and gig cancellations are excluded from the booking restriction.

The build generates `terms.html` and a dated text download from the same source as the in-app Terms. The standalone page needs no JavaScript or account. Keep the published legal text in source history. Before changing terms, review the wording with a lawyer in the operator's jurisdiction, publish the required notice and coordinate updates to `TERMS_VERSION`, the register function and the database version function in a new migration. Use the actual operator's legal identity and contact information. The template cannot guarantee protection from claims.

## Open calls and press kits

- Open `#calls` to search future openings by city, venue, genre and exact date. A published venue can use `#post` to list a set on its calendar. The venue's equipment is displayed before posting. Overlapping sets are rejected. Removing a required date, genre, payment option or piece of equipment, changing the time zone, or confirming an overlapping gig closes the call. Closing a call leaves existing booking requests intact.
- Bands apply with their published profile. A venue can review or pass on applications or send the listed terms as a booking request. `#calls/mine` lists the member’s applications or venue calls. An application does not allow messaging. Existing match rules apply. Guest access is limited to public fields and excludes test profiles.
- Bands can preview `#kit` and enable an unlisted link. Anyone with the link can open it, including signed-out visitors. The page uses current profile data, excludes the neighborhood and login details, and supports printing. Turning off the link deletes its token. Re-enabling creates a new URL. A previously printed or saved copy cannot be revoked.

## Operating notes

- Signups use instant password access. A Supabase Edge Function rate limits attempts and creates the account in auto-confirm mode. Email is an unverified login identifier. Do not use the Auth confirmation timestamp as proof of ownership. Password resets require the login email and a matching one-time recovery code. The database stores only a hash. A user can generate a replacement from Account while signed in. A reset consumes the existing code. No email resets are offered. Before relying on verified identity, configure production SMTP, switch registration to ordinary verified Supabase signup, set redirect URLs, add password recovery and reverify existing accounts. Leaked-password protection is off.
- Review `reports` and `contact` in the Supabase Table Editor. There is no automatic email forwarding, moderation or resolution. Restrict admin access and publish a support and retention policy suitable for your jurisdiction before a wider launch.
- Matching awards 30 points for shared genres, 20 for travel distance, 15 for a draw from 25% to 100% of capacity, 20 for overlapping price ranges and 15 for a common date. Scores are for opposite-role profile pairs. A travel estimate uses GeoNames city centers rounded to two decimals. Both profiles choose calendar dates. A venue’s preferred weekdays are informational. A date filter only returns profiles listing that date. Amounts are USD. Set times use the venue’s IANA time zone from GeoNames. Each request stores the zone and the corresponding instant so conflicts can be checked across zones. A counter keeps the original zone.
- The app never requests a street address. Avoid private information in all free text and photos. Images are resized and re-encoded in the browser. Storage URLs expire after ten minutes. The installed app caches the static shell only. Account actions require internet.
- Members can save profiles of the opposite type and compare them side by side. A saved date travels with the profile when it is still listed. Only its owner can see a saved entry. Blocking deletes saves between the pair. Matches needing a reply come first. Confirmed gigs offer a one-time calendar file using the recorded start instant. Calendar exports omit private booking terms and do not sync cancellations.
- The directory loads published profiles in batches for client-side ranking. For a large directory move filtering and ranking into a paginated query. The active chat uses Supabase Postgres Changes and periodically refreshes for missed events.
- GeoNames attribution and third-party licenses are included in the published output. The cover image is generated artwork. Directory data comes only from real submissions.

## Automated checks

`npm test` runs unit and static build checks. Run `npm run check` before publishing to rebuild and run those checks plus the [signup](tests/signup.mjs) and [simulated Google](tests/google.mjs) browser suites. They start a local server and intercept backend calls, so they create no real accounts. They use system Chromium on Linux, `CHROMIUM_PATH` if set, or the browser installed with `npx playwright install chromium`. The signup suite covers both roles, mobile and desktop, input checks, terms, duplicate submissions, service errors, resuming after interrupted sign-in, profile loading and recovery codes.

[Live browser tests](tests/live.mjs) use two independent Chromium contexts and real Supabase accounts. They write to the target database. Run only with a dedicated QA directory outside the repository. Set `TEST_URL` to your site URL ending in /, `QA_DIR` to the private directory and `CHROMIUM_PATH` if needed. Use `node tests/live.mjs layout` for public discovery and the PWA and `node tests/live.mjs create` for two temporary accounts. Before completing profiles, mark only those two new IDs as test_only using the dashboard. Run stages `signin`, `consent`, `profiles`, `saved`, `dates`, `booking`, `extras`, `direct`, `recovery`, `shortcuts`, then `cleanup` in order. Remove the temporary test Auth users through the dashboard after cleanup. For a separate run with a fresh isolated pair, follow `profiles` with `listings`, `call-controls` and `cleanup`. The listings stages create a real test booking, check private applications, test link revocation and save a print sample in the QA directory. Remove the test users after cleanup. Do not commit the QA directory.
