import { Entity } from "./Entity";

export abstract class CombatEntity extends Entity{
    public factionId: number
    public formationTier: number
}