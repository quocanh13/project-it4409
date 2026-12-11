import type * as Phaser from "phaser"
import type { GameScene } from "../scenes/GameScene"
import type { MultiplayerSession } from "./session"
import type { NetworkEntityState, ServerMessage } from "./protocol"
import { Entity, reserveNetworkId } from "../entities/Entity"
import { Unit } from "../entities/units/Unit"
import { Building } from "../entities/buildings/Building"
import type { CombatEntity } from "../entities/CombatEntity"
import { UNIT_FACTORY } from "./unitFactory"
import { createPlaceableBuilding, getFactionBuildingColor } from "../placement/BuildingFactory"
import { NetworkHud } from "./NetworkHud"

/** How often a player sends the state of their own units and buildings. */
const SNAPSHOT_INTERVAL_MS = 100
/** A remote entity that the owner stopped mentioning for this long is gone. */
const REMOTE_REMOVE_AFTER_MS = 700

const round = (value: number) => Math.round(value * 10) / 10

/**
 * Synchronises one faction per client.
 *
 * Every client simulates its *own* faction normally and sends a small snapshot
 * of it 10 times a second. The server relays those snapshots to the other
 * clients, which use them to drive the remote factions as puppets (position,
 * animation, HP). Hits on a puppet are relayed to its owner, which applies the
 * damage to its real entity. There is no fixed tick / rollback; this is the
 * "test the sync quickly" version of the server-authoritative design.
 */
export class NetworkSync {
    /** Set while a remote entity is being rebuilt, so constructors skip local side effects. */
    creatingRemote = false

    private lastSnapshotAt = 0
    private readonly seenAt = new Map<string, number>()
    private readonly snapshotsAt = new Map<number, number>()
    private readonly hud: NetworkHud
    private readonly unsubscribe: () => void
    private stopped = false

    constructor(
        private readonly scene: GameScene,
        private readonly session: MultiplayerSession
    ) {
        this.scene.network = this
        this.hud = new NetworkHud(session)
        this.unsubscribe = session.onMessage(message => this.onMessage(message))
        this.markRemoteFactions()
        this.scene.events.once("shutdown", () => this.destroy())
        // Let the other clients know about the initial units right away.
        this.sendSnapshot()
    }

    get factionId(): number {
        return this.session.info?.factionId ?? 1
    }

    update(time: number) {
        if (this.stopped) return
        if (time - this.lastSnapshotAt < SNAPSHOT_INTERVAL_MS) return
        this.sendSnapshot()
    }

    /** Damage from this client's unit to another player's unit/building. */
    relayHit(target: CombatEntity, attacker: Unit) {
        if (this.stopped) return
        if (target.factionId === this.factionId) return
        // Only player factions are relayed. Neutral animals (faction 0) hit
        // whichever copy of a unit is near them and must stay local.
        if (attacker.factionId < 1 || attacker.factionId > this.session.info.maxPlayers) return
        const damage = attacker.getDamage()
        if (!Number.isFinite(damage) || damage <= 0) return
        this.session.send({
            type: "hit",
            targetFaction: target.factionId,
            targetId: target.networkId,
            damage
        })
    }

    private onMessage(message: ServerMessage) {
        if (this.stopped) return
        switch (message.type) {
            case "snapshot":
                if (message.from !== this.factionId) this.applySnapshot(message.from, message.entities)
                return
            case "hit":
                if (message.targetFaction === this.factionId) this.applyHit(message.targetId, message.damage)
                return
            case "requestSnapshot":
                this.sendSnapshot()
                return
            default:
                return
        }
    }

    private markRemoteFactions() {
        for (const faction of this.scene.gamePhysics.factions) {
            if (!faction || faction.factionId === this.factionId) continue
            for (const object of faction.units.getChildren()) {
                const unit = object as Unit
                unit.networkControlled = true
                ;(unit.body as Phaser.Physics.Arcade.Body | null)?.setVelocity(0, 0)
            }
            for (const object of faction.buildings.getChildren())
                (object as Building).networkControlled = true
        }
    }

    private sendSnapshot() {
        const now = this.scene.time.now
        this.lastSnapshotAt = now

        const faction = this.scene.gamePhysics.factions[this.factionId]
        const entities: NetworkEntityState[] = []
        if (faction) {
            for (const object of faction.units.getChildren()) {
                const unit = object as Unit
                if (unit.active) entities.push(this.unitState(unit))
            }
            for (const object of faction.buildings.getChildren()) {
                const building = object as Building
                if (building.active) entities.push(this.buildingState(building))
            }
        }
        this.session.send({ type: "snapshot", entities })
    }

    private baseState(entity: Entity): NetworkEntityState {
        const anim = entity.anims.currentAnim
        const frame = entity.anims.currentFrame
        const progress = anim && frame
            ? (frame.index / Math.max(1, anim.frames.length))
            : undefined
        return {
            id: entity.networkId,
            kind: "unit",
            x: round(entity.x),
            y: round(entity.y),
            hp: round(entity.getHp()),
            maxHp: entity.getMaxHp(),
            texture: entity.texture.key,
            frame: entity.frame?.name,
            anim: anim?.key,
            animProgress: progress,
            flip: entity.flipX,
            depth: entity.depth,
            altitude: entity.altitudeLevel
        }
    }

