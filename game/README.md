# Game Phaser – Real-time Strategy

Game chiến thuật thời gian thực 2D xây dựng trên **Phaser 4**, **Vite** và **TypeScript**. Dự án đang ở giai đoạn phát triển: có nhiều loại unit, building, resource, projectile, hiệu ứng chiến đấu và hệ thống leo tháp.

## Công nghệ

| Thành phần | Phiên bản |
|---|---|
| Phaser | 4.0.0 |
| Vite | 6.3.1 |
| TypeScript | 5.7.2 |

## Cài đặt và chạy

```bash
npm install
npm run dev-nolog     # http://localhost:8080
npm run build-nolog   # build production vào thư mục dist/
```

Các lệnh khác:

| Lệnh | Mô tả |
|---|---|
| `npm run dev` | Dev server (có gửi thống kê ẩn danh của template Phaser) |
| `npm run build` | Build production (có gửi thống kê ẩn danh) |
| `npx tsc --noEmit` | Kiểm tra kiểu TypeScript |

## Chơi nhiều người

Server nằm ở thư mục `../server` (cùng cấp với `game/`). Trong `game/`:

```bash
npm run build-nolog   # build game vào game/dist
npm run server        # build và chạy server ở http://127.0.0.1:9400
```

Mở `http://127.0.0.1:9400/?map=<tên map>&online=<tên phòng>` hoặc vào `/` để mở menu chính: tạo phòng (tên ngẫu nhiên), nhập mã phòng để vào, hoặc chơi offline. Bảng góc trên trái có nút về menu; các nút đổi map trong đó chỉ hiện khi thêm `?debug`. Gửi link cho người chơi khác (nút "Sao chép link mời" trong phòng chờ). Người vào phòng đầu tiên là chủ phòng: chủ phòng chọn bản đồ (trang của mọi người tự mở bản đồ mới, trạng thái sẵn sàng bị xóa) và bấm "Bắt đầu trận" khi mọi người khác đã bấm "Sẵn sàng". Chủ phòng ở một mình vẫn bắt đầu được để chơi thử. Chủ phòng rời phòng quá 5 giây thì người vào sớm nhất còn lại thành chủ phòng. Khi phát triển, chạy `npm run server` cùng `npm run dev-nolog` rồi mở `http://localhost:8080/?online=<tên phòng>`; Vite chuyển `/ws` đến server cổng 9400.

Online dùng **lockstep tất định**: server chỉ giữ nhịp turn (10 turn/giây) và chuyển lệnh của người chơi (`move`, `target`, `train`, `build`). Trang của mỗi người chơi tự chạy cả trận với cùng seed và cùng lệnh, nên mọi trang có cùng kết quả. Các trang gửi digest trạng thái theo chu kỳ để phát hiện lệch (`desync`). Xem `src/game/network/` và `../server/src/main.ts`. Thắng khi mọi castle khác bị phá, thua khi castle của mình bị phá.

Triển khai lên máy Linux: `./deploy/deploy.sh <user@host> [key.pem]` (chạy trong `game/`).

### Database (tài khoản, lịch sử trận, replay)

Server ghi tài khoản, mỗi trận online và replay của nó vào MySQL khi có biến `DATABASE_URL`. Không có biến thì chơi như khách, không lưu gì. Thiết kế: `docs/superpowers/specs/2026-12-19-database-design.md`.

Khi phát triển:

1. `docker compose up -d --wait mysql` ở gốc repo (MySQL 8.4, cổng máy chủ 3307, có sẵn DB `it4409_game` và DB test `it4409_test`).
2. `cp server/.env.example server/.env`, rồi `cd server && npm run dev:db`.
3. Test server: `cd server && TEST_DATABASE_URL=mysql://it4409:it4409dev@127.0.0.1:3307/it4409_test npm test`. Không đặt biến thì các test cần DB được bỏ qua.
4. Test e2e (`game/tests/e2e/*.cjs`): build game, chạy `dev:db`, rồi `PLAYWRIGHT_CORE=<đường dẫn playwright-core> DATABASE_URL=... node game/tests/e2e/replay.cjs`.

Trên VPS: lần đầu chạy `WITH_MYSQL=1 ./deploy/deploy.sh <user@host>`. Lệnh cài MySQL, tạo DB và user, ghi `DATABASE_URL` vào `/etc/it4409.env` (chỉ root đọc được). Các lần sau chạy như cũ. Bảng được tạo/cập nhật tự động khi server khởi động (`server/migrations/`).

