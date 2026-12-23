# War Of Time — World Maps

This folder contains the authored world layout for **The Great Frontier**.

## World direction

A single continuous overworld with three major regions:

1. **Eldergreen** — forest frontier, the starting region, the sanctuary and the first contested forts.
2. **Frostmarch** — frozen highlands, a fortified pass, frozen lakes and an ancient observatory.
3. **Cinderfall** — volcanic badlands, scorched roads, a fortress and the deepest hostile territory.

The world is designed around readable travel routes, strategic chokepoints, discoverable ruins and contested strongholds—not empty procedural terrain.

## Tile rules

- RPG Maker XP uses a 32×32 pixel tile grid.
- The combined source atlas lives in `../tilesets/Fusion Tileset.png`.
- Atlas source rectangles must be mapped after inspecting the actual combined image. Do not guess tile IDs: the fusion sheet may contain multiple tileset families and special autotile sections.
- Visual layers: ground, paths/decals, objects, overhead objects, collision, and interactive markers.
- Keep collision and gameplay markers separate from decorative tile layers.

## First playable map

See `world.json`. It defines the macro layout, sanctuary, routes, landmarks, bases, dungeon regions and progression gates. The current canvas prototype can use this as its source of truth while the tile atlas renderer/editor is added.
