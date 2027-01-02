/** Guides you can use: a relic plan to share, how long a level takes, and the upgrading wheel to try. They go by the game's own numbers. */
/** What one of something gives before the XP speed: [skill, what you do, XP]. */
const WORK = [
  ["Cooking", "sharks cooked", 210], ["Cooking", "anglerfish cooked", 230], ["Crafting", "dragonstones cut", 137.5], ["Firemaking", "yew logs burned", 202.5], ["Firemaking", "redwood logs burned", 350],
  ["Fishing", "sharks caught", 110], ["Fletching", "magic longbows strung", 91.5], ["Herblore", "prayer potions mixed", 87.5], ["Herblore", "Saradomin brews mixed", 180],
  ["Mining", "runite ore mined", 125], ["Mining", "amethyst mined", 240], ["Prayer", "dragon bones buried", 72], ["Smithing", "rune platebodies smithed", 375], ["Woodcutting", "yew logs chopped", 175], ["Woodcutting", "magic logs chopped", 250],
];
const TIMES = ["Not yet", "Once", "Twice", "Three times"];

export function guides({ h, n, show, facts, page, say, XP }) {
  const { relics, rates, upgrade } = facts, plan = relics.map(() => -1);
  const kept = location.hash.match(/^#plan=([0-2_]+)$/)?.[1] ?? "";
  relics.forEach((column, i) => { if (column.relics[kept[i]]) plan[i] = Number(kept[i]); });
  const column = ({ points, question, relics: some }, i) => h`<div class="col"><h3>${question}<small>Opens at ${n(points)} points</small></h3><div class="pick">${some.length === 1 ? h`<div class="got"><b>${some[0].name}</b>${some[0].does}</div>` : some.map((relic, j) => h`<button data-at="${i}" data-pick="${j}" aria-pressed="${plan[i] === j}"><b>${relic.name}</b>${relic.does}</button>`)}</div></div>`;
  const options = (list, on) => list.map((one, i) => h`<option value="${i}"${i === on ? h` selected` : ""}>${one}</option>`);
  const names = (kind) => ({ melee: "Melee", ranged: "Ranged", magic: "Magic", jewellery: "Jewellery" })[kind] ?? kind;
  return { title: "Guides", html: h`<div class="jump"><a href="#relics">Plan your relics</a><a href="#levels">How many to go?</a><a href="#wheel">Try the wheel</a></div>
<section class="tool" id="relics"><h1>Plan your relics</h1><p>Achievements give points, and points open relics. You get one in each row. There are ${n(facts.achievements.all)} achievements, worth ${n(facts.achievements.points)} points.</p><div class="tree">${relics.map(column)}</div><br><button class="go" id="share">Copy a link to this plan</button></section>
<section class="tool" id="levels"><h2>How many to go?</h2><p>Pick what you do, your speed and how often you've prestiged. Prestige slows your XP down, and gives rewards for it.</p>
<div class="set"><label>What you do<select id="work">${options(WORK.map(([skill, what]) => `${skill}: ${what}`), 13)}</select></label><label>From level<input id="low" type="number" min="1" max="98" value="60"></label><label>To level<input id="high" type="number" min="2" max="99" value="99"></label><label>XP speed<select id="rate">${options(rates.map(({ name }) => name), 1)}</select></label><label>Prestiged<select id="rank">${options(TIMES, 0)}</select></label></div><p class="ans" id="ans" aria-live="polite"></p></section>
<section class="tool" id="wheel"><h2>Try the wheel</h2><p>The wheel at home upgrades weapons, armour and tools. It lands on green or red, and you pay either way. A failed try never hurts the item. Each level adds ${Math.round(upgrade.perLevel * 100)}% to what the item gives. A pickaxe, axe or harpoon gets ${Math.round(upgrade.faster * 100)}% faster instead. A weapon from a raid or a top boss goes one step further at (V): a core from those bosses ascends it, for 8% more. That always works.</p>
<div class="set"><label>What you upgrade<select id="group">${options(upgrade.groups, upgrade.groups.length - 1)}</select></label><label>Kind<select id="kind">${options(upgrade.kinds.map(names), 1)}</select></label><label>To<select id="level">${options(upgrade.levels, 0)}</select></label></div>
<div class="spin"><div class="wheel"><svg viewBox="-100 -100 200 200" aria-hidden="true"><circle r="98" fill="#1a0e08"/><circle r="70" fill="none" stroke="#a5140f" stroke-width="44"/><path id="green" fill="none" stroke="#2f9e4a" stroke-width="44"/><circle r="94" fill="none" stroke="#c9952f" stroke-width="7"/><circle r="47" fill="#120906" stroke="#c9952f" stroke-width="4"/></svg><b id="chance"></b></div>
<div><h3>One try takes</h3><ul class="costs" id="costs"></ul><p id="odds"></p><br><button class="go big" id="spin">Spin</button><p class="ans" id="told" aria-live="polite" style="margin-top:18px;min-height:2em"></p></div></div></section>`,
  after() {
    const $ = (id) => page.querySelector(`#${id}`), at = (id) => Number($(id).value);
    for (const button of page.querySelectorAll("[data-pick]")) button.onclick = () => {
      const i = Number(button.dataset.at), j = Number(button.dataset.pick);
      plan[i] = plan[i] === j ? -1 : j;
      for (const one of page.querySelectorAll(`[data-at="${i}"]`)) one.setAttribute("aria-pressed", Number(one.dataset.pick) === plan[i]);
      history.replaceState(null, "", `#plan=${plan.map((one) => (one < 0 ? "_" : one)).join("")}`);
    };
    $("share").onclick = async () => { try { await navigator.clipboard.writeText(location.href); say("Copied. Send it to anybody."); } catch { say("Copy the address at the top of your browser."); } };

    const count = () => {
      const [, what, each] = WORK[at("work")], low = Math.max(1, Math.min(98, at("low") || 1)), high = Math.max(low + 1, Math.min(99, at("high") || 99)), times = rates[at("rate")].times[at("rank")], xp = XP[high] - XP[low];
      $("ans").innerHTML = show(h`<b>${n(Math.ceil(xp / (each * times)))}</b> ${what}, for ${n(xp)} XP at ${times}x.`);
    };
    for (const id of ["work", "low", "high", "rate", "rank"]) $(id).oninput = count;
    count();

    let turned = 0, busy = false, tried = 0, won = 0;
    const one = () => upgrade.tries[at("group")][upgrade.kinds[at("kind")]][at("level")];
    const spot = (part) => [Math.sin(part * 2 * Math.PI) * 70, -Math.cos(part * 2 * Math.PI) * 70].map((x) => x.toFixed(2)).join(" ");
    const lay = () => {
      // Some things stop before V.
      const most = upgrade.tries[at("group")][upgrade.kinds[at("kind")]].length;
      [...$("level").options].forEach((option, i) => { option.hidden = option.disabled = i >= most; });
      if (at("level") >= most) $("level").value = most - 1;
      const { chance, costs } = one(), part = chance / 100;
      $("green").setAttribute("d", `M${spot(0)}A70 70 0 ${part > 0.5 ? 1 : 0} 1 ${spot(part)}`);
      $("chance").textContent = `${chance}%`;
      $("costs").innerHTML = show(costs.map(({ name, need }) => h`<li><b class="num">${n(need)}</b> ${need === 1 || name.endsWith("s") ? name : `${name}s`}</li>`));
      const all = upgrade.tries[at("group")][upgrade.kinds[at("kind")]].slice(0, at("level") + 1).reduce((sum, { chance: c, costs: [tokens] }) => sum + tokens.need * 100 / c, 0);
      $("odds").textContent = `From nothing to ${upgrade.levels[at("level")]} takes about ${n(all)} tokens, with average luck.`;
      $("told").textContent = ""; tried = won = 0;
    };
    for (const id of ["group", "kind", "level"]) $(id).oninput = lay;
    lay();
    $("spin").onclick = () => {
      if (busy) return;
      busy = true;
      const part = one().chance / 100, roll = Math.random(), wheel = page.querySelector(".wheel svg");
      turned += 360 * 5 + ((360 - roll * 360) - (turned % 360) + 360) % 360;
      wheel.style.rotate = `${turned}deg`;
      $("spin").disabled = true; $("told").textContent = "";
      const done = () => { busy = false; tried++; const good = roll < part; won += good; const button = $("spin"); if (!button) return; button.disabled = false; $("told").textContent = `${good ? "It worked!" : "It failed. The item is fine, but what you paid is gone."} ${won} of ${tried} so far.`; };
      setTimeout(done, matchMedia("(prefers-reduced-motion:reduce)").matches ? 50 : 4050);
    };
  } };
}