Trang: `/?history` (lịch sử trận, cần đăng nhập), `/?replay=<id>` (xem lại một trận).

## Cấu trúc thư mục

```text
index.html                  Trang HTML chứa #game-container
public/
  assets/                   Toàn bộ sprite, spritesheet, tilemap (phục vụ trực tiếp)
  style.css                 Style toàn cục
src/
  main.ts                   Điểm khởi động: chờ DOM rồi gọi StartGame('game-container')
  game/
    main.ts                 Cấu hình Phaser Game (kích thước, arcade physics, scene)
    scenes/
      GameScene.ts          Scene chính: preload asset, tạo animation, spawn thế giới
      GamePhysics.ts        Quản lý faction, group vật lý, va chạm projectile
      Faction.ts            Group units / buildings / projectiles / entities của 1 faction
      GameState.ts          Tài nguyên (gold/wood/meat), sức chứa, castle, logic spawn
      GameController.ts     Chọn unit, di chuyển, hiện HP bar, zoom camera
    entities/
      Entity.ts             Base class cho mọi thực thể (Arcade Sprite + HP bar)
      CombatEntity.ts       Base cho Unit/Building: faction, formationTier, callForHelp
      units/
        Unit.ts             Base unit: state machine, tìm mục tiêu, nhận sát thương
        MeleeUnit.ts        Đánh cận chiến, tự đổi mục tiêu sang building khi đánh unit trên tháp
        RangedUnit.ts       Đánh xa, leo ranged building, bắn projectile
        FlyingUnit.ts       Unit bay (altitudeLevel cao hơn)
        soldiers/           Warrior, Archer, Monk, Lancer, Pawn
        animals/            Bear, Lizard, Snake, Spider, Turtle, Panda
        elves/              Gnoll, Gnome, Minotaur, Skull, Thief, SpearGoblin,
                            PigSpearGoblin, TorchGoblin, ProjectileHexShaman, SpellHexShaman
        fishes/             BombFish, HarpoonShark, PaddleShark
        enemies/            Troll, Bat, Bee, Imp
        states/             State machine của unit và trạng thái đứng trên tháp
      buildings/
        Building.ts         Base building: HP, spawn unit, nhận sát thương, gọi cứu viện
        RangedBuilding.ts   Building có slot cho ranged unit leo lên
        Castle, Barracks, Archery, Monastery, House1/2/3, Tower,
        Cave, GoblinHut, FishHut,
        WaterPirateTower, GroundPirateTower
      resources/            Tree, Sheep, Pig, Gold
      projectiles/          Projectile + ArcherArrow, Bomb, GnollBone, Harpoon,
                            HexShamanProjectile và các state bay/va chạm
    effects/                MonkHeal (hiệu ứng hồi máu), SpellHexShamanExplosion
    configs/
      game.ts               SCALE, depth, zoom, khoảng cách tìm mục tiêu / gọi cứu viện
      properties/           Thông số cân bằng: units, buildings, resources
      spritesheets/         Khai báo key + đường dẫn + kích thước frame
      animations/           Khai báo animation theo spritesheet
    loaders/                UnitLoader, BuildingLoader, ResourceLoader,
                            ProjectileLoader, EffectLoader, TerrainLoader, UILoader
    terrains/               Tilemap, Shadow, WaterFoam
    types/                  Kiểu dữ liệu dùng chung (units, buildings, resources, configs...)
    ui/hp_bar/              SmallBar + cấu hình HP bar cho từng loại thực thể
    utils/                  Random, physics, data structure
```

## Cách game khởi động

1. `src/main.ts` chờ `DOMContentLoaded` rồi gọi `StartGame('game-container')`.
2. `src/game/main.ts` tạo `Phaser.Game` với:
   - kích thước bằng cửa sổ trình duyệt,
   - Arcade Physics, gravity `(0, 0)`,
   - scene duy nhất là `GameScene`.
3. `GameScene.preload()` gọi toàn bộ loader để nạp spritesheet.
4. `GameScene.create()`:
   - đặt biên thế giới và camera `5000 × 5000`,
   - tạo `GamePhysics` (2 faction), `GameController`, `Castle` của người chơi, `GameState`,
   - tạo animation,
   - spawn unit/building/resource mẫu,
   - camera theo dõi `Pawn` với zoom mặc định `0.8`.

## Vòng đời một frame

