# Thiết kế database: tài khoản, lịch sử trận, replay

Ngày: 2026-12-19 · Nhánh: `fix/master-build` · Trạng thái: chờ duyệt

## 1. Mục tiêu và phạm vi

Thêm MySQL vào game để:

- người chơi có **tài khoản** (đăng ký, đăng nhập, tên hiển thị); không đăng nhập vẫn chơi được như khách;
- mỗi trận online được **ghi lại**: bản đồ, người chơi, ai thắng, thời lượng;
- mỗi trận có **replay** xem lại được, nhờ mô phỏng lockstep deterministic: chỉ cần seed và log lệnh;
- người chơi đã đăng nhập xem **lịch sử trận và thống kê** của mình.

Ngoài phạm vi lần này: bảng xếp hạng/Elo, lưu cài đặt theo tài khoản, đổi mật khẩu, quên mật khẩu qua email, xóa tài khoản, trận offline (không qua server nên không ghi).

## 2. Kiến trúc

Database nằm trong process `server/` hiện có (cùng cổng 9400), không tách service riêng:

- relay là nơi duy nhất biết trận bắt đầu, kết thúc khi nào và giữ log lệnh (`match.log`), nên ghi ở đây không cần đồng bộ giữa hai service;
- thêm REST API dưới `/api/...` trên cùng HTTP server;
- kết nối MySQL bằng pool `mysql2/promise`. Truy vấn async, chỉ chạy lúc bắt đầu trận, lúc kết thúc trận và khi gọi API, nên vòng 10 lượt/giây không bị chặn.

Server chạy **không có database** khi không đặt `DATABASE_URL`: chỉ có khách, không ghi gì, API trả `503 NO_DATABASE`. Dev và các test hiện có không bắt buộc cài MySQL.

Mã mới ở `server/src/`, tách theo việc:

| File | Việc |
|---|---|
| `db.ts` | pool, chạy migration, hàm truy vấn chung |
| `auth.ts` | băm mật khẩu, phiên, cookie, giới hạn số lần thử |
| `api.ts` | định tuyến `/api/...`, đọc body JSON, trả lỗi |
| `records.ts` | ghi trận, người chơi, replay; đọc lịch sử, thống kê |
| `main.ts` | gọi các phần trên ở chỗ trận bắt đầu/kết thúc và lúc nâng cấp WebSocket |

Migration là các file SQL đánh số trong `server/migrations/` (`001_init.sql`, ...), tự áp dụng khi server khởi động, ghi vào bảng `schema_migrations`.

## 3. Schema (MySQL 8, InnoDB, utf8mb4)

```sql
CREATE TABLE schema_migrations (
  version     INT PRIMARY KEY,
  applied_at  DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
);

CREATE TABLE users (
  id            BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  username      VARCHAR(20)  NOT NULL,          -- lưu chữ thường
  display_name  VARCHAR(24)  NOT NULL,
  password_hash VARCHAR(255) NOT NULL,          -- scrypt$N$r$p$salt$hash
  created_at    DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY uq_users_username (username)
);

CREATE TABLE sessions (
  token_hash    BINARY(32)      PRIMARY KEY,    -- sha256 của token trong cookie
  user_id       BIGINT UNSIGNED NOT NULL,
  created_at    DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  last_used_at  DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  expires_at    DATETIME(3)     NOT NULL,
  KEY ix_sessions_user (user_id),
  KEY ix_sessions_expires (expires_at),
  CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE TABLE matches (
  id            BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  room          VARCHAR(24)  NOT NULL,
  map           VARCHAR(40)  NOT NULL,
  layout        SMALLINT     NOT NULL,
  seed          INT UNSIGNED NOT NULL,
  game_version  VARCHAR(40)  NOT NULL,          -- commit hash gắn lúc build
  started_at    DATETIME(3)  NOT NULL,
  ended_at      DATETIME(3)  NULL,
  turns         INT UNSIGNED NULL,              -- lượt kết thúc
  status        ENUM('playing','finished','abandoned','desync') NOT NULL DEFAULT 'playing',
  final_hash    VARCHAR(20)  NULL,              -- digest các trang báo lúc kết thúc
  KEY ix_matches_started (started_at)
);

CREATE TABLE match_players (
  match_id      BIGINT UNSIGNED NOT NULL,
  slot          TINYINT UNSIGNED NOT NULL,       -- 1..4, cũng là phe
  user_id       BIGINT UNSIGNED NULL,            -- NULL: khách
  display_name  VARCHAR(24) NOT NULL,
  result        ENUM('win','lose','left') NULL,  -- NULL khi trận chưa xong hoặc bỏ dở
  PRIMARY KEY (match_id, slot),
  KEY ix_match_players_user (user_id, match_id),
  CONSTRAINT fk_mp_match FOREIGN KEY (match_id) REFERENCES matches (id) ON DELETE CASCADE,
  CONSTRAINT fk_mp_user  FOREIGN KEY (user_id)  REFERENCES users (id)   ON DELETE SET NULL
);

CREATE TABLE match_replays (
  match_id        BIGINT UNSIGNED PRIMARY KEY,
  format_version  SMALLINT   NOT NULL,
  data            MEDIUMBLOB NOT NULL,           -- JSON nén gzip, xem mục 5
  CONSTRAINT fk_replay_match FOREIGN KEY (match_id) REFERENCES matches (id) ON DELETE CASCADE
);
```

