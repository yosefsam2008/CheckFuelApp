ultrathink

# Mission: build CheckFuel TikTok episode 2, "לאילת ברגל"

You are a senior motion designer, comedy editor and Remotion engineer. This is the sequel to "הנהג של החבר'ה". It must look like a real studio made it, and the jokes must land with the sound off.

Work autonomously. Find, license-check and prepare every asset yourself. Stop to ask me only if something is truly blocked on a decision or an account that only I have.

**Target:** at least 9/10 on every rubric criterion, judged honestly. Episode 1 stopped at 7.5. Its weakest scores were motion craft (6.5), comedic timing (7) and visual polish (7), so those are the scores this episode has to beat.

---

## 1. Read this first

| What | Where |
|---|---|
| Video workspace | `C:\Users\samoh\Videos\checkfuel-video\` |
| Brand and content rules | `CLAUDE.md.txt` in that folder |
| Episode 1 spec | `tiktokvideo\tiktok-hanehag.md` |
| Episode 1 prompt and QA | `tiktokvideo\PROMPT.md`, `tiktokvideo\QA-REPORT.md` |
| Episode 1 video | `tiktokvideo\hanehag-final.mp4` (extract frames and study them) |
| Remotion project to extend | `remotion\` |
| Real app result | `asset\app-result.png` |
| App icon | `asset\icon.png` |
| Existing media | `asset\`, `v2-premium\remotion\public\`, `v2-premium\MEDIA_LOG.md` |

Load the relevant skills before you write code: `remotion:remotion-best-practices` and the sub-guides it routes to (markup, captions, multimedia, render, docs), `app-design-master`, and `example-skills:frontend-design`. Follow them over your habits.

### Workspace rules

- In `remotion\`, create the branch `ep2-baregel`. Commit after each milestone. Do not push.
- Add a new composition, `Baregel`, with its code under `src/baregel/`.
- **Do not break `Hanehag`.** Import shared components only if they fit unchanged. If one needs a change, copy it into `src/baregel/`. At the end, prove with `git diff main --stat` that the episode 1 source is untouched and render one `Hanehag` still.
- Originals in `asset\` stay untouched.

---

## 2. Series canon (do not contradict)

- **אני:** the driver and deadpan narrator. Never seen.
- **יוני:** orange `#FF8A3D`, 😎. Never pays, has no license, always takes the front seat. **He left the group in episode 1, so this episode is a private chat with him.** The header says "יוני".
- **דנה:** purple `#A78BFA`. Paid right away and was promised the front seat, but never got it. **This episode finally pays that off.**
- **The trip:** Tel Aviv to Eilat, Toyota, 3 people.
- Keep episode 1's dark chat, palette, Rubik type, captions, safe zones and push-in language so the two videos read as one series.

---

## 3. The numbers (the only ones allowed on screen)

Put all of them in `src/baregel/constants.ts`. Do not invent or round differently.

| Value | Number | Basis |
|---|---|---|
| Round trip | ₪405, 694 km, 51.6 L, ₪7.85/L | `app-result.png` |
| Yoni's share | ₪135 | 405 ÷ 3 |
| ₪1 of gasoline | about 1 lafa of energy | 1 L = 7,650 to 8,175 kcal, so ₪1 = 975 to 1,041 kcal |
| Lafa | about 1,000 kcal, **₪58** | Calories are the top of a 600 to 1,000 estimate. Price is below |
| Car, round trip | **about 400 lafot** | 51.6 L = 395,000 to 422,000 kcal |
| Walking, round trip | **40 lafot** | 694 km × 55 kcal = 38,170 kcal, rounded up to 40 |
| Walking cost | **₪2,320** | 40 × ₪58 |
| Walking vs Yoni's fuel share | **about ×17** | 2,320 ÷ 135 = 17.2. The data range is ×15 to ×30, so always say "בערך" in VO |
| Walking time | **20 days** | About 35 km a day |

The comparison is always **walking vs Yoni's share of the fuel**. Never say walking costs ×17 more than "driving" or than the whole fuel bill.

Sources, to be listed in `CREDITS-baregel.md`:

- Lafa price (₪58, 2025, המכון לחקר הקמעונאות): https://www.maariv.co.il/economy/consumerism/article-1190318
- Lafa calories: https://www.kipa.co.il/אוכל/1152795-0/
- Gasoline energy (32 MJ/L): https://engineeringtoolbox.com/fossil-fuels-energy-content-d_1298.html
- Walking energy: https://www.omnicalculator.com/sports/walking-calorie

Show this small footnote on the receipt, at no less than 26 px:
`הערכה · לאפה ≈ 1,000 קל׳ · הליכה ≈ 55 קל׳/ק״מ · מחיר: המכון לחקר הקמעונאות, 2025`

---

## 4. Script

Voice: flat, tired, a man at peace with his fate. Never play the joke. Pauses are part of the writing.

```text
[V1]  הידעתם שללכת לאילת ברגל יקר בערך פי שבעה עשר מלהעביר על הדלק?
[V2]  יוני לא ידע.
[V3]  בשקל של בנזין יש בערך אנרגיה של שווארמה בלאפה.
[V4]  זאת ששילמתם עליה חמישים ושמונה.
[V5]  ואמרתם תודה. (הפסקה) וביקשתם עוד עמבה.
[V6]  הלוך-חזור הרכב שורף ארבע מאות שווארמות. (הפסקה) יוני רק ארבעים.
[V7]  רק שהדלק שלו עולה חמישים ושמונה.
[V8]  (אחרי שההדפסה נגמרת) ועשרים יום בערבה.
[V9]  הסברתי ליוני שזו טעות כלכלית.
[V10] (הפסקה) ואז הורדתי אותו בצומת הערבה.
[V11] שש שעות. (הפסקה ארוכה) קראתי.
```

Do not rewrite the jokes. If a line truly fails in timing, keep its meaning, log the change and explain it in the QA report.

---

## 5. Direction

**Big idea: one continuous take.** Episode 1 was judged as separate scenes. Here each object physically becomes the next one, so there is no generic transition anywhere:

`coin → rolled lafa → tahini line → route on the map → receipt paper → desert road → chat`

Target length 30 to 35 s at 30 fps. The frame ranges below are a starting budget. Final timing follows the VO.

### Beat 1: Hook (0–105)
- Frame 0 already has content, with a message ping: Yoni's bubble **"135 שקל? עדיף לי ללכת ברגל"**.
- Giant type over the dimmed chat: **"ברגל לאילת"** then **"יקר פי 17"** in green. It must be readable in the first second.
- On V2 the type drops away and only Yoni's bubble remains for a beat.

### Beat 2: The shekel is a shawarma (105–345)
- A heavy, metallic ₪1 coin spins in from the bubble.
- **Signature match cut:** the coin's circle becomes the spiral cross-section of a rolled lafa, then the camera pulls back to show the whole lafa with a ₪58 tag.
- Show coin `=` lafa with a hard, physical landing.
- V5: hold on "ואמרתם תודה." On "וביקשתם עוד עמבה", a thick stream of amba pours over the lafa. Keep it graphic and abstract.

### Beat 3: The race (345–555)
- **Signature transition:** a drizzle of tahini falls from the lafa and its line becomes the route from Tel Aviv to Eilat on a minimal map of Israel.
- Label the route **הלוך-חזור**. A car marker and a small "יוני" dot race along it, each with a lafa counter.
- The car finishes the whole trip fast and its counter rolls to **400**. Yoni has barely moved and his counter climbs slowly.
- While the car is already done, a small bubble pops up: **"יוני: אחי כמה עוד"**. His counter keeps climbing to **40**. Do not make it jump.
- V7: the 40 pulses green, then the tag **₪58** slams onto it and turns it red. This is the reversal, so give it weight.

### Beat 4: The receipt (555–705)
- The route line curls into thermal paper and prints from the top, line by line, with a real paper feel:
  - `החלק של יוני` … `₪135`
  - `יוני ברגל` … `40 × ₪58`
  - `סה"כ` … `₪2,320`