- Mỗi group unit/projectile có `runChildUpdate: true` nên Phaser tự gọi `update()`.
- `Unit.update()` gọi `unitState.update()` → state hiện tại quyết định di chuyển, tìm mục tiêu, tấn công...
- `Entity.update()` cập nhật vị trí HP bar theo entity.
- Va chạm projectile được đăng ký trong `GamePhysics`: projectile của faction này chỉ overlap unit/building của faction khác.

## Mô hình thực thể

```text
Phaser.Physics.Arcade.Sprite
└── Entity                  HP bar; click đúp hiển thị HP + thông tin
    ├── Resource            Tree, Sheep, Pig, Gold
    └── CombatEntity        factionId, formationTier, callForHelp
        ├── Unit            state machine, tìm mục tiêu, nhận sát thương
        │   ├── MeleeUnit
        │   ├── RangedUnit  (Monk, SpellHexShaman, Hex Shaman, Archer...)
        │   └── FlyingUnit
        └── Building
            └── RangedBuilding
```

Mọi constructor đều nhận `altitudeLevel` (bắt buộc). Unit mặt đất dùng `0`, unit bay dùng `FLYING_ALTITUDE_LEVEL = 1`. Melee chỉ đánh được mục tiêu cùng `altitudeLevel`; ranged kiểm tra khoảng cách theo body.

### State machine của unit

| State | Vai trò |
|---|---|
| `IdleState` | Đứng yên, phát animation idle |
| `MoveState` | Di chuyển tới toạ độ, có callback khi tới nơi |
| `ApproachingTargetState` | Tiến tới mục tiêu (melee/ranged/pawn có biến thể riêng) |
| `UseAbilityState` | Thực hiện đòn đánh/kỹ năng theo `ATTACK_DELAY` |
| `DeathState` | Destroy unit |
| `OnRangedBuildingState` | Unit đang đứng trên slot của ranged building |
| `OnRangedBuildingUseAbilityState` | Unit bắn từ trên tháp, không rời tháp khi đổi mục tiêu |

## Chiến đấu và chọn mục tiêu

- `Unit.findTarget()` tìm mục tiêu trong bán kính `FINDING_TARGET_RANGE + tầm đánh`, ưu tiên `formationTier` nhỏ hơn (mục tiêu quan trọng hơn).
- Unit địch đang đứng trên ranged building **không được chọn tự động**; melee đánh vào unit đó sẽ chuyển mục tiêu sang chính building (`MeleeUnit.resolveAttackTarget`).
- `CombatEntity.callForHelp()` gọi các unit đồng minh trong `CALL_FOR_HELP_RANGE = 2000`:
  - unit idle → tới cứu,
  - unit đang đánh → chỉ đổi mục tiêu nếu kẻ tấn công có `formationTier` thấp hơn mục tiêu hiện tại.
- Building khi bị đánh cũng gọi cứu viện, tối đa mỗi `CALL_FOR_HELP_DELAY = 5000ms`.
- `formationTier` càng nhỏ càng ưu tiên (Troll = 1, building = 5).

### Hồi máu

- `Monk` và `SpellHexShaman` là healer:
  - chỉ chọn đồng minh là `Unit` chưa đầy máu,
  - hồi tối đa `MAX_NUM_TARGET` mục tiêu mỗi lần dùng kỹ năng,
  - dùng hiệu ứng `MonkHeal` và hồi máu tại frame impact,
  - không bỏ bệnh nhân đang hồi để chạy cứu chỗ khác, không hồi building,
  - khi hết bệnh nhân trong tầm thì quay về castle.
- `SpellHexShaman` dùng animation `TRANSFORMATION_SPELL` khi cast, sau đó áp dụng `MonkHeal` lên các đồng minh bị thương trong tầm.

## Ranged building và leo tháp

- `RangedBuilding` quản lý danh sách slot (`availablePositions`), cấp slot khi unit leo lên và trả slot khi rời đi.
- `Tower`, `WaterPirateTower`, `GroundPirateTower` đều là `RangedBuilding` với 4 slot.
- `RangedUnit.changeToOnRangedBuildingState()` đưa unit lên tháp; `OnRangedBuildingUseAbilityState` giữ nguyên slot và depth khi bắn.
- Click một unit đang ở trên tháp bằng melee → đánh building, không đánh unit.

## Chọn và điều khiển

`GameController` xử lý input:

