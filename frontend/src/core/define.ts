// Sdílený díl: bezpečná registrace vlastního elementu (balíček se může načíst víckrát).
export function define(tag: string, ctor: CustomElementConstructor): void {
  if (!customElements.get(tag)) customElements.define(tag, ctor);
}
