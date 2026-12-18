# widget-project-map

Custom **widget** block. Purpose: interactive 'Mappa dei progetti e degli incontri territoriali': filters, collapsible project list and SVG map of Italy with project pins (replaces the terna.it map-v2 Vue app).

## Authoring (Document Authoring)

Model: `standalone`

Single block table. Content: optional single cell with an optional heading + paragraph (the widget's accessible title and description, rendered visually hidden) and an optional link to a projects JSON (terna.it map-v2 projects.json shape: projects[].name/title/abstract/description/url {it,en}, locations[].region/city {it,en}, regionSlug, citySlug, coordinates {x,y} in map artwork space). Empty block uses the bundled blocks/widget-project-map/data/projects.json. Labels from data/text-conf.json.

## Supported variations

No variations.

## Universal Editor fields

N/A (Document Authoring project)
