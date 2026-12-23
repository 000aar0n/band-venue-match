// The provider credentials live in Supabase Auth. No client secret is used here.
const marker = 'gig-google-return'
const roles = ['venue', 'band']
export async function startGoogle(auth, role) {
  const dest = new URL(location.pathname, location.origin).href
  const { data, error } = await auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: dest, skipBrowserRedirect: true, queryParams: { prompt: 'select_account' } },
  })
  if (error || !data?.url) throw Error('Google sign-in could not start. Try again or use your password.')
  sessionStorage.setItem(
    marker,
    JSON.stringify({ role: roles.includes(role) ? role : null, created: Date.now() }),
  )
  location.assign(data.url)
}
export async function finishGoogle(auth) {
  const url = new URL(location.href)
  const hash = new URLSearchParams(url.hash.slice(1))
  const code = url.searchParams.get('code')
  const problem = url.searchParams.get('error') || hash.get('error') || hash.get('error_code')
  if (!code && !problem) return null
  const pending = sessionStorage.getItem(marker)
  sessionStorage.removeItem(marker)
  history.replaceState(null, '', url.pathname)
  if (problem)
    return {
      error:
        problem === 'access_denied'
          ? 'Google sign-in was cancelled.'
          : 'Google sign-in couldn’t finish. If you joined by email, use your password.',
    }
  try {
    const request = JSON.parse(pending)
    if (!request || Date.now() - request.created > 30 * 60 * 1000) throw Error()
    const { data, error } = await auth.exchangeCodeForSession(code)
    if (error || !data.session?.user) throw Error()
    return { role: roles.includes(request.role) ? request.role : null }
  } catch {
    return { error: 'Google sign-in expired. Start again in the same browser.' }
  }
}
