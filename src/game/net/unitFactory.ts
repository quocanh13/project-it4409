import type * as Phaser from "phaser"
import type { UnitType } from "../types/units"
import type { Unit } from "../entities/units/Unit"
import { Warrior } from "../entities/units/soldiers/Warrior"
import { Archer } from "../entities/units/soldiers/Archer"
import { Monk } from "../entities/units/soldiers/Monk"
import { Lancer } from "../entities/units/soldiers/Lancer"
import { Pawn } from "../entities/units/soldiers/Pawn"
import { Bear } from "../entities/units/animals/Bear"
import { Lizard } from "../entities/units/animals/Lizard"
import { Snake } from "../entities/units/animals/Snake"
import { Spider } from "../entities/units/animals/Spider"
import { Turtle } from "../entities/units/animals/Turtle"
import { Panda } from "../entities/units/animals/Panda"
import { Gnoll } from "../entities/units/elves/Gnoll"
import { Gnome } from "../entities/units/elves/Gnome"
import { Minotaur } from "../entities/units/elves/Minotaur"
import { Skull } from "../entities/units/elves/Skull"
import { Thief } from "../entities/units/elves/Thief"
import { SpearGoblin } from "../entities/units/elves/SpearGoblin"
import { PigSpearGoblin } from "../entities/units/elves/PigSpearGoblin"
import { TorchGoblin } from "../entities/units/elves/TorchGoblin"
import { ProjectileHexShaman } from "../entities/units/elves/ProjectileHexShaman"
import { SpellHexShaman } from "../entities/units/elves/SpellHexShaman"
import { HarpoonShark } from "../entities/units/fishes/HarpoonShark"
import { BombFish } from "../entities/units/fishes/BombFish"
import { PaddleShark } from "../entities/units/fishes/PaddleShark"
import { Troll } from "../entities/units/enemies/Troll"
import { Bat } from "../entities/units/enemies/Bat"
import { Bee } from "../entities/units/enemies/Bee"
import { Imp } from "../entities/units/enemies/Imp"

type UnitConstructor = new (
    scene: Phaser.Scene,
    x: number,
    y: number,
    altitudeLevel: number,
    factionId: number
) => Unit

/** Every unit can be rebuilt from its type alone. Colours are optional. */
export const UNIT_FACTORY: Record<UnitType, UnitConstructor> = {
    WARRIOR: Warrior,
    ARCHER: Archer,
    MONK: Monk,
    LANCER: Lancer,
    PAWN: Pawn,
    BEAR: Bear,
    LIZARD: Lizard,
    SNAKE: Snake,
    SPIDER: Spider,
    TURTLE: Turtle,
    PANDA: Panda,
    GNOLL: Gnoll,
    GNOME: Gnome,
    MINOTAUR: Minotaur,
    SKULL: Skull,
    THIEF: Thief,
    SPEAR_GOBLIN: SpearGoblin,
    PIG_SPEAR_GOBLIN: PigSpearGoblin,
    TORCH_GOBLIN: TorchGoblin,
    PROJECTILE_HEX_SHAMAN: ProjectileHexShaman,
    SPELL_HEX_SHAMAN: SpellHexShaman,
    HARPOON_SHARK: HarpoonShark,
    BOMB_FISH: BombFish,
    PADDLE_SHARK: PaddleShark,
    TROLL: Troll,
    BAT: Bat,
    BEE: Bee,
    IMP: Imp
}
