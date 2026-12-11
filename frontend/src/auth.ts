import { UserManager, WebStorageStateStore } from 'oidc-client-ts'

export const callbackPath = '/inloggning/klar'

export const auth = new UserManager({
  authority: 'http://localhost:5556/dex',
  client_id: 'mina-kursresultat',
  redirect_uri: new URL(callbackPath, window.location.origin).href,
  response_type: 'code',
  scope: 'openid profile federated:id',
  automaticSilentRenew: false,
  userStore: new WebStorageStateStore({ store: window.sessionStorage }),
})
