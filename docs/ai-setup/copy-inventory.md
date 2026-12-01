# AI Setup copy inventory

Every user-facing string in AI Setup (`/ai-launch`), for aligning the copy with sqrtDAO's terminology. Read from the code as of 1 December 2026, after the terminology changes.

How to read it:
- `{curly}` marks a value filled in at runtime. On the demo, `{ROOT}` is always "ROOT" and `{Sepolia}` is always "Sepolia".
- File paths are relative to the repo root. `blueprint.ts` means `src/lib/ai-setup/blueprint.ts`, and component files are in `src/components/AiSetup/` unless the path says otherwise.
- "Shared" means a component the rest of the app also uses; changing it changes other screens too.
- IDs are stable: refer to rows by ID.

---

## Part 1: Every user-facing string

### Page metadata

| ID | Screen / step | Element type | Current text | Condition | File:line |
|---|---|---|---|---|---|
| META-01 | All `/ai-launch` screens | Browser tab title | Set up with AI | Always, including the start page where there is no plan yet | src/app/ai-launch/layout.tsx:4 |
| META-02 | All `/ai-launch` screens | Robots meta | noindex, nofollow | Always (not visible) | src/app/ai-launch/layout.tsx:5 |

### Start page (no plan in the link)

| ID | Screen / step | Element type | Current text | Condition | File:line |
|---|---|---|---|---|---|
| START-01 | Start page | Heading | Set up your token launch with AI | Always | AiLaunchStart.tsx:28 |
| START-02 | Start page | Body line | Copy this into your AI agent (Claude, ChatGPT, or any other). It will suggest a plan and give you a link back here. | Always | AiLaunchStart.tsx:29 |
| START-03 | Start page | Text in the Brief box | Loading the AI Brief… | While the Brief loads | AiLaunchStart.tsx:38 |
| START-04 | Start page | Error in the Brief box | The AI Brief didn't load. Use Download instead. | The Brief file fails to load | AiLaunchStart.tsx:38 |
| START-05 | Start page | Link (button style) | Download | Always | AiLaunchStart.tsx:45 |
| START-06 | Start page | Downloaded file name | sqrtdao-ai-brief.md | On Download | AiLaunchStart.tsx:41 |
| START-07 | Start page | Button | Copy | After the Brief loads | AiLaunchStart.tsx:47 |
| START-08 | All copy buttons | Button state | Copied | For 2 seconds after any copy button is clicked | CopyButton.tsx:28 |
| START-09 | Start page | Safety line | Your agent never touches your wallet. You sign. | Always | AiLaunchStart.tsx:49 |
| START-10 | Start page | Heading | Already have a link from your agent? Paste it here | Always | AiLaunchStart.tsx:55 |
| START-11 | Start page and paste page | Textarea label | Paste your link or settings from your agent | Always | BlueprintPaste.tsx:51 |
| START-12 | Start page and paste page | Textarea placeholder | https://… or { … } | Empty textarea | BlueprintPaste.tsx:51 |
| START-13 | Start page and paste page | Button | Open my plan | Disabled while the textarea is empty | BlueprintPaste.tsx:54 |

### Paste page (a link that couldn't be opened)

| ID | Screen / step | Element type | Current text | Condition | File:line |
|---|---|---|---|---|---|
| PASTE-01 | Paste page | Heading | Open your plan | The link in the address bar couldn't be read | BlueprintPaste.tsx:35 |
| PASTE-02 | Paste page | Body line | Paste the link or the settings your agent gave you. | Same as PASTE-01 | BlueprintPaste.tsx:35 |
| PASTE-03 | Paste page and start page | Alert title | This isn't a plan link | The input isn't a plan at all | BlueprintPaste.tsx:40 |
| PASTE-04 | Paste page and start page | Alert title | Some settings are missing | A plan, but required values are missing | BlueprintPaste.tsx:40 |
| PASTE-05 | Paste page and start page | Button (copies CLIP-01) | Ask your agent to resend the link | With PASTE-03 or PASTE-04 | BlueprintPaste.tsx:48 |
| PASTE-06 | Paste alert | Error | Paste your link or settings from your agent. | Empty input (only reachable through an empty link) | blueprint.ts:119 |
| PASTE-07 | Paste alert | Error | These settings can't be read. Ask your agent to resend the link. | No `type` in the link, or JSON that won't parse | blueprint.ts:114 |
| PASTE-08 | Paste alert | Error | These settings come from a newer version of sqrtDAO. Ask your agent to resend the link. | Link version above 1 | blueprint.ts:231 |
| PASTE-09 | Paste alert | Error | It isn't clear whether this is a new token or one you already have. Ask your agent to resend the link. | `type` is neither launch nor distribute | blueprint.ts:233 |
| PASTE-10 | Paste alert | Error | The token name is missing. | Launchpad plan without a name | blueprint.ts:64 |
| PASTE-11 | Paste alert | Error | The token symbol is missing. | Launchpad plan without a symbol | blueprint.ts:65 |
| PASTE-12 | Paste alert | Error | The token address is missing. | Distributor plan without an address | blueprint.ts:66 |
| PASTE-13 | Paste alert | Error | The number of tokens your wallet holds is missing. | Distributor plan without holdings | blueprint.ts:67 |
| PASTE-14 | Paste alert | Error | The starting price is missing. | No price | blueprint.ts:68 |
| PASTE-15 | Paste alert | Error | The smallest amount someone can put in is missing. | No Minimum Participation | blueprint.ts:69 |
| PASTE-16 | Paste alert | Error | How long it runs is missing. | Time-based plan without months | blueprint.ts:70 |
| PASTE-17 | Paste alert | Error | The number of Epochs is missing. | Epoch-based plan without epochs | blueprint.ts:71 |
| PASTE-18 | Paste alert | Error | The tokens per Epoch are missing. | Epoch-based plan without the amount per Epoch | blueprint.ts:72 |

### Plan page (first page when a plan link opens)

| ID | Screen / step | Element type | Current text | Condition | File:line |
|---|---|---|---|---|---|
| PLAN-01 | Plan page | Heading | Your suggested plan: {name} ({SYMBOL}) on {chain} | Launchpad, or Distributor once the token is read on-chain | PlanStep.tsx:19 |
| PLAN-02 | Plan page | Heading | Your suggested plan on {chain} | Distributor before the token is read, or token not found | PlanStep.tsx:19 |
| PLAN-03 | Plan page | Chain names used in PLAN-01/02 | Base / Robinhood Chain | The plan's chain | src/constants/ai-setup.ts:18 |
| PLAN-04 | Plan page, sign screen, live screen | Info alert | Test run on {Sepolia}. Paid in {ROOT}. | Always | src/constants/ai-setup.ts:8 (shown at PlanStep.tsx:20, SignStep.tsx:122, LiveScreen.tsx:48) |
| PLAN-05 | Plan page | Warning alert | The Hackathon split isn't available on this test network yet, so this test run uses the normal split. | Hackathon plan and the test network's contracts can't do it | src/lib/ai-setup/demo-split.ts:8 |
| PLAN-06 | Plan page | Warning alert | These settings were made with an older AI Brief. Please check them carefully. | A pasted JSON plan from another guardrails version | blueprint.ts:198 |
| PLAN-07 | Plan page, plan card | Fact (Launchpad) | {total} tokens: {community} for your community, {kept} for you | Launchpad | PlanCard.tsx:20 |
| PLAN-08 | Plan page, plan card | Fact (Distributor) | {community} for your community ({x}% of all tokens), {kept} for you | Distributor; the percentage only once the on-chain supply is known | PlanCard.tsx:21-23 |
| PLAN-09 | Plan page, plan card | Small official label | Total Supply, Supply to Distribute | Always | PlanCard.tsx:26 |
| PLAN-10 | Plan page, plan card | Fact | Runs {duration}, with a new Epoch every {n} day(s) | Always; `{duration}` is "{n} month(s)", or "{n} week(s)" / "{n} day(s)" for epoch-based plans | PlanCard.tsx:28; duration at blueprint.ts:302, 305 |
| PLAN-11 | Plan page, plan card | Small official label | Duration, Epoch | Always | PlanCard.tsx:27 |
| PLAN-12 | Plan page, plan card | Fact | Starts at {price} {ROOT} per token | Always | PlanCard.tsx:31 |
| PLAN-13 | Plan page, plan card | Small official label | Initial price | Always | PlanCard.tsx:30 |
| PLAN-14 | Plan page, plan card | Fact | For every 100 {ROOT} raised, you get {amount} {ROOT} | Always | PlanCard.tsx:34 |
| PLAN-15 | Plan page, plan card | Small official label | Fund split | Always | PlanCard.tsx:33 |
| PLAN-16 | Plan page, plan card | Fact | You need **{backing} {ROOT}** in your wallet | Always | PlanCard.tsx:37-41 |
| PLAN-17 | Plan page, plan card | Small official label | Initial liquidity | Always | PlanCard.tsx:36 |
| PLAN-18 | Plan page | Bold line | This is a suggested plan. You can change anything before you sign. | Always | PlanStep.tsx:25 |
| PLAN-19 | Plan page | Alert title | Notes | At least one note applies (VAL-20, VAL-42 to VAL-46, VAL-51) | PlanStep.tsx:26 |
| PLAN-20 | Plan page | Secondary button (copies CLIP-02) | Ask your agent to revise | Always | PlanStep.tsx:28 |
| PLAN-21 | Plan page | Primary button | Finish setup | Always | PlanStep.tsx:29 |
| PLAN-22 | Plan page | Small text button | Start over from your agent's plan | Always | PlanStep.tsx:33 |

