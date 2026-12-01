# AI Setup: Feature Brief

> Handoff document for design and engineering. Values marked `contract` or `{domain}` are placeholders to fill before launch.

## 1. Summary

**AI Setup** lets a Founder set up a sqrtDAO distribution through their own AI agent (Claude, ChatGPT, Perplexity, Cursor, or any agent that accepts a prompt).

1. The Founder copies the **AI Brief** from sqrtDAO and pastes it into their agent.
2. The agent asks 1 or 2 quick questions and decides everything else.
3. The agent returns a short **suggested plan**, steps to finish, and the **Blueprint** (the settings).
4. The Founder opens the Blueprint in sqrtDAO, reviews and adjusts it, picks the start date, uploads the logo, and signs with their own wallet.
5. The distribution runs on its own. The Founder goes back to building and shares the link with their community.

**The agent drafts. The Founder reviews and signs.**

## 2. Goals and non-goals

### Goals
- Founders set up a good distribution in a few minutes, without token expertise.
- sqrtDAO's token-strategy know-how is encoded once and followed by any agent.
- No integration needed on the agent side.
- The Founder is the only signer, always.
- Both the Launchpad and the Distributor are supported.
- sqrtDAO becomes readable by AI agents and AI search (`ai-brief.md`, `llms.txt`).

### Non-goals (this version)
- The agent never signs, deploys or holds funds.
- No MCP server, SDK or agent wallet.
- No server-side storage of Blueprints.

## 3. Files in this handoff

| File | Read by | Purpose |
|---|---|---|
| **`ai-brief.md`** | The Founder's agent | Instructions for the agent: how to talk, what to ask, how to decide every setting, what to output. Published at `{domain}/ai-launch/ai-brief.md`, generated from `docs/ai-setup/ai-brief.md` by `scripts/build-ai-brief.mjs`. |
| **`guardrails.json`** | The sqrtDAO app | Every default, limit and rule as data. The `/ai-launch` page validates against it. Published at `{domain}/ai-launch/guardrails.json`. |
| **`ai-setup-feature-brief.md`** | The team | This document: how the feature works and what to build. |

`ai-brief.md` and `guardrails.json` follow the same rules. When a rule changes, update `guardrails.json` first, then the matching section of `ai-brief.md`.

## 4. Naming and language

| Name | What it is |
|---|---|
| **AI Setup** | The feature |
| **Set up with AI** | The call to action |
| **AI Brief** | The Markdown file the agent reads |
| **Blueprint** | The settings the agent returns, opened in sqrtDAO |

**Language rule:** the agent talks to Founders in plain words ("starting pool", "tokens for your community") and says "Epoch", explained once as a funding window. sqrtDAO's own screens show a plain label with the official term beside it in small type (Epoch, Initial liquidity, Supply to Distribute, Price Anchor, Fund split, Minimum Participation, protocol fee). "Epoch" is always the on-screen word, capitalized. The mapping is in section 3 of `ai-brief.md`.

## 5. User journey

```mermaid
sequenceDiagram
    participant F as Founder
    participant A as Founder's agent
    participant S as sqrtDAO

    S->>F: "Set up with AI" (Prompt Block)
    F->>A: Pastes the AI Brief
    A->>F: What the setup is and why, plus 1 question
    F->>A: Project, new or existing token
    A->>F: 1 to 2 questions (starting pool, links)
    F->>A: Answers
    A->>F: Suggested plan, steps to finish, settings
    F->>S: Clicks the plan link (/ai-launch)
    S->>F: Plan page, then four short steps
    F->>S: Confirms choices, start date, logo, wallet
    alt Wants the agent to revise
        F->>A: "Ask your agent to revise" (copied settings)
        A->>F: Updated plan and settings
    end
    F->>S: Signs in own wallet
    S->>F: Distribution ready, share link
    F->>A: Hands the link back
    A->>F: Launch post
```

| Step | The Founder | The product provides |
|---|---|---|
| **1. Discover** | Finds "Set up with AI" | Agent Prompt Block on the campaign page and `/agents`; `ai-brief.md`, `guardrails.json` and `llms.txt` published |
| **2. Talk to the agent** (about 2 minutes) | Answers 1 or 2 messages | Nothing. Runs in the Founder's agent. |
| **3. Get the plan** | Reads the suggested plan and steps | Nothing. Output defined by `ai-brief.md`. |
| **4. Open the plan** | Clicks the link (or pastes the settings) | `/ai-launch` page, Blueprint reader, validation |
| **5. Review** | Reads the plan, then confirms choices, picks the start date, uploads the logo, connects the wallet | Plan page and steps 1 to 4 |
| **6. Sign** | Connects wallet, approves | Wallet checks, signing panel |
| **7. Share** | Shares the link, goes back to building | Success screen with share actions |

