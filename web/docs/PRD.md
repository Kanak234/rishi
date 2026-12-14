# PRD — RISHI: The Tamas War (Jyoti Edition)

**Owner:** Kanak Prabhakar · **Version:** 1.0 · **Date:** 13 Dec 2026 · **Status:** v1 built, store release pending

## 1. Problem
Indian students and indie devs can't afford 3D artists, yet 3D action games need dozens of hand-modelled levels. Existing photo-to-3D demos (depth-based point clouds) are tech demos, not playable games.

## 2. Goal
A complete, store-ready 2.5D action game where each level is built from ONE painting + its AI depth map, proving the "ek photo, ek duniya" pipeline end-to-end. Also the university multimedia assignment (due 14 Dec 2026).

**Non-goals:** free-roaming camera, multiplayer, mobile/touch controls, voice acting.

## 3. Users
- PC players who like Raji-style mythology action (keyboard/gamepad)
- Teachers/judges evaluating the depth-to-3D technique
- Anyone who wants to see their own photo turned into a level (Apni Photo mode)

## 4. Features & exact behaviour
| Feature | Behaviour |
|---|---|
| Story | 8 missions, unlocked in order; cutscenes before missions; ending after mission 8 |
| Objectives | wave / deepak (hold E 1.5 s each) / survive (timer) / defend aarti (aarti has HP; 0 = fail) / boss |
| Combat | 3-hit combo, charged heavy (≤1.2 s), dodge 0.45 s with 0.42 s i-frames, Jyoti Astra costs 50 energy |
| Enemies | wind-up flash before every attack; max 2–4 enemies attack at once (difficulty) |
| Bosses | 3 phases at 66% / 33% HP, new patterns per phase |
| Economy | orbs from kills + mission bonus; 4 upgrades × 5 levels; losing keeps half the orbs |
| Modes | Story, Mission select, Tirtha Yatra (endless + high score), Apni Photo (AI depth) |
| Settings | quality (300k/360k/700k pts), difficulty, shake, FPS, 3 volume sliders |

## 5. Edge cases
No WebGL → message screen · phone → "laptop/desktop only" notice · tab hidden → auto-pause · localStorage blocked → play without saving · photo AI unavailable/offline → fallback depth · missing art file → procedural painter fallback · huge photos → resized to grid size.

## 6. Acceptance criteria
- [x] `vite build` with zero errors
- [x] all 8 missions completable through the real director (automated run: all reach "Vijay")
- [x] no console errors during scene load & combat (headless Chrome)
- [x] Electron app loads the game via app:// (tested on Linux, Xvfb)
- [ ] 45+ FPS at Medium on Kanak's laptop GPU (to verify on real hardware)
- [ ] Snap + MS Store packages build and pass store review

## v2.0 — Final Edition (14 Dec 2026)
Goal from Kanak: a longer, Raji-like game with real 3D characters made from images.

| Area | v1.1 | v2.0 |
|---|---|---|
| Story | 8 missions, 1 act | 24 missions, 4 Adhyay (Navami ki Raat → Jharkhand ki Jyoti → Bharat Yatra → Antim Jyoti) |
| Locations | 8 painted scenes | 24 painted scenes (16 new Canva paintings: Hundru, Betla, Netarhat, Parasnath, Maluti, Deoghar, Konark, Chilika, Sundarban, Rann, Jaisalmer, Madurai, Himalaya, Ladakh, Tamas-garbh, Suryoday) |
| Enemies | 3 types | 6 types (+ Jal-bhoot, Agni-pishach, Him-rakshas) |
| Bosses | 3 | 9 (+ Vanrakshas, Grahanasur, Jalakshas, Marukaal, Himdaitya, Mahatamas) |
| Characters | capsule puppets | Hero + asura bodies are 3D models generated from images (TRELLIS) and auto-rigged onto the puppet skeleton |
| Length (estimate, Normal, first play) | ~1 hour | ~3 hours story + endless Tirtha Yatra |

Story twist: Tamasur's crown breaks into 6 Tamas-ansh; each becomes a new boss; Rishi collects them, enters Tamas-garbh, defeats Mahatamas (Tamasur's true form), and defends the sunrise aarti at Damodar where the story began.

Not done (honest): 4–5 hours of story, hand-made rig/animation, per-boss unique models (bosses share one asura model with a colour tint), real AI depth for scenes (heuristic depth maps).
