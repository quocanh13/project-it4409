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
import { FishHut } from "../entities/buildings/FishHut"
import { GroundPirateTower } from "../entities/buildings/GroundPirateTower"
import { WoodenFence } from "../entities/buildings/WoodenFence"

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
    let building: Building
    switch (type) {
        case "ARCHERY": building = new Archery(scene, x, y, altitudeLevel, factionId, color); break
        case "BARRACKS": building = new Barracks(scene, x, y, altitudeLevel, factionId, color); break
        case "CASTLE": building = new Castle(scene, x, y, altitudeLevel, factionId, color); break
        case "HOUSE1": building = new House1(scene, x, y, altitudeLevel, factionId, color); break
        case "MONASTERY": building = new Monastery(scene, x, y, altitudeLevel, factionId, color); break
        case "TOWER": building = new Tower(scene, x, y, altitudeLevel, factionId, color); break
        case "GOBLIN_HUT": building = new GoblinHut(scene, x, y, altitudeLevel, factionId); break
        case "CAVE": building = new Cave(scene, x, y, altitudeLevel, factionId); break
        case "FISH_HUT": building = new FishHut(scene, x, y, altitudeLevel, factionId); break
        case "PIRATE_TOWER": building = new GroundPirateTower(scene, x, y, altitudeLevel, factionId); break
        case "WOODEN_FENCE": building = new WoodenFence(scene, x, y, altitudeLevel, factionId); break
    }
    building.networkType = type
    return building
}
