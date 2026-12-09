# Deathmatch page image slots

How to add images to /marathon/modes/deathmatch (Brief 543; kinds added in Brief 545). A slot renders
nothing until it is filled in completely and correctly.

## The slots

The slots are defined in lib/marathon/deathmatchImages.js, in the SLOTS array. Every slot has a kind:

- gameplay: our own in-game captures. These still need the operator's own screenshots.
- promo: Bungie promotional images. Allowed only as kind promo (see the rules below).

| Slot id | Kind | Where it shows | Size in pixels | Shown at most | State |
|---|---|---|---|---|---|
| hero | promo | Hero, beside the H1 and quick answer (below them on narrow screens) | 690 x 388 | 690 wide | filled (dm-hero.webp) |
| banner | promo | Full content width, between the comparison table and the power weapon cards | 1200 x 675 | 1000 wide | filled (dm-banner.webp) |
| art-1 | promo | "Marathon art" band, between the Q&A and the plans | 700 x 394 | 700 wide | filled (dm-art-1.webp) |
| art-2 | promo | "Marathon art" band, between the Q&A and the plans | 1000 x 563 | 1000 wide | filled (dm-art-2.webp) |
| weapon-tilt-shift | gameplay | Tilt Shift power weapon card | 800 x 800 | 800 wide | empty |
| weapon-misery-disciple | gameplay | Misery Disciple power weapon card | 800 x 800 | 800 wide | empty |
| weapon-maverick | gameplay | Maverick power weapon card | 800 x 800 | 800 wide | empty |
| weapon-magnum-mc | gameplay | Magnum MC power weapon card | 800 x 800 | 800 wide | empty |
| shot-1, shot-2, shot-3 | gameplay | "From the match" band, between the Q&A and the plans | 1600 x 900 each | 1600 wide | empty |

## How to fill a gameplay slot

1. Make the image in WebP or AVIF, at exactly the size in the table, and under 200 KB.
2. Put the file in public/images/marathon/deathmatch/ (the folder exists since Brief 545). A file named
   tdm-shot-1.webp is then served at /images/marathon/deathmatch/tdm-shot-1.webp.
3. In lib/marathon/deathmatchImages.js, find the slot by its id and fill in:
   - src: the served path, for example '/images/marathon/deathmatch/tdm-shot-1.webp'
   - alt: what the image shows, in plain words (required)
   - caption: one short line shown under the image (optional for gameplay)
   - credit: who made the image (required). For your own screenshots: 'Taken by Justin, 2026-12-10'
     (use the day you took it).
   - width and height: leave the numbers in the table unless the file has a different size; they must
     match the file. maxDisplay is the widest it may be shown and must not be more than width.
   - kind stays 'gameplay'.
4. Run the tests, then stage the image and the lib change together.

A slot with an empty src, alt or credit, without numeric width and height, or without a valid kind
renders nothing: no box, no placeholder, no empty heading. The "From the match" heading appears only when
at least one gameplay shot slot is filled in; the "Marathon art" heading only when at least one art slot is.

## Rules

- Promotional art is allowed only as kind promo: the caption starts with "Promotional art" (a promo slot
  whose caption does not start with it renders nothing), the credit names Bungie ("Bungie (promotional
  image)"), it is never placed in the gameplay band ("From the match"), and it is never captioned as the
  mode or a shell. The operator's statement that the promotional images are free to use is recorded in
  docs/HANDOFF.md (Brief 545).
- Alt text describes only what is visible, and names no mode and no shell.
- Gameplay slots still need the operator's own captures.
- An image adds no facts. If a screenshot shows something the page does not already state (a map name,
  a kit, a score), the page text does not change until that fact has its own row in the how-we-know
  table.
- Weapon card images show the Team Deathmatch variant as seen in game; the card still carries no stats.
- Presentation: an image is never shown wider than its pixel width, and gets no opacity, filter, blend
  mode, overlay, blur or mask; text never sits on an image (captions go below it).
- This page follows the site convention for images, public/images/<area>/ (for example
  public/images/maps/ and public/images/marathon/). Its files go in public/images/marathon/deathmatch/.
