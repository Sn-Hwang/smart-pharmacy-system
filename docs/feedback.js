import { apiRequest } from './api-client.js';

export function installFeedback(button, dialog) {
  const form = dialog.querySelector('form');
  const status = dialog.querySelector('[role="status"]');
  button.onclick = () => {
    form.reset();
    status.textContent = '';
    dialog.showModal();
  };
  dialog.querySelector('[data-close-feedback]').onclick = () => dialog.close();
  form.onsubmit = async event => {
    event.preventDefault();
    try {
      await apiRequest('/api/care/feedback', { method: 'POST', body: { body: form.elements.body.value } });
      form.reset();
      status.textContent = 'Đã gửi phản hồi đến quản trị viên.';
    } catch (error) {
      status.textContent = error.message || 'Chưa lưu được phản hồi.';
    }
  };
}
