# BUOY DEFENDER: Intro Trailer Shot List (Hybrid)

**Structure:** photoreal AI bookends around real gameplay footage.
**Target runtime:** ~56 s (10 shots) before crossfades
**Output:** 1920×1080, 30 fps, H.264 → `intro/intro.mp4`
**Source of truth:** `src/components/BuoyDefender.tsx`. Every location, character, and on-screen line comes from the code. Nothing is invented.

| Source | Shots | Tool |
|---|---|---|
| **AI (photoreal)** | 1, 2, 10 | Artlist (image → image-to-video). The cost estimate comes first. |
| **Gameplay capture** | 3–9 | Playwright plus a virtual clock, capturing frame by frame. Free. |
| **Assembly** | all | ffmpeg: crossfades, text overlays, a light unifying grade |

---

## Pipeline

### A. Gameplay capture (shots 3–9)
1. **Deterministic clock:** a Playwright `addInitScript` replaces `requestAnimationFrame` and `performance.now` with a virtual clock stepped exactly 1/30 s per frame. It also seeds `Math.random` so every take is reproducible. The game clamps `dt` to 0.033 s, which suits 30 fps.
2. **Resolution:** `deviceScaleFactor: 2`, so the canvas renders at 1760×1040 natively (the game already honors DPR up to 2). Each frame is captured with `canvas.toDataURL()`, from the canvas only, so the React HUD and buttons stay out.
3. **Staging:** the game state lives in a React ref, so reaching the boss or the Grotto on cue needs a hook. The plan is a **dev-only** line in `BuoyDefender.tsx`, `if (import.meta.env.DEV) window.__bd = gameRef;`, which Vite strips from production builds. The capture script uses it to set up each shot (level, wave, boss, portal, player state), then drives the buoy with scripted keypresses (hop, dive, F for missile).
4. **Framing:** the game is 880×520 (1.69:1). Cropping 12 px top and bottom gives 16:9, which is then Lanczos-scaled to 1920×1080. Some shots get a slow ffmpeg push-in (`zoompan`) for a camera feel.

### B. AI shots (1, 2, 10) via Artlist
1. Upload the extracted hero sprite (`BUOY.png`) as a **reference** so the photoreal buoy matches the game design.
2. Create a **style kit** holding the global grade (below) so all 3 shots match.
3. Generate 1 keyframe per shot and show it for approval (**STOP**). Then give the video cost estimate from `get_generation_cost` and ask before generating (**STOP**). Only then run image-to-video.

### C. Assembly
- `xfade` crossfades of 0.5 s between shots.
- **The AI → gameplay transition (2→3) uses the game's own warp flash:** a white flash in the game's `#EAFFF8`. It's the same device the game uses to switch realms.
- A light shared pass on gameplay clips (subtle film grain and vignette) so the cut from photoreal doesn't feel jarring. The game's colors are otherwise unchanged.
- All text is added with ffmpeg `drawtext` and quoted verbatim from game strings.
- **Needs ffmpeg installed.** It isn't on PATH yet. Proposed install: `winget install Gyan.FFmpeg`.

### Global AI style block (appended to every AI prompt)
> photorealistic, cinematic film still, shot on ARRI Alexa with anamorphic lenses, Kodak Vision3 film grain, shallow depth of field, natural sea spray and atmospheric haze, consistent color grade: clean cyan-teal water, warm golden sunlight highlights, lifted soft blacks, no text, no logos, no watermarks

### HERO description (AI shots)
> a bright safety-yellow floating LIDAR survey buoy: wide low yellow float hull, boxy yellow deck housing clad in tilted blue solar panels, two small white three-blade wind turbines on tall slim masts, a white sensor mast with a LIDAR unit on top

---

## Shot 1: North Sea (cold open) · AI
- **Duration:** 6 s · **Camera:** slow low aerial push-in over the swell · **Lens:** 24 mm anamorphic
- **Lighting:** sunrise, godrays through cumulus, bright horizon haze
- **Action:** rows of white offshore turbines with yellow maintenance bands turn slowly; a substation platform sits mid-distance; seabirds drift
- **Mood:** vast, calm, awe
- **Overlay:** `WORLD TOUR · OFFSHORE WIND PARKS`
- **Prompt:**
  > Wide aerial shot skimming low over a calm North Sea offshore wind park at sunrise, endless rows of towering white wind turbines with yellow maintenance bands on their towers, blades turning slowly, an offshore substation platform in the mid-distance, godrays breaking through puffy cumulus clouds, glittering sun path on the water, a few seabirds, [GLOBAL STYLE]

## Shot 2: Hero reveal · AI
- **Duration:** 6 s · **Camera:** waterline low angle, slow dolly-right · **Lens:** 50 mm f/1.8
- **Lighting:** warm sunrise sidelight, glints on the solar panels
- **Action:** HERO rides the swell with its mini turbines spinning; the LIDAR fires a faint vertical green scan into the sky. **Ends on a white flash**, which hands off to gameplay.
- **Mood:** heroic, confident
- **Prompt:**
  > Low waterline close-up of [HERO] riding a gentle ocean swell among offshore wind turbines, its small turbines spinning, a faint green vertical laser scanning beam rising from the LIDAR unit into the morning sky, water droplets on the solar panels, warm golden sidelight, sea spray, [GLOBAL STYLE]

