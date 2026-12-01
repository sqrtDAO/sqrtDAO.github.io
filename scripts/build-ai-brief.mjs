// Publishes the AI Brief for agents: docs/ai-setup → public/ai-launch.
// Usage: node scripts/build-ai-brief.mjs [production|local]   (URLs live in src/constants/ai-setup-url.ts)
// Only three things change from the source: {domain}, section 9.1 Part 4 steps 1+2, and section 9.2.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { AI_SETUP_URLS } from "../src/constants/ai-setup-url.ts";

const target = process.argv[2] ?? "production";
const BASE = AI_SETUP_URLS[target];
if (!BASE) throw new Error(`Unknown target "${target}". Use: ${Object.keys(AI_SETUP_URLS).join(", ")}`);

const SRC = "docs/ai-setup";
const OUT = "public/ai-launch";

// Fails loudly if the source text moved, so a Brief edit can't silently ship the old instructions.
const replaceOnce = (text, find, replacement) => {
  const at = text.indexOf(find);
  if (at === -1 || text.indexOf(find, at + 1) !== -1) throw new Error(`Expected exactly one match for:\n${find}`);
  return text.slice(0, at) + replacement + text.slice(at + find.length);
};

// 9.1 Part 4: "copy the settings" + "go to /blueprint and paste" become one step with the link.
const PART4_FROM = `> 1. Copy the settings at the bottom of this message.
> 2. Go to {domain}/blueprint and paste them.
> 3. Pick your start date and time. 18:00 UTC works well. Give yourself at least a day to announce it.
> 4. Upload your logo.
> 5. Connect your wallet and approve the transactions.
> 6. Share your distribution link on X, Discord and Telegram.

For an imported token, replace step 4 with: *"4. Check your token details. sqrtDAO reads them from the chain."*`;
const PART4_TO = `> 1. Open your plan: [the link]
> 2. Pick your start date and time. 18:00 UTC works well. Give yourself at least a day to announce it.
> 3. Upload your logo.
> 4. Connect your wallet and approve the transactions.
> 5. Share your distribution link on X, Discord and Telegram.

For an imported token, replace step 3 with: *"3. Check your token details. sqrtDAO reads them from the chain."*`;

