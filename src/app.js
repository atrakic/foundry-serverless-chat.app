const form = document.querySelector('#chat-form');
const messageInput = document.querySelector('#message');
const messages = document.querySelector('#messages');
const sendButton = document.querySelector('#send');

form.addEventListener('submit', async event => {
  event.preventDefault();

  const message = messageInput.value.trim();
  if (!message) return;

  addMessage('user', message);
  messageInput.value = '';
  sendButton.disabled = true;

  try {
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message })
    });
    const body = await response.json();

    if (!response.ok) {
      throw new Error(body.error || 'The request failed.');
    }

    addMessage('assistant', body.message);
  } catch (error) {
    addMessage('error', error.message);
  } finally {
    sendButton.disabled = false;
    messageInput.focus();
  }
});

function addMessage(role, text) {
  const article = document.createElement('article');
  article.className = `message ${role}`;
  article.textContent = text;
  messages.appendChild(article);
  messages.scrollTop = messages.scrollHeight;
}