### Every step page (shared frame)

| ID | Screen / step | Element type | Current text | Condition | File:line |
|---|---|---|---|---|---|
| STEP-01 | Steps 1 to 4 | Step indicator | Step {n} of 4 | Always | StepShell.tsx:22 |
| STEP-02 | Steps 1 to 4 | Secondary button | Back | Always | StepShell.tsx:29 |
| STEP-03 | Steps 1 to 4 | Primary button | Continue | Disabled until the step is complete | StepShell.tsx:32 |

The "what's missing" line under the buttons is listed per step (STEP1-16 to 18, STEP2-05/06, STEP3-03/04/11/12, WALLET-24).

### Step 1: Confirm your choices

| ID | Screen / step | Element type | Current text | Condition | File:line |
|---|---|---|---|---|---|
| STEP1-01 | Step 1 | Title | Confirm your choices | Always | ChoicesStep.tsx:50 |
| STEP1-02 | Step 1 | Body line | Check each part of your plan. Change anything that isn't right. | Always | ChoicesStep.tsx:51 |
| STEP1-03 | Step 1 | Checkbox label | Your token | Always | ChoicesStep.tsx:14 |
| STEP1-04 | Step 1 | Checkbox summary | {name} ({SYMBOL}), {supply} total tokens | Launchpad | ChoicesStep.tsx:29 |
| STEP1-05 | Step 1 | Checkbox summary | Your description and links | Distributor | ChoicesStep.tsx:30 |
| STEP1-06 | Step 1 | Checkbox label | Who gets the tokens | Always | ChoicesStep.tsx:15 |
| STEP1-07 | Step 1 | Checkbox summary | {community} for your community. {poolTokens} go into the starting pool at {price} {ROOT} each. | Always | ChoicesStep.tsx:31 |
| STEP1-08 | Step 1 | Checkbox label | Timing | Always | ChoicesStep.tsx:16 |
| STEP1-09 | Step 1 | Checkbox summary | Runs {duration}, with a new Epoch every {n} day(s). The smallest amount someone can put in is {minp} {ROOT}. | Always | ChoicesStep.tsx:32 |
| STEP1-10 | Step 1 | Checkbox label | Where the money goes | Always | ChoicesStep.tsx:17 |
| STEP1-11 | Step 1 | Checkbox summary | For every 100 {ROOT} raised, you get {amount} {ROOT}. It goes to the wallet you sign with. | Share goes to the connected wallet (or the share is 0) | ChoicesStep.tsx:40 |
| STEP1-12 | Step 1 | Checkbox summary | For every 100 {ROOT} raised, {amount} {ROOT} goes to {address} (address in large type) | Share goes to another address | ChoicesStep.tsx:36-37 |
| STEP1-13 | Step 1 | Tag | Can't be changed after you sign | The group holds the token name, symbol, Total Supply, Supply to Distribute or the Founder share (guardrails.json `approvalGates.irreversible`, docs/ai-setup/guardrails.json:478) | ChoicesStep.tsx:82 |
| STEP1-14 | Step 1 editors | Tag | Edited by you | A field differs from the agent's value | ReviewField.tsx:57 |
| STEP1-15 | Step 1 | Text button | Change | The group's editor is closed | ChoicesStep.tsx:98 |
| STEP1-16 | Step 1 | Missing line | Confirm all four groups to continue. | No group ticked | ChoicesStep.tsx:45 |
| STEP1-17 | Step 1 | Missing line | Confirm {n} more group(s) to continue. | Some groups ticked | ChoicesStep.tsx:45 |
| STEP1-18 | Step 1 | Missing line | {the first blocking message from VAL-01 to VAL-46} | All ticked but something blocks | ChoicesStep.tsx:45 |

### Step 1: field editors ("Change")

| ID | Screen / step | Element type | Current text | Condition | File:line |
|---|---|---|---|---|---|
| EDIT-01 | Step 1, Your token | Label / helper | Token name / 3 to 32 characters. It can't copy another project or brand. | Launchpad | GroupEditor.tsx:70 |
| EDIT-02 | Step 1, Your token | Label / helper | Symbol / 3 to 6 letters or numbers. | Launchpad | GroupEditor.tsx:71 |
| EDIT-03 | Step 1, Your token | Label / small official label | Total tokens / Total Supply | Launchpad | GroupEditor.tsx:72 |
| EDIT-04 | Step 1, Your token | Label | Description | Always | GroupEditor.tsx:75 |
| EDIT-05 | Step 1, Your token | Helper | {count}/280. Only about your project and token. | Always | GroupEditor.tsx:76 |
| EDIT-06 | Step 1, Your token | Labels | Website / X / GitHub / Discord / Telegram / Docs | Always | blueprint.ts:34 (used at GroupEditor.tsx:79) |
| EDIT-07 | Step 1, Your token | Placeholder | https://… | Empty link field | GroupEditor.tsx:79 |
| EDIT-08 | Step 1, Your token | Note | Telegram and Docs links can't be saved to your token yet. | The plan has a Telegram or Docs link | GroupEditor.tsx:82 |
| EDIT-09 | Step 1, Who gets the tokens | Label / small label / suffix | Tokens for your community / Supply to Distribute / "% of all tokens" (Launchpad) or "{SYMBOL}" (Distributor) | Always | GroupEditor.tsx:89-90 |
| EDIT-10 | Step 1, Who gets the tokens | Read-only label / small label / value | Tokens you keep / Founder's allocation / {kept} {SYMBOL} | Always | GroupEditor.tsx:91-92 |
| EDIT-11 | Step 1, Who gets the tokens | Label / small label / suffix | Starting price / Initial price / {ROOT} per token | Always | GroupEditor.tsx:94 |
| EDIT-12 | Step 1, Who gets the tokens | Label / small label / suffix / helper | Starting pool / Initial liquidity / {ROOT} / This money stays in the pool for good. | Always | GroupEditor.tsx:95 |
| EDIT-13 | Step 1, Who gets the tokens | Read-only label / small label / value | Tokens in the starting pool / Calculated / {poolTokens} {SYMBOL} | Always | GroupEditor.tsx:96 |
| EDIT-14 | Step 1, Timing | Label / small label / options | How tokens are released / Release type / Time-based: you set how long it runs, Epoch-based: you set the number of Epochs | Always | GroupEditor.tsx:103 |
| EDIT-15 | Step 1, Timing | Label / small label | Number of Epochs (no small label) | Epoch-based | GroupEditor.tsx:106 |
| EDIT-16 | Step 1, Timing | Label / small label / suffix | Tokens per Epoch / Release per Epoch / {SYMBOL} | Epoch-based | GroupEditor.tsx:107 |
| EDIT-17 | Step 1, Timing | Label / small label / options | Plan length / Preset / Short (up to 2 months), Medium (3 to 4 months), Long (5 to 7 months), Long-term (more than 7 months). Ranges are built from guardrails.json. | Time-based | GroupEditor.tsx:111; options built at blueprint.ts:95 |
| EDIT-18 | Step 1, Timing | Label / small label / suffix | How long it runs / Duration / months | Time-based | GroupEditor.tsx:112 |
| EDIT-19 | Step 1, Timing | Label / small label / suffix | Epoch duration (no small label) / days | Always | GroupEditor.tsx:115 |
| EDIT-20 | Step 1, Timing | Read-only label / small label / value | Release curve / Curve / Flat: the same amount every Epoch | Always | GroupEditor.tsx:116 |
| EDIT-21 | Step 1, Timing | Label / small label / suffix / placeholder | Wait before claiming / Claim delay / days / Shortest possible | Always | GroupEditor.tsx:117 |
| EDIT-22 | Step 1, Timing | Label / small label / suffix | Smallest amount someone can put in / Minimum Participation / {ROOT} | Always | GroupEditor.tsx:118 |
| EDIT-23 | Step 1, Where the money goes | Read-only label / small label / value | For every 100 {ROOT} raised / Fund split / {fee} {ROOT} protocol fee, {founder} {ROOT} to you, {anchor} {ROOT} to Price Anchor, which supports your token's price | Always | GroupEditor.tsx:123-124 |
| EDIT-24 | Step 1, Where the money goes | Label / small label / options | Split / Fund split mode / Hackathon, Normal | Always | GroupEditor.tsx:126 |
| EDIT-25 | Step 1, Where the money goes | Label / small label / suffix / helper | Your share / Founder share / % / Fixed during the Hackathon. (Hackathon) or Taken from what's left after the {5}% protocol fee. (Normal) | Helper depends on the split | GroupEditor.tsx:129-134 |
| EDIT-26 | Step 1, Where the money goes | Label / small label / options / helper | Paid in / Paired token / USDT, USDC, ETH / Paid in {ROOT} on this test run. | Always | GroupEditor.tsx:136 |
| EDIT-27 | Step 1, Where the money goes | Label / small label / placeholder | Where your share goes / Founder receiving address / The wallet you sign with | Always | GroupEditor.tsx:137 |