- `₪2,320` lands last in red with a stamp-like hit. Then a small line prints on V8: `+ 20 ימים בערבה`.
- Hold the finished receipt long enough to read on a phone, at least 1.5 s.
- The real `app-result.png` may appear briefly as proof of the ₪135 share. Never let it show a number that conflicts with section 3.

### Beat 5: Tzomet HaArava (705–810)
- The receipt paper unrolls into a night desert road. Use real footage if you find a strong licensed clip, graded teal/orange. Otherwise use a flat graphic desert.
- Road sign: **צומת הערבה**.
- Top-down car, from episode 1 but cleaner. **Riders are avatar circles only, with no limbs.** Episode 1's QA flagged Yoni's legs as a defect.
- The car stops. Yoni's circle is out on the road. **Silently, Dana's circle slides into the front seat**, and her "💺 מקדימה" sticker from episode 1 finally lands in the right place. No VO, one small pop. This is the payoff for people who watched episode 1.
- The car leaves. Yoni's dot gets very small in a very large desert.

### Beat 6: Blue ticks (810–945)
Private chat with Yoni:

```text
יוני: אחי
יוני: זה היה בצחוק
יוני: יש פה עקרב 🦂
```

- Grey ticks turn blue.
- Reuse episode 1's giant rolling clock: **14:02 → 20:02**. This is exactly six hours, which fixes an inaccuracy in episode 1.
- V11: "שש שעות." Long pause. "קראתי." The pause must be silent and held. Do not fill it.

### Beat 7: CTA over the scene (945–1050)
No separate end card. The chat dims and the CTA sits on top of it:

- App icon
- **"כמה עולה הנסיעה שלכם?"**
- **"תבדקו לפני שיוני שואל."** in green
- `CheckFuel · חינם · מספר רכב, יעד, והיא מחלקת לבד`
- Tiny joke line at the bottom: `נא לא למלא טחינה במיכל.`

No VO here. Then a hard cut to frame 0 with the ping, so the loop feels continuous.

### Hard rules
- No logo, app name or "הורידו" before Beat 7, except the app screenshot inside the story.
- Never claim the app shows shawarma units. Never mention a specific store.
- No WhatsApp logo, name, sounds or exact colors. No real restaurant brands.
- No drawn human characters. Keep illustration graphic and abstract, as `CLAUDE.md.txt` requires.
- Humor limits: no jokes about war, reserve duty, burning people or body weight.
- Safe area: all important content inside x 60–920, y 200–1440, including after the push-in. Add a `showGuides` prop.
- No frame static for over 2 s, except the deliberate silence in Beat 6.
- Hebrew: `dir="rtl"`, `lang="he"`, animate by word, and isolate every number, time and ₪ amount. A reversed number is an automatic fail.

---

## 6. Get the assets yourself

Start with `ASSETS-baregel.md`: every asset, its source, its license and where it is used.

**Priority order:**
1. Reuse what exists (Rubik, icon, `app-result.png`, grain, episode 1 SFX, `scripts/make-sfx.mjs`).
2. Build it in code. Coin, lafa, tahini, receipt, map styling and all UI should be custom SVG/CSS in one visual language, with lighting, texture and depth so they do not look like clip art.
3. Generate SFX by extending `make-sfx.mjs`, which avoids license issues.
4. Download only when real media is clearly better:
   - Israel outline: Natural Earth (public domain), simplified.
   - Desert or night road footage: Mixkit, Pexels or Pixabay pages reachable without an account.
   - SFX: Mixkit or Freesound items marked CC0.

