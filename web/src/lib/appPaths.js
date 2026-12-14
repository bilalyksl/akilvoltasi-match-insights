/**

 * Tüm yönlendirmeler göreli path kullanır (localhost / 192.168.x.x fark etmez).

 */



export function introPath() {

  return '/';

}



export function homePath() {

  return '/menu';

}



export function authSectionPath(tab) {

  if (!tab || tab === 'guest' || tab === 'play') return '/guest';

  return `/auth?tab=${tab}`;

}



export function loginPath() {

  return '/auth?tab=login';

}



export function registerPath() {

  return '/auth?tab=register';

}



export function profilePath() {

  return '/profile';

}



export function lobbyPath(roomId) {

  return `/lobby/${roomId}`;

}



export function gamePath(roomId) {

  return `/game/${roomId}`;

}
