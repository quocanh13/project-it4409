import * as Phaser from "phaser"
import { PlaceableBuildingType } from "../configs/buildable"
import { BuildingColor } from "../types/buildings"
import { Building } from "../entities/buildings/Building"
import { Archery } from "../entities/buildings/Archery"
import { Barracks } from "../entities/buildings/Barracks"
import { Castle } from "../entities/buildings/Castle"
import { House1 } from "../entities/buildings/House1"
import { Monastery } from "../entities/buildings/Monastery"
import { Tower } from "../entities/buildings/Tower"
import { GoblinHut } from "../entities/buildings/GoblinHut"
import { Cave } from "../entities/buildings/Cave"

/** The colour of a faction's buildings, by faction id (player 1 is blue). */
const FACTION_COLORS: BuildingColor[] = ["BLUE", "RED", "YELLOW", "PURPLE", "BLACK"]

export function getFactionBuildingColor(factionId: number): BuildingColor {
    return FACTION_COLORS[factionId - 1] ?? "BLUE"
}

/** Creates the building chosen in the build menu. The caller has already checked its place and cost. */
export function createPlaceableBuilding(
    scene: Phaser.Scene,
    type: PlaceableBuildingType,
    x: number,
    y: number,
    altitudeLevel: number,
    factionId: number,
    color: BuildingColor
): Building {
    switch (type) {
        case "ARCHERY": return new Archery(scene, x, y, altitudeLevel, factionId, color)
        case "BARRACKS": return new Barracks(scene, x, y, altitudeLevel, factionId, color)
        case "CASTLE": return new Castle(scene, x, y, altitudeLevel, factionId, color)
        case "HOUSE1": return new House1(scene, x, y, altitudeLevel, factionId, color)
        case "MONASTERY": return new Monastery(scene, x, y, altitudeLevel, factionId, color)
        case "TOWER": return new Tower(scene, x, y, altitudeLevel, factionId, color)
        case "GOBLIN_HUT": return new GoblinHut(scene, x, y, altitudeLevel, factionId)
        case "CAVE": return new Cave(scene, x, y, altitudeLevel, factionId)
    }
}
