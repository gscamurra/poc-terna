# table-grouped-head

Custom **table** block. Purpose: dense data table with a grouped header row spanning columns plus a sub-header row.

## Authoring (Document Authoring)

Model: `standalone`

Single block table. Content: first 2 rows are header rows by default (group row + sub-header row; option head-1/head-3 changes the count). In header rows leave cells empty after a group label to span it across those columns; leading empty cells stay blank. Each subsequent row is a data row.

Styling: the default variant renders the last header row as rotated (vertical) column labels; `head-3` renders a bold, centred group row and sub-header. Wide tables scroll horizontally inside the block on narrow screens.

## Supported variations

| Variation | Option class |
| --- | --- |
| Single header row | `head-1` |
| Three header rows (caption + group + sub-header) | `head-3` |

## Universal Editor fields

N/A (Document Authoring project)