// 9.2: the link is the Blueprint; the JSON stays as the fallback at the very end of the message.
const SECTION_92_INTRO = `Until Blueprint links are available, output the Blueprint as a single JSON code block. Every value has a \`source\`: \`"founder"\` (the Founder said it), \`"agent"\` (you decided it from the interview), or \`"default"\` (taken from the guardrails because nothing was known).

`;
const LINK_SECTION = `The Blueprint is a link that opens the plan in sqrtDAO. It goes in Part 4, step 1 ("Open your plan: [the link]"). Write it as a plain link on one line, not inside a code block, so the Founder can click it.

Everything after the \`#\` is the plan. It stays in the Founder's browser and is never sent to a server.

#### Format

\`\`\`
${BASE}/ai-launch#v=1&type=launch&key=value&key=value&def=...&fnd=...
\`\`\`

- Always start with \`v=1\`, then \`type=launch\` (a new token) or \`type=distribute\` (a token the Founder already has).
- Then one \`key=value\` pair for each setting, joined with \`&\`, using only the keys below.
- Leave a key out when you have nothing for it. sqrtDAO fills it with the default and marks it for the Founder to check.
- Never add a start date. There is no key for it: the Founder picks it in sqrtDAO.
- One line, no spaces, no line breaks.

#### Keys

| Key | Setting | Value |
|---|---|---|
| \`chain\` | Chain | \`base\` or \`robinhood\` |
| \`name\` | Token name (Launchpad only) | text |
| \`symbol\` | Token symbol (Launchpad only) | 3 to 6 capital letters or numbers |
| \`supply\` | Total Supply (Launchpad only) | whole tokens, e.g. \`10000000\` |
| \`addr\` | Token address (Distributor only) | \`0x\` followed by 40 hex characters |
| \`held\` | Tokens the Founder holds (Distributor only) | whole tokens |
| \`dist\` | Supply to Distribute | Launchpad: percent of Total Supply, e.g. \`80\`. Distributor: whole tokens, e.g. \`800000\` |
| \`desc\` | Description | text, at most 280 characters |
| \`web\`, \`x\`, \`gh\`, \`dc\`, \`tg\`, \`docs\` | Website, X, GitHub, Discord, Telegram, Docs links | full links starting with \`https://\`; only the ones the Founder gave |
| \`pair\` | Paired token | \`USDT\`, \`USDC\` or \`ETH\` |
| \`price\` | Initial price, in the paired token per token | number, e.g. \`0.01\` |
| \`backing\` | Initial backing, in the paired token | number, e.g. \`500\` |
| \`preset\` | Preset | \`short\`, \`medium\`, \`long\` or \`sqrt\` |
| \`release\` | Release type | \`time\` or \`epoch\` |
| \`months\` | Duration in months (time-based only) | whole number |
| \`epochs\` | Number of Epochs (epoch-based only) | whole number |
| \`perEpoch\` | Release per Epoch (epoch-based only) | whole tokens |
| \`epochDays\` | Epoch duration in days | number, e.g. \`7\` |
| \`curve\` | Release curve | \`flat\` |
| \`claim\` | Claim delay | \`min\` (contract minimum) or a whole number of days |
| \`minp\` | Minimum Participation, in the paired token | number, e.g. \`0.5\` |
| \`split\` | Fund split | \`hackathon\` or \`normal\` |
| \`share\` | Founder share, percent of the 95% after the fee | \`70\` for the Hackathon; \`0\` to \`25\` for normal (default \`10\`) |
| \`receiver\` | Founder receiving address | \`wallet\` (the connected wallet) or the \`0x\` address exactly as given |
| \`mkt\` | Already tradable (Distributor only) | \`yes\`, \`no\` or \`unknown\` |
| \`mktPrice\` | Current market price (Distributor only) | number |
| \`holders\` | Other large holders (Distributor only) | short text |
| \`mint\` | Mintable (Distributor only) | \`yes\`, \`no\` or \`unknown\` |
| \`mech\` | Special mechanics (Distributor only) | \`none\`, \`fee\`, \`rebase\`, \`blocklist\`, \`pause\` or \`unknown\` |

#### URL encoding

- Encode every value as a URL component (like JavaScript's \`encodeURIComponent\`): space \`%20\`, \`&\` \`%26\`, \`#\` \`%23\`, \`+\` \`%2B\`, \`=\` \`%3D\`, \`%\` \`%25\`, \`?\` \`%3F\`, \`/\` \`%2F\`, \`:\` \`%3A\`, \`,\` \`%2C\`. Letters with accents and emoji become their UTF-8 percent codes.
- So a link value \`https://giftme.xyz\` is written \`https%3A%2F%2Fgiftme.xyz\`.
- Numbers: digits and a dot only, e.g. \`10000000\` and \`0.01\`. No commas, spaces, currency signs or units.
- Keys and fixed words (\`launch\`, \`base\`, \`USDT\`, \`time\`, \`hackathon\`, \`wallet\`, ...) are written exactly as in the table, never encoded.

#### Sources: \`fnd\` and \`def\`

- \`fnd=\` lists the keys whose values the Founder stated, separated by commas, e.g. \`fnd=name,symbol,backing\`.
- \`def=\` lists the keys you set from the guardrail defaults because nothing was known, e.g. \`def=pair,price,epochDays,curve,minp\`.
- Every other key counts as decided by you from the interview.
- A key is never in both lists. The commas in these two lists are not encoded.
- Put \`def\` and \`fnd\` last.

#### Examples

A new token during the Hackathon:

\`\`\`
${BASE}/ai-launch#v=1&type=launch&chain=base&name=GiftMe&symbol=GIFT&desc=Group%20gifts%20made%20easy&web=https%3A%2F%2Fgiftme.xyz&supply=10000000&dist=80&pair=USDT&price=0.01&backing=500&preset=short&release=time&months=2&epochDays=7&curve=flat&claim=min&minp=0.5&split=hackathon&share=70&receiver=wallet&def=supply,dist,pair,price,epochDays,curve,minp&fnd=web,backing
\`\`\`

A token the Founder already has:

\`\`\`
${BASE}/ai-launch#v=1&type=distribute&chain=base&addr=0x1234567890abcdef1234567890abcdef12345678&held=1000000&dist=800000&pair=USDT&price=0.004&backing=300&preset=medium&release=time&months=3&epochDays=7&curve=flat&claim=min&minp=0.5&split=normal&share=10&receiver=wallet&mkt=yes&mktPrice=0.004&mint=unknown&mech=none&def=pair,epochDays,curve,minp,share,mint&fnd=addr,held,backing,mkt,mktPrice,mech
\`\`\`

(The examples are shown in code blocks here only so you can read them. In your message, write the link as plain text.)

#### The JSON fallback

End the final message with the same plan as JSON, in case the link doesn't open. This is Part 6. Introduce it with exactly this line:

> *If the link doesn't open, copy this and paste it at ${BASE}/ai-launch*

The link and the JSON must describe the same plan. In the JSON, every value has a \`source\`: \`"founder"\` (the Founder said it), \`"agent"\` (you decided it from the interview), or \`"default"\` (taken from the guardrails because nothing was known).

`;

let brief = readFileSync(`${SRC}/ai-brief.md`, "utf8");
brief = replaceOnce(brief, PART4_FROM, PART4_TO);
brief = replaceOnce(brief, `### 9.2 The Blueprint\n\n${SECTION_92_INTRO}`, `### 9.2 The Blueprint\n\n${LINK_SECTION}`);
brief = brief.replaceAll("{domain}", BASE);

mkdirSync(OUT, { recursive: true });
writeFileSync(`${OUT}/ai-brief.md`, brief);
copyFileSync(`${SRC}/guardrails.json`, `${OUT}/guardrails.json`);
console.log(`AI Brief for ${BASE} → ${OUT}/ai-brief.md, guardrails.json`);