### Validation messages

Where they show:
- **Step 1:** under each closed group, and under each field when its editor is open. Blocking ones also feed STEP1-18.
- **Plan page:** the notes marked "note".
- **Step 2:** start messages.
- **Step 4:** VAL-20.

Severity sets the colour: block = red, warn = amber, confirm = blue.

| ID | Screen / step | Element type | Current text | Condition | File:line |
|---|---|---|---|---|---|
| VAL-01 | Step 1 | Block | The name needs {3} to {32} characters. | Name length out of range | blueprint.ts:373 |
| VAL-02 | Step 1 | Block | The symbol needs 3 to 6 characters: capital letters and numbers only. | Symbol pattern fails | blueprint.ts:378 |
| VAL-03 | Step 1 | Block | {SYMBOL} is reserved. Pick another symbol. | Symbol on the blocklist | blueprint.ts:379 |
| VAL-04 | Step 1 | Block | Total tokens must be a whole number above 0. | Bad Total Supply | blueprint.ts:382 |
| VAL-05 | Step 1 | Warn | The recommended range is {min} to {max} total tokens. | Total Supply outside the recommended range | blueprint.ts:384 |
| VAL-06 | Step 1 | Block | Between {min}% and {max}% of all tokens has to go to your community. | Launchpad Supply to Distribute out of range | blueprint.ts:387 |
| VAL-07 | Step 1 | Block | This isn't a valid token address. | Distributor address invalid | blueprint.ts:390 |
| VAL-08 | Step 1 | Block | How many tokens you hold must be above 0. | Distributor holdings 0 | blueprint.ts:391 |
| VAL-09 | Step 1 | Block | At least {60}% of what you hold has to go to your community. | Distributor Supply to Distribute below 60% of holdings | blueprint.ts:393 |
| VAL-10 | Step 1 | Block | You can't share more tokens than you hold. | Above 100% of holdings | blueprint.ts:395 |
| VAL-11 | Step 1 | Block | Keep the description under 280 characters. | Description too long | blueprint.ts:399 |
| VAL-12 | Step 1 | Block | The description can't promise price, returns or safety. | Description promises returns | blueprint.ts:401 |
| VAL-13 | Step 1 | Block | The description should be about your project and token only, not about sqrtDAO. | Description mentions sqrtDAO or fair launch | blueprint.ts:402 |
| VAL-14 | Step 1 | Block | {Website / X / GitHub / Discord / Telegram / Docs} must be a full link starting with https:// | Link not https | blueprint.ts:410 |
| VAL-15 | Step 1 | Block | sqrtDAO runs on Base or Robinhood Chain. | Unknown chain | blueprint.ts:415 |
| VAL-16 | Step 1 | Block | Pick USDT, USDC or ETH. | Unknown paired token | blueprint.ts:416 |
| VAL-17 | Step 1 | Block | The starting price must be above 0. | Price 0 or empty | blueprint.ts:417 |
| VAL-18 | Step 1 | Block | The starting pool must be above 0. | Backing 0 or empty | blueprint.ts:418 |
| VAL-19 | Step 1 | Block | The starting pool needs at least {1} {ROOT}. | Backing below the minimum | blueprint.ts:420 |
| VAL-20 | Step 1, plan page note, step 4 | Warn | Your starting pool is small, so the price may jump at first. It steadies as money comes in. | Backing below 100 | blueprint.ts:422 |
| VAL-21 | Step 1 | Block | The starting pool needs more tokens than your community gets. Lower the pool or raise the price. | Pool tokens exceed Supply to Distribute | blueprint.ts:424 |
| VAL-22 | Step 1 | Block | The smallest amount must be 0 or more. | Negative Minimum Participation | blueprint.ts:425 |
| VAL-23 | Step 1 | Block | Pick a plan length. | Unknown preset | blueprint.ts:429 |
| VAL-24 | Step 1 | Block | An Epoch must last more than 0 days. | Epoch duration 0 | blueprint.ts:430 |
| VAL-25 | Step 1 | Block | Only a flat release is available. | Curve isn't flat | blueprint.ts:431 |
| VAL-26 | Step 1 | Block | How long it runs must be a whole number of months. | Months not whole | blueprint.ts:433 |
| VAL-27 | Step 1 | Warn | A {Short / Medium / Long / Long-term} plan usually runs {up to 2 months / 3 to 4 months / 5 to 7 months / more than 7 months}. | Months outside the preset's range | blueprint.ts:437 |
| VAL-28 | Step 1 | Block | The number of Epochs must be a whole number above 0. | Epochs not whole | blueprint.ts:440 |
| VAL-29 | Step 1 | Block | Tokens per Epoch must be above 0. | Release per Epoch 0 | blueprint.ts:441 |
| VAL-30 | Step 1 | Block | {epochs} Epochs × {perEpoch} tokens should add up to {released} tokens. | Epoch maths doesn't add up | blueprint.ts:444 |
| VAL-31 | Step 1 | Block | Pick time-based or Epoch-based release. | Unknown release type | blueprint.ts:445 |
| VAL-32 | Step 1 | Block | The claim delay must be a whole number of days. | Claim delay not whole | blueprint.ts:448 |
| VAL-33 | Step 1 | Warn | Most distributions use a claim delay of {7} days or less. | Claim delay above the usual maximum | blueprint.ts:449 |
| VAL-34 | Step 1 | Block | The sqrtDAO Builder Hackathon has ended, so the Hackathon split isn't available. | Hackathon split after the window | blueprint.ts:455 |
| VAL-35 | Step 1 | Block | During the Hackathon, every new distribution uses the Hackathon split. | Normal split during the window (production) | blueprint.ts:457 |
| VAL-36 | Step 1 | Block | Your share can be {0%} to {25%}. | Normal Founder share out of range | blueprint.ts:459 |
| VAL-37 | Step 1 | Block | Pick the Hackathon or normal split. | Unknown split | blueprint.ts:460 |
| VAL-38 | Step 1 (missing line) | Block | The protocol fee on this network isn't {5}%, so these numbers would be wrong. Please contact sqrtDAO. | On-chain fee isn't 5% | blueprint.ts:463 |
| VAL-39 | Step 1 | Block | The Hackathon split isn't available on this network. Pick the normal split. | The chain's cap rules out the Hackathon split | blueprint.ts:468 |
| VAL-40 | Step 1 | Block | On this network, your share can be at most {x%}. | Founder share above the on-chain cap | blueprint.ts:469 |
| VAL-41 | Step 1 | Block | This isn't a valid receiving address. | Bad receiving address | blueprint.ts:474 |
| VAL-42 | Step 1, plan page note | Confirm | Your share goes to {address}. Please double-check it. | Receiving address isn't the connected wallet | blueprint.ts:476 |
| VAL-43 | Step 1, plan page note | Warn | Your token already trades somewhere. Prices may differ a little between markets at first. | Distributor: the agent said so, or a pool exists on-chain | blueprint.ts:482 |
| VAL-44 | Step 1, plan page note | Warn | Other large holders: {text}. The distribution is only as fair as that allows. | Distributor: the Founder named other holders | blueprint.ts:484 |
| VAL-45 | Step 1, plan page note | Warn | Someone can still create more of this token. That could shrink everyone's share later. | Distributor: mintable | blueprint.ts:486 |
| VAL-46 | Step 1, plan page note | Block | sqrtDAO doesn't support tokens with {a fee on transfer / rebasing / a blocklist / pausing}. | Distributor: incompatible mechanics | blueprint.ts:487; labels at blueprint.ts:350 |
| VAL-47 | (not shown) | Block | Pick your start date and time. | No date; replaced on screen by STEP2-05 | blueprint.ts:491 |
| VAL-48 | Step 2 | Block | Pick a start time in the future. | Start in the past | blueprint.ts:492 |
| VAL-49 | Step 2 | Warn | Give yourself at least a day to announce it. | Start less than 24 hours away | docs/ai-setup/guardrails.json:300 (used at blueprint.ts:495) |
| VAL-50 | (not shown as text) | Confirm | This can't be changed after you sign. | Drives the STEP1-13 tag only | blueprint.ts:501 |
| VAL-51 | Plan page note, step 2 | Warn | To be eligible for Hackathon prizes, keep it running until at least {20 January}. | Hackathon split, and no date yet or the plan ends before 20 Jan 2027 | src/hooks/useReviewState.ts:92 |

