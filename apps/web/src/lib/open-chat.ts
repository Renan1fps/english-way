// The window has to open during the click: after a request the browser would block it.
export function openChatWindow(): Window | null {
  const chat = window.open('', '_blank');
  if (chat) chat.opener = null;
  return chat;
}
