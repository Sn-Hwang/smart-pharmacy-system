import { apiEnabled } from '../api-client.js';
if (apiEnabled) await import('./backend-app.js?v=owner-profile-3');
else {
  document.querySelector('.auth-footnote').classList.remove('hidden');
  await import('../test-accounts.js');
  await import('./app.js?v=enter-send-1');
}