Một trận chỉ có vài nghìn lệnh: replay nén cỡ vài chục KB, `MEDIUMBLOB` (tối đa 16 MB) dư sức.

## 4. Ghi trận

**Bắt đầu** (`startMatch`): ghi `matches` với status `playing` và một dòng `match_players` cho mỗi người chơi (`user_id` nếu đã đăng nhập, luôn có `display_name`). Ghi lỗi thì trận vẫn chơi, chỉ không được lưu (log lại lỗi).

**Kết quả do mô phỏng quyết định.** Server không biết luật chơi, nên các trang báo kết quả. Để mọi trang báo giống hệt nhau, việc kiểm tra thắng thua chuyển từ `frameUpdate` (mỗi trang chạy vào lúc khác nhau) vào trong mô phỏng: mỗi `HASH_EVERY` lượt, ở đầu lượt, `GameScene.checkMatchResult` chạy trong `deterministic.simulate`. Khi trận ngã ngũ, trang gửi:

```
{ t: "over", n: <lượt>, winners: [<slot>...], h: <digest của trận ở lượt n> }
```

Server ghi khi **mọi người chơi còn trong trận** đã báo cùng `n`, `winners` và `h`:

- trùng nhau: `status = 'finished'`, `turns = n`, `final_hash = h`, `result` của từng người là `win`/`lose`, người đã rời trước đó là `left`; ghi `match_replays`; gửi `{ t: "saved", id }` cho các trang;
- khác nhau, hoặc trận đã từng báo lệch (`desync`): `status = 'desync'`, vẫn ghi replay để điều tra;
- mọi người rời phòng trước khi có kết quả, hoặc phòng đóng: `status = 'abandoned'`, `ended_at` là lúc đó, không ghi replay.

Người chơi rời giữa trận (sự kiện `left` hiện có) được đánh dấu để nhận `result = 'left'` khi trận ghi xong.

## 5. Replay

Dữ liệu replay (`format_version = 1`), trước khi nén:

```json
{ "map": "ngaunhien3", "layout": 2, "seed": 123456789, "gameVersion": "4e0947b",
  "players": [1, 2], "names": { "1": "bao", "2": "Người chơi 2" },
  "turns": [[n, bundle], ...], "end": 4310, "finalHash": "1x8k2p" }
```

`turns` đúng là `match.log` của server (chỉ những lượt có lệnh). Trình xem không cần gì khác: phát lại seed và các lệnh bằng chính code lockstep thì ra đúng trận.

**Trình xem `?replay=<id>`:**

- `main.ts` khởi động game như trận online, nhưng `OnlineGame` nhận lệnh từ `ReplaySource` thay vì `NetClient`. `ReplaySource` có cùng giao diện (`send`, `onMessage`, `onClose`, `ping`, `bytesIn/Out`); nó tự phát `start`, rồi `b` và `g` cho từng lượt theo đồng hồ của nó. Phần mô phỏng của `OnlineGame` không đổi.
- Người xem không là phe nào: không ra lệnh, thấy toàn bản đồ, dùng F1–F4 để nhìn từng nhà như hiện có.
- Thanh điều khiển ở đáy: Phát/Tạm dừng, tốc độ x1/x2/x4/x8, thanh tiến độ (thời gian, số lượt), "Về lịch sử". Hiện **tốc độ thực tế**: tốc độ bị CPU giới hạn (mỗi bước mô phỏng trên map 144 tốn khoảng 5 ms trở lên), nên x8 thường không đạt. Sửa lỗi tìm đường lại liên tục trong `MeleeUnitState`/`PawnState` sẽ cải thiện việc này.
- Tua tới: chạy nhanh hết sức tới điểm chọn (như chế độ đuổi kịp trận đã có). Tua lùi: tải lại trang với `&t=<lượt>` rồi chạy nhanh tới đó.
- Chạy hết replay, trình xem so digest của mình với `finalHash`. Khác nhau, hoặc `gameVersion` khác bản đang chạy: hiện "Replay từ phiên bản cũ, có thể không chính xác".

