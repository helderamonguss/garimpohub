const EMAIL_RE = /[\w.+-]+@[\w-]+\.[\w.-]{2,}/gi;
const PHONE_RE =
  /(?:\+?55[\s-]?)?(?:\(?\d{2}\)?[\s.-]?)?(?:9[\s.-]?)?\d{4,5}[\s.-]?\d{4}/g;
const HANDLE_RE = /(?:@|insta(?:gram)?[\s:]*|whats(?:app)?[\s:]*|zap[\s:]*|telegram[\s:]*)[\w.@]{3,}/gi;
const URL_RE = /(?:https?:\/\/|www\.)[^\s]+/gi;

export const CONTACT_MASK = "[contato oculto até a confirmação do pedido]";

/**
 * Remove dados de contato do chat até existir um pedido pago/reservado entre
 * as partes — reduz fraude/desintermediação no MVP.
 */
export function redactContactInfo(input: string): {
  text: string;
  redacted: boolean;
} {
  let text = input;
  text = text.replace(EMAIL_RE, CONTACT_MASK);
  text = text.replace(PHONE_RE, CONTACT_MASK);
  text = text.replace(HANDLE_RE, CONTACT_MASK);
  text = text.replace(URL_RE, CONTACT_MASK);
  return { text, redacted: text !== input };
}