guardrails.json defines more messages that AI Setup never shows:
- "Thin initial pool, expect large early price swings" (docs/ai-setup/guardrails.json:275)
- "Show in large type: '{share}% of funds will be sent to {address}'" (:425)
- "To be eligible for prizes, your distribution should run until about 1 month after the Hackathon ends." (:452)
- "Your token already has a market. sqrtDAO will create a new pool and run Price Anchor alongside it, so prices can differ between markets at the start." (:525)
- "More tokens can still be minted, which could dilute everyone's share later." (:538)

The app writes its own text instead (VAL-20, STEP1-12, VAL-51, VAL-43, VAL-45).

### Step 2: Pick your start date and time

| ID | Screen / step | Element type | Current text | Condition | File:line |
|---|---|---|---|---|---|
| STEP2-01 | Step 2 | Title | Pick your start date and time | Always | DateStep.tsx:32 |
| STEP2-02 | Step 2 | Body line | 18:00 UTC works well. Give yourself at least a day to announce it. | Always | DateStep.tsx:33 |
| STEP2-03 | Step 2 | Field label | Date | Always | DateStep.tsx:40 |
| STEP2-04 | Step 2 | Field label | Time (UTC) | Always | DateStep.tsx:41 |
| STEP2-05 | Step 2 | Missing line | Pick a date to continue. | No date | DateStep.tsx:37 |
| STEP2-06 | Step 2 | Missing line | {VAL-48} | Date in the past | DateStep.tsx:37 |
| STEP2-07 | Step 2 | Result line | Ends on {5 January 2027 at 18:00} UTC | A valid date is picked | DateStep.tsx:44; format at src/lib/ai-setup/format.ts:11-19 |

VAL-49 and VAL-51 also show on this step.

### Step 3: Upload your logo (Launchpad) / Check your token details (Distributor)

| ID | Screen / step | Element type | Current text | Condition | File:line |
|---|---|---|---|---|---|
| STEP3-01 | Step 3, Launchpad | Title | Upload your logo | Launchpad | LogoStep.tsx:22 |
| STEP3-02 | Step 3, Launchpad | Body line | A square image. No other project's logo and no real people. | Launchpad | LogoStep.tsx:23 |
| STEP3-03 | Step 3, Launchpad | Missing line | Upload a logo to continue. | No logo | LogoStep.tsx:27 |
| STEP3-04 | Step 3, Launchpad | Missing line | Your logo was too big to keep after the page reloaded. Please upload it again. | After a reload, logo over 1 MB | LogoStep.tsx:27 |
| STEP3-05 | Step 3, Launchpad | Text in the upload box (shared) | Upload token avatar | No logo yet | src/components/AvatarUpload/AvatarUpload.tsx:51 |
| STEP3-06 | Step 3, Launchpad | Button | Upload logo / Change logo | Without / with a logo | LogoStep.tsx:35 |
| STEP3-07 | Step 3, crop dialog | Buttons (shared) | Cancel / Crop | Crop dialog open | src/components/AvatarCropDialog/AvatarCropDialog.tsx:73, 81 |
| STEP3-08 | Step 3, Distributor | Title | Check your token details | Distributor | LogoStep.tsx:56 |
| STEP3-09 | Step 3, Distributor | Body line | sqrtDAO reads these from the chain. | Distributor | LogoStep.tsx:57 |
| STEP3-10 | Step 3, Distributor | Status | Reading your token… | While reading | LogoStep.tsx:63 |
| STEP3-11 | Step 3, Distributor | Missing line | This token wasn't found on {Sepolia}. Check the address with your agent. | Token not found | LogoStep.tsx:61 |
| STEP3-12 | Step 3, Distributor | Missing line | Confirm the details to continue. | Box not ticked | LogoStep.tsx:61 |
| STEP3-13 | Step 3, Distributor | Token block row | Your wallet holds: {balance} {SYMBOL} / Shown once your wallet is connected | With / without a wallet | LogoStep.tsx:72 |
| STEP3-14 | Step 3, Distributor | Token block row | Address: {0x…} | Distributor | LogoStep.tsx:73 |
| STEP3-15 | Step 3, Distributor | Checkbox label | These details are right | Distributor | LogoStep.tsx:83 |

### Token block (step 3, sign screen, live screen)

| ID | Screen / step | Element type | Current text | Condition | File:line |
|---|---|---|---|---|---|
| TOKEN-01 | Token block | Row labels | Name / Symbol / Total tokens / Network | Always | TokenCard.tsx:21-24 |
| TOKEN-02 | Token block | Network value | {Sepolia} (test run) | Always | src/constants/ai-setup.ts:15 |

### Step 4: Connect your wallet