## 6. Scope: both wizards

One AI Brief and one Blueprint format serve both. The Blueprint's `type` routes to the right Review variant.

| | Launchpad (`type: "launch"`) | Distributor (`type: "distribute"`) |
|---|---|---|
| **Agent decides** | Name, symbol, Total Supply, Supply to Distribute, schedule, Fund split | Supply to Distribute, schedule, Fund split |
| **Founder provides** | Project, starting pool budget, links (optional) | Project, token address, tokens held, starting pool budget |
| **sqrtDAO checks on-chain** | Optional name and symbol checks | Token exists; name, symbol, decimals, Total Supply; wallet balance; existing pools; top holders; mint authority; special mechanics where detectable |
| **Founder does in sqrtDAO** | Start date, logo upload, sign | Start date, check token details, sign (approval, then create) |

**Principle:** the agent decides strategy. sqrtDAO supplies facts (contract addresses, decimals, balances, limits).

## 7. How the agent behaves

Full detail is in `ai-brief.md`. In short:

### Questions
- **Message 1:** what the setup is and why (set it up once, the community joins anytime, the Founder gets funded while building), then one question: the project, and new or existing token.
- **Message 2, new token:** the starting pool budget, and optional links.
- **Message 2, existing token:** token address, tokens held, starting pool budget.
- Message 2 is skipped if the Founder already answered everything.
- **Never asked:** community size, chain, use of funds, milestones, duration, tokens kept, Founder share, receiving address, paired token, price, timing, claim delay, Minimum Participation, release settings, anything checkable on-chain.
- **Never suggested:** a starting pool amount. If the Founder says "you decide", the minimum (1 USDT) is used.

### Voice
- Short sentences, short messages, plain words, money in dollars per $100.
- "We" means the agent and the Founder together. Never "I". sqrtDAO is named, never "we".
- Decisions that need nothing from the Founder are not mentioned in the chat.
- No notes about itself, no explanation of rules, no promises about price or returns.
- Never promises changes after launch. Before signing, everything is editable in sqrtDAO.

### Final message (readable in 30 seconds)
1. **"Your suggested plan: Name (SYMBOL) on Base"**, then at most 5 bullets: tokens for the community and the Founder, duration and Epoch frequency, starting price, the Founder's amount per $100 raised, the USDT needed in the wallet.
2. At most 3 one-line notes, only when they apply: small starting pool, Hackathon eligibility, imported token warnings, a non-default receiving address.
3. Bold, on its own line: **"This is a suggested plan. You can change anything in sqrtDAO before you sign."**
4. **How to finish:** open the plan with the link, pick the start date and time, upload the logo, connect the wallet and approve, share the distribution link.
5. Closing: "That's it. Once it's live, it runs on its own. Go back to building, shipping and marketing." Offer to write the launch post together.
6. The settings as JSON, always last, as a fallback in case the link doesn't open ("If the link doesn't open, copy this and paste it at {domain}/ai-launch").

### Revisions and after launch
- The Founder can paste the settings back to the agent for changes. Changed values are marked `"source": "founder"`.
- After launch, the agent offers to write the X post (tagging @sqrtDAO), the Hackathon submission, and Epoch update posts.

## 8. Blueprint

### 8.1 The handoff: a link
The agent writes the Blueprint as a link. The settings are readable `key=value` pairs in the URL fragment (after `#`), so they never reach a server:

```
{domain}/ai-launch#v=1&type=launch&chain=base&name=GiftMe&symbol=GIFT&supply=10000000&dist=80&pair=USDT&price=0.01&backing=500&preset=short&release=time&months=2&epochDays=7&curve=flat&claim=min&minp=0.5&split=hackathon&share=70&receiver=wallet&def=supply,dist,pair,price,epochDays,curve,minp&fnd=backing
```

- The full key list, values, URL-encoding rules and the `fnd` / `def` source lists are in section 9.2 of the published Brief (`public/ai-launch/ai-brief.md`, generated by `scripts/build-ai-brief.mjs`).
- The link is parsed by `parseBlueprint` in `src/lib/ai-setup/blueprint.ts`. The same module writes it back (`toLink`) for "Ask your agent to revise".
- `fnd` lists keys the Founder stated, `def` lists keys taken from defaults; any other key counts as decided by the agent.