`game_version` là commit hash, Vite gắn vào lúc build (`define: { __GAME_VERSION__ }`), trang gửi kèm khi vào phòng; server lưu giá trị của chủ phòng.

## 6. Tài khoản và bảo mật

**Đăng ký, đăng nhập**

- `username`: 3–20 ký tự `[a-zA-Z0-9_]`, không phân biệt hoa thường (lưu chữ thường).
- `display_name`: 1–24 ký tự sau khi cắt khoảng trắng, không có ký tự điều khiển; mặc định là username. Client luôn hiển thị bằng `textContent`.
- Mật khẩu: 8–72 ký tự, băm bằng `crypto.scrypt` của Node (N=2^15, r=8, p=1, salt 16 byte, khóa 32 byte), lưu `scrypt$N$r$p$salt$hash` (base64) để sau này đổi tham số không phá bản ghi cũ. `crypto.scrypt` chạy trên thread pool, không chặn vòng lượt.
- So sánh bằng `crypto.timingSafeEqual`. Sai tên hay sai mật khẩu đều trả cùng lỗi `INVALID_CREDENTIALS`.
- Giới hạn: 10 lần thử mỗi phút mỗi IP, 5 lần sai trong 15 phút mỗi username; vượt thì `429 TOO_MANY_ATTEMPTS`. Bộ đếm trong bộ nhớ (server một process). IP lấy như hiện nay: header proxy chỉ tin khi kết nối đến từ localhost.

**Phiên**

- Token 32 byte ngẫu nhiên trong cookie `sid`: `HttpOnly; SameSite=Lax; Path=/; Max-Age=2592000` (30 ngày), thêm `Secure` khi chạy sau https (`x-forwarded-proto: https` từ proxy trên localhost).
- DB chỉ lưu `sha256(token)`.
- Dùng phiên quá 1 ngày sau `last_used_at` thì gia hạn `expires_at` thêm 30 ngày. Mỗi giờ xóa phiên hết hạn.
- Đăng xuất: xóa dòng phiên, gửi cookie hết hạn.

**CSRF và request lạ**

- API ghi chỉ nhận `POST` với `Content-Type: application/json` và header `Origin` trùng host; cộng thêm `SameSite=Lax`.
- Body tối đa 4 KB; JSON hỏng trả `400 BAD_REQUEST`.

**WebSocket**

- `WebSocketServer` chuyển sang `noServer`. Ở sự kiện `upgrade` của HTTP server:
  1. kiểm tra `Origin` (chặn trang khác dùng cookie của người chơi mở kết nối);
  2. đọc cookie `sid`, tra user (quá 2 giây hoặc DB lỗi: coi là khách);
  3. `handleUpgrade`, gắn user vào kết nối.
- User đã đăng nhập vào lại phòng (tab hay máy khác) nhận lại đúng slot cũ; token phòng hiện có vẫn dùng cho khách.
- Cùng tài khoản mở kết nối thứ hai vào cùng phòng: kết nối cũ bị đóng với lý do `replaced`.
- Message `lobby` và `start` thêm `names: { [slot]: string }`. Khách hiện "Người chơi N".

**Vận hành**

- Cấu hình bằng biến môi trường: `DATABASE_URL=mysql://user:pass@127.0.0.1:3306/it4409_game`. Trên VPS đặt trong file `.env` cạnh server (không commit); `deploy.sh` không ghi đè file này.
- User MySQL của game chỉ có quyền trên schema `it4409_game`.
- Không log mật khẩu, token, cookie.
- Dev: `docker-compose.yml` ở gốc repo chạy MySQL 8.4 (cổng 3307 trên máy, để không đụng MySQL cài sẵn trên 3306; volume riêng). `mysql2` để `--external` như `ws`; VPS cài bằng `npm ci --omit=dev` trong `server/`.

## 7. API

Mọi phản hồi là JSON; lỗi có dạng `{ "error": "MÃ_LỖI" }`.

