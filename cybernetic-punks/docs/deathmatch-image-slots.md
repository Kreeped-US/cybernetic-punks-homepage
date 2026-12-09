# Deathmatch page image slots

How to add images to /marathon/modes/deathmatch (Brief 543). Every slot starts empty and renders nothing
until it is filled in completely.

## The slots

The slots are defined in lib/marathon/deathmatchImages.js, in the SLOTS array.

| Slot id | Where it shows | Size in pixels |
|---|---|---|
| hero | Hero, beside the H1 and quick answer (below them on narrow screens) | 1600 x 900 |
| weapon-tilt-shift | Tilt Shift power weapon card | 800 x 800 |
| weapon-misery-disciple | Misery Disciple power weapon card | 800 x 800 |
| weapon-maverick | Maverick power weapon card | 800 x 800 |
| weapon-magnum-mc | Magnum MC power weapon card | 800 x 800 |
| shot-1, shot-2, shot-3 | "From the match" band, between the Q&A and the plans | 1600 x 900 each |

## How to fill a slot

1. Make the image in WebP or AVIF, at exactly the size in the table, and under 200 KB.
2. Put the file in public/images/marathon/deathmatch/ (create the folder the first time). A file named
   tdm-hero.webp is then served at /images/marathon/deathmatch/tdm-hero.webp.
3. In lib/marathon/deathmatchImages.js, find the slot by its id and fill in:
   - src: the served path, for example '/images/marathon/deathmatch/tdm-hero.webp'
   - alt: what the image shows, in plain words (required)
   - caption: one short line shown under the image (optional)
   - credit: who made the image (required). For your own screenshots: 'Taken by Justin, 2026-12-10'
     (use the day you took it).
   - width and height: leave the numbers in the table unless the file has a different size; they must
     match the file.
4. Run the tests, then stage the image and the lib change together.

A slot with an empty src, alt or credit, or without numeric width and height, renders nothing: no box,
no placeholder, no empty heading. The "From the match" heading appears only when at least one shot slot
is filled in.

## Rules

- Use your own screenshots only. Do not use Bungie promo art, key art, or the "Symbiosis - Deathmatch
  BETA" article banner.
- An image adds no facts. If a screenshot shows something the page does not already state (a map name,
  a kit, a score), the page text does not change until that fact has its own row in the how-we-know
  table.
- Weapon card images show the Team Deathmatch variant as seen in game; the card still carries no stats.
- This page follows the site convention for images, public/images/<area>/ (for example
  public/images/maps/ and public/images/marathon/). Its files go in public/images/marathon/deathmatch/.