### 8.2 Fallback: JSON paste
If the link doesn't open, the Founder pastes the JSON from the end of the agent's message at `{domain}/ai-launch`. The same module reads it.

Every value carries a `source`:
- `founder`: the Founder said it
- `agent`: the agent decided it from the conversation
- `default`: taken from `guardrails.json` because nothing was known

Key rules (link and JSON):
- There is no start date. The Founder sets it in sqrtDAO.
- The logo is never in the Blueprint. The Founder uploads it in sqrtDAO.
- For `type=distribute`: the token address is set; name, symbol and Total Supply are read on-chain; Supply to Distribute and the tokens held are whole-token amounts; what the Founder said about existing markets, other holders, minting and special mechanics is carried along (`unknown` when not known).
- Unknown keys are ignored. Missing keys fall back to `guardrails.json` defaults and are marked `default`. The source is kept internally; the screens never say "default".

## 9. Guardrails v1

The agent decides, the Founder approves, sqrtDAO enforces. All rules live in `guardrails.json`.

### 9.1 Severity

| Level | Meaning |
|---|---|
| **Block** | Hard limit. Signing is not possible until fixed. |
| **Warn** | Outside the recommended range. Shown with an explanation; the Founder can proceed. |
| **Confirm** | Needs explicit Founder confirmation in the review steps. |

### 9.2 Presets (duration only)

| | **short** | **medium** | **long** | **sqrt** |
|---|---|---|---|---|
| Total duration | Up to 2 months | 3 to 4 months | 5 to 7 months | More than 7 months |
| Fits | Small idea, quick ship, Hackathon build | Product with a near-term roadmap | Growing community, multi-phase roadmap | Long-term ecosystem token |

The agent picks the preset from what the Founder says about the project. Fallback: **medium**. The end date is calculated once the Founder sets the start date.

### 9.3 Release setup

| | Time-based (default) | Epoch-based |
|---|---|---|
| **Set** | Total duration, Epoch duration | Number of Epochs, release per Epoch, Epoch duration |
| **Calculated** | End date, number of Epochs, release per Epoch | End date |

Release curve: **flat**. Epoch duration: **7 days**.

### 9.4 Fields

| Field | Rule |
|---|---|
| **Chain** | Base by default, never asked. Robinhood Chain if the Founder names it. Unsupported chains: the agent says sqrtDAO runs on Base. |
| **Token name** | Generated by the agent from the project; asked only if there's nothing to go on. 3 to 32 characters, no impersonation, no offensive terms. Founder confirms. |
| **Symbol** | Generated by the agent. 3 to 6 characters (A to Z, 0 to 9). Blocklist: BTC, ETH, WETH, USDT, USDC, DAI, SOL, BNB, SQRT, ROOT. Founder confirms. |
| **Logo** | Uploaded in step 3 of the review. No logos of other projects, no real people. A Founder importing their own token may use its existing logo. |
| **Description** | Generated by the agent. Only about the token and the project, never about sqrtDAO or its mechanism. No promises about price, returns or safety. Max 280 characters. |
| **Links** | Only those the Founder gives. Never generated. HTTPS only. |
| **Paired token** | USDT by default. USDC or ETH selectable in the review steps. |
| **Total Supply** | Recommended 10M to 20M, default 10M. Outside the range needs a stated reason. Decimals 18 (Launchpad). Founder confirms. |
| **Supply to Distribute** | 60% minimum, 100% maximum, 80% default. Includes the starting pool tokens. The rest is the Founder's allocation. Founder confirms. |
| **Initial price** | Recommended 0.01 USDT per token. For USDC or ETH, the equivalent at the live USD price. |
| **Initial backing** | Funded by the Founder. Asked, never suggested. Pool tokens = backing ÷ initial price, taken from Supply to Distribute. If unknown: 1 USDT (sqrtDAO minimum; there is no contract minimum). Warning below 100 USDT equivalent. |
| **Start date and time** | Set by the Founder only, in step 2 of the review. Required, in the future, warning if less than 24 hours away. 18:00 UTC suggested. |
| **Claim delay** | Contract minimum by default. 2 to 7 days only if the Founder mentions more than 10K X followers or more than 200 Discord members. Never asked. |
| **Minimum Participation** | 0.5 USDT (or live USD equivalent). Editable in step 1 of the review. |
| **Fund split** | See 9.6. Founder confirms. |
| **Founder receiving address** | Only when the Founder share is above 0. Connected wallet by default, never asked. Any other address shown in large type and confirmed. |

