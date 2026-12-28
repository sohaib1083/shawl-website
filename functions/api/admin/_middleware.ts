import { json, isAdmin, type Env } from '../../_lib'
// Every admin route except sign-in needs a valid token.
export const onRequest: PagesFunction<Env> = async ({ request, env, next }) =>
  new URL(request.url).pathname === '/api/admin/login' || await isAdmin(request, env) ? next() : json({ error: 'Please sign in again.' }, 401)