| ID | Screen / step | Element type | Current text | Condition | File:line |
|---|---|---|---|---|---|
| WALLET-01 | Step 4 | Title | Connect your wallet | Always | WalletStep.tsx:120 |
| WALLET-02 | Step 4 | Body line | sqrtDAO checks it's ready before you sign. | Always | WalletStep.tsx:121 |
| WALLET-03 | Step 4 | Status and missing line | Checking your wallet… | While balances are read | WalletStep.tsx:125, 128 |
| WALLET-04 | Step 4 | Alert line | Connect the wallet you'll sign with. | Not connected | WalletStep.tsx:80 |
| WALLET-05 | Step 4 | Button | Connect your wallet | Not connected | WalletStep.tsx:81 |
| WALLET-06 | Step 4 | Alert line | Your wallet didn't connect. Try again. | The connect dialog closed without a connection | WalletStep.tsx:80 |
| WALLET-07 | Step 4 | Button | Try again | With WALLET-06 | WalletStep.tsx:81 |
| WALLET-08 | Step 4 | Alert line | This test runs on {Sepolia}. | Wrong network | WalletStep.tsx:84 |
| WALLET-09 | Step 4 | Button | Switch to {Sepolia} | Wrong network | WalletStep.tsx:85 |
| WALLET-10 | Step 4 | Alert line | You need a little {Sepolia} ETH to pay network fees. | No ETH for gas | WalletStep.tsx:88 |
| WALLET-11 | Step 4 | Link | Get Sepolia ETH | With WALLET-10 | WalletStep.tsx:89 |
| WALLET-12 | Step 4 | Button | Check again | With WALLET-10, 13, 16, 19 | WalletStep.tsx:39 |
| WALLET-13 | Step 4 | Alert line | The starting pool pairs your token with {ROOT}, so it can't be {ROOT} itself. Ask your agent for a plan with another token. | Distributor token is ROOT | WalletStep.tsx:92 |
| WALLET-14 | Step 4 | Alert line | This wallet doesn't hold {SYMBOL}. Connect the wallet that does. | Distributor token balance is 0 | WalletStep.tsx:96 |
| WALLET-15 | Step 4 | Button | Connect another wallet | With WALLET-14 | WalletStep.tsx:97 |
| WALLET-16 | Step 4 | Alert line | Your wallet holds {have} {SYMBOL}. The plan needs {need}. | Distributor: not enough tokens | WalletStep.tsx:102 |
| WALLET-17 | Step 4 | Button | Use what I hold | With WALLET-16 | WalletStep.tsx:73 |
| WALLET-18 | Step 4 | Confirmation line | Your community gets {dist} {SYMBOL}. | After WALLET-17 | WalletStep.tsx:70 |
| WALLET-19 | Step 4 | Alert line | You need {need} {ROOT}. Your wallet has {have}. | Not enough ROOT for the pool | WalletStep.tsx:109 |
| WALLET-20 | Step 4 | Link | Get ROOT on Discord | With WALLET-19 | WalletStep.tsx:110 |
| WALLET-21 | Step 4 | Button | Lower my starting pool to {y} {ROOT} | With WALLET-19, when {y} is at least 1 | WalletStep.tsx:55 |
| WALLET-22 | Step 4 | Confirmation line | Starting pool lowered to {y} {ROOT}. | After WALLET-21 | WalletStep.tsx:52 |
| WALLET-23 | Step 4 | Ready alert | Ready to sign: {0x1234…abcd} on {Sepolia} has enough {Sepolia} ETH, {ROOT}[ and {SYMBOL}]. | Everything green | WalletStep.tsx:131 |
| WALLET-24 | Step 4 | Missing line | {the current alert line: WALLET-04, 06, 08, 10, 13, 14, 16 or 19} | Continue disabled | WalletStep.tsx:125 |

VAL-20 also shows on this step. The connect dialog itself is the app's shared wallet modal (src/components/WalletModal/WalletModal.tsx), not AI Setup copy.

### Sign screen

| ID | Screen / step | Element type | Current text | Condition | File:line |
|---|---|---|---|---|---|
| SIGN-01 | Sign | Title | Sign and launch | Always | SignStep.tsx:121 |
| SIGN-02 | Sign | Body line | Each step opens your wallet. Nothing is sent until you confirm it there. | Always | SignStep.tsx:121 |
| SIGN-03 | Sign | Heading | Transactions | Always | SignStep.tsx:131 |
| SIGN-04 | Sign | Step name template | {n}. {step name} | Each transaction | SignStep.tsx:140 |
| SIGN-05 | Sign | Step name | Create your token {SYMBOL} | Launchpad | SignStep.tsx:76 |
| SIGN-06 | Sign | Step name | Wrap {ETH} for the starting pool | Native paired token only (never on the demo) | SignStep.tsx:77 |
| SIGN-07 | Sign | Step name | Let sqrtDAO use your {ROOT} | Always | SignStep.tsx:78 |
| SIGN-08 | Sign | Step name | Let sqrtDAO use your {SYMBOL} | Always | SignStep.tsx:79 |
| SIGN-09 | Sign | Step name | Create your distribution and starting pool | Always | SignStep.tsx:80 |
| SIGN-10 | Sign | Step status | Waiting | Not started | SignStep.tsx:22 |
| SIGN-11 | Sign | Step status | Confirm in your wallet | Wallet prompt open | SignStep.tsx:23 |
| SIGN-12 | Sign | Step status | Confirming… | Sent, waiting for the chain | SignStep.tsx:24 |
| SIGN-13 | Sign | Step status | Confirmed | Done | SignStep.tsx:25 |
| SIGN-14 | Sign | Step status | Already done | Approval already in place | SignStep.tsx:26 |
| SIGN-15 | Sign | Step status | Failed | Error (usually replaced by SIGN-18 to 20) | SignStep.tsx:27 |
| SIGN-16 | Sign | Alert and step detail | Your start time is too close now. Go back and pick a later one. | Start less than 60 seconds away on the chain's clock. Comes with SIGN-25. | src/lib/ai-setup/sign/errors.ts:6 |
| SIGN-17 | Sign | Alert | Your wallet changed. Switch back to the wallet and network you started with to continue. | Wallet or network changed after the first transaction | SignStep.tsx:160 |
| SIGN-18 | Sign | Step detail | You declined this in your wallet. (wallet rejection) / Your wallet returned an error. Try again. (any other wallet error) | Wallet rejection, or a wallet error that isn't a contract revert. The raw reason goes to the console. | src/lib/ai-setup/sign/errors.ts:24, 34 |
| SIGN-19 | Sign | Step detail | This transaction didn't go through. Try again. | A transaction or its simulation reverted for any reason not covered by SIGN-16, SIGN-23 or SIGN-24 | src/lib/ai-setup/sign/errors.ts:33 |
| SIGN-20 | Sign | Step detail | This transaction went through, but sqrtDAO couldn't read the result. Check your wallet activity before you try again. | Receipt without the expected event | src/lib/ai-setup/sign/errors.ts:31 |
| SIGN-21 | Sign | Secondary button | Back | Disabled while signing | SignStep.tsx:192 |
| SIGN-22 | Sign | Primary button | Start signing / Continue signing / Try again | Before anything / after a pause / after an error | SignStep.tsx:196 |
| SIGN-23 | Sign | Alert and step detail | Your start time has passed. Pick a new one. | The contract rejects the start time (start timestamp in the past). Comes with SIGN-25. | src/lib/ai-setup/sign/errors.ts:25 |
| SIGN-24 | Sign | Alert and step detail | Your wallet doesn't have enough {token} for this step. | A balance or allowance revert, or no gas. {token} is ROOT, the token's symbol, Sepolia ETH, or "ROOT or {SYMBOL}" when it can't be told apart. Comes with SIGN-26. | SignStep.tsx:102 |
| SIGN-25 | Sign | Button (to step 2) | Pick a new start time | With SIGN-16 or SIGN-23 | SignStep.tsx:105 |
| SIGN-26 | Sign | Button (to step 4) | Check your wallet | With SIGN-24 | SignStep.tsx:107 |

### Duplicate launch guard (sign screen)

| ID | Screen / step | Element type | Current text | Condition | File:line |
|---|---|---|---|---|---|
| GUARD-01 | Sign | Warning alert | You already launched {SYMBOL} from this wallet on {20 November}. Launch it again? | Launchpad: same symbol from this wallet in the last ~7 days | SignStep.tsx:166 |
| GUARD-02 | Sign | Warning alert | You already launched a distribution for {SYMBOL} from this wallet on {20 November}. Launch it again? | Distributor: same token from this wallet in the last ~7 days | SignStep.tsx:166 |
| GUARD-03 | Sign | Link (button style) | Open the existing one | With GUARD-01/02 | SignStep.tsx:173 |
| GUARD-04 | Sign | Button | Launch again | With GUARD-01/02 | SignStep.tsx:183 |

