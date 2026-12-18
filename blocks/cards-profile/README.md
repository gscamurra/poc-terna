# cards-profile

Custom **cards** block. Purpose: grid of people profile cards (portrait, uppercase bold name, role, link to CV page).

## Authoring (Document Authoring)

Model: `standalone`

Single block table. Content: one row per person: cell 1 portrait image; cell 2 name (first paragraph), role paragraph, link to the CV/detail page.

## Supported variations

- default (vertical): image on top, 4 cards per row from 768px (source `.image-links-vr.col-25`).
- `horizontal`: image beside the text, 2 cards per row (source `.image-links-hr.col-50`), 47px gap below the deck.
  Applied automatically to blocks with one or two cards; add `vertical` to opt out.

## Universal Editor fields

N/A (Document Authoring project)