    private unitState(unit: Unit): NetworkEntityState {
        return { ...this.baseState(unit), kind: "unit", unitType: unit.getUnitType() }
    }

    private buildingState(building: Building): NetworkEntityState {
        return {
            ...this.baseState(building),
            kind: "building",
            buildingType: building.networkType
        }
    }

    private applySnapshot(from: number, entities: NetworkEntityState[]) {
        const faction = this.scene.gamePhysics.factions[from]
        if (!faction) return
        const now = this.scene.time.now
        this.snapshotsAt.set(from, now)

        const byId = new Map<number, Entity>()
        for (const object of faction.entities.getChildren())
            byId.set((object as Entity).networkId, object as Entity)

        for (const state of entities) {
            if (!state || !Number.isFinite(state.id)) continue
            let entity = byId.get(state.id)
            if (!entity || !entity.active) {
                entity = this.createRemote(from, state)
                if (entity) byId.set(entity.networkId, entity)
            }
            if (!entity || !entity.active) continue
            this.applyRemoteState(entity, state)
            this.seenAt.set(`${from}:${state.id}`, now)
        }

        this.removeMissing(from, byId, now)
    }

    private createRemote(from: number, state: NetworkEntityState): Entity | undefined {
        let entity: Entity | undefined
        this.creatingRemote = true
        try {
            if (state.kind === "unit" && state.unitType) {
                const Constructor = UNIT_FACTORY[state.unitType]
                if (Constructor)
                    entity = new Constructor(this.scene, state.x, state.y, state.altitude ?? 0, from)
            } else if (state.kind === "building" && state.buildingType) {
                entity = createPlaceableBuilding(
                    this.scene,
                    state.buildingType,
                    state.x,
                    state.y,
                    state.altitude ?? 0,
                    from,
                    getFactionBuildingColor(from)
                )
            }
        } finally {
            this.creatingRemote = false
        }
        if (!entity) return undefined

        reserveNetworkId(state.id)
        entity.networkId = state.id
        entity.networkControlled = true
        return entity
    }

    private applyRemoteState(entity: Entity, state: NetworkEntityState) {
        entity.networkControlled = true
        entity.networkTarget = { x: state.x, y: state.y }
        entity.setPosition(state.x, state.y)
        ;(entity.body as Phaser.Physics.Arcade.Body | null)?.reset(state.x, state.y)
        entity.applyNetworkHp(state.hp)
        if (state.flip !== undefined) entity.setFlipX(state.flip)
        if (state.depth !== undefined) entity.setDepth(state.depth)

        if (entity instanceof Unit) {
            ;(entity.body as Phaser.Physics.Arcade.Body | null)?.setVelocity(0, 0)
            if (state.anim) {
                if (entity.anims.currentAnim?.key !== state.anim || !entity.anims.isPlaying)
                    entity.play(state.anim, true)
                if (state.animProgress !== undefined)
                    entity.anims.setProgress(Math.min(Math.max(state.animProgress, 0), 1))
            } else if (state.texture && entity.texture.key !== state.texture) {
                entity.setTexture(state.texture, state.frame)
            }
        } else if (entity instanceof Building) {
            if (state.anim) {
                if (entity.anims.currentAnim?.key !== state.anim || !entity.anims.isPlaying)
                    entity.play(state.anim, true)
                if (state.animProgress !== undefined)
                    entity.anims.setProgress(Math.min(Math.max(state.animProgress, 0), 1))
            } else if (state.texture && entity.texture.key !== state.texture) {
                entity.setTexture(state.texture, state.frame)
            }
        }
    }

    /** Destroys puppets the owner no longer reports. Only factions that are online are swept. */
    private removeMissing(from: number, byId: Map<number, Entity>, now: number) {
        const snapshotAt = this.snapshotsAt.get(from)
        if (snapshotAt === undefined || now - snapshotAt > 3000) return
        for (const [id, entity] of byId) {
            if (!entity.active) continue
            const seen = this.seenAt.get(`${from}:${id}`) ?? snapshotAt
            if (now - seen <= REMOTE_REMOVE_AFTER_MS) continue
            this.seenAt.delete(`${from}:${id}`)
            entity.destroy()
        }
    }

    private applyHit(targetId: number, damage: number) {
        const faction = this.scene.gamePhysics.factions[this.factionId]
        if (!faction) return
        for (const object of faction.entities.getChildren()) {
            const entity = object as Entity
            if (entity.networkId !== targetId || !entity.active) continue
            entity.applyNetworkDamage(damage)
            return
        }
    }

    destroy() {
        if (this.stopped) return
        this.stopped = true
        this.unsubscribe()
        this.hud.destroy()
        if (this.scene.network === this) this.scene.network = undefined
    }
}
