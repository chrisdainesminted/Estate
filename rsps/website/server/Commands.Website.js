/** What an administrator can type in the game for the website. The game gives the words of a command with its name first. */
exports.make = (openBook) => {
  const command = (answer) => ({ player, parts = [] }) => {
    const book = openBook();
    player.sendMessage(book ? answer(book, parts[1]) : "The website isn't open.");
    return true;
  };
  return {
    /** `::invite` shows the code, `::invite new` makes another one. */
    invite: command((book, word) => {
      const fresh = word?.toLowerCase() === "new";
      return `${fresh ? "The old code is gone. The new" : "The"} invite code is <col=a00000>${fresh ? book.renew() : book.code()}</col>. Players need it to sign up on the website.`;
    }),
    /** `::discord` shows where the Discord button goes, `::discord <link>` changes it. */
    discord: command((book, link) => {
      if (!link) return book.discord() ?? "The website has no Discord link yet: ::discord https://discord.gg/something";
      return book.setDiscord(link) ? "The website's Discord button goes there now." : "That isn't a Discord invite. It looks like https://discord.gg/something.";
    }),
  };
};