### Live screen and "already live"

| ID | Screen / step | Element type | Current text | Condition | File:line |
|---|---|---|---|---|---|
| LIVE-01 | Live | Title | Your distribution is ready | Right after signing | SignStep.tsx:117 |
| LIVE-02 | Live | Title | You already launched this plan | Reopening a live plan link in the same browser | BlueprintFlow.tsx:27 |
| LIVE-03 | Live | Large link | {site}/distribution/?address={0x…}&chain=sepolia | Always | LiveScreen.tsx:55; URL built at src/constants/ai-setup.ts:11-12 |
| LIVE-04 | Live | Button | Copy link | Always | LiveScreen.tsx:58 |
| LIVE-05 | Live | Share button | X | Always | LiveScreen.tsx:60 |
| LIVE-06 | Live | Share button | Discord | Always | LiveScreen.tsx:67 |
| LIVE-07 | Live | Share button | Telegram | Always | LiveScreen.tsx:70 |
| LIVE-08 | Live | Heading | Hand it back to your agent | Always | LiveScreen.tsx:76 |
| LIVE-09 | Live | Message box text | My distribution is ready: {link}. Let's write the launch post. | Always (same text as CLIP-03) | LiveScreen.tsx:43, 77 |
| LIVE-10 | Live | Button | Copy message | Always | LiveScreen.tsx:79 |
| LIVE-11 | Live | Closing line | That's it. Once it starts, it runs on its own. Go back to building, shipping and marketing. | Always | LiveScreen.tsx:84 |

### Clipboard and share texts