### 9.5 Imported tokens (Distributor)

| Topic | Rule | Severity |
|---|---|---|
| **Identity** | Name, symbol, Total Supply and decimals read on-chain. Never set by the agent. | Block |
| **Decimals** | Any number supported. Amounts in whole tokens, converted with on-chain decimals. | n/a |
| **Supply to Distribute** | 60% to 100% of the tokens the Founder holds, 80% recommended. Also shown as a share of Total Supply. | Block |
| **Already tradable** | Allowed. sqrtDAO checks for existing pools. Warning that prices may differ between markets at first. Starting price recommended near the current market price. | Warn |
| **Other large holders** | sqrtDAO shows top holders on-chain. Stated honestly. | Warn |
| **Mintable** | sqrtDAO checks mint authority. Warning about future dilution. | Warn |
| **Special mechanics** | Fee on transfer, rebasing, blocklist, pausing. Checked where detectable. Incompatible types blocked once confirmed. | Block |

The agent doesn't ask about holders, minting or mechanics. It uses what the Founder volunteers; sqrtDAO checks the rest.

### 9.6 Fund split

The 5% protocol fee comes first from every Epoch's funds. Shares are percentages of the **remaining 95%**. Fixed at setup, enforced by the contracts.

| Per 100 USDT raised | Hackathon (70 : 30, fixed) | Normal, default (Founder 10%) | Normal, maximum (Founder 25%) |
|---|---|---|---|
| Protocol fee | 5 | 5 | 5 |
| Founder | 66.5 | 9.5 | 23.75 |
| Price Anchor | 28.5 | 85.5 | 71.25 |

Hackathon window: 23 November to 20 December 2026. Prize eligibility: the distribution runs until about 20 January 2027.

### 9.7 Cross-field rules

| Rule | Severity |
|---|---|
| Epoch-based: number of Epochs × release per Epoch = Supply to Distribute − pool tokens | Block |
| Pool tokens ≤ Supply to Distribute | Block |
| Calculated duration inside the chosen preset's range | Warn |
| Hackathon distributions run until about 1 month after the Hackathon ends (checked once the start date is set) | Warn |
| Distributor: Supply to Distribute between 60% and 100% of tokens held | Block |
| Initial backing ≤ wallet balance in the paired token | Block |

### 9.8 Approval gates
- **Confirmed individually (irreversible):** token name, symbol, Total Supply, Supply to Distribute, Fund split, Founder receiving address.
- **Required before signing:** start date, logo.
- **Defaults:** each group containing a `default` value needs one-click confirmation.

## 10. What to build

### 10.1 Entry
- **Agent Prompt Block** (reusable component): a "Copy AI Brief" button (copies the full `ai-brief.md` text), "Open in Claude" and "Open in ChatGPT" (prefilled prompt pointing to `{domain}/ai-brief.md`), a "Download" link, and the trust line: *"Your agent never touches your wallet. You sign."*
- **Placement:** campaign page section ("Launch in one prompt"), `/agents` page (explanation, safety promise, FAQ, Prompt Block). Later: wizard step 0 ("Set it up myself" / "Set up with AI") and a nav entry.
- **Published files:** `ai-brief.md`, `guardrails.json`, `llms.txt`.

### 10.2 `/ai-launch` page
- **No plan in the link:** "Set up your token launch with AI", the AI Brief in a scrollable box with Copy and Download, the trust line, and a paste box ("Already have a link from your agent? Paste it here").
- **A plan in the link:** the plan opens directly. The step is in `?step=` and the plan stays in the `#` fragment, so browser Back and Forward move between steps and a reload keeps the Founder's place.
- A broken or partial link never opens a half-filled form silently: the page lists what's missing or unreadable, with a copyable "ask your agent to resend" message.

### 10.3 Review: a plan page and four steps
One short page per step: a step indicator, one title, at most one line of explanation, the step's content, and Back / Continue. Continue stays disabled until the step is done, with one line saying what's missing.

