"""The one scale every world asset is drawn to, anchored on the player.

The player stands 40 px tall on screen (hooded_stranger frame rows 11-51) and is 1.8 m, so 22 px a metre. Things up to 3 m are drawn
true to that; above 3 m the rate halves (11 px a metre) so trees and houses stay inside a few cells and the screen keeps its scale
(a top-down RPG convention: tall things are squashed, small things are true). chart_px(m) is the drawn height of something m metres tall.
Flat things (a stick, pebbles, grass) are given in px directly (FLAT)."""
PLAYER_PX, PLAYER_M = 40, 1.8
PX_M = PLAYER_PX / PLAYER_M          # 22.2 px a metre
def chart_px(m):
    return round(m * PX_M if m <= 3 else 3 * PX_M + (m - 3) * PX_M / 2)

# heights in metres of the plains' objects (the drawn height of the object above its foot, not counting its shadow)
METRES = {
    'OAK_TREE_1': 8, 'PINE_TREE': 9, 'DEAD_TREE': 5.6, 'TREE_STUMP': 0.75,
    'BOULDER_1': 1.0, 'BOULDER_2': 0.9, 'COAL_DEPOSIT': 1.0, 'COPPER_ORE_DEPOSIT': 1.0, 'TIN_ORE_DEPOSIT': 1.0,
    'HEALING_HERB': 0.7, 'INVIGORATING_HERB': 0.7, 'ILLUMINATING_HERB': 0.7, 'COTTON_PLANT': 0.9,   # pickups: a full bush, so they read
    'TULIPS_RED': 0.6, 'TULIPS_WHITE': 0.6, 'TULIPS_ORANGE': 0.6,
    'STRANGE_OBELISK': 3.5, 'CAVE_ENTRANCE': 3.8, 'RUINED_CARRIAGE': 2.4, 'DEER': 1.6,
    'BARREL': 1.0, 'CRATE': 0.8, 'SACKS': 0.7, 'PECULIAR_SCARECROW': 1.9, 'TOMBSTONE': 1.0, 'STANDING_TORCH': 1.6,
    'AFTERMATH_REMAINS': 1.0, 'FALLEN_SOLDIER': 1.0,   # (the helmet: drawn larger than true, 0.6 m read as a speck)
}
# drawn to their footprint (a building fills its cells; its door and walls are where its hitboxes say)
FOOTPRINT = {'RUINED_CARRIAGE', 'CAVE_ENTRANCE', 'ABANDONED_HOUSE_1', 'ABANDONED_HOUSE_1_LEFT', 'ABANDONED_STONE_HOUSE', 'ABANDONED_STONE_HOUSE_LEFT',
             'ABANDONED_SMITHY', 'ABANDONED_SMITHY_LEFT', 'CRAFTING_HOUSE', 'CRAFTING_HOUSE_LEFT', 'STABLE'}
# flat ground things: their drawn height in px
FLAT = {'SMALL_ROCKS_1': 9, 'SMALL_ROCKS_2': 10, 'SMALL_ROCKS_3': 8, 'FLINT_ROCK': 9, 'STICK': 8,
        'GRASS_COVERAGE_1': 10, 'GRASS_COVERAGE_2': 11, 'GRASS_COVERAGE_3': 9, 'BONE_PILE': 10}
def target_px(oid):
    if oid in FOOTPRINT: return None
    if oid.startswith('FALLEN_SOLDIER'): oid = 'FALLEN_SOLDIER'
    return FLAT[oid] if oid in FLAT else chart_px(METRES[oid])