**Download rules:**
- Open the license page for each item before you use it and record the URL and date in `CREDITS-baregel.md`. No clear commercial license means do not use it.
- Put each download in its own new, empty folder under `work\baregel\downloads\`. Accept media files only and verify them with `ffprobe` or by viewing them. Never run anything you downloaded.
- Do not create accounts, accept paid terms, bypass a login or CAPTCHA, or scrape search-engine images.
- If an API key is already in the environment, check only whether it exists and never print it.

**SFX to add:** coin ring and landing, soft lafa thump, liquid tahini stream, counter ticks, price slam, thermal printer, stamp hit, desert wind, car door, car driving away, one distant cricket for the silence. Reuse ping, tick, pop, clock and whip from episode 1.

**No music in the render.** I add it inside TikTok.

### Voice

- If `ELEVENLABS_API_KEY` or `AZURE_SPEECH_KEY` exists, generate the VO with the flattest natural Hebrew voice, one line per file (`public/vo/baregel/v01.m4a` to `v11.m4a`).
- If no key exists, try a free Hebrew neural voice **only as a timing guide** and name it clearly as a guide. Do not present it as licensed for publishing.
- If real files are already in `public/vo/baregel/`, use them and retime everything to them.
- Word timestamps: use `@remotion/install-whisper-cpp`. Keep all caption timing in one array.
- The video must work fully with the sound off.

---

## 7. Quality loop

1. Write `PLAN-baregel.md` first: a frame table for every beat, each animation, each SFX, each caption word, plus your risk list.
2. Build a rough animatic with final timing **before** polishing visuals. Comedy timing is decided here.
3. Each iteration, render real evidence: stills from the start, peak and end of each beat, frame sequences around every transformation (coin to lafa, tahini to route, route to receipt, receipt to road), loop frames, and a contact sheet.
4. Phone test: view frames at 360 px wide.
5. Sound test: you cannot hear audio, so measure it (peak, LUFS, cue timing, `silencedetect` for the Beat 6 pause). Never write that the sound is good. Write that it was measured.
6. Independent review with two fresh subagents that have not seen your code:
   - A harsh studio creative director, given the script, rubric and frames.
   - A 20-year-old Israeli TikTok viewer, given frames only with no brief, who must retell the story and say where they would scroll away.
7. Take the **lower** score. Fix the weakest criterion and re-render.

Do at least 3 full iterations and at most 8. If 9/10 is not reached by then, stop and report the real score and the reason. Do not inflate it.

| # | Criterion | 9/10 means |
|---|---|---|
| 1 | Script and number fidelity | Every word and number matches sections 3 and 4 |
| 2 | Hebrew type and RTL | Perfect bidi, no orphan words, consistent hierarchy |
| 3 | Motion craft | Weight, anticipation, follow-through, real motion blur, no jitter |
| 4 | Signature transitions | Each object truly becomes the next, and it feels clever |
| 5 | Comedic timing | Pauses breathe and each punchline gets its moment, muted too |
| 6 | Phone readability | Every important word reads at 360 px |
| 7 | Safe zones and layout | Nothing important under TikTok's UI |
| 8 | Visual polish | Depth, light and texture, with no AI-template feel |
| 9 | Sound design | Cues on frame, balanced, no clipping, verified by measurement |
| 10 | Hook and loop | Frame 0 stops the scroll, and the last-to-first cut feels continuous |
| 11 | Series continuity | Feels like episode 2, and the Dana payoff lands |
| 12 | Engineering | Typecheck and lint clean, render without errors, data in one place, `Hanehag` untouched |

---

## 8. Deliverables

Put these in `C:\Users\samoh\Videos\checkfuel-video\tiktokvideo\`:

1. `baregel-final.mp4`: H.264, 1080×1920, 30 fps, CRF 16–18, AAC, `yuv420p`, fast-start. Verify with `ffprobe`. It may include VO only if the voice is licensed for publishing.
2. `baregel-guide-vo.mp4`: only if a guide voice was used.
3. `baregel-cover.png`: the hook frame.
4. `baregel-contact-sheet.png`: one frame per beat.
5. `QA-REPORT-baregel.md`: final scores (yours and the reviewers'), iterations, what is still imperfect, and the exact commands to drop in VO and re-render.
6. Post text at the top of the QA report:
   - Caption: `יוני, אם אתה רואה את זה, אנחנו באילת`
   - Pinned comment: `תייגו את מי שהייתם מורידים בצומת הערבה`

Keep `PLAN-baregel.md`, `ASSETS-baregel.md` and `CREDITS-baregel.md` in `remotion\`.

End with a short summary: real scores, file locations, what still needs me (most likely the final voice), and the one change that would improve the video most.