| Page | Content |
|---|---|
| **Your suggested plan** | Title, the 5-fact plan card, the bold "You can change anything before you sign" line, notes. "Finish setup" and "Ask your agent to revise" (copies the current settings as a link). |
| **Step 1: Confirm your choices** | One checkbox per group (Your token, Who gets the tokens, Timing, Where the money goes) with a one-line summary. "Change" opens the group's fields inline; editing a group unchecks it. "Can't be changed after you sign" on the groups it applies to. Another receiving address shows in large type. |
| **Step 2: Pick your start date and time** | Empty date, 18:00 UTC. End date, the under-24-hours warning and the Hackathon prize check. |
| **Step 3: Upload your logo** | Logo upload and crop beside the token's name, symbol, Total Supply and network. Distributor: "Check your token details" with the on-chain token and one checkbox. |
| **Step 4: Connect your wallet** | Every wallet case has one line and one action: connect, rejected, wrong network, no gas (faucet link), not enough ROOT (lower the pool), not enough tokens (use what I hold), token not in the wallet. Balances re-check every few seconds. |
| **Markers** | "Edited by you" on changed fields. No "default" wording on screen. |

Saved progress (edits, date, confirmations, logo) survives a reload and a mobile wallet round-trip.

### 10.4 Signing
- **Wallet checks:** correct network, enough paired token for the starting pool, enough tokens held (Distributor), token control (Distributor).
- **Signing panel:** numbered transactions, each with waiting, confirm in wallet, confirmed, or failed with retry.

### 10.5 Success
- "Your distribution is ready", the distribution link, one-click share to X, Discord and Telegram (the share text carries the start date). Reopening the plan link shows "You already launched this plan" with the same link.
- A second Prompt Block: "Hand it back to your agent" (includes the distribution link, so the agent can write the launch post).

### 10.6 Error and edge states
- Broken, partial or unreadable settings
- Outdated Brief or guardrails version (warning)
- Value out of range or invalid combination
- Start date missing, in the past, or less than 24 hours away (warning)
- Starting pool below 100 USDT equivalent (warning) or above the wallet balance
- Duration outside the preset, or ending too early for Hackathon prizes (warning)
- Receiving address different from the connected wallet (confirm)
- Description breaking content rules
- Distributor: token not found, Supply to Distribute below 60% of tokens held, existing market, mintable, large holders (warnings), incompatible mechanics (blocked)
- Settings from a different chain than the wallet's

## 11. Security
- The agent never sees or handles keys. Signing happens only in the Founder's wallet.
- The Blueprint carries settings only; it cannot move funds.
- Contract addresses come only from the sqrtDAO app, never from the Blueprint or the Brief.
- Imported tokens are verified on-chain and shown prominently before signing.
- The future link format keeps settings in the URL fragment, never sent to servers.
- The safety rules appear in the Brief, on the Prompt Block, and on the Review page.

## 12. Instrumentation

Events (tagged with `surface`: campaign, agents page, wizard, nav):
- `ai_brief_copied`, `ai_brief_downloaded`, `ai_open_claude`, `ai_open_chatgpt`
- `blueprint_pasted`, `blueprint_opened`, `blueprint_invalid`
- `blueprint_field_edited` (field and original `source`), `blueprint_default_confirmed`, `blueprint_warning_overridden`, `blueprint_revise_clicked`
- `blueprint_sign_started`, `blueprint_sign_completed`

Key metrics:
- **Copy to Blueprint rate:** low means the agent conversation is failing.
- **Blueprint to signature rate:** low means the review steps or validation is failing.
- **Most-edited fields:** point to bad defaults in `guardrails.json`.

## 13. Build plan

**Must-have to run the feature**
1. Real domain in `ai-brief.md`; publish `ai-brief.md`, `guardrails.json`, `llms.txt`
2. Agent Prompt Block on the campaign page and `/agents`
3. `/ai-launch` page: AI Brief box, paste box, reader, validation module reading `guardrails.json`
4. Plan page and steps 1 to 4
5. Wallet checks and signing panel, connected to the existing transaction logic
6. Success screen with share and the hand-back Prompt Block

**Needed from the contracts first**
- Values marked `contract` in `guardrails.json`: Total Supply limits, Epoch duration limits, minimum claim delay, maximum duration for the sqrt preset
- Token types the Distributor supports
- How existing pools, top holders and mint authority are detected on-chain, per chain

**Later**
- Wizard step 0 and nav entry
- MCP server or SDK; agent wallets with scoped, revocable permissions

## 14. Open questions
- Final domain for `/ai-launch/ai-brief.md`, `/ai-launch/guardrails.json` and `/agents`.
- Contract values and supported token types (section 13).
- **Campaign dates:** the Hackathon rules (70 : 30 split until 20 December, prize eligibility until 20 January) are written into both files. If AI Setup ships after 20 December, update both files on launch day, and on every future campaign start and end.
- Whether Launchpad needs name or symbol collision checks beyond the blocklist.
- Current prefilled-prompt URL formats for "Open in Claude" and "Open in ChatGPT".