| Thao tác | Kết quả |
|---|---|
| Click entity khi chưa chọn gì | Chọn unit cùng faction với người chơi (không hiện bảng thông tin) |
| Click đúp entity | Hiện HP bar và bảng thông tin |
| Giữ chuột trái và bôi | Chọn nhiều unit cùng faction (chỉ unit); lần bôi mới thay thế lựa chọn cũ |
| Click chuột trái vào entity khi đang chọn | Toàn bộ unit đang chọn gọi `onClick()` lên entity đó rồi hủy chọn |
| Click chuột trái vào nền đất khi đang chọn | Toàn bộ unit đang chọn di chuyển tới điểm click rồi hủy chọn |
| Click chuột phải | Chỉ hủy chọn, không di chuyển/tấn công |
| Giữ chuột phải (hoặc giữa) và kéo | Di chuyển camera, giữ nguyên lựa chọn |
| Click chuột trái vào nền đất khi chưa chọn | Không làm gì |
| Lăn chuột | Zoom camera theo bước `0.1`, giới hạn `MIN_ZOOM = 0.5` – `MAX_ZOOM = 1` |

Camera đang `startFollow` một `Pawn`, nên zoom thay đổi quanh tâm camera.

## Tài nguyên và kinh tế

| Resource | Loại | Sản lượng |
|---|---|---|
| `Tree` | Gỗ | `TREE_PROPERTY.WOOD` |
| `Sheep` | Thịt | `SHEEP_PROPERTY.MEAT` |
| `Pig` | Thịt | `PIG_PROPERTY.MEAT` |
| `Gold` | Vàng | Theo cấp mỏ (`GOLD_PROPERTY`) |

- `Pawn` tự tìm resource gần nhất (`findResource`), đánh tới khi resource hết HP rồi mang tài nguyên về castle.
- `GameState` giữ `gold`, `wood`, `meat` và sức chứa theo từng loại building; `addResource()` cộng tài nguyên khi Pawn về tới castle.
- `Building.trySpawnUnit()` kiểm tra tài nguyên + sức chứa qua `GameState.canSpawn()` trước khi tạo unit.

## Cấu hình theo dữ liệu

Game được điều khiển bởi config thay vì hard-code:

1. **Spritesheet**: `configs/spritesheets/**` khai báo `key`, `path`, `spriteSize`, `size`, `scale`.
2. **Animation**: `configs/animations/**` tạo animation từ frame index.
3. **Properties**: `configs/properties/**` chứa HP, damage, speed, range, delay, chi phí, capacity.
4. **HP bar**: `ui/hp_bar/config/**` chứa scale và khoảng cách hiển thị.

`SCALE = 0.5` là hệ số scale chung cho hầu hết sprite.

## Thêm một loại unit mới

1. Thêm type vào `types/units.ts` (`UNIT_TYPES`, `ENEMY_UNIT_TYPE` nếu là địch).
2. Khai báo spritesheet trong `configs/spritesheets/units/**`.
3. Khai báo animation trong `configs/animations/units/**`.
4. Thêm properties vào `configs/properties/units.ts` và đăng ký trong `UNIT_PROPERTIES`.
5. Thêm HP bar vào `ui/hp_bar/config/units.ts`.
6. Tạo class kế thừa `MeleeUnit` / `RangedUnit` / `FlyingUnit`, implement các getter và `getUnitType()`.
7. Đăng ký spritesheet/animation trong `loaders/unit.ts`.
8. Thêm vào `GameState.CAPACITY_MAP`, `createUnit()` của building tương ứng và `CAN_SPAWN`.
9. Spawn thử trong `GameScene.create()`.

## Asset

- Tất cả asset nằm trong `public/assets` và được nạp bằng đường dẫn tuyệt đối, ví dụ:
  `/assets/enemy/enemies/goblin raiders/spell hex shaman/hex_shaman_idle.png`.
- Vite copy nguyên thư mục `public` vào `dist` khi build.
- Spritesheet phải khai báo đúng `frameWidth` / `frameHeight`; animation tham chiếu theo index frame.

## Ghi chú phát triển

- Debug physics: bật `debug: true` trong `src/game/main.ts`.
- Một số unit đã có asset/config nhưng chưa được spawn trong scene mẫu: `Bat`, `Bee`, `Imp` (đang comment trong `GameScene`).
- `GameScene.create()` hiện là nơi dựng map mẫu; khi mở rộng game nên tách phần spawn map ra khỏi scene.