| Method, đường dẫn | Vào | Ra |
|---|---|---|
| `POST /api/register` | `{ username, password, displayName? }` | `201` + cookie, `{ user }`; `409 USERNAME_TAKEN`; `400 INVALID_*` |
| `POST /api/login` | `{ username, password }` | `200` + cookie, `{ user }`; `401 INVALID_CREDENTIALS`; `429` |
| `POST /api/logout` | | `204` |
| `GET /api/me` | | `{ user }`; `401` |
| `GET /api/me/stats` | | `{ matches, wins, losses, left }`; `401` |
| `GET /api/matches?mine=1&before=<id>` | | 20 trận mới nhất của mình, trước `id`; `401` |
| `GET /api/matches/:id/replay` | | dữ liệu replay, gửi nguyên blob với `Content-Encoding: gzip`; `404` |

`user` = `{ id, username, displayName }`. Một trận trong danh sách:

```json
{ "id": 42, "map": "ngaunhien3", "startedAt": "2026-12-19T10:03:38.505Z", "durationS": 431,
  "status": "finished", "you": { "slot": 1, "result": "win" },
  "players": [{ "slot": 1, "name": "bao", "result": "win" }, { "slot": 2, "name": "Người chơi 2", "result": "lose" }],
  "replay": true }
```

Danh sách trận chỉ trả trận của chính mình. Replay xem được bằng link, không cần đăng nhập (chỉ chứa tên hiển thị và lệnh).

## 8. Giao diện

**Menu chính** (`MainMenu.ts`): dòng tài khoản ở đầu card. Khách: "Khách · Đăng nhập · Đăng ký". Đã đăng nhập: "Xin chào, <tên> · Lịch sử trận · Đăng xuất".

**Hộp đăng nhập/đăng ký**: dialog cùng kiểu panel gỗ, hai tab. Ô nhập có `autocomplete` (`username`, `current-password`, `new-password`). Lỗi hiện dưới ô liên quan ("Tên đăng nhập đã có người dùng", "Sai tên hoặc mật khẩu", "Thử lại sau ít phút"). Thành công: đóng dialog, cập nhật dòng tài khoản.

**Trang lịch sử `?history`**: chỉ DOM, không tải game. Khách được mở dialog đăng nhập. Gồm:

- 4 ô thống kê: Số trận, Thắng, Thua, Tỉ lệ thắng;
- danh sách trận mới nhất trước: ngày giờ, bản đồ (`mapLabel`), thời lượng, người chơi tô màu theo phe, nhãn kết quả (Thắng / Thua / Rời trận / Lệch trận / Bỏ dở), nút "Xem lại" khi có replay;
- "Tải thêm" (20 trận mỗi lần); chưa có trận: thông báo kèm nút "Tạo phòng".

**Phòng chờ**: hiện tên hiển thị trong ô người chơi.

**Màn thắng/thua**: khi nhận `saved`, thêm nút "Xem lại" cạnh "Về menu chính".

## 9. Kiểm thử

**Server** (`node:test`, MySQL trong docker):

- băm và kiểm tra mật khẩu, chuỗi `scrypt$...` đọc lại được;
- giới hạn số lần thử theo IP và theo username;
- cookie phiên: tạo, gia hạn, hết hạn, đăng xuất; đọc từ request nâng cấp WebSocket;
- từ chối POST thiếu `Content-Type` JSON hoặc `Origin` lạ;
- migration chạy hai lần không lỗi;
- ghi trận: `over` trùng nhau ra `finished`, khác nhau ra `desync`, mọi người rời ra `abandoned`.

**Playwright** (như các test phòng chờ và menu hiện có):

- đăng ký, đăng xuất, đăng nhập lại; sai mật khẩu báo lỗi;
- hai trang đăng nhập hai tài khoản, phòng chờ hiện đúng tên;
- chơi nhanh một trận (phá lâu đài bằng `evaluate`, như test điều kiện thắng): trận xuất hiện trong lịch sử, thống kê tăng;
- mở replay, chạy hết, digest cuối khớp `final_hash`: bằng chứng replay chính xác.

## 10. Rủi ro

- **Replay lệch khi code game đổi.** Đã giảm bằng `game_version` và so `final_hash`; replay cũ vẫn mở được nhưng có cảnh báo.
- **Kết quả do client báo.** Một client sửa code có thể báo sai; khi đó các trang khác báo khác và trận ra `desync`, không ai được tính thắng. Đủ cho phạm vi môn học; chống gian lận thật cần server tự mô phỏng.
- **Kiểm tra thắng thua chuyển vào mô phỏng** đụng tới `GameScene`; cần chạy lại test điều kiện thắng.
- **MySQL tắt khi đang chạy**: ghi trận lỗi thì chỉ log, trận vẫn chơi; API trả `503`.