| ID | Screen / step | Element type | Current text | Condition | File:line |
|---|---|---|---|---|---|
| CLIP-01 | Paste alert | Copied text | The sqrtDAO link didn't open. Please send my suggested plan again as a link, following the AI Brief. Problems: {the errors, first letter lowercased} | PASTE-05 | BlueprintPaste.tsx:15 |
| CLIP-02 | Plan page | Copied text | Please revise my sqrtDAO plan. Here are my current settings: {revise link} | PLAN-20. The link itself carries `def=` and `fnd=` lists, so the copied text contains the key names. | src/hooks/useReviewState.ts:138 |
| CLIP-03 | Live | Copied text | My distribution is ready: {link}. Let's write the launch post. | LIVE-10 | LiveScreen.tsx:43 |
| CLIP-04 | Live | Share text (X, Telegram) | My token distribution on sqrtDAO starts {5 January 2027 at 18:00 UTC}. Join in: / My token distribution is coming to sqrtDAO. Join in: (only if the start time can't be read) | LIVE-05, LIVE-07. Right after signing the start time comes from the plan; on LIVE-02 it is read on-chain from the distributor. | LiveScreen.tsx:40-42 |
| CLIP-05 | Live | Copied text for Discord | My token distribution on sqrtDAO starts {5 January 2027 at 18:00 UTC}. Join in: {link} (same fallback as CLIP-04) | LIVE-06 (copies, then opens Discord) | LiveScreen.tsx:65 |
| CLIP-06 | Live | Copied text | {link} | LIVE-04 | LiveScreen.tsx:58 |
| CLIP-07 | Start page | Copied text | The full published AI Brief | START-07 | AiLaunchStart.tsx:47 |

### Toasts

| ID | Screen / step | Element type | Current text | Condition | File:line |
|---|---|---|---|---|---|
| TOAST-01 | Any copy button | Error toast (shared copy) | Something went wrong. Please try again. | The browser blocks the clipboard | src/constants/toastMessages.ts:171 (raised at CopyButton.tsx:19) |
| TOAST-02 | Sign / live | Error toast (shared copy) | Your logo didn't upload. The rest of your setup isn't affected. | Token logo upload (after token creation) or distribution logo upload (after creation) fails. Both run in the background and never stop signing. AI Setup-only key `aiSetup.logoFailed`; the shared `avatar.failed` toast is unchanged. | src/constants/toastMessages.ts:155 (raised at src/hooks/useAiSetupSign.ts:51) |

### Accessibility text

| ID | Screen / step | Element type | Current text | Condition | File:line |
|---|---|---|---|---|---|
| A11Y-01 | Start page | aria-label | AI Brief | Brief box | AiLaunchStart.tsx:35 |
| A11Y-02 | Sign | aria-label (icon) | In progress | Step in the wallet or confirming | SignStep.tsx:33 |
| A11Y-03 | Sign | aria-label (icon) | Done | Step done or already done | SignStep.tsx:35 |
| A11Y-04 | Step 3 | Image alt (shared) | Token avatar | Logo preview | src/components/AvatarUpload/AvatarUpload.tsx:44 |
| A11Y-05 | Step 3, crop dialog | aria-label (shared) | Crop avatar | Crop dialog | src/components/AvatarCropDialog/AvatarCropDialog.tsx:42 |
| A11Y-06 | Step 3, crop dialog | aria-label (shared) | Zoom | Zoom slider | src/components/AvatarCropDialog/AvatarCropDialog.tsx:69 |
| A11Y-07 | Token block | Image alt (shared) | (empty: decorative) | Token avatar on sign and live screens | src/components/TokenAvatar/TokenAvatar.tsx:69 |

Checkbox names come from their visible labels (STEP1-03, 06, 08, 10 and STEP3-15).

### Formatting fragments used inside other strings

| ID | Screen / step | Element type | Current text | Condition | File:line |
|---|---|---|---|---|---|
| FMT-01 | Anywhere a number shows | Placeholder | – (en dash) | A number is mid-edit or invalid | src/lib/ai-setup/format.ts:3 |
| FMT-02 | Plan card, step 1 | Units | {n} day / days, week / weeks, month / months | Durations | blueprint.ts:283 |
| FMT-03 | Plan card, step 1 | Money | {n} ROOT, with 2 decimals when not whole (66.50 ROOT, 5 ROOT) | Per-100 amounts | src/lib/ai-setup/format.ts:9-10 |
| FMT-04 | Plan card | Short amounts | 10M, 8M, 800K | Plan card token amounts | src/lib/ai-setup/format.ts:6 |
| FMT-05 | Messages | Percentages | at most 1 decimal: 26.3% | Any percentage | blueprint.ts:353 |
| FMT-06 | Step 2, guard | Dates | 5 January 2027 at 18:00 UTC / 20 January | End date / short date | src/lib/ai-setup/format.ts:11-19; blueprint.ts:104 |

---

## Part 2: Terminology map (AI Setup today)

"Small label" means the small official term shown beside a plain label.

| Concept | Words AI Setup uses | Where (row IDs) |
|---|---|---|
| **Founder** | "you" / "your" in plain text. Small labels: "Founder share", "Founder's allocation", "Founder receiving address". | "you": PLAN-07, PLAN-14, STEP1-11, EDIT-23, VAL-40. Small labels: EDIT-10, EDIT-25, EDIT-27 |
| **Epoch** | "Epoch" everywhere on screen, always capitalized. "funding window" is no longer used on screen. | PLAN-10, PLAN-11 (small label), STEP1-09, EDIT-14, EDIT-15, EDIT-16, EDIT-19, EDIT-20, VAL-24, VAL-28 to VAL-31, PASTE-17, PASTE-18 |
| **Contribute** | "put in", "raised", "Join in". Never "Contribute", never "buy". | "put in": STEP1-09, EDIT-22, PASTE-15. "raised": PLAN-14, STEP1-11, STEP1-12, EDIT-23. "Join in": CLIP-04, CLIP-05 |
| **Supply to Distribute** | "tokens for your community", "for your community", "Your community gets", "has to go to your community". Small label "Supply to Distribute". | PLAN-07, PLAN-08, STEP1-07, EDIT-09, VAL-06, VAL-09, VAL-10, VAL-21, WALLET-18. Small labels: PLAN-09, EDIT-09 |
| **Total Supply** | "total tokens", "Total tokens", "all tokens". Small label "Total Supply". | STEP1-04, EDIT-03, VAL-04, VAL-05, TOKEN-01, PLAN-07, PLAN-08, EDIT-09, VAL-06. Small labels: PLAN-09, EDIT-03 |
| **Minimum Participation** | "smallest amount someone can put in". Small label "Minimum Participation". | STEP1-09, EDIT-22, VAL-22, PASTE-15 |
| **Fund split** | "Where the money goes", "For every 100 ROOT raised, you get…", "Split" (options "Hackathon" / "Normal"), "the Hackathon split", "the normal split". No ratios on screen. Small labels "Fund split", "Fund split mode". | STEP1-10, PLAN-14, STEP1-11/12, EDIT-23, EDIT-24, PLAN-05, VAL-34, VAL-35, VAL-37, VAL-39. Small labels: PLAN-15, EDIT-23, EDIT-24 |
| **Price Anchor** | "to Price Anchor, which supports your token's price". | EDIT-23 |
| **Initial liquidity** | "starting pool" (plain word); "You need {n} ROOT in your wallet"; "This money stays in the pool for good." (the non-withdrawable idea). Small label "Initial liquidity". | "starting pool": STEP1-07, EDIT-12, EDIT-13, VAL-18 to VAL-21, WALLET-13, WALLET-19, WALLET-21, WALLET-22, SIGN-06, SIGN-09. Others: PLAN-16, EDIT-12. Small labels: PLAN-17, EDIT-12 |
| **Uniform clearing price** | Not mentioned in AI Setup. | (none) |
| **After-Epoch Rule** | Not mentioned in AI Setup. The idea appears only as the per-100 split. | (none) |
| **Founder's allocation (tokens kept)** | "for you", "Tokens you keep". Small label "Founder's allocation". | PLAN-07, PLAN-08, EDIT-10 |
| **Protocol fee** | "protocol fee". | EDIT-23, EDIT-25 (Normal helper), VAL-38 |
| **Claim delay** | "Wait before claiming" (plain label), "claim delay" in messages. Small label "Claim delay". | EDIT-21, VAL-32, VAL-33 |
| **Release type and curve** | "Time-based: you set how long it runs" / "Epoch-based: you set the number of Epochs"; "Flat: the same amount every Epoch"; "time-based or Epoch-based release"; "a flat release". Plan lengths: Short, Medium, Long, Long-term, with month ranges built from guardrails.json. Small labels "Release type", "Curve", "Preset". | EDIT-14, EDIT-17, EDIT-20, VAL-23, VAL-25, VAL-27, VAL-31 |
| **Launchpad** | Not named. Implied by "Create your token {SYMBOL}", "a new token", "Sign and launch". | SIGN-01, SIGN-05, PASTE-09 |
| **Distributor** | Not named as a product. "distribution" is the thing being created: "Create your distribution and starting pool", "Your distribution is ready", "a distribution for {SYMBOL}". | SIGN-09, LIVE-01, GUARD-02, VAL-33, VAL-35, VAL-44 |
| **Participation token (ROOT / USDT)** | "{ROOT}" after every amount on screen; "Paid in" (small label "Paired token") with options USDT / USDC / ETH and the hint "Paid in ROOT on this test run."; "Test run on Sepolia. Paid in ROOT."; "Pick USDT, USDC or ETH."; "Get ROOT on Discord". | PLAN-04, PLAN-12, PLAN-14, PLAN-16, STEP1-07, STEP1-09, EDIT-11, EDIT-12, EDIT-22, EDIT-23, EDIT-26, VAL-16, VAL-19, WALLET-19 to 23, SIGN-07, SIGN-24 |

---

## Part 3: How the existing app says it

LW = Launchpad wizard (src/components/LaunchWizard/LaunchWizard.tsx), DW = Distributor wizard (src/components/DistributeWizard/DistributeWizard.tsx), DDP = Distribution Detail Page (src/components/DistributionDetailV2/DistributionDetailV2.tsx, src/components/MainnetDdp/MainnetDdp.tsx and the components they use).

| Concept | Existing label(s) | Where |
|---|---|---|
| **Founder** | "Founder share" | DW:1781; src/components/FundSplitBar/FundSplitBar.tsx:17 |
| | "The cut the Founder takes to fund their work…" | src/components/FundSplitDialog/FundSplitDialog.tsx:16 |
| | "Founder address" | src/components/DistributionHeader/DistributionHeader.tsx:154, 178 |
| **Epoch** | "Epoch duration", "Number of Epochs", "Release per Epoch", "Epoch setup" | DW:1662, 1678, 1687, 1735 |
| | Review step: "Number of Epochs:", "Release per Epoch:" | DW:1867, 1868 |
| | Welcome copy: "Epochs", "each Epoch", "that Epoch's"; errors "one full Epoch"; placeholder "first Epoch release amount" | DW:1360-1361, 860, 861, 1491 |
| | "Total Epochs", "Supply per Epoch (flat release)", "From Epoch", "To Epoch" | DDP:1087, 1089, 182, 183 |
| | "Current Epoch" / "Last Epoch" | src/components/MainnetDdp/MainnetDdp.tsx:180 |
| | "From Epoch", "To Epoch", "One Epoch fewer", "One Epoch more", "Number of Epochs to participate" | src/components/ParticipationCard/ParticipationCard.tsx:117, 122, 85, 92, 190 |
| | "Current Epoch", "Participated Epoch", "Participation this Epoch" | src/components/EpochStatsCard/EpochStatsCard.tsx:39, 42, 87 |
| | "Current Epoch", "of Epoch supply", "Supply this Epoch", "Final share is set when the Epoch closes." | src/components/EpochDetailDialogV2/EpochDetailDialogV2.tsx:36, 218, 261, 297 |
| **Contribute** | "Participate", "Participation", "Total participation amount", "Total participation" (about 110 places, unchanged) | src/components/ParticipationCard/ParticipationCard.tsx:164, 169, 173; src/components/DistributionOverview/DistributionOverview.tsx:95 |
| **Supply to Distribute** | "Supply to Distribute" | DW:1529; DW:288 (aria-label) |
| | "Supply to distribute" (lowercase d) | DW:529 (label inside validation messages), DW:1835 (review row) |
| | "Distributed supply" | src/components/DistributionOverview/DistributionOverview.tsx:85 |
| **Total Supply** | "Total Supply" | LW:356; DW:1401 |
| **Minimum Participation** | "Minimum Participation (optional)" | DW:1740 |
| **Fund split** | "Epoch fund split" | src/components/FundSplitDialog/FundSplitDialog.tsx:29 |
| | "During the sqrtDAO Builder Hackathon, the fund split is fixed." | DW:1816 |
| **Price Anchor** | "Price Anchor" | DW:1775; src/components/FundSplitBar/FundSplitBar.tsx:12 |
| | "Part of every Epoch's funds goes to Price Anchor, which keeps Epoch prices in line with the open Uniswap market." | src/components/FundSplitDialog/FundSplitDialog.tsx:14 |
| **Initial liquidity** | "Initial liquidity" | DW:1498 |
| | "Initial price and liquidity pool creation" | DW:1446 |
| | "non-withdrawable initial liquidity" (welcome copy) | DW:1367 |
| **Uniform clearing price** | "Epoch clear price" / "Last clear price" | src/components/EpochDetailDialogV2/EpochDetailDialogV2.tsx:282 |
| **After-Epoch Rule** | "After-Epoch Rule" | DW:1752 |
| **Founder's allocation** | No direct label. The supply step speaks of "available balance". | DW:288 |
| **Protocol fee** | "Protocol fee" | src/components/FundSplitBar/FundSplitBar.tsx:20 |
| **Claim delay** | "Claim delay" (suffix "Days") | DW:1746; src/components/ParticipationCard/ParticipationCard.tsx:213 |
| **Release type and curve** | "Release strategy (Linear and Exponential coming soon)", "Release equal amount each Epoch", "Time-based" / "Epoch-based", "Release type:" | DW:1607, 1611, 1633, 1869 |
| | "(flat release)" | DDP:1089 |
| **Initial price** | "Initial price:", "Your token initial price will be" | DW:1838, 1506 |
| **Launchpad / Distributor** | Not named as products. Router cards: "Create a token", "Import a token". Wizard title: "Launch token". | src/components/RouterPage/RouterPage.tsx:21, 28; LW:337 |
| **Participation token** | No product-wide label. The asset's symbol is shown next to amounts. | src/components/ParticipationCard/ParticipationCard.tsx |

---

## Part 4: Inconsistencies still open

1. **"Contribute" isn't used anywhere.** AI Setup says "put in", "raised" and "Join in"; the existing app says "participate" / "participation" (about 110 places). Left as is by decision.
2. **"Supply to distribute" in lowercase remains in three places** of the Distributor wizard: DW:529 (the label inside its validation messages), DW:766 (an error sentence) and DW:1835 (the review row).
3. **Units.** Every on-screen amount in AI Setup is in ROOT (demo), while the "Paid in" options still offer USDT / USDC / ETH (EDIT-26, VAL-16), and the agent's chat uses dollars and USDT (Part 5). The Founder sees $ in the chat, then ROOT on the page.
4. **"Check" still has two meanings.** "Check your token details" (STEP3-08) and "Check again" / "Check your wallet" (WALLET-12, SIGN-26). Confirming groups now says "Confirm" (STEP1-16/17, STEP3-12).
5. **Claim delay has a plain label and an official one.** "Wait before claiming" (EDIT-21 label) next to "Claim delay" (small label, messages, existing app).
6. **Initial price has three phrasings.** "Starts at … per token" (PLAN-12), "Starting price" (EDIT-11), "Initial price" (small label; existing app "Initial price:").
7. **Shared components still say "avatar".** AI Setup says "logo"; the shared upload box and crop dialog say "Upload token avatar", "Token avatar", "Crop avatar" (STEP3-05, A11Y-04, A11Y-05).
8. **The shared `avatar.failed` toast says "live".** "Your distribution is live, but the avatar upload failed. Retry from this screen." AI Setup no longer uses it (TOAST-02 has its own key), but the wizards still do.
9. **"default" wording.** No visible text in AI Setup says "default". The copied revise link (CLIP-02) and the paste box contents still carry a `def=` key list in the URL, and the AI Brief uses "default" in its instructions to the agent (agent-facing only).
10. **En dash.** FMT-01 shows "–" for numbers that can't be read. It is the only dash in AI Setup's visible text.

---

## Part 5: AI Brief words (docs/ai-setup/ai-brief.md)

Only the lines that set the words the agent uses with Founders. The published copy (`public/ai-launch/ai-brief.md`) is generated from this file; section 9.2's link instructions come from `scripts/build-ai-brief.mjs` and use the internal key names, not Founder-facing words. Brief version: 1.0.1.

### Section 3, "Words" (the vocabulary table)

| Line | Text |
|---|---|
| 46 | Always use the **plain words**, in conversation and in the final message. sqrtDAO shows the official names on its own screens. Never use the words in the last column. |
| 50 | Epoch (the first time, explain it as "a funding window") → Epoch; never round, phase, tranche |
| 51 | join, put in → Contribute; never buy, invest, purchase |
| 52 | tokens for your community → Supply to Distribute; never sale supply, presale |
| 53 | total tokens → Total Supply; never max supply |
| 54 | smallest amount someone can put in → Minimum Participation; never min buy |
| 55 | where the money goes → Fund split; never revenue split |
| 56 | supports your token's price → Price Anchor; never buyback and burn, burn sync, liquidity bot |
| 57 | starting pool, the money you put in the pool → Initial liquidity; never locked LP |
| 58 | everyone pays the same price → uniform clearing price; never sale price |
| 59 | the tokens you keep → Founder's allocation; never team bag |

### Voice rules that fix wording

| Line | Text |
|---|---|
| 73 | **Money in dollars per $100.** "For every $100 raised, you get $9.50." Never ratios like "70 : 30" or "after the protocol fee". |
| 74 | **Plain words.** Use the plain words from section 3. |
| 78 | "We" means you and the Founder, together… "Let's set up your token launch", "We'll run it for 2 months", "Let's write your launch post". Never "I'll", "I suggest", "Want me to". Refer to sqrtDAO by name, never as "we" or "us". |

### Scripted "Say" lines (section 4, Bad and good)

| Line | Text the agent says |
|---|---|
| 86 | "For every $100 raised, you get $66.50. $28.50 goes to support your token's price, and $5 is the protocol fee." |
| 87 | "To be eligible for Hackathon prizes, keep it running until at least 20 January." |
| 88 | "We'll run it for 2 months, while you launch and find your first users." |
| 90 | "How much USDT can you put into the starting pool? This money stays in the pool for good." |
| 91 | "sqrtDAO runs on Base, so we'll set it up there." |
| 93 | "Let's set up your token launch." |
| 94 | "Your community can join anytime while it runs, as often as they like." (the "Don't say" column of this row still mentions "funding windows", as an example of what not to say) |

### Scripted messages

| Line | Text |
|---|---|
| 103 | *"That's it. Once it's live, it runs on its own. Go back to building, shipping and marketing."* |
| 125 | Hi. Let's set up your token launch on sqrtDAO. |
| 127 | You set it up once. Your community can then join anytime while it runs, as often as they like, and you get funded while you build. |
| 129 | We'll go through it together in a couple of minutes. You get a suggested plan, review it, sign once, and go back to building. |
| 131 | What's your project, and is it a new token or one you already have? |
| 134 | Got it. One question: how much USDT can you put into the starting pool? This money stays in the pool for good. Any amount works. |
| 136 | And if you have links (website, X, GitHub), send them. Optional. |
| 141 | Got it. What's the token address, and how many of these tokens does your wallet hold? And how much USDT can you put into the starting pool? This money stays in the pool for good. Any amount works. |
| 149 | *"Want to make a logo together?"* |
| 155 | *"You can change anything in sqrtDAO before you sign."* |

### Final message template (section 9.1)

| Line | Text |
|---|---|
| 290 | **Your suggested plan: [Name] ([SYMBOL]) on [Chain]** |
| 292 | [Total] tokens: [community amount] for your community, [kept amount] for you |
| 293 | Runs [duration], with a new Epoch every [epoch duration] |
| 294 | Starts at $[price] per token |
| 295 | For every $100 raised, you get $[amount] |
| 296 | You need **[backing] USDT** in your wallet |
| 301 | Small starting pool (under 100 USDT): *"Your starting pool is small, so the price may jump at first. It steadies as money comes in."* |
| 302 | Hackathon: *"To be eligible for Hackathon prizes, keep it running until at least 20 January."* |
| 304 | A Founder receiving address other than their wallet: *"Your share goes to 0x…. Please double-check it."* |
| 307 | **This is a suggested plan. You can change anything in sqrtDAO before you sign.** |
| 310 | **How to finish (about 5 minutes)** |
| 311-316 | In the published Brief: 1. Open your plan: [the link] 2. Pick your start date and time. 18:00 UTC works well. Give yourself at least a day to announce it. 3. Upload your logo. 4. Connect your wallet and approve the transactions. 5. Share your distribution link on X, Discord and Telegram. |
| 321 | That's it. Once it's live, it runs on its own. Go back to building, shipping and marketing. |
| 323 | Want to write your launch post[ or make a logo] together? Just say so. |
| 328 | *If the link doesn't open, copy this and paste it at {domain}/ai-launch* |

### Section 7, fund split wording the agent may quote

| Line | Text |
|---|---|
| 245 | If the distribution is created during this window, the split is **fixed at 70 : 30** (Founder : Price Anchor) and cannot be changed. (instruction to the agent; line 73 forbids saying the ratio) |
| 247 | *"To be eligible for Hackathon prizes, keep it running until at least 20 January."* |
| 255-259 | Per 100 USDT raised: Protocol fee 5 / Founder 66.5 / Price Anchor 28.5 (Hackathon); 5 / 9.5 / 85.5 (normal default); 5 / 23.75 / 71.25 (normal maximum) |

The agent's closing lines (103, 321) still say "Once it's live", while the screen now says "Once it starts" (LIVE-11). They were not on the change list.
