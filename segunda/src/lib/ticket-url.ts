/** Completa el https y descarta lo que no sea la página de un sitio público. */
export function normalizeTicketUrl(text: string): string | null {
  const value = text.trim();
  if (!value || /\s/.test(value)) return null;
  const withScheme = /^[a-z][a-z\d+.-]*:/i.test(value) ? value : `https://${value}`;
  const match = /^https?:\/\/((?:[a-z\d](?:[a-z\d-]*[a-z\d])?\.)+[a-z]{2,})(?::\d+)?(?:[/?#]\S*)?$/i.exec(withScheme);
  return match ? withScheme : null;
}

export const ticketSite = (url: string): string => url.replace(/^https?:\/\/(?:www\.)?/i, '').split(/[/?#]/)[0]!;
