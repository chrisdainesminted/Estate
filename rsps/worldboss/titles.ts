/** Who has a title and shows it, by name in small letters: the server tells everybody. */
type Title = { name: string; colour: string };
let titles = new Map<string, Title>();

export function setTitles(news: unknown): void {
    titles = new Map(Object.entries((news ?? {}) as Record<string, Title>).map(([name, title]) => [name.toLowerCase(), title]));
}
/** A name of the chat, icons and all, with the title after it: "Chris the Sunbreaker", of which only the title has a colour. */
export function titled(sender: string): string {
    const title = titles.get(sender.replace(/<[^>]*>/g, "").replace(/\u00a0/g, " ").trim().toLowerCase());
    return title ? `${sender} <col=${title.colour}>the ${title.name}</col>` : sender;
}