## Shot 3: Lase the sky · GAMEPLAY
- **Duration:** 6 s · **Level:** 1 (NORTH SEA), wave 1 intro
- **Setup:** fresh game at level 1, so the banner `LEVEL 1 / — NORTH SEA —` plays in-engine. Spawn queue: scouts and a gunner.
- **Input:** strafe right while auto-firing skyward; one drone pops
- **Camera (post):** static, then a gentle 1.00→1.06 push-in

## Shot 4: Hop, stomp, missile · GAMEPLAY
- **Duration:** 5 s · **Level:** 1, wave 3
- **Setup:** a surface tug ("jetski" in code) approaches, with a bomber overhead
- **Input:** hop, double-jump, stomp the tug, then fire a ballistic missile (F) into the bomber
- **Camera (post):** static; the in-game screen shake carries the impact

## Shot 5: The dive · GAMEPLAY
- **Duration:** 5 s · **Level:** 1, wave 4
- **Setup:** a bomber drops mines onto the surface ahead
- **Input:** dive (↓) under the mines, then surface on the far side
- **Camera (post):** slight push toward the waterline

## Shot 6: The Grotto · GAMEPLAY
- **Duration:** 6 s
- **Setup:** force a whirlpool portal near the player
- **Input:** dive into the portal. The game's own spiral warp and flash play, `✦ THE GROTTO ✦` appears, and the buoy stomps a chest and collects golden pearls.
- **Overlay:** `sailors whisper of whirlpools that lead somewhere wonderful…`

## Shot 7: Land ho · GAMEPLAY
- **Duration:** 5 s · **Level:** 1, after wave 4 clears
- **Setup:** `bossPending`. The in-engine banner shows `⚠ THE SQUATTER ⚠ / LIDAR SWITCHING TO HORIZONTAL SCAN`, the coastline with port town and lighthouse slides in, and THE SQUATTER enters.
- **Camera (post):** slow push-in toward the right side (the boss)

## Shot 8: The duel · GAMEPLAY
- **Duration:** 6 s · **Level:** 1 boss fight
- **Setup:** boss HP pre-set low so the fight resolves on camera
- **Input:** horizontal LIDAR beam firing, dive under a skimmer volley, hop over mortars, and the boss goes down. The in-engine `LEVEL 1 CLEAR` and `CHECKPOINT · BALTIC SEA` appear.

## Shot 9: World tour montage · GAMEPLAY
- **Duration:** 6 s (three ~2 s hard cuts)
- **Cuts:** (a) `LEVEL 2 — BALTIC SEA —` banner in teal; (b) `⚠ GOLIATH-056 ⚠` entering; (c) `LEVEL 3 — EAST CHINA SEA —` in the violet sunset palette, then a glimpse of `⚠ DREADNOUGHT ⚠`
- **Purpose:** shows the other seas and rivals without spoiling the fights

## Shot 10: Title plate · AI
- **Duration:** 5 s · **Camera:** static wide, very slow pull-back · **Lens:** 40 mm anamorphic
- **Lighting:** golden hour, low sun behind the turbines, lens flare
- **Action:** HERO alone on a calm, glittering sea; fade to black
- **Title overlay:** `BUOY DEFENDER`, then `SET SAIL`
- **Prompt:**
  > Wide calm shot of [HERO] floating alone on a glittering golden sea at golden hour, offshore wind turbines silhouetted behind it, sun low on the horizon with an anamorphic lens flare, empty sky space in the upper third for a title, peaceful and resolute, [GLOBAL STYLE]

---

## Runtime

| # | Shot | Source | Dur |
|---|---|---|---|
| 1 | North Sea | AI | 6 |
| 2 | Hero reveal | AI | 6 |
| 3 | Lase the sky | Gameplay | 6 |
| 4 | Hop, stomp, missile | Gameplay | 5 |
| 5 | The dive | Gameplay | 5 |
| 6 | The Grotto | Gameplay | 6 |
| 7 | Land ho | Gameplay | 5 |
| 8 | The duel | Gameplay | 6 |
| 9 | World tour | Gameplay | 6 |
| 10 | Title | AI | 5 |
| | **Total (pre-crossfade)** | | **56 s** |

## Status (2026-09-30): DONE, `intro/intro.mp4` (51.1 s, 1920×1080, 30 fps, H.264, ~75 MB, silent)
- **Gameplay shots 3–9:** captured from the real game. Rebuild with `cd intro/tools && node capture.mjs` (`--preview` gives contact sheets).
- **AI shots (Artlist free tier, 0 credits spent):** shot 1 is a Nano Banana Pro still with an ffmpeg push-in. Shot 2 is a Nano Banana Pro keyframe from the game's hero sprite, animated with Kling 2.5 Turbo Pro (5 s, the one free video). Shot 10 is a warmed, pulled-back hold on shot 2's last frame with the title. The free tier is now used up: 0 images and 0 videos left.
- **Assembly:** `cd intro/tools && node assemble.mjs` (`ONLY=10` re-renders just that segment). 0.5 s crossfades, plus the game's white warp flash between shots 2 and 3.

## Notes
- **Audio:** none by default. The game's SFX are procedural WebAudio, so the capture has no sound. Optional: a licensed track from Artlist's music catalog (`search_music`) or a generated one. Tell me if you want one.
- No voiceover or dialogue, since the codebase has none.
- Credits are only spent on the 3 AI shots: 3 keyframes plus 3 video clips.
